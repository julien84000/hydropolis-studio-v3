'use strict';
// Bounded authenticated read of original manufacturer PDFs. No PDF parsing or
// conversion takes place on the production server.
const {createHash}=require('node:crypto');
const {hash:verifiedPdfHash}=require('./public/verified-manufacturer-docs');
const {createPool}=require('./metadata-cache');
const MAX_BYTES=12*1024*1024;
function allowed(raw,hostAllowed){
  const u=new URL(String(raw||''));
  if(u.href.length>4096||u.protocol!=='https:'||u.port||u.username||u.password)throw Error('URL non autorisée');
  const catalano=u.hostname==='www.ceramicacatalano.it'&&/^\/download-cms\/(?:schede-tecniche|istruzioni_montaggio)\//i.test(u.pathname);
  const irsapHost=u.hostname==='www.irsap.com';
  const irsapDocument=irsapHost&&!u.search&&!u.hash&&(
    /^\/resources\/(?:images\/products\/technical_documents\/|non_indicizzati\/FABDIS_France\/)[^?#]+\.pdf$/i.test(u.pathname)||
    /^\/fr\/assistance\/documento\/48\/[1-9]\d{0,7}\/download$/.test(u.pathname));
  if(irsapHost&&!irsapDocument)throw Error('Document IRSAP non autorisé');
  u.hash='';
  if(!irsapDocument&&!catalano&&!verifiedPdfHash(u.href)&&!hostAllowed(u.hostname))throw Error('Fabricant non autorisé');
  return u;
}
async function read(raw,{hostAllowed,assertPublic,request,signal}){
  let current=allowed(raw,hostAllowed);
  const irsap=current.hostname==="www.irsap.com";
  const expectedHash=verifiedPdfHash(current.href);
  const seen=new Set();
  for(let n=0;n<4;n++){
    if(signal?.aborted||seen.has(current.href))throw Error('Download canceled or repeated');
    seen.add(current.href);
    await assertPublic(current.href);
    const r=await request(current.href,{
      maxRedirects:0,validateStatus:s=>s>=200&&s<400,timeout:14000,signal,
      responseType:'arraybuffer',maxContentLength:MAX_BYTES,maxBodyLength:MAX_BYTES,
      headers:{Accept:'application/pdf, application/octet-stream;q=0.8','User-Agent':'Mozilla/5.0',Referer:current.origin+'/'}
    });
    if(r.status>=300&&r.status<400&&r.headers.location){
      const target=allowed(new URL(r.headers.location,current).href,hostAllowed);
      if(irsap&&target.hostname!=="www.irsap.com")throw Error("Redirection IRSAP non autorisée");
      current=target;continue;
    }
    const b=Buffer.from(r.data||[]);
    if(!b.length||b.length>MAX_BYTES||b.subarray(0,5).toString('ascii')!=='%PDF-')throw Error('Ressource non PDF');
    if(expectedHash&&createHash('sha256').update(b).digest('hex')!==expectedHash)throw Error('Document fabricant modifié');
    return b;
  }
  throw Error('Trop de redirections');
}
function install(app,{requireAuth,requestLimit,hostAllowed,assertPublic,request}){
  const pool=createPool(2,8);
  app.get('/vendor/pdf-lib-1.17.1.min.js',(req,res)=>res.set('Cache-Control','public, max-age=31536000, immutable')
    .sendFile(require.resolve('pdf-lib/dist/pdf-lib.min.js')));
  // The encrypted-but-printable fallback runs in the browser, never on Render.
  for(const name of ['pdf','pdf.worker'])app.get('/vendor/pdfjs-'+name+'.mjs',(_req,res)=>
    res.set('Cache-Control','public, max-age=3600').type('application/javascript')
      .sendFile(require.resolve('pdfjs-dist/legacy/build/'+name+'.mjs')));
  app.get('/api/technical-export-pdf',requireAuth,requestLimit(100,60000),async(req,res)=>{
    const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),17000);
    const close=()=>{if(!res.writableEnded)ctrl.abort();};
    res.once('close',close);
    try{
      const data=await pool(()=>read(req.query.url,{hostAllowed,assertPublic,request,signal:ctrl.signal}));
      if(!res.destroyed&&!ctrl.signal.aborted)res.set('Cache-Control','private, no-store').set('X-Content-Type-Options','nosniff')
        .set('Content-Disposition','attachment; filename="document-fabricant.pdf"').type('application/pdf').send(data);
      else if(!res.destroyed)res.status(504).json({error:'Document trop long à charger'});
    }catch(error){
      if(!res.destroyed)res.status(error.status===503?503:ctrl.signal.aborted?504:422).json({error:'PDF fabricant indisponible'});
    }finally{clearTimeout(timeout);res.removeListener('close',close);}
  });
}
module.exports={install,read,allowed};

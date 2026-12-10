'use strict';
// Gessi Area Pro: official PRODUCT specifications only. Never return BIM/CAD resources,
// supplier prices, packaging dimensions or unverified PDFs.
const UPSTREAM='https://g-ecatalogue-be-prod-we.azurewebsites.net/public/product/GetProductDetails';
const VALID=/^\d{5}$/;
function normalise(raw,code){
 const payload=raw?.data&&raw.data.success!==undefined?raw.data:raw;
 if(payload?.success!==true||String(payload.message||'')!==code)return null;
 const product=payload.data?.product;
 if(!product||typeof product!=='object')return null;
 const official=String(product.productId||product.pimId||'');
 if(official&&official!==code)return null;
 const items=Array.isArray(product.technical)?product.technical:[];
 const seen=new Set(),technical=[];
 for(const item of items.slice(0,100)){
   const name=String(item?.technicalName||'').trim().slice(0,120);
   const value=String(item?.technicalValue||'').trim().slice(0,240);
   if(!name||!value||seen.has(name.toLocaleLowerCase('fr')))continue;
   seen.add(name.toLocaleLowerCase('fr'));
   technical.push({name,value});
 }
 return {code,technical,source:'https://areapro.gessi.com/fr/product/'+code,
   // A technical data record is NOT proof of a downloadable technical-sheet PDF.
   documentPdf:null,sourceKind:'official-product-details'};
}
// Generated Studio summary: the original data remain available on the manufacturer page.
async function technicalPdf(record){
 if(!VALID.test(String(record?.code||''))||!Array.isArray(record.technical)||!record.technical.length)return null;
 const {PDFDocument,StandardFonts,rgb}=require('pdf-lib');
 const pdf=await PDFDocument.create();
 const [regular,bold]=await Promise.all([pdf.embedFont(StandardFonts.Helvetica),pdf.embedFont(StandardFonts.HelveticaBold)]);
 const ink=rgb(.13,.16,.17),muted=rgb(.34,.38,.38),accent=rgb(.02,.38,.39);
 function supported(value){
  return [...String(value||'').replace(/[\x00-\x1f\x7f]/g,' ')].map(c=>{try{regular.encodeText(c);return c;}catch{return '?';}}).join('');
 }
 function wrap(value,size,width){
  const words=supported(value).trim().split(/\s+/),lines=[];let line='';
  for(const word of words){
   const candidate=line?line+' '+word:word;
   if(regular.widthOfTextAtSize(candidate,size)<=width){line=candidate;continue;}
   if(line)lines.push(line);line='';
   for(const c of word){if(regular.widthOfTextAtSize(line+c,size)>width){lines.push(line);line='';}line+=c;}
  }
  if(line)lines.push(line);return lines;
 }
 let page,y;
 const draw=(text,x,at,opts={})=>page.drawText(supported(text),{x,y:at,size:opts.size||10,font:opts.font||regular,color:opts.color||ink});
 function next(){
  page=pdf.addPage([595.28,841.89]);y=735;
  page.drawRectangle({x:0,y:832,width:595.28,height:10,color:accent});
  draw('HYDROPOLIS STUDIO',44,792,{font:bold,color:accent});
  draw('Gessi · Synthèse des caractéristiques',44,764,{size:17,font:bold});
  draw('Référence fabricant : '+record.code,44,y,{font:bold});
  draw('Synthèse générée par Hydropolis Studio à partir des données Area Pro.',44,50,{color:muted,size:8});
  draw('Source : https://areapro.gessi.com/fr/product/'+record.code,44,37,{color:muted,size:8});
  draw('Ce document n’est pas un PDF fabricant ni une notice de pose.',44,24,{color:muted,size:8});
  y-=28;
 }
 next();
 for(const item of record.technical.slice(0,100)){
  const name=wrap(String(item?.name||'').slice(0,120),9,175),value=wrap(String(item?.value||'').slice(0,240),10,285),height=Math.max(name.length,value.length)*14+10;
  if(y-height<78)next();
  name.forEach((v,i)=>draw(v,44,y-i*14,{size:9,color:muted}));
  value.forEach((v,i)=>draw(v,242,y-i*14));
  y-=height;
  page.drawLine({start:{x:44,y:y+8},end:{x:550,y:y+8},thickness:.45,color:rgb(.80,.86,.86)});
 }
 pdf.setTitle('Gessi '+record.code+' · Synthèse Hydropolis Studio');
 return pdf.save();
}
function createService({get,clock=()=>Date.now(),max=240,ttlMs=12*60*60*1000}={}){
 if(typeof get!=='function')throw new TypeError('HTTP client requis');
 const cache=new Map(),inFlight=new Map();
 async function load(code){
  if(!VALID.test(String(code)))throw Object.assign(new Error('Référence Gessi invalide'),{status:400});
  const key=String(code),t=clock(),hit=cache.get(key);
  if(hit&&hit.expires>t){cache.delete(key);cache.set(key,hit);return hit.value;}
  if(inFlight.has(key))return inFlight.get(key);
  const request=(async()=>{
   const url=UPSTREAM+'?country=FR&language=fr&productCode='+key;
   const response=await get(url,{timeout:9000,maxRedirects:0,maxContentLength:1024*1024,
     headers:{Accept:'application/json'}});
   const result=normalise(response,key);
   if(!result)throw Object.assign(new Error('Fiche technique Gessi introuvable'),{status:404});
   cache.delete(key);cache.set(key,{value:result,expires:clock()+ttlMs});
   if(cache.size>max)cache.delete(cache.keys().next().value);
   return result;
  })();
  inFlight.set(key,request);
  try{return await request;}finally{inFlight.delete(key);}
 }
 return {load,normalise,cache};
}
function register(app,{get}={}){
 const httpGet=get||require('axios').get;
 const service=createService({get:httpGet});
 const pdfPool=require('./metadata-cache').createPool(2,8);
 app.get('/api/gessi/technical-pdf/:code',async(req,res)=>{
  try{
   if(!VALID.test(String(req.params.code||'')))return res.status(400).json({error:'Référence Gessi invalide'});
   const {sheet,pdf}=await pdfPool(async()=>{
    const sheet=await service.load(req.params.code);
    return {sheet,pdf:await technicalPdf(sheet)};
   });
   if(!pdf)return res.status(404).json({error:'Aucune caractéristique technique publiée'});
   res.set('Cache-Control','public, max-age=3600, must-revalidate')
      .set('X-Content-Type-Options','nosniff')
      .set('Content-Disposition','inline; filename="Gessi-'+sheet.code+'-Synthese-Hydropolis.pdf"')
      .type('application/pdf').send(Buffer.from(pdf));
  }catch(error){
   res.status([400,404,503].includes(error.status)?error.status:502).json({error:'Synthèse Gessi non disponible'});
  }
 });
 app.get('/api/gessi/technical/:code',async(req,res)=>{
  try{
   const sheet=await service.load(req.params.code);
   res.set('Cache-Control','public, max-age=3600, must-revalidate').json(sheet);
  }catch(error){
   const status=error.status===400?400:error.status===404?404:502;
   if(status===502)console.warn('[gessi-technical] official API unavailable:',error.message);
   res.status(status).json({error:status===400?'Référence invalide':status===404?'Fiche indisponible':'Service Gessi temporairement indisponible'});
  }
 });
 return service;
}
module.exports=register;
module.exports.createService=createService;
module.exports.normalise=normalise;

module.exports.technicalPdf=technicalPdf;

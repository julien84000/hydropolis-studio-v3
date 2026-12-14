'use strict';
const fs=require('node:fs'),path=require('node:path');
function parseExactProduct(html,ref){
  const h=html.match(/<h1\b[^>]*>\s*([^<]+)<\/h1>/i)?.[1]?.trim().toUpperCase();
  if(h!==ref)return null;
  const shared=/^https:\/\/clou\.nl\/wp-content\/uploads\/\d{4}\/\d{2}\/[\w%+()./-]+\.(?:png|jpe?g|webp|pdf)$/i;
  const parts=ref.replace(/[^A-Z0-9]/g,"-").split("-");
  const rx=new RegExp("(?:^|[^A-Z0-9])"+parts.join("[_.-]?")+"(?=$|[_. -])(?!\\.[0-9])","i");
  function exact(u){
    if(!shared.test(u))return false;
    let base;try{base=decodeURIComponent(u.split("/").pop()).toUpperCase();}catch{return false;}
    const match=rx.exec(base);if(!match)return false;
    const tail=base.slice(match.index+match[0].length);
    if(/^-[0-9]{2,3}[-_.]/.test(tail)&&!/-[0-9]{3,4}X[0-9]{3,4}/.test(tail))return false;
    return true;
  }
  const down=html.match(/<div\b[^>]*class="[^"]*\bdownloads\b[^"]*"[^>]*>([\s\S]*?)<\/ul>/i)?.[1]||"";
  const docs=[...down.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/gi)].map(m=>[m[1],m[2].trim()]);
  const tech=docs.find(([u,t])=>exact(u)&&/drawing detailed|technique détaillé/i.test(t)&&u.endsWith(".pdf"))||docs.find(([u,t])=>exact(u)&&/drawing|dessin technique/i.test(t));
  const notice=docs.find(([u,t])=>exact(u)&&/installation instructions|notice de montage/i.test(t)&&u.endsWith(".pdf"));
  const galleries=[...html.matchAll(/<a\b[^>]*data-fancybox="gallery"[^>]*href="([^"]+)"/g)].map(m=>m[1]);
  const image=galleries.find(u=>exact(u)&&!u.endsWith(".pdf"));
  return {image,technicalSheetUrl:tech?.[0],installationGuideUrl:notice?.[0],gallery:galleries};
}
const FRESH_MS=24*60*60*1000;
const MISSING_MS=30*60*1000;
function install(app,{requireAuth,limit,axios}){
 let catalog;const cache=new Map(),pending=new Map();
 function rows(){
  if(!catalog)catalog=new Map([1,2,3,4,5].flatMap(i=>JSON.parse(fs.readFileSync(path.join(__dirname,'public','clou','catalog-'+i+'.json'),'utf8'))).map(x=>[x.reference,x]));
  return catalog;
 }
 app.get('/api/clou/media',limit,requireAuth,async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  const ref=typeof req.query.ref==='string'?req.query.ref.trim():'';
  const p=rows().get(ref);
  if(!p)return res.status(404).json({error:'Référence Clou inconnue.'});
  const old=cache.get(ref);
  if(old&&old.until>Date.now())return res.json(old.data);
  const known=p.manufacturerUrl;
  const url=typeof known==='string'&&/^https:\/\/clou\.nl\/(?:en\/|fr\/)?product\/[a-z0-9-]+\/$/.test(known)?known:
      'https://clou.nl/en/product/'+p.reference.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'/';
  if(!pending.has(ref)){
   if(pending.size>=3)return res.status(429).json({error:'Vérification Clou en cours. Réessayez.'});
   pending.set(ref,(async()=>{
    try{
     const response=await axios.get(url,{timeout:5500,maxRedirects:0,maxContentLength:1500000,responseType:'text',headers:{Accept:'text/html'}});
     const m=typeof response.data==='string'&&parseExactProduct(response.data,ref);
     const data=m?{reference:ref,manufacturerUrl:url,image:m.image||'',technicalSheetUrl:m.technicalSheetUrl||'',installationGuideUrl:m.installationGuideUrl||''}:{reference:ref};
     cache.set(ref,{data,until:Date.now()+(m?FRESH_MS:MISSING_MS)});
     return data;
    } catch {cache.set(ref,{data:{reference:ref},until:Date.now()+MISSING_MS});return {reference:ref};}
    finally{pending.delete(ref);}
   })());
  }
  return res.json(await pending.get(ref));
 });
}
module.exports={install,parseExactProduct};

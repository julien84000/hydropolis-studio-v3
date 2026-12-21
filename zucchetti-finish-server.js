'use strict';

const fs=require('node:fs');
const path=require('node:path');
const CDN='https://assets.zucchettidesign.it';
const BRAND='https://www.zucchettidesign.it';
const LIMIT=3_000_000;
const reference=v=>typeof v==='string'&&/^[A-Z][A-Z0-9._/-]{2,44}$/.test(v)&&!v.includes('..')?v:'';
const own=(o,k)=>Object.hasOwn(o||{},k)?o[k]:undefined;
function officialAsset(url){
 try{
  const u=new URL(url);
  return u.origin===CDN&&!u.username&&!u.password&&!u.search&&!u.hash&&
   /^\/uploads\/[\w%/.,+'()~-]+\.(?:png|jpe?g|webp)$/i.test(u.pathname)?u.href:'';
 }catch{return '';}
}
function officialPage(url){
 try{
  const u=new URL(url);
  return u.origin===BRAND&&!u.username&&!u.password&&/^\/en\/products\/[a-z\d][a-z\d_-]{1,63}\/?$/.test(u.pathname)?u.origin+u.pathname:'';
 }catch{return '';}
}
function parsePayload(html){
 if(typeof html!=='string'||html.length>LIMIT)return null;
 try{
  const raw=html.match(/<script\b[^>]*\bid=["']__NUXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  const d=JSON.parse(raw);
  return Array.isArray(d)&&d.length<150000?d:null;
 }catch{return null;}
}
const list=(d,i)=>Array.isArray(d[i])?d[i]:[];
const clean=s=>String(s||'').trim().toUpperCase().replace(/\s+/g,'');
const primaryFinish=/^(?:primaria|primary|main|body|corpo)$/i;
function extractProductMedia(html,source,allowed){
 const d=parsePayload(html), view=officialPage(source);
 if(!d||!view||!(allowed instanceof Set)||!allowed.size)return null;
 const decodeAsset=(i,small=false)=>{
  const v=d[i];
  return officialAsset(d[v?.[small?'webp0':'jpegs']])||
   officialAsset(d[v?.[small?'jpeg0':'webps']])||officialAsset(d[v?.url]);
 };
 const p=d.find(x=>x&&d[x.__typename]==='zucchetti_Product'&&officialPage(d[x.url])===view&&Array.isArray(d[x.variants]));
 if(!p)return null;
 const rows=Object.create(null), variants=list(d,p.variants).map(i=>d[i]).filter(Boolean);
 const present=variants.map(v=>clean(d[v.sku]));
 if(!present.some(s=>allowed.has(s)))return null;
 function namesSku(title,url,sku){
  // The actual variant can contain a recycled primary photo. Its title or
  // filename must also attest the complete SKU, excluding longer variants.
  const key=sku.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\\\./g,'[ ._-]');
  const boundary=new RegExp('(?:^|[^A-Z0-9])'+key+'(?:$|[^A-Z0-9])','i');
  let file='';
  try{file=decodeURIComponent(new URL(url).pathname.split('/').pop()).replace(/\.[^.]*$/,'');}catch{}
  return [String(title||''),file].some(v=>boundary.test(v));
 }
 const imageRefCounts=new Map();
 for(const v of variants){
  const sku=clean(d[v.sku]);
  for(const i of list(d,v.mainImage)){
   const asset=decodeAsset(i);if(asset){if(!imageRefCounts.has(asset))imageRefCounts.set(asset,new Set());imageRefCounts.get(asset).add(sku);}
  }
 }
 for(const v of variants){
  const sku=reference(clean(d[v.sku]));if(!sku||!allowed.has(sku)||own(rows,sku))continue;
  const images=list(d,v.mainImage).flatMap(i=>{
   const image=decodeAsset(i);
   const other=[...(imageRefCounts.get(image)||[])].some(a=>a!==sku&&allowed.has(a));
   const title=d[d[i]?.title];
   const different=present.some(a=>a.length>sku.length&&a.startsWith(sku+'.')&&namesSku(title,image,a));
   return image&&!other&&!different&&namesSku(title,image,sku)?[image]:[];
  });
  const primary=list(d,v.parts).flatMap(i=>{
   const t=d[i];if(d[t?.swatch]!==true||!primaryFinish.test(d[t?.partName]||''))return [];
   return list(d,t.finishing).flatMap(j=>list(d,d[j]?.swatch).map(n=>decodeAsset(n,true)).filter(Boolean));
  });
  const swatches=[...new Set(primary)];
  if(images.length||swatches.length===1)rows[sku]={
   ...(images.length?{image:images[0]}:{}),...(swatches.length===1?{swatch:swatches[0]}:{})
  };
 }
 return {source:view,variants:rows};
}
function catalogueSources(catalogue){
 const known=new Map();
 for(const r of catalogue){
  const base=reference(clean(r.base)), sku=reference(clean(r.reference)), url=officialPage(r.manufacturerUrl);
  if(!base||!sku||!url)continue;
  if(!known.has(base))known.set(base,new Map());
  const pages=known.get(base);
  if(!pages.has(url))pages.set(url,new Set());
  pages.get(url).add(sku);
 }
 return known;
}
function install(app,{requireAuth,limit,axios}){
 let catalogue;
 const cache=new Map(), pending=new Map();
 const getKnown=()=>{
  if(!catalogue){
   const dir=path.join(__dirname,'public');
   const all=fs.readdirSync(dir).filter(x=>/^catalog_zucchetti_\d+\.json$/.test(x)).flatMap(x=>JSON.parse(fs.readFileSync(path.join(dir,x),'utf8')));
   catalogue=catalogueSources(all);
  }
  return catalogue;
 };
 async function get(url,allowed,base){
  const old=cache.get(base);
  if(old&&old.expires>Date.now()){cache.delete(base);cache.set(base,old);return old.media;}
  if(pending.has(base))return pending.get(base);
  if(pending.size>=5)throw new Error('Zucchetti busy');
  const promise=(async()=>{
   try{
    const reply=await axios.get(url,{timeout:5500,maxRedirects:0,maxContentLength:LIMIT,responseType:'text',headers:{Accept:'text/html','User-Agent':'HydropolisStudio/1.0 catalogue-media'}});
    const media=extractProductMedia(reply.data,url,allowed)||{source:url,variants:{}};
    cache.set(base,{media,expires:Date.now()+(Object.keys(media.variants).length?86400000:900000)});
    while(cache.size>520)cache.delete(cache.keys().next().value);
    return media;
   }finally{pending.delete(base);}
  })();
  pending.set(base,promise);
  return promise;
 }
 app.get('/api/zucchetti-finish-media',requireAuth,limit,async(req,res)=>{
  const base=reference(clean(typeof req.query.base==='string'?req.query.base:''));
  const pages=base?getKnown().get(base):null;
  if(!pages?.size)return res.status(404).json({error:'Référence Zucchetti inconnue'});
  // Only URLs that are explicitly attached to a catalogue model may be fetched.
  const [url,allowed]=[...pages].sort((a,b)=>b[1].size-a[1].size)[0];
  try{
   const media=await get(url,allowed,base);
   res.set('Cache-Control','private, max-age=300').json(media);
  }catch{return res.status(503).json({error:'Visuels du fabricant indisponibles'});}
 });
}
module.exports={install,extractProductMedia,catalogueSources,officialAsset,officialPage};

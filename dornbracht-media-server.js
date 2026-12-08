/* Dornbracht 2026: official France-localized product visuals and necessary accessories.
 * Market guard: only accessory SKUs whose own fr-fr product pages resolve are selectable.
 * Price & saleable SKU are sourced independently from Hydropolis FAB-DIS 2026.
 */
'use strict';
const SIX_HOURS=6*3600000;
const CACHED_TARA=require('./public/dornbracht-verified-tara');
const PREPARED_PHOTOS=require('./public/dornbracht-prepared-photos');
const {readFrenchProduct,referencePhotos}=require('./dornbracht-variant-images');
const SNAPSHOT_FROM=Date.parse('2026-12-08T00:00:00Z');
const SNAPSHOT_UNTIL=Date.parse('2027-01-08T00:00:00Z');
// Checked on the exact French product page (Description, Détails and no
// « Accessoires nécessaires » group). Do not apply a base SKU's result to other finishes.
const RECENT_OFFICIAL_SNAPSHOTS=Object.freeze({
 '20713882-42':{
  ok:true,reference:'20713882-42',
  image:'https://media.cdn.dornbracht.com/v/F8NIc7st///fit-in:500x10000/quality:65/image.webp',
  manufacturerUrl:'https://www.dornbracht.com/fr-fr/produits/20713882-42/m%C3%A9langeur-lavabo-%C3%A0-3-trous-avec-garniture-d-%C3%A9coulement-bronze-bross%C3%A9-pvd-',
  title:"TARA Bronze brossé (PVD): Mélangeur lavabo à 3 trous avec garniture d'écoulement",
  source:'Dornbracht officiel · page de la référence',scope:'reference',accessories:[],
  verifiedAt:'2026-12-08'
 }
});
module.exports=function installDornbrachtMedia(app,{http=require('axios'),now=Date.now}={}){
 const cheerio=require('cheerio');
 const cache=new Map(),pending=new Map();
 const rawPages=new Map(),rawPending=new Map(),siblingPhotos=new Map();
 const safeSku=ref=>/^[0-9A-Z]{7,14}(?:-[0-9A-Z]{2,3})?$/i.test(String(ref||''));
 function safeImage(input){
  try{const u=new URL(String(input||'').trim());
   return u.protocol==='https:'&&u.hostname==='media.cdn.dornbracht.com'?u.href:'';
  }catch{return ''}
 }
 const normalize=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 const base='https://www.dornbracht.com';
 function validRefPage($,url,ref){
  const title=String($('meta[property="og:title"]').attr('content')||$('title').text()).trim();
  const body=$('body').text();
  const pageRef=normalize(body.match(/(?:Référence article|N° d'art\.|Art\.? No\.?)[\s:|]*([0-9\s-]{8,23})/i)?.[1]||'');
  let hrefMatch=false;
  try{
   const canonical=new URL(url);
   if(canonical.protocol!=='https:'||canonical.hostname!=='www.dornbracht.com'||!canonical.pathname.startsWith('/fr-fr/produits/'))return false;
   hrefMatch=canonical.pathname.split('/')[3]?.toUpperCase()===ref.toUpperCase();
  }catch{return false;}
  const ogRef=normalize(title);
  const textRef=normalize(body).includes(normalize(ref));
  return hrefMatch&&(pageRef===normalize(ref)||textRef||ogRef.includes(normalize(ref)))&&
    !/^(?:Dornbracht|Accueil|Home)\s*[\|\-]/i.test(title);
 }
 function accessoriesFromHtml($){
  const refs=new Map();
  const headings=$('h2,h3,h4,h5,[role="heading"]').toArray();
  for(const node of headings){
   if(!/accessoires nécessaires|accessoires requis|necessary accessories|required accessories/i.test($(node).text()))continue;
   let block=$(node).nextAll().first();
   // Dornbracht sections can nest their cards under a wrapper immediately following the heading.
   if(!block.length||!block.find('a[href*="/produits/"]').length){
    const parent=$(node).parent();
    const following=parent.next();
    block=following.find('a[href*="/produits/"]').length?following:parent;
   }
   const scope=block.clone();
   scope.find('h2,h3,h4,h5').each((_,el)=>{if(/informations techniques|technical information/i.test($(el).text()))$(el).nextAll().remove()});
   scope.find('a[href*="/produits/"]').each((_,a)=>{
    let u;try{u=new URL($(a).attr('href'),base)}catch{return}
    if(u.hostname!=='www.dornbracht.com'||!u.pathname.startsWith('/fr-fr/produits/'))return;
    const m=u.pathname.match(/\/produits\/([0-9A-Z-]{7,20})(?:\/|$)/i);
    if(!m||!safeSku(m[1]))return;
    const ref=m[1].toUpperCase();
    const label=String($(a).text()||$(a).parent().text()||'Accessoire nécessaire').replace(/\s+/g,' ').trim().slice(0,160);
    if(!refs.has(ref))refs.set(ref,{reference:ref,label,officialUrl:u.href});
   });
   if(refs.size)break;
  }
  return [...refs.values()];
 }
 // Nuxt SSR uses a flat array of JSON values and integer references. Read
 // only the exact French PDP record; no script execution or filename guessing.
 function technicalDocumentsFromPayload($,ref){
  const parsed=readFrenchProduct($,ref);
  if(!parsed)return null;
  const {details,read}=parsed;
  if(!Array.isArray(read(details.documents)))return null;
  const wanted={
   MasszeichnungJPGLink:['drawing','image','Schéma coté Dornbracht'],
   MontageanleitungLink:['installationGuide','pdf','Notice de montage officielle Dornbracht'],
   'FactSheetExtended.pdf':['technicalSheet','pdf','Fiche technique officielle Dornbracht'],
   'ZeichnungDWGLink':['cadDrawing','dwg','Dessin 2D DWG officiel Dornbracht']
  };
  const out={reference:ref};
  for(const slot of read(details.documents).slice(0,200)){
   const row=read(slot);
   if(!row)continue;
   const code=read(row.id),name=read(row.name),type=read(row.type),file=read(row.fileType);
   if(typeof name!=='string'||!name.startsWith(ref+' ')||typeof code!=='string')continue;
   const entry=Object.hasOwn(wanted,type)?wanted[type]:null;
   const cad=!entry&&/^2D\.dwg$/i.test(name.slice(ref.length+1))&&file==='dwg';
   const [key,kind,label]=entry||(cad?['cadDrawing','dwg','Dessin 2D DWG officiel Dornbracht']:[]);
   if(!key||out[key]||!(kind==='image'?file==='jpg'||file==='png':file===kind))continue;
   if(key==='technicalSheet'){
    if(!code.startsWith('REP!!FactSheetExtended.pdf!!Number='+ref+'!Country=FR!Language=fr!'))continue;
   }else if(!/^DOC-\d{1,9}$/.test(code))continue;
   const url='https://api-prod.dornbracht.com/v1/documents/download/fr/fr/'+encodeURIComponent(code)+'?name='+encodeURIComponent(name);
   out[key]={url,type:kind,label};
  }
  return Object.keys(out).length>1?out:null;
 }
 async function loadOfficial(ref){
  // Some official pages return 404 on the naked SKU route; use their
  // verified French product slug when present in the photo index.
  const requested=PREPARED_PHOTOS.get(ref)?.manufacturerUrl||base+'/fr-fr/produits/'+encodeURIComponent(ref);
  const response=await http.get(requested,{timeout:5000,signal:AbortSignal.timeout(5500),maxRedirects:3,maxContentLength:3*1024*1024,
   headers:{'User-Agent':'Mozilla/5.0 (compatible; HydropolisCatalog/1.0)','Accept-Language':'fr-FR,fr;q=0.9'}});
  const $=cheerio.load(String(response.data||''));
  const canonical=$('link[rel="canonical"]');
  const page=String(canonical.attr('href')||canonical.attr('content')||response.request?.res?.responseUrl||requested);
  if(!validRefPage($,page,ref))throw Error('La fiche ne confirme pas cette référence');
  // The hero alt identifies the chosen SKU; a generic first image can be
  // a swatch, chrome or the collection hero rather than this exact finish.
  const verifiedImages=$('img').toArray().filter(el=>normalize($(el).attr('alt')).endsWith(normalize(ref)));
  verifiedImages.sort((a,b)=>Number($(b).attr('fetchpriority')==='high')-Number($(a).attr('fetchpriority')==='high'));
  const relatedPhotos=referencePhotos($,ref);
  const image=verifiedImages.map(el=>safeImage($(el).attr('src')||$(el).attr('data-src'))).find(Boolean)||
   relatedPhotos.find(photo=>photo.reference===ref)?.image||'';
  for(const photo of relatedPhotos){
   siblingPhotos.set(photo.reference,{timestamp:now(),photo});
   if(siblingPhotos.size>1800)siblingPhotos.delete(siblingPhotos.keys().next().value);
  }
  const title=String($('meta[property="og:title"]').attr('content')||$('title').text()).trim();
  const accessories=accessoriesFromHtml($);
  const hasAccessoryHeading=$('h2,h3,h4,h5,[role="heading"]').toArray()
   .some(el=>/accessoires nécessaires|accessoires requis|necessary accessories|required accessories/i.test($(el).text()));
  // Some exact-SKU routes return a placeholder with blank product details,
  // no technical file and no media. It proves the reference, not a complete
  // accessory list. A photo itself still doesn't assert compatibility.
  const main=$('main').text().replace(/\s+/g,' ');
  const hasOwnDocument=$('main a[href*="api-prod.dornbracht.com"]').toArray()
   .some(el=>String($(el).attr('href')).includes(ref));
  const placeholder=!image&&!hasOwnDocument&&/S[ée]rie\s*:\s*Description\s*:/i.test(main);
  const accessoryListUnverified=placeholder||hasAccessoryHeading&&!accessories.length;
  return {ok:true,reference:ref,image,manufacturerUrl:page,title,source:'Dornbracht officiel · page de la référence',
   scope:'reference',accessories,accessoryListUnverified,documents:technicalDocumentsFromPayload($,ref),relatedPhotos};
 }
 async function rawPage(ref){
  const current=now();
  const snapshot=current>=SNAPSHOT_FROM&&current<SNAPSHOT_UNTIL&&Object.hasOwn(RECENT_OFFICIAL_SNAPSHOTS,ref)?RECENT_OFFICIAL_SNAPSHOTS[ref]:null;
  const prepared=current>=SNAPSHOT_FROM&&current<SNAPSHOT_UNTIL&&Object.hasOwn(CACHED_TARA,ref)?CACHED_TARA[ref]:null;
  if(prepared&&!prepared.photoOnly||snapshot)return prepared&&!prepared.photoOnly?prepared:snapshot;
  const prior=rawPages.get(ref);
  if(prior&&current-prior.timestamp<SIX_HOURS)return prior.data;
  if(rawPending.has(ref))return rawPending.get(ref);
  const task=loadOfficial(ref).then(data=>{
   rawPages.set(ref,{timestamp:now(),data});
   if(rawPages.size>450)rawPages.delete(rawPages.keys().next().value);
   return data;
  }).finally(()=>rawPending.delete(ref));
  rawPending.set(ref,task);
  return task;
 }
 async function lookupImage(ref,{documents=false}={}){
  // One upstream download per SKU across previews, details and accessory checks.
  // Never perform accessory verification for a gallery request.
  const current=now(),prepared=current>=SNAPSHOT_FROM&&current<SNAPSHOT_UNTIL&&Object.hasOwn(CACHED_TARA,ref)?CACHED_TARA[ref]:null;
  const indexed=PREPARED_PHOTOS.get(ref);
  if(documents){
   const data=await rawPage(ref);
   return {...data,image:prepared?.image||indexed?.image||data.image,accessories:[]};
  }
  if(prepared?.image)return {...prepared,accessories:[]};
  if(indexed)return indexed;
  const prior=siblingPhotos.get(ref);
  if(prior&&current-prior.timestamp<SIX_HOURS){
   const {image,title,manufacturerUrl}=prior.photo;
   return {ok:true,reference:ref,image,title,manufacturerUrl,source:'Dornbracht officiel · photo de la référence',scope:'reference',accessories:[],photoOnly:true};
  }
  return {...await rawPage(ref),accessories:[]};
 }
 async function verifyFrance(ref){
  try{await rawPage(ref);return true;}catch{return false;}
 }
 async function lookup(ref){
  const prior=cache.get(ref);
  if(prior&&now()-prior.timestamp<SIX_HOURS)return prior.result;
  if(pending.has(ref))return pending.get(ref);
  const task=(async()=>{
   const data=await rawPage(ref);
   if(data.accessoryListUnverified)throw Error('Liste des accessoires nécessaires non vérifiée');
   // Exact manufacturer list from the French product page. Never synthesize compatibility.
   const options=await Promise.all(data.accessories.slice(0,12).map(async item=>({
    ...item,francePageVerified:await verifyFrance(item.reference)
   })));
   const result={...data,accessories:options,accessorySource:'Fiche fabricant /fr-fr/ · Accessoires nécessaires'};
   // Failed accessory requests can be transient. Keep verified parts
   // available but let the user retry, instead of caching an outage for hours.
   if(options.every(o=>o.francePageVerified)){
    cache.set(ref,{timestamp:now(),result});
    if(cache.size>450)cache.delete(cache.keys().next().value);
   }
   return result;
  })().finally(()=>pending.delete(ref));
  pending.set(ref,task);
  return task;
 }
 function route(loader){
  return (req,res)=>{
   const ref=String(req.query.reference||'').trim().toUpperCase();
   if(!safeSku(ref))return res.status(400).json({ok:false,error:'Référence Dornbracht invalide'});
   loader(ref,{documents:req.query.includeDocuments==='1'}).then(data=>{
    res.set('Cache-Control',data.accessories.some(o=>o.francePageVerified!==true)?'no-store':'private,max-age=1800');res.json(data);
   }).catch(()=>res.set('Cache-Control','no-store').status(503).json({ok:false,reference:ref,image:'',accessories:[],error:'Fiche française de cette référence non vérifiée'}));
  };
 }
 // Miniature: one French manufacturer page, zero accessory-market validation calls.
 app.get('/api/dornbracht-product-media',route(lookupImage));
 // Configurator detail: validate only the chosen model's required French parts.
 app.get('/api/dornbracht-product-config',route(lookup));
 return {lookup,lookupImage,rawPage,safeSku,safeImage,accessoriesFromHtml,validRefPage,verifyFrance,technicalDocumentsFromPayload};
};
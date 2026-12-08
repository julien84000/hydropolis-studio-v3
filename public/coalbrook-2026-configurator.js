/* Coalbrook 2026 guided configuration over the existing EUR HT catalogue.
   Does not rewrite quotations or product prices. */
(function(){
'use strict';
const T=window.HydroCoalbrook2026;
if(!T)return;
const $=(q,r=document)=>r.querySelector(q);
const make=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
const fmt=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
const allowed=(str,list)=>list.includes(str)?str:(list[0]||'');
let dialog=null,selection=null,mediaToken=0;
// Coalbrook's own Maestro configurator pairs each data-sku with its product image:
// https://coalbrookuk.co.uk/shower/maestro/your-maestro
const maestroImages={
 "BA3061BB": "BA3061-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784017287&s=1b23bab470306492d27418bf6df2b5f8",
 "BA3061BN": "BA3061-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784017300&s=19ca30bd68fcd7cba82933735c130577",
 "BA3061CP": "BA3061-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784017311&s=275b9d7538f7d9443fa7bee2dcdd5e13",
 "BA3061GM": "BA3061-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784017330&s=24034b7497118b18520a8902e1fb383d",
 "BA3062BB": "BA3062-WITH-PLATE-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784017753&s=7ff0aab774a04ea288d2622a354d3b5f",
 "BA3062BN": "BA3062-WITH-PLATE-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784017767&s=a78d7014fff2d0846315f8f4a7c89a79",
 "BA3062CP": "BA3062-WITH-PLATE-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784017791&s=a7ba2dc27e7e99ced581690e8effea9c",
 "BA3062GM": "BA3062-WITH-PLATE-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784017811&s=d9a22ba66e9fe54a3263aa6d9dffeb72",
 "CO3065BB": "CO3065-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784281566&s=8405d4745b69849a50f409b7b056c700",
 "CO3065BN": "CO3065-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784281615&s=b9b798a6ba8fffebd36d2d2a88839cf6",
 "CO3065CP": "CO3065-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784281661&s=f6cf6a79dea5368b7982a45f2942cfe1",
 "CO3065GM": "CO3065-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784281689&s=39aa630d57de58579e536d35d48bfdba",
 "CO3071BB": "CO3071-BB-HAND_2026-03-23-131919_jmos.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774271959&s=09b71da66947190fc447b9464c6605bc",
 "CO3071BN": "CO3071-BN-HAND_2026-03-23-131923_skbs.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774271963&s=696cac904fa0348bd3a2d5b4170875f1",
 "CO3071CP": "CO3071-CP-HAND.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1787567112&s=b9533cfdca12d25d831fdc0f543bacc1",
 "CO3071GM": "CO3071-GM-HAND_2026-03-23-131856_gxzu.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774271936&s=d2b51db244083f830677f602016a3bc8",
 "CO3072BB": "CO3072-BB-HEAD_2026-03-23-132014_lwcy.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774272014&s=f132e5c75c5089622ad3c4bbcc925d62",
 "CO3072BN": "CO3072-BN-HEAD_2026-03-23-132019_ahoh.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774272019&s=7121140a733119d2ed73aedc8207228a",
 "CO3072CP": "CO3072-CP-HEAD_2026-03-23-131959_xqbv.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774272000&s=6ccb8aeecedad8d7612d4ee901077acd",
 "CO3072GM": "CO3072-GM-HEAD_2026-03-23-132005_ksfw.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774272005&s=ac122dec5ea21de5e885caf429349848",
 "CO3073BB": "CO3073-BB-BATH_2026-03-23-132104_vbxe.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774272064&s=85ca3358d4e2c97a1e11dfec4a401c52",
 "CO3073BN": "CO3073-BN_2026-03-23-132112_uagl.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774272072&s=c741b63df315b2a48cdc1a03107a00f4",
 "CO3073CP": "CO3073-CP-BATH_2026-03-23-132052_offy.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774272052&s=c4b01ac68a3b25c30e85d5858452d0aa",
 "CO3073GM": "CO3073-GM-BATH_2026-03-27-093043_hbfm.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1774603844&s=b58c2e7769b0a4764636b1f09b8414ae",
 "CO4018BB": "CO4018-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784282355&s=3c331ff6fb39ab5424484bdc51fac83e",
 "CO4018BN": "CO4018-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784282384&s=5bd22aaca233c19c4fea1bd7dd1d95f8",
 "CO4018CP": "CO4018-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784282414&s=6853be794f66ba20f07e6f331499e47b",
 "CO4018GM": "CO4018-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784282444&s=eacd4fa59f74e9761acaf3eac142b86c",
 "CO4031BB": "CO3065-CO4031-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1770824772&s=83b9d3784e792055815eec527c429314",
 "CO4031BN": "CO3065-CO4031-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1770824783&s=7fcd9b39b4732c0fe167afe76810cc60",
 "CO4031CP": "CO3065-CO4031-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1770824673&s=7fcf1b032f5b8a11baf31520b2f788ac",
 "CO4031GM": "CO3065-CO4031-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1770824764&s=e41049f7307ef7d6ea565ace67540c0e",
 "CO4032BB": "CO3065-CO4032-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1770824462&s=62c84a1a59e4f6f004b970a0005e8df6",
 "CO4032BN": "CO3065-CO4032-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1770824473&s=00984cf60ed78a365dd2b04c3aa82067",
 "CO4032CP": "CO3065-CO4032-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1770824353&s=4e81ed39458ba162e4c08d8894fa77ac",
 "CO4032GM": "CO3065-CO4032-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1770824442&s=a2de3f3a03372318b2d38f34df3c4f50",
 "DC3061BB": "DC3061-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783939125&s=e50908d4e34689b94562f4a7704a9c4b",
 "DC3061BN": "DC3061-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783939143&s=5dddc5df2be71d4307608c04cd8bc775",
 "DC3061CP": "DC3061-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783939159&s=7ba8dd3ab42c83aea2177fc9e7b22230",
 "DC3061GM": "DC3061-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784015921&s=d70cd247d413917564d885180a9b5d01",
 "DC3062BB": "DC3062-WITH-PLATE-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784016135&s=d7b1c6b13ffcffddfb271015e4d3f255",
 "DC3062BN": "DC3062-WITH-PLATE-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784016174&s=7b0069825b158dd0bb0d6108a0d6dbce",
 "DC3062CP": "DC3062-WITH-PLATE-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784016218&s=ab20586744942ddddc4d7cf9d4135692",
 "DC3062GM": "DC3062-WITH-PLATE-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784016231&s=7e9f5fc55d568fe663c098f1f883f34c",
 "DO3061BB": "DO3061-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783932009&s=3d6982208c9cd3c86172b184a96dfabf",
 "DO3061BN": "DO3061-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783932034&s=fece0594c2b87987be064e85922d477a",
 "DO3061CP": "DO3061-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783932047&s=8886dd8fa2137b9d2d4c5c87a7a21dc7",
 "DO3061GM": "DO3061-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783932060&s=bbab248ad89b93c0c4fbbfe134720176",
 "DO3062BB": "DO3062-WITH-PLATE-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783932641&s=ba8cc0b1a785e2cfe6dcbc95e9c1571c",
 "DO3062BN": "DO3062-WITH-PLATE-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783932663&s=7cf2604a25adb3e9a3ed68501873f32a",
 "DO3062CP": "DO3062-WITH-PLATE-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783932702&s=2806a702089a7b905aaee9a1143dedc7",
 "DO3062GM": "DO3062-WITH-PLATE-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1783932717&s=03beef80a4f5c966e7043830afad35cf",
 "ZU3062BB": "ZU3062-WITH-PLATE-BB.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784019876&s=f78a40e86579804dd210d1d310ededc6",
 "ZU3062BN": "ZU3062-WITH-PLATE-BN.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784019888&s=fba752abe3dc32dca1e68cef121f47cd",
 "ZU3062CP": "ZU3062-WITH-PLATE-CP.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784019903&s=54192d00475d19a9257bdbc6055db418",
 "ZU3062GM": "ZU3062-WITH-PLATE-GM.png?auto=format&fit=crop&crop=focalpoint&q=95&ar=1%3A1&w=450&h=450&fp-x=0.5&fp-y=0.5&dm=1784019917&s=4f76848e3392de5e875d42f80ee99f5f"
};
function maestroOfficialMedia(p){
 const file=maestroImages[p.reference];
 return file?{src:'https://coalbrook-bathrooms.transforms.svdcdn.com/production/images/products/'+file,
   label:'Photo officielle Coalbrook · finition exacte',exact:true}:null;
}
// The catalogue index is generated from official product variants (SKU and
// gallery ID), not from filename guesses. Load it only when Coalbrook opens.
const catalogPhotoVersion=new URL(document.currentScript?.src||location.href).search;
let furnitureCombinationsPromise;
function loadFurnitureCombinations(){
 if(!furnitureCombinationsPromise)furnitureCombinationsPromise=fetch('/coalbrook-furniture-combinations.json'+catalogPhotoVersion)
  .then(r=>r.ok?r.json():null).catch(()=>null);
 return furnitureCombinationsPromise;
}
function furnitureCombinationMedia(p,top,data){
 const selections=data?.mappings?.[p.reference];
 if(!selections||!Object.hasOwn(selections,top.reference))return null;
 const shownTop=selections[top.reference],key=p.reference+'-WITH-'+shownTop,src=data.images?.[key];
 try{
  const uri=new URL(src);
  if(uri.protocol!=='https:'||uri.hostname!=='coalbrook-bathrooms.transforms.svdcdn.com'||
     !uri.pathname.startsWith('/production/images/')||
     !decodeURIComponent(uri.pathname.split('/').pop()).toUpperCase().startsWith(key.toUpperCase()))return null;
  return {src:uri.href,exact:shownTop===top.reference,label:'Visuel officiel Coalbrook · meuble + plan'+
   (shownTop===top.reference?'':' · perçage illustratif')};
 }catch(_){return null}
}
let catalogPhotosPromise;
function loadCataloguePhotos(){
 if(!catalogPhotosPromise)catalogPhotosPromise=fetch('/coalbrook-catalogue-images.json'+catalogPhotoVersion)
  .then(r=>r.ok?r.json():Promise.reject(new Error('Photos Coalbrook HTTP '+r.status)))
  .then(data=>({images:data.images||{},handleSwatches:data.handleSwatches||{}}))
  .catch(()=>{catalogPhotosPromise=null;return {images:{},handleSwatches:{}}});
 return catalogPhotosPromise;
}
function officialCatalogueMedia(p,index){
 const entry=Object.hasOwn(index.images,p.reference)?index.images[p.reference]:null;
 if(!entry)return null;
 try{
  const src=new URL(entry.src),page=new URL(entry.page);
  if(src.protocol!=='https:'||src.hostname!=='coalbrook-bathrooms.transforms.svdcdn.com'||!src.pathname.startsWith('/production/images/')||
     page.protocol!=='https:'||page.hostname!=='coalbrookuk.co.uk'||!['exact','model-only'].includes(entry.match))return null;
  const exact=entry.match==='exact';
  const notice=T.classification(p)[0]==='Mobilier'?' · vasque illustrée non comprise':'';
  return {src:src.href,page:page.href,exact,label:
   (exact?'Photo officielle Coalbrook · finition exacte':'Visuel officiel du modèle · configuration ou finition à vérifier')+notice};
 }catch(_){return null}
}
function pdfPhoto(p){return Promise.resolve(window.HydroCoalbrookPdfPhotos?.get?.(p.reference)).catch(()=>null)}
function photoFromPdf(photo,exact=photo?.finishMatch==='exact'){
 const source='Photo du tarif Coalbrook 2026'+(photo?.page?' · p. '+photo.page:'');
 return photo?.src?{src:photo.src,exact,label:source+
  (exact?' · finition exacte':' · modèle illustré, configuration ou finition à vérifier')}:null;
}
const isExact=entry=>Boolean(entry?.exact||entry?.record?.finishMatch==='exact');
const imageQueue=[];
let activeLookups=0;
function queuedLookup(p,isCurrent){
 return new Promise(resolve=>{
  imageQueue.push({p,isCurrent,resolve});drainLookups();
 });
}
function drainLookups(){
 while(activeLookups<3&&imageQueue.length){
  const task=imageQueue.shift();
  if(!task.isCurrent()){task.resolve(null);continue;}
  activeLookups++;
  lookupManufacturer(task.p,true).then(task.resolve).finally(()=>{activeLookups--;drainLookups()});
 }
}
async function lookupManufacturer(p,imageOnly){
 if(typeof fetchManufacturerImage!=='function')return null;
 try{
  const result=await fetchManufacturerImage(p,false,{imageOnly});
  if(!result?.src)return null;
  // A suffix alone (BB, BN, CP or GM) does not identify a Maestro model.
  if(isMaestro(p)){
   if(!matchesModelUrl(p,result.remoteUrl||result.src))return null;
  }
  const exact=result.finishMatch==='exact';
  return {src:result.src,exact,label:exact?'Photo fabricant · finition exacte':'Visuel fabricant · finition à vérifier'};
 }catch(_){return null}
}
// Never erase a usable image before its higher-quality replacement has loaded.
function imagePresenter(frame,{alt,pending,unavailable,isCurrent,onLabel}){
 let shown=0;const attempted=new Map();
 frame.replaceChildren(make('span','coalbrook-media-pending',pending));
 async function offer(media,rank){
  if(!media?.src||!isCurrent()||rank<=shown)return false;
  let attempt=attempted.get(media.src);
  if(!attempt){
   const image=make('img');image.alt=alt;image.decoding='async';
   attempt=new Promise(resolve=>{
    image.onload=()=>resolve(image);image.onerror=()=>resolve(null);
    image.src=media.src;
    if(!shown&&!frame.querySelector('img'))frame.replaceChildren(image);
   });
   attempted.set(media.src,attempt);
  }
  const image=await attempt;
  if(!image||!isCurrent()||rank<=shown)return false;
  shown=rank;frame.replaceChildren(image);onLabel?.(media.label);return true;
 }
 function end(){
  if(!isCurrent()||shown)return;
  frame.replaceChildren(make('span','coalbrook-media-empty',unavailable));onLabel?.('');
 }
 return {offer,end,hasImage:()=>shown>0};
}
// Preserve manufacturer photos already recovered by the V11 resolver/cache.
// An old generic image must never be described as an exact finish.
function coalbrookPreviousMedia(p){
 if(typeof cachedManufacturerImage!=='function')return null;
 try{return cachedManufacturerImage(p)||null}catch(_){return null}
}
let coalbrookDocumentsPromise,coalbrookDocumentIndex={};
function loadCoalbrookDocuments(){
 if(!coalbrookDocumentsPromise){
  const suffix=typeof HYDROPOLIS_VERSION==='string'?'?v='+encodeURIComponent(HYDROPOLIS_VERSION):'';
  coalbrookDocumentsPromise=fetch('/coalbrook-official-assets-2026.json'+suffix).then(r=>{
   if(!r.ok)throw Error('Documents Coalbrook indisponibles');
   return r.json();
  }).then(data=>(coalbrookDocumentIndex=data.documents||{})).catch(()=>{coalbrookDocumentsPromise=null;return {};});
 }
 return coalbrookDocumentsPromise;
}
function coalbrookDocumentFields(p){
 const base=T.base(p),entry=coalbrookDocumentIndex[p.reference]||coalbrookDocumentIndex[base]||{};
 const previous=coalbrookPreviousMedia(p);
 const sheet=safeUrl(p.technicalSheetUrl||entry.technicalSheetUrl||previous?.technicalSheetUrl);
 const notice=safeUrl(p.installationGuideUrl||entry.installationGuideUrl||previous?.installationGuideUrl);
 return {...(sheet?{technicalSheetUrl:sheet,technicalSheetType:'pdf',technicalScope:entry.technicalSheetUrl===sheet?(coalbrookDocumentIndex[p.reference]?'exact':'collection'):p.technicalScope}:{}),
   ...(notice?{installationGuideUrl:notice,installationScope:entry.installationGuideUrl===notice?(coalbrookDocumentIndex[p.reference]?'exact':'collection'):p.installationScope}:{}),
   coalbrookSpecificationPages:T.detail(p).specificationPages};
}
function coalbrookPreferredMedia(p){
 const furniture=window.HydroCoalbrookFurnitureMedia?.getSync(p?.reference);
 if(furniture?.src)return {src:furniture.src,
   label:'Photo officielle Coalbrook · meuble '+furniture.finish+(furniture.illustratedWith?' · vasque illustrée '+furniture.illustratedWith:'')+' (non comprise dans le prix du meuble)',
   record:{finishMatch:'exact'}};
 const stored=coalbrookPreviousMedia(p);
 const previous=isMaestro(p)&&!matchesModelUrl(p,stored?.remoteUrl||stored?.src)?null:stored;
 if(previous?.src&&previous.finishMatch==='exact')
   return {src:previous.src,label:'Photo Coalbrook déjà enregistrée · finition exacte',record:previous};
 if(p?.image&&/^(https?:|\/)/i.test(p.image))
   return {src:p.image,exact:p.imageFinishMatch==='exact',label:p.imageFinishMatch==='exact'?
    'Photo officielle · finition exacte '+T.finish(p):'Photo fabricant · finition à vérifier',record:previous};
 if(previous?.src)
   return {src:previous.src,label:'Photo enregistrée · finition à vérifier',record:previous};
 return {src:'',label:'Photo à rechercher',record:previous};
}
function chooseText(select,items,preserve=true){
 const value=preserve?select.value:'';
 select.replaceChildren();
 for(const item of items){const opt=make('option');opt.value=item;opt.textContent=item;select.append(opt)}
 select.value=allowed(value,items);
}
function safeUrl(value){return /^https:\/\//i.test(value||'')?value:''}
function variants(rows,base){return rows.filter(r=>T.base(r)===base).sort((a,b)=>
 Number(!!T.mixedFinish(a))-Number(!!T.mixedFinish(b))||String(a.reference).localeCompare(String(b.reference)));}

// Mandatory Maestro rough-ins: verified on Coalbrook August 2026 PDF pages 174–186.
function mandatoryRoughReference(p){
 const code=T.base(p).toUpperCase();
 if(/^(?:DO|DC|BA|ZU)30(?:5[0-4]|6[12])$/.test(code))return 'CO'+code.slice(-4);
 if(code==='CO3065')return 'CO3064';
 return String(p?.internalReference||'');
}
function isMaestro(p){return T.classification(p)[1]==='Maestro'||/maestro/i.test(String(p?.designation||''))}
function matchesModelUrl(p,url){
 const model=T.base(p).replace(/[^a-z0-9]/gi,'').toUpperCase();
 return !!model&&String(url||'').replace(/[^a-z0-9]/gi,'').toUpperCase().includes(model);
}
function roughFor(p,products){const ref=mandatoryRoughReference(p);return {ref,product:ref?products.find(row=>row.reference===ref)||null:null}}
function groupModels(rows){
 const used=new Map();
 for(const row of rows){
  const base=T.base(row);if(!used.has(base)||(T.mixedFinish(used.get(base))&&!T.mixedFinish(row)))used.set(base,row);
 }
 return [...used.values()].sort((a,b)=>String(a.designation||'').localeCompare(String(b.designation||''),'fr'));
}
function show(rows,roomId,onAdd,initial){
 const products=(rows||[]).filter(p=>p.manufacturer==='Coalbrook'&&Number.isFinite(Number(p.price)));
 if(!products.length){alert('Catalogue Coalbrook non chargé. Ouvrez à nouveau le configurateur après le chargement du catalogue.');return}
 dialog?.querySelector('.coalbrook-close')?.click();
 const overlay=make('div','coalbrook-modal-overlay');overlay.id='coalbrookConfig';
 const body=make('section','coalbrook-modal');body.setAttribute('role','dialog');body.setAttribute('aria-modal','true');body.setAttribute('aria-labelledby','coalbrook-modal-title');
 overlay.append(body);
 const header=make('header','coalbrook-modal-head');
 const heading=make('div');
 heading.append(make('span','coalbrook-eyebrow','COALBROOK · EUR HT · TARIF AOÛT 2026'),make('h2','', 'Configurateur Coalbrook'),make('p','','Collections officielles, références exactes et corps d’encastrement associés.'));
 const closeDialog=()=>{
  galleryObserver?.disconnect();overlay.remove();
  document.removeEventListener('keydown',escape);if(dialog===overlay)dialog=null;
 };
 const escape=e=>{if(e.key==='Escape'&&dialog===overlay)closeDialog()};
 const close=make('button','coalbrook-close','×');close.type='button';close.setAttribute('aria-label','Fermer le configurateur');close.addEventListener('click',closeDialog);
 const importPhotos=make('span','coalbrook-import-photos','Photographies du tarif · chargement automatique');
 importPhotos.title='Photos déjà intégrées à Hydropolis, aucune importation manuelle nécessaire';
 window.HydroCoalbrookPdfPhotos?.ensureBundled().then(count=>{
  if(document.contains(importPhotos))importPhotos.textContent=count===785?
   'Photographies du tarif intégrées':'Photos PDF temporairement indisponibles';
 }).catch(()=>{});
 header.append(heading,importPhotos,close);body.append(header);
 const grid=make('div','coalbrook-modal-grid'),filters=make('div','coalbrook-fields'),view=make('div','coalbrook-product-card');
 body.append(grid);grid.append(filters,view);
 const selects={};
 const fields=[['family','01 · Catégorie'],['range','02 · Collection'],['sub','03 · Sous-catégorie'],['model','04 · Article'],['finish','05 · Finition']];
 for(const [key,label] of fields){
  const row=make('label','coalbrook-field');row.append(make('span','',label));
  const select=make('select');select.setAttribute('aria-label',label);row.append(select);filters.append(row);selects[key]=select;
 }
 let galleryObserver,refreshGallery=false;
 let lastFurnitureWidth='',chosenTopType='',chosenTapHoles=0,chosenTop=null,chosenLighting=null,lightingOn=false,addingTop=false;
 function furnitureSwatchImg(url,label){
  try{
   const u=new URL(url);
   if(u.protocol!=='https:'||u.hostname!=='coalbrook-bathrooms.transforms.svdcdn.com'||!u.pathname.startsWith('/production/images/'))return null;
   const img=make('img');img.src=u.href;img.alt=label||'';img.loading='lazy';
   img.addEventListener('error',()=>img.remove(),{once:true});
   return img;
  }catch(_){return null}
 }
 function furnitureSection(box,label,cls){
  const block=make('div',cls),h=make('strong','coalbrook-furniture-step',label);
  block.append(h);box.append(block);return block;
 }
 function activateFurnitureControl(control,attr,value,onChange){
  control.addEventListener('click',()=>{
   onChange();display();
   [...view.querySelectorAll('button['+attr+']')].find(x=>x.getAttribute(attr)===value)?.focus({preventScroll:true});
  });
 }
 function renderFurnitureTop(info,p,d){
  selects.finish.parentElement.hidden=!!info;
  add.textContent='Ajouter au projet';
  note.textContent=defaultNote;note.classList.remove('coalbrook-footer-total');
  if(!info){lastFurnitureWidth='';chosenTopType='';chosenTapHoles=0;chosenTop=null;chosenLighting=null;lightingOn=false;return}
  const modelCode=T.base(p);
  if(lastFurnitureWidth!==modelCode){
   lastFurnitureWidth=modelCode;chosenTopType=info.required?'':info.groups[0]?.id||'';chosenTapHoles=0;lightingOn=false;
  }
  const group=info.groups.find(g=>g.id===chosenTopType);
  chosenTop=group?.variants.find(v=>v.holes===chosenTapHoles)||group?.variants[0]||null;
  chosenLighting=lightingOn?info.lighting:null;
  if(chosenTop)chosenTapHoles=chosenTop.holes;
  if(info.required&&!chosenTop)add.disabled=true;
  if(chosenTop||chosenLighting)add.textContent='Ajouter l’ensemble au projet';
  const box=make('section','coalbrook-top-choice');
  box.setAttribute('aria-label','Composition du meuble');
  const index=loadFurnitureCombinations();
  const finish=furnitureSection(box,'Finition du meuble','coalbrook-finish-step');
  const swatches=make('div','coalbrook-furniture-swatches');
  swatches.setAttribute('role','group');swatches.setAttribute('aria-label','Finitions du meuble');
  for(const row of variants(products,modelCode)){
   const button=make('button','coalbrook-swatch');
   button.type='button';button.dataset.furnitureFinish=row.reference;button.setAttribute('aria-pressed',String(row.reference===p.reference));
   button.title=T.finish(row)+' · '+row.reference;button.setAttribute('aria-label',button.title);
   button.append(make('span','coalbrook-swatch-dot',T.finish(row).slice(0,2)));
   index.then(d=>{const img=furnitureSwatchImg(d?.finishSwatches?.[row.reference]);if(img)button.firstChild.replaceChildren(img)});
   activateFurnitureControl(button,'data-furniture-finish',row.reference,()=>{selects.finish.value=row.reference;selection=row});
   swatches.append(button);
  }
  finish.append(swatches,make('p','',T.finish(p)));
  const plan=furnitureSection(box,'Plan ou vasque · '+info.width+' mm','coalbrook-plan-step');
  const tiles=make('div','coalbrook-plan-tiles');
  tiles.setAttribute('role','group');tiles.setAttribute('aria-label','Plans et vasques compatibles');
  for(const g of info.groups){
   const b=make('button','coalbrook-plan-tile');b.type='button';b.dataset.topId=g.id;
   b.setAttribute('aria-pressed',String(group?.id===g.id));b.setAttribute('aria-label',g.label);
   const preview=make('span','coalbrook-plan-thumb');
   b.append(preview,make('span','',g.label));
   index.then(d=>{
    const ref=g.variants[0].top.reference,id=d?.topThumbnails?.[p.reference]?.[ref];
    const img=furnitureSwatchImg(d?.thumbnails?.[id]);
    if(img)preview.append(img);else preview.hidden=true;
   });
   activateFurnitureControl(b,'data-top-id',g.id,()=>{chosenTopType=g.id});
   tiles.append(b);
  }
  plan.append(tiles);
  if(!info.required){
   const b=make('button','coalbrook-unit-only','Meuble seul, sans plan');
   b.type='button';b.dataset.topId='';b.setAttribute('aria-pressed',String(!group));
   activateFurnitureControl(b,'data-top-id','',()=>{chosenTopType=''});plan.append(b);
  }
  function field(label,options,value,onChange){
   const el=make('label','coalbrook-field'),select=make('select');
   select.setAttribute('aria-label',label);
   for(const [code,label] of options){const opt=make('option','',label);opt.value=code;select.append(opt)}
   select.value=value;
   select.addEventListener('change',()=>{
    onChange(select.value);display();
    [...view.querySelectorAll('select')].find(x=>x.getAttribute('aria-label')===label)?.focus({preventScroll:true});
   });
   el.append(make('span','',label),select);box.append(el);
  }
  const holeTitle=n=>n===0?'Sans perçage robinetterie':n===1?'1 trou pour robinetterie':'3 trous pour robinetterie';
  if(chosenTop&&group.variants.length>1)field('Perçage robinetterie',group.variants.map(x=>[String(x.holes),holeTitle(x.holes)]),
    String(chosenTop.holes),value=>{chosenTapHoles=Number(value)});
  if(!info.groups.length)box.append(make('p','','Aucun plan compatible et tarifé n’est chargé.'));
  else if(info.required&&!chosenTop)box.append(make('p','','Le Farnolls extra-profond nécessite un plan et sa ou ses vasques sous-plan.'));
  if(info.lighting)field('Éclairage des tiroirs',[['','Sans éclairage'],[info.lighting.reference,
   'Kit LED · '+info.lighting.reference+' · '+fmt(info.lighting.price)+' HT']],chosenLighting?.reference||'',value=>{lightingOn=!!value});
  if(info.lightingConflict)box.append(make('p','','Éclairage 600 mm extra-profond : la référence diffère entre le site et le tarif Coalbrook, à confirmer.'));
  const status=furnitureSection(box,'Références et prix HT','coalbrook-top-lines');
  status.setAttribute('aria-live','polite');
  const line=(ref,name,price)=>{
   const row=make('div','coalbrook-price-line');
   row.append(make('strong','',ref),make('span','',name),make('span','',fmt(price)));status.append(row);
  };
  line(p.reference,'Meuble',p.price);
  if(chosenTop){
   line(chosenTop.top.reference,group.label+(group.variants.length===1?' · '+holeTitle(chosenTop.holes):''),chosenTop.top.price);
   if(chosenTop.basin)line(chosenTop.basin.reference,chosenTop.basinQty+' × vasque sous-plan',chosenTop.basinQty*chosenTop.basin.price);
  }
  if(chosenLighting)line(chosenLighting.reference,'Kit LED tiroirs',chosenLighting.price);
  const total=(Math.round((chosenTop?.totalHT||p.price)*100)+Math.round((chosenLighting?.price||0)*100))/100;
  const totalLabel=(chosenTop||chosenLighting?'Ensemble : ':'Meuble seul : ')+fmt(total)+' HT';
  status.append(make('b','coalbrook-composition-total',totalLabel));
  note.textContent=totalLabel+' · hors remise';note.classList.add('coalbrook-footer-total');
  d.append(box);
 }
 const cataloguePhotos=loadCataloguePhotos();
 const gallery=make('div','coalbrook-model-gallery');
 gallery.setAttribute('aria-label','Explorer les modèles Coalbrook');
 filters.append(gallery);
 const foot=make('footer','coalbrook-modal-foot');
 const defaultNote='Prix exprimés HT. Remise Coalbrook existante conservée dans le calcul du projet.';
 const note=make('span','coalbrook-footer-note',defaultNote);
 note.setAttribute('aria-live','polite');
 const add=make('button','coalbrook-add','Ajouter au projet');add.type='button';foot.append(note,add);body.append(foot);
 const rowsByHierarchy=(family,range,sub)=>products.filter(p=>{
  const path=T.classification(p);
  return (!family||path[0]===family)&&(!range||path[1]===range)&&(!sub||path[2]===sub);
 });
 function setupDown(from){
  const {family,range,sub,model,finish}=selects;
  if(from<=0)chooseText(family,Object.keys(T.menus),true);
  const fam=family.value,available=rowsByHierarchy(fam);
  const ranges=[...new Set(available.map(p=>T.classification(p)[1]))];
  const official=Object.keys(T.menus[fam]||{}),ordered=[...official.filter(x=>ranges.includes(x)),...ranges.filter(x=>!official.includes(x)).sort()];
  if(from<=1)chooseText(range,ordered,true);
  const byRange=rowsByHierarchy(fam,range.value);
  const subs=[...new Set(byRange.map(p=>T.classification(p)[2]))];
  const order=T.menus[fam]?.[range.value]||[];
  const sorted=[...order.filter(x=>subs.includes(x)),...subs.filter(x=>!order.includes(x)).sort()];
  if(from<=2)chooseText(sub,sorted,true);
  const models=groupModels(rowsByHierarchy(fam,range.value,sub.value));
  if(from<=3){
   const last=model.value;
   model.replaceChildren();
   for(const item of models){const opt=make('option');opt.value=T.base(item);opt.textContent=(item.designation||'Article')+' · '+T.base(item);model.append(opt)}
   if(last&&models.some(p=>T.base(p)===last))model.value=last;
  }
  const galleryGroup=[fam,range.value,sub.value].join('\u0000');
  if(gallery.dataset.group!==galleryGroup||refreshGallery){
   const prevScroll=gallery.dataset.group===galleryGroup?gallery.scrollTop:0;
   refreshGallery=false;gallery.dataset.group=galleryGroup;
   galleryObserver?.disconnect();
   gallery.replaceChildren();
   const lazy=new WeakMap();
   galleryObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
     galleryObserver?.unobserve(entry.target);lazy.get(entry.target)?.();
    }
   },{root:gallery,rootMargin:'100px'}):null;
   for(const item of models){
    const base=T.base(item),previews=variants(products,base);
    const card=make('button','coalbrook-model-tile');card.type='button';
    card.dataset.model=base;card.setAttribute('aria-label',(item.designation||base)+' · '+base);
    const frame=make('span','coalbrook-model-tile-photo');
    frame.append(make('span','','Visuel à charger'));
    const label=make('small','coalbrook-model-photo-status','');
    const isCurrent=()=>card.isConnected;
    card.append(frame,make('b','',base),make('small','',item.designation||'Modèle Coalbrook'),label);
    card.addEventListener('click',()=>{model.value=base;setupDown(4)});
    gallery.append(card);
    const hydrate=async()=>{
     if(!isCurrent())return;
     const photos=imagePresenter(frame,{alt:(item.designation||base)+' · aperçu du modèle',
      pending:'Chargement du visuel…',unavailable:'Aucun visuel vérifié',isCurrent,onLabel:value=>label.textContent=value});
     const index=await cataloguePhotos;
     const direct=previews.flatMap(p=>[officialCatalogueMedia(p,index),coalbrookPreferredMedia(p),maestroOfficialMedia(p)]).filter(x=>x?.src);
     const exact=direct.filter(isExact);
     for(const m of exact)if(await photos.offer(m,50))return;
     const pdfs=(await Promise.all(previews.map(pdfPhoto))).filter(x=>x?.src)
       .sort((a,b)=>Number(b.finishMatch==='exact')-Number(a.finishMatch==='exact'));
     for(const photo of pdfs)if(await photos.offer(photoFromPdf(photo),40))return;
     for(const m of direct.filter(m=>!isExact(m)))if(await photos.offer(m,30))return;
     const found=await queuedLookup(previews[0],isCurrent);
     if(!await photos.offer(found,20))photos.end();
    };
    if(galleryObserver){lazy.set(card,hydrate);galleryObserver.observe(card)}
    else hydrate();
   }
   gallery.scrollTop=prevScroll;
  }
  for(const card of gallery.children)card.setAttribute('aria-pressed',String(card.dataset.model===model.value));
  const variantsForModel=variants(products,model.value);
  const chosenFinish=finish.value;
  finish.replaceChildren();
  for(const item of variantsForModel){
   const opt=make('option');opt.value=item.reference;opt.textContent=T.finish(item)+' · '+item.reference;finish.append(opt);
  }
  if(chosenFinish&&variantsForModel.some(p=>p.reference===chosenFinish))finish.value=chosenFinish;
  selection=variantsForModel.find(p=>p.reference===finish.value)||variantsForModel[0]||null;
  display();
 }
 function display(){
  view.replaceChildren();
  const p=selection,info=p&&T.detail(p),required=p?roughFor(p,products):{ref:'',product:null},rough=required.product;
  const furnitureTop=p?T.furnitureTops(p,products):null;
  view.classList.toggle('coalbrook-furniture-card',!!furnitureTop);
  body.classList.toggle('coalbrook-furniture-modal',!!furnitureTop);
  add.disabled=addingTop||!p||!!required.ref&&!rough;
  if(!p){renderFurnitureTop(null,null,view);view.append(make('p','','Aucun article disponible pour ces filtres.'));return}
  const preview=make('div','coalbrook-product-media');
  const mixed=T.mixedFinish(p),bodyProduct=mixed?products.find(q=>q.reference===mixed.bodyReference):null;
  const media=coalbrookPreferredMedia(p),official=maestroOfficialMedia(p),request=++mediaToken;
  const preferPdf=isMaestro(p)||(T.classification(p)[0]==='Mobilier'&&!window.HydroCoalbrookFurnitureMedia?.getSync(p.reference));
  const isCurrent=()=>request===mediaToken&&selection?.reference===p.reference&&preview.isConnected;
  const frame=make('div','coalbrook-preview-frame'),source=make('small','coalbrook-media-source','');
  preview.append(frame,source);view.append(preview);
  const photos=imagePresenter(frame,{alt:(p.designation||'Coalbrook')+' · '+T.finish(p),
   pending:'Recherche du visuel Coalbrook…',unavailable:'Aucun visuel vérifié pour cette référence.',
   isCurrent,onLabel:label=>source.textContent=label});
  const baseRank=isExact(media)?65:15;
  const direct=photos.offer(media,baseRank);
  const indexed=photos.offer(official,60);
  const fromCatalogue=cataloguePhotos.then(index=>officialCatalogueMedia(p,index));
  const verifiedCatalogue=fromCatalogue.then(m=>photos.offer(m,m?.exact?68:22));
  let combinationPhoto;
  async function completeMedia(){
   if(combinationPhoto&&await combinationPhoto)return;
   const photo=mixed?null:(!preferPdf&&isExact(media)&&await direct)?null:await pdfPhoto(p);
   const fromPdf=photoFromPdf(photo);
   const pdfLoaded=fromPdf&&await photos.offer(fromPdf,fromPdf.exact?(preferPdf?80:60):25);
   const [localOk,maestroOk,catalogueOk,catalogue]=await Promise.all([direct,indexed,verifiedCatalogue,fromCatalogue]);
   const hasExactLocal=(isExact(media)&&localOk)||(isExact(official)&&maestroOk)||
    (isExact(catalogue)&&catalogueOk)||(fromPdf?.exact&&pdfLoaded);
   if(!isCurrent())return;
   if(catalogue?.page&&officialLink)officialLink.href=catalogue.page;
   if(mixed){
    const index=await cataloguePhotos;
    if(!isCurrent())return;
    if(!hasExactLocal&&bodyProduct){
     const label='Corps '+mixed.bodyLabel.toLocaleLowerCase('fr-FR')+' · photo de la version standard, poignée '+mixed.handleLabel.toLocaleLowerCase('fr-FR')+' non illustrée';
     const candidates=[officialCatalogueMedia(bodyProduct,index),coalbrookPreferredMedia(bodyProduct)];
     let shown=false;
     for(const candidate of candidates)if(candidate?.src&&isExact(candidate)&&
      await photos.offer({...candidate,label},45)){shown=true;break;}
     if(!shown){
      const bodyPdf=photoFromPdf(await pdfPhoto(bodyProduct));
      if(bodyPdf?.exact)await photos.offer({...bodyPdf,label},45);
     }
    }
    const swatch=index.handleSwatches[mixed.handle];
    if(isCurrent()&&swatch){
     try{
      const u=new URL(swatch);
      if(u.protocol==='https:'&&u.hostname==='coalbrook-bathrooms.transforms.svdcdn.com'){
       const img=make('img');img.src=u.href;img.alt='Échantillon officiel';img.width=26;img.height=26;
       img.addEventListener('error',()=>img.remove(),{once:true});handleNote.prepend(img);
      }
     }catch(_){}
    }
    photos.end();return;
   }
   if(hasExactLocal)return;
   if(!photos.hasImage()){
    // Another finish of this exact model is safer than a photograph of a neighbouring SKU.
    const alternatives=variants(products,T.base(p)).filter(q=>q.reference!==p.reference);
    for(const alt of alternatives){
     if(!isCurrent())return;
     const label='Même modèle · '+T.finish(alt)+' (autre finition)';
     const known=[officialCatalogueMedia(alt,await cataloguePhotos),maestroOfficialMedia(alt),coalbrookPreferredMedia(alt)].filter(m=>m?.src);
     let loaded=false;
     for(const candidate of known)if(await photos.offer({...candidate,label},20)){loaded=true;break;}
     const brochure=loaded?null:photoFromPdf(await pdfPhoto(alt),false);
     if(loaded||brochure&&await photos.offer({...brochure,label},20))break;
    }
   }
   if(!isCurrent())return;
   const better=await lookupManufacturer(p,false);
   await photos.offer(better,better?.exact?70:18);
   photos.end();
  }
  const d=make('div','coalbrook-product-description');
  d.append(make('span','coalbrook-breadcrumb',info.hierarchy.join('  /  ')),make('h3','',p.designation||p.originalDescription||p.reference),
    make('div','coalbrook-reference',p.reference),make('div','coalbrook-amount',fmt(Number(p.price))+' HT'+(furnitureTop?' · meuble seul':'')));
  renderFurnitureTop(furnitureTop,p,d);
  if(chosenTop){
   const selectedPlan=chosenTop.top;
   combinationPhoto=loadFurnitureCombinations().then(index=>{
    const combined=furnitureCombinationMedia(p,selectedPlan,index);
    return photos.offer(combined,100);
   }).catch(()=>false);
   const mini=make('div','coalbrook-top-visual');
   const topFrame=make('div','coalbrook-top-frame'),credit=make('small','coalbrook-media-source','');
   mini.append(topFrame,credit);d.querySelector('.coalbrook-plan-step').append(mini);
   combinationPhoto.then(loaded=>{if(loaded)mini.remove()});
   const miniPhotos=imagePresenter(topFrame,{alt:'Plan '+selectedPlan.reference,pending:'Chargement du plan…',
    unavailable:'Pas de visuel séparé pour le plan',isCurrent,onLabel:label=>credit.textContent=label});
   Promise.all([cataloguePhotos,pdfPhoto(selectedPlan)]).then(async ([index,photo])=>{
    for(const entry of [officialCatalogueMedia(selectedPlan,index),coalbrookPreferredMedia(selectedPlan),photoFromPdf(photo)].filter(Boolean).sort((a,b)=>Number(isExact(b))-Number(isExact(a)))){
     if(await miniPhotos.offer(entry,40))return;
    }
    miniPhotos.end();
   }).catch(miniPhotos.end);
  }
  const props=make('dl','coalbrook-properties');
  for(const [name,value] of [['Finition',T.finish(p)],['Référence',p.reference],['Prix source','EUR HT'],['Pages spécifications',info.specificationPages.length?info.specificationPages.join(', ')+' (tarif 2026)':'À indexer']]){
   const row=make('div');row.append(make('dt','',name),make('dd','',value));props.append(row);
  }
  d.append(props);
  const handleNote=mixed?make('div','coalbrook-handle-note','Poignée sélectionnée : '+mixed.handleLabel):null;
  if(handleNote){
   const palette=make('a','coalbrook-official-link','Nuancier officiel Coalescence');
   palette.href='https://coalbrookuk.co.uk/coalescence';palette.target='_blank';palette.rel='noopener noreferrer';
   d.append(handleNote,palette);
  }
  const technical=make('div','coalbrook-technical-alert');
  const docs=coalbrookDocumentFields(p);
  const specLink=docs.technicalSheetUrl,guideLink=docs.installationGuideUrl;
  if(specLink){
   const link=make('a','coalbrook-doc-link','Ouvrir la fiche technique PDF officielle');
   link.href=specLink;link.target='_blank';link.rel='noopener noreferrer';technical.append(link);
  }else technical.append(make('span','','Fiche PDF individuelle indisponible sur la fiche produit officielle.'));
  if(guideLink){
   const guide=make('a','coalbrook-doc-link','Notice d’installation PDF');
   guide.href=guideLink;guide.target='_blank';guide.rel='noopener noreferrer';technical.append(guide);
  }
  if(info.specificationPages.length)technical.append(make('small','', 'Dessins et cotes : pages '+info.specificationPages.join(', ')+' du tarif Coalbrook 2026.'));
  d.append(technical);
  if(required.ref){
   const box=make('div','coalbrook-rough');
   box.append(make('strong','','Corps encastré obligatoire · '+required.ref),
    make('span','',rough?fmt(Number(rough.price))+' HT · ajouté en ligne liée':'Référence absente du catalogue : ajout bloqué'));
   if(rough)box.append(make('b','', 'Total articles : '+fmt(Number(p.price)+Number(rough.price))+' HT'));
   d.append(box);
  }
  const url=safeUrl(bodyProduct?.manufacturerUrl||p.manufacturerUrl);
  let officialLink=null;
  if(url){officialLink=make('a','coalbrook-official-link','Consulter Coalbrook');officialLink.href=url;officialLink.target='_blank';officialLink.rel='noopener noreferrer';d.append(officialLink)}
  view.append(d);
  completeMedia().catch(photos.end);
 }
 selects.family.addEventListener('change',()=>setupDown(1));
 selects.range.addEventListener('change',()=>setupDown(2));
 selects.sub.addEventListener('change',()=>setupDown(3));
 selects.model.addEventListener('change',()=>setupDown(4));
 selects.finish.addEventListener('change',()=>{selection=products.find(p=>p.reference===selects.finish.value)||null;display()});
 add.addEventListener('click',async()=>{
  const p=selection;
  if(!p||addingTop)return;
  const required=roughFor(p,products),rough=required.product;
  if(required.ref&&!rough||T.furnitureTops(p,products)?.required&&!chosenTop)return;
  if(!onAdd){alert('Aucune salle du projet cible.');return}
  const top=chosenTop,lighting=chosenLighting;
  addingTop=true;add.disabled=true;
  await loadCoalbrookDocuments();
  if(dialog!==overlay)return;
  try{
   // Add the brochure components as individually priced project lines.
   if(!top&&!lighting){onAdd(p,rough,roomId);closeDialog();return}
   addingTop=true;add.disabled=true;
   loadFurnitureCombinations().then(index=>{
    if(dialog!==overlay)return;
    try{onAdd(p,rough,roomId,{...top,lighting,media:top?furnitureCombinationMedia(p,top.top,index):null});closeDialog()}
    catch(e){addingTop=false;add.disabled=false;alert('Impossible d’ajouter la sélection : '+(e.message||e))}
   });
  }
  catch(e){addingTop=false;add.disabled=false;alert('Impossible d’ajouter la sélection : '+(e.message||e))}
 });
 overlay.addEventListener('click',e=>{if(e.target===overlay)closeDialog()});
 document.addEventListener('keydown',escape);
 document.body.append(overlay);dialog=overlay;
 void loadCoalbrookDocuments().then(()=>{if(dialog===overlay&&selection)display();});
 const initialRow=initial&&products.find(p=>p.reference===initial.reference);
 if(initialRow){
  const path=T.classification(initialRow);
  setupDown(0);
  selects.family.value=path[0];setupDown(1);
  selects.range.value=path[1];setupDown(2);
  selects.sub.value=path[2];setupDown(3);
  selects.model.value=T.base(initialRow);setupDown(4);
  selects.finish.value=initialRow.reference;selection=initialRow;display()
 }else setupDown(0);
 setTimeout(()=>selects.family.focus(),0);
 // Load the manufacturer-verified furniture render index asynchronously.
 // Preserve the current category, collection and selected finish on refresh.
 const furniture=window.HydroCoalbrookFurnitureMedia;
 if(furniture){
  furniture.apply(products);
  furniture.ready.then(()=>{
   if(dialog!==overlay||!document.contains(overlay))return;
   furniture.apply(products);
   refreshGallery=true;setupDown(4);
  }).catch(()=>{});
 }
}
function commitCoalbrookSelection(main,rough,room,topSelection){
 // The source catalogue totalPrice already includes the rough-in, so the
 // linked line must be subtracted from the parent to avoid double billing.
 const parent=createSelectedProductRecord({...main,...coalbrookDocumentFields(main),vat:'HT',
  totalPrice:Number(main.price),internalPrice:0,internalReference:'',
  coalbrookConfiguration:{reference:main.reference,finish:main.finishCode||'',roughIn:rough?.reference||'',
   topReference:topSelection?.top?.reference||'',basinReference:topSelection?.basin?.reference||'',basinQty:topSelection?.basinQty||0,
   lightingReference:topSelection?.lighting?.reference||''}
 },room);
 if(!parent)throw Error('Référence principale introuvable.');
 const records=[parent];
 if(topSelection?.media?.src){
  const m=topSelection.media;
  Object.assign(parent,{image:m.src,images:[m.src],pdfImage:m.src,pdfImages:[m.src],remoteImageUrl:m.src,remoteImages:[m.src],
   imageSource:m.label,imageStatus:m.label,imageFinishMatch:m.exact?'exact':'model-only'});
  parent.coalbrookConfiguration.compositionImage=m.src;
 }
 if(rough){
  const child=createSelectedProductRecord({...rough,...coalbrookDocumentFields(rough),vat:'HT'},room,parent.id);
  if(!child)throw Error('Corps encastré introuvable.');
  child.accessoryFor=parent.id;child.quantityPerParent=1;
  records.push(child);
 }
 if(topSelection){
  const parts=[];
  if(topSelection.top)parts.push([topSelection.top,1,topSelection.basinQty>0]);
  if(topSelection.basin)parts.push([topSelection.basin,topSelection.basinQty,true]);
  if(topSelection.lighting)parts.push([topSelection.lighting,1,false]);
  for(const [item,quantity,mandatory] of parts){
   const line=createSelectedProductRecord({...item,...coalbrookDocumentFields(item),vat:'HT',coalbrookFurnitureComponent:true},room,parent.id);
   if(!line)throw Error('Plan ou vasque introuvable.');
   line.quantity=quantity;line.quantityPerParent=quantity;
   if(mandatory)line.mandatoryAccessory=true;
   records.push(line);
  }
 }
 commitSelectedRecords(records,{showProject:true});
}
function launch(initial,roomId){
 const items=catalogIndex.maker('Coalbrook');
 if(initial&&!items.some(p=>p.reference===initial.reference)){
  alert('Référence Coalbrook indisponible dans le catalogue chargé : '+initial.reference);
  return;
 }
 show(items,roomId,commitCoalbrookSelection,initial||null);
}
function currentRoomId(){
 return document.querySelector('#targetRoom')?.value||state.rooms[0]?.id||'';
}
function attach(){
 const catalog=document.querySelector('#view-catalog');
 if(!catalog||document.querySelector('#coalbrookLaunch'))return;
 const trigger=make('button','coalbrook-launch','Configurer Coalbrook');
 trigger.id='coalbrookLaunch';trigger.type='button';
 trigger.title='Ouvrir le configurateur Coalbrook 2026 · références et prix HT';
 const target=catalog.querySelector('.search-card .target-row');
 if(target)target.after(trigger);
 else (catalog.querySelector('.search-card')||catalog).prepend(trigger);
 trigger.addEventListener('click',()=>launch(null,currentRoomId()));
 const mf=document.querySelector('#manufacturerFilter');
 const update=()=>{
  const coalbrook=mf?.value==='Coalbrook';
  trigger.hidden=!coalbrook;
  trigger.setAttribute('aria-hidden',coalbrook?'false':'true');
 };
 mf?.addEventListener('change',update);
 // Brand chips change the select programmatically without emitting change.
 // Synchronise the button after EVERY catalogue render, including those
 // triggered by the brand rail and the V12 workspace.
 const previousRender=window.renderCatalog;
 if(typeof previousRender==='function'){
  window.renderCatalog=function(){
   const result=previousRender.apply(this,arguments);
   update();
   return result;
  };
 }
 update();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',attach,{once:true});else attach();
window.HydroCoalbrookConfigurator={open:show,openProduct:(product,roomId)=>launch(product,roomId),launch,mandatoryRoughReference};
})();
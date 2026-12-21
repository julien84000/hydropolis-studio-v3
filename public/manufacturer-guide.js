/* Hydropolis Visual Manufacturer Guide — V11.62.3
 * Official collection navigation, catalogue-backed models, exact priced finishes.
 * Source prices/references always come from the existing Hydropolis catalogue.
 */
(function(root){
'use strict';
const BRANDS=['Zucchetti','Hotbath','Lefroy Brooks','Gessi','Nicolazzi'];
const OFFICIAL={
  Nicolazzi:'https://www.nicolazzi.it/en/',
  Zucchetti:'https://www.zucchettidesign.it/en/products',
  Hotbath:'https://hotbath.it/fr/home',
  'Lefroy Brooks':'https://uk.lefroybrooks.com/'
};
const ORDER={
 Zucchetti:['Octo X','Veloce','Pan S','Sablier','Isy22','Helm','Octo','Medameda','Bellagio','Agorà','Jingle','Hoop','Bar 59'],
 Hotbath:['Gent','Archie','Guy','Chap','Ace','Gal','Cobber','Cobber X','Fellow','Tron','Mate','Ray'],
 'Lefroy Brooks':['1900 Classic','1910 La Chapelle','1920 Ten Ten','1930 Mackintosh','1935 Janey Mac','1940 Fifth','1950 Belle Aire','XO']
};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const nrm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const euro=v=>Number(v).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const safeUrl=(url)=>/^(https:\/\/|\/(?!\/)|images\/)/i.test(String(url||''))?String(url):'';
function displayCollection(brand,value){
 const val=String(value||'').trim();
 if(!val)return 'Autres collections';
 const normal=nrm(val);
 if(brand==='Lefroy Brooks'){
   for(const label of ORDER[brand])if(nrm(label)===normal||nrm(label).includes(normal)&&normal.length>=3)return label;
   if(normal==='tenten')return '1920 Ten Ten';
   if(normal==='classic')return '1900 Classic';
   if(normal==='lachapelle')return '1910 La Chapelle';
   if(normal==='mackintosh')return '1930 Mackintosh';
   if(normal==='janeymac')return '1935 Janey Mac';
   if(normal==='fifth')return '1940 Fifth';
   if(normal==='belleaire')return '1950 Belle Aire';
 }
 if(brand==='Zucchetti'){
   // The imported tariff uses "Zucchetti" as an umbrella label for parts and
   // uncategorised SKUs. It is not a manufacturer collection; keep these rows
   // available without incorrectly presenting them as a named collection.
   if(normal==='zucchetti')return 'Références sans collection attribuée';
   for(const label of ORDER[brand])if(nrm(label)===normal)return label;
 }
 if(brand==='Hotbath'){
   for(const label of ORDER[brand])if(nrm(label)===normal)return label;
 }
 return val;
}
function modelBase(p){
 const base=String(p?.base||'').trim();
 if(base)return base;
 const ref=String(p?.reference||'').trim(),finish=String(p?.finishCode||'').trim();
 if(finish&&ref.endsWith('.'+finish))return ref.slice(0,-finish.length-1);
 return ref;
}
function groupProducts(rows,brand){
 const indexed=new Map();
 for(const p of rows||[]){
   if(p?.manufacturer!==brand)continue;
   const name=displayCollection(brand,p.collection);
   if(!indexed.has(name))indexed.set(name,[]);
   indexed.get(name).push(p);
 }
 const weight=x=>{const i=(ORDER[brand]||[]).indexOf(x);return i<0?1000:i};
 return [...indexed].sort((a,b)=>weight(a[0])-weight(b[0])||a[0].localeCompare(b[0],'fr')).map(([name,products])=>({name,products}));
}
function groupModels(rows){
 const grouped=new Map();
 for(const p of rows||[]){
   const key=modelBase(p);
   if(!key)continue;
   if(!grouped.has(key))grouped.set(key,[]);
   grouped.get(key).push(p);
 }
 return [...grouped].map(([base,variants])=>({base,variants})).sort((a,b)=>a.base.localeCompare(b.base,'fr',{numeric:true}));
}
function typeLabel(p){return String(p?.productType||p?.type||'').trim();}
function lefroyModelRecord(base,media){
 return media?.lefroyTaps?.models?.[nrm(base).toUpperCase()]||null;
}
function lefroySizedImage(url,width){
 return /^https:\/\/images\.squarespace-cdn\.com\/content\/v1\/[^?#]+$/i.test(url||'')?url+'?format='+width+'w':url;
}
function lefroyGuideRows(source,media){
 const idx=media?.lefroyTaps?.models;
 if(!idx)return source;
 const existing=new Map();
 for(const p of source){
  const k=nrm(modelBase(p)).toUpperCase();
  if(!existing.has(k))existing.set(k,[]);
  existing.get(k).push(p);
 }
 const out=source.filter(p=>!idx[nrm(modelBase(p)).toUpperCase()]);
 for(const record of Object.values(idx)){
  const tariff=existing.get(record.base)||[];
  const byExact=new Set(tariff.map(p=>nrm(p.reference).toUpperCase()));
  const tags={manufacturer:'Lefroy Brooks',collection:record.collection,category:record.category,
   productType:record.subcategory,manufacturerUrl:record.productUrl};
  const mediaFields={...tags,
   ...(record.documents?.technical?{technicalSheetUrl:record.documents.technical,technicalSheetLabel:'Fiche technique officielle Lefroy Brooks',technicalSheetType:'pdf'}:{}),
   ...(record.documents?.installation?{installationGuideUrl:record.documents.installation,installationGuideLabel:'Notice de pose Lefroy Brooks'}:{})};
  const official=(record.variants||[]).filter(v=>!byExact.has(v.reference)&&(v.finishCode||!tariff.length))
   .map(v=>({...v,...mediaFields,base:record.base,designation:record.title,officialOnly:true}));
  const main=tariff.map(p=>({...p,...mediaFields,base:record.base}));
  const variants=[...main,...official];out.push(...variants);
  const seen=new Set();
  for(const path of record.placements||[]){
   const code=[path.collection,path.category,path.subcategory].join('|');
   if(seen.has(code))continue;seen.add(code);
   out.push(...variants.map(p=>({...p,collection:path.collection,category:path.category,productType:path.subcategory})));
  }
 }
 return out;
}
function subtypeLabel(p){
 const named=typeLabel(p);
 if(named)return named;
 if(p.manufacturer==='Nicolazzi'){
  const d=String(p.designation||p.originalDescription||'');
  if(/\b(?:encastr[ée]|incasso|built.in|concealed)\b/i.test(d))return 'À encastrer';
  if(/\b(?:wall.mounted|mural|a parete)\b/i.test(d))return 'Montage mural';
  if(/\b(?:deck.mounted|sur plage|su piano|da piano)\b/i.test(d))return 'Montage sur plage';
  return '';
 }
 if(p.manufacturer!=='Lefroy Brooks')return '';
 const d=String(p.designation||'').toLowerCase();
 if(/\b(wall[\s-]?mounted|mural|encastr[eé])\b/.test(d))return 'Montage mural / encastré';
 if(/\b(deck[\s-]?mounted|sur plage|sur plan|sur gorge)\b/.test(d))return 'Montage sur plage';
 return '';
}
const validPrice=p=>!p?.officialOnly&&Number.isFinite(Number(p?.totalPrice??p?.price))&&Number(p?.totalPrice??p?.price)>0;
let mediaPromise=null, lefroyTapPromise=null, nicolazziMediaPromise=null, zucchettiMediaPromise=null;
function zucchettiAsset(value){
 const url=safeUrl(value);
 return /^https:\/\/assets\.zucchettidesign\.it\/uploads\/[^?#]+\.(?:jpe?g|png|webp)$/i.test(url)?url:'';
}
function zucchettiRecord(media,base,reference){
 const key=String(base||'').trim().toUpperCase(),sku=String(reference||'').trim().replace(/\s+/g,'').toUpperCase();
 const old=media?.zucchetti?.models?.[key], newer=media?.zucchettiLive?.[key];
 const staticRow=Object.hasOwn(old?.variants||{},sku)?old.variants[sku]:null;
 const liveRow=Object.hasOwn(newer?.variants||{},sku)?newer.variants[sku]:null;
 const swatch=zucchettiAsset(liveRow?.swatch)||zucchettiAsset(staticRow?.swatch);
 return {image:zucchettiAsset(liveRow?.image)||zucchettiAsset(staticRow?.image),swatch,
   source:safeUrl(newer?.source)||safeUrl(old?.source)};
}

async function getMedia(brand){
 if(!mediaPromise){
   let failed=false;
   // Zucchetti/Lefroy Brooks must retain their own photos if Hotbath media
   // is temporarily unavailable (and vice versa). Retry failed indexes next time.
   const request=(url,label,fallback)=>fetch(url,{cache:'force-cache'})
     .then(r=>{if(!r.ok)throw Error(label+' '+r.status);return r.json()})
     .catch(e=>{failed=true;console.warn('[ManufacturerGuide] '+label+' index unavailable',e);return fallback});
   mediaPromise=Promise.all([
     request('/brand-guide-collections.json','Collections',{collections:{},models:{}}),
     request('/brand-guide-hotbath-media.json','Hotbath',{models:{},collections:{}}),
     request('/lefroy-general-official-media.json','Lefroy Brooks',{families:{},models:{},finishes:{}}),
     request('/lefroy-catalog-official-images.json','Lefroy Brooks catalogue',{models:{},finishes:{}})
   ]).then(([collections,hotbath,lefroy,lefroyCatalogue])=>{
     if(failed)mediaPromise=null;
     return {collections,hotbath,lefroy,lefroyCatalogue};
   });
 }
 if(brand==='Zucchetti'){
   if(!zucchettiMediaPromise)zucchettiMediaPromise=fetch('/zucchetti-finish-media.json',{cache:'force-cache'})
    .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()})
    .catch(()=>{zucchettiMediaPromise=null;return {models:{}}});
   const [shared,zucchetti]=await Promise.all([mediaPromise,zucchettiMediaPromise]);
   return {...shared,zucchetti};
 }
 if(brand==='Nicolazzi'){
   if(!nicolazziMediaPromise)nicolazziMediaPromise=fetch('/nicolazzi_pdf_index.json',{cache:'force-cache'})
    .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()})
    .catch(()=>{nicolazziMediaPromise=null;return {models:{}}});
   const [shared,nicolazzi]=await Promise.all([mediaPromise,nicolazziMediaPromise]);
   return {...shared,nicolazzi};
 }
 if(brand!=='Lefroy Brooks')return mediaPromise;
 if(!lefroyTapPromise)lefroyTapPromise=fetch('/lefroy-tap-official-index.json?v=1',{cache:'force-cache'})
   .then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()})
   .catch(err=>{lefroyTapPromise=null;console.warn('[ManufacturerGuide] Lefroy taps index unavailable',err);return {models:{}};});
 const [shared,lefroyTaps]=await Promise.all([mediaPromise,lefroyTapPromise]);
 return {...shared,lefroyTaps};
}
function findCollectionVisual(brand,name,media){
 if(brand==='Lefroy Brooks'){
  const verified=media?.lefroy?.families?.[nrm(name)];
  if(verified?.image)return {image:safeUrl(verified.image),url:safeUrl(verified.url)||OFFICIAL[brand]};
 }
 const dict=brand==='Hotbath'?media.hotbath.collections:media.collections.collections?.[brand]||{};
 const normal=nrm(name);
 let entry=Object.entries(dict||{}).find(([label])=>nrm(label)===normal);
 if(!entry)return {image:'',url:OFFICIAL[brand]};
 const data=entry[1],img=brand==='Hotbath'?(media.hotbath.collectionImages?.[entry[0]]||''):(typeof data==='string'?data:data?.image);
 return {image:safeUrl(img),url:typeof data==='string'?OFFICIAL[brand]:safeUrl(data?.url)||OFFICIAL[brand]};
}
function findModelVisual(brand,p,base,media){
 if(brand==='Nicolazzi'){
  const code=String(base||'').trim();
  const entry=Object.hasOwn(media?.nicolazzi?.models||{},code)?media.nicolazzi.models[code]:null;
  if(entry&&/^image\//.test(entry.mime||''))return {image:'/api/nicolazzi-pdf-asset?base='+encodeURIComponent(code),caption:'Catalogue officiel Nicolazzi · finition illustrative',match:'model'};
  return {image:'',caption:'Visuel fabricant du modèle non disponible',match:'missing'};
 }
 if(brand==='Zucchetti'){
  const exact=zucchettiRecord(media,base,p?.reference);
  if(exact.image)return {image:exact.image,caption:'Photographie fabricant de la référence et de la finition',match:'exact'};
 }
 const rawBase=String(base||'').trim(), upper=rawBase.toUpperCase().replace(/\s+/g,'').replace(/_/g,'-');
 const reduced=upper.replace(/[^A-Z0-9]/g,'');
 const dict=brand==='Hotbath'
   ?(media.hotbath.byCollection?.[displayCollection('Hotbath',p?.collection)]||{})
   :(media.collections.models?.[brand]||{});
 const lookup=key=>safeUrl(dict?.[key]);
 // Supplier catalogues often share a generic base photo across finishes.
 // Prefer a verified official model photo, scoped to the current collection.
 const official=lookup(upper)||lookup(reduced)||lookup(reduced.replace(/^([A-Z]{2})(\d{4})$/,'$1-$2'));
 // Curated product-page image must match the exact model + finish code.
 // Never transfer an image between different product references or finishes.
 const finish=String(p?.finishCode||'').trim().toUpperCase();
 const exactOfficial=safeUrl(media.collections.finishModels?.[brand]?.[reduced]?.[finish]) ||
   (brand==='Lefroy Brooks'?safeUrl(media?.lefroy?.finishes?.[reduced]?.[finish]):'');
 const officialTap=brand==='Lefroy Brooks'?lefroyModelRecord(base,media):null;
 const exactTap=safeUrl(officialTap?.finishes?.[finish]);
 if(exactTap)return {image:exactTap,officialTap:true,caption:'Photographie fabricant de la finition '+finish,match:'exact'};
 // A current item record is authoritative. When no exact model photo is
 // attested, an old nearby reference must not appear as this model.
 if(officialTap){
  const image=safeUrl(officialTap.image);
  return image?{image,officialTap:true,caption:'Photographie officielle du modèle · finition illustrative',match:'model'}:
   {image:'',caption:'Visuel fabricant du modèle non confirmé',match:'missing'};
 }
 const catalogueExact=brand==='Lefroy Brooks'?safeUrl(media?.lefroyCatalogue?.finishes?.[reduced]?.[finish]):'';
 if(exactOfficial||catalogueExact)return {image:exactOfficial||catalogueExact,caption:'Photographie fabricant de la finition '+finish,match:'exact'};
 const owned=safeUrl(p?.image)||(Array.isArray(p?.images)?safeUrl(p.images[0]):'');
 const exactFlag=String(p?.imageSource||'').toLowerCase();
 const finishCode=String(p?.finishCode||'').replace(/[^a-z0-9]/gi,'');
 const finishPattern=finishCode?new RegExp('(?:[._-])'+finishCode+'(?:[._-]|$)','i'):null;
 const filename=owned.split('?')[0].split('/').pop()||'';
 const exactImage=brand!=='Zucchetti'&&owned&&(/\b(exact|référence précise|finish-specific)\b/i.test(exactFlag)
   ||(finishCode&&finishPattern.test(filename)&&filename.toUpperCase().includes(reduced)));
 if(exactImage)return {image:owned,caption:'Visuel catalogue de la finition sélectionnée',match:'exact'};
 if(official)return {image:official,caption:'Photographie officielle du modèle · finition illustrative',match:'model'};
 if(brand==='Lefroy Brooks'){
  const verifiedCatalogue=safeUrl(media?.lefroyCatalogue?.models?.[reduced]?.image);
  if(verifiedCatalogue)return {image:verifiedCatalogue,caption:'Photographie officielle du modèle · finition illustrative',match:'model'};
  const verified=safeUrl(media?.lefroy?.models?.[reduced]);
  if(verified)return {image:verified,caption:'Photographie officielle du modèle · finition indicative',match:'model'};
 }
 if(owned)return {image:owned,caption:'Illustration catalogue · finition à vérifier',match:'catalogue'};
 return {image:'',caption:'Visuel du modèle non disponible',match:'missing'};
}
/* Shared Gessi-style visual finish selector. Only proven exact-finish images are shown
 * inside finish tiles; representative model photos remain on the main visual only. */
function finishTiles(brand,variants,active,base,media){
 return '<div class="mg-visual-finishes'+(brand==='Zucchetti'?' mg-visual-finishes--zucchetti':'')+'" role="group" aria-label="Choisir la finition et la référence">'+
  (variants||[]).map(p=>{
   // Verified model+finish associations only: never trust a generic catalogue
   // image, filename heuristic or unverified imageSource flag for a finish tile.
   const finish=String(p.finishCode||'').trim().toUpperCase();
   const record=brand==='Lefroy Brooks'?lefroyModelRecord(base,media):null;
   const fallbackExact=finish?(safeUrl(media?.collections?.finishModels?.[brand]?.[nrm(base).toUpperCase()]?.[finish]) ||
     (brand==='Lefroy Brooks'?(safeUrl(media?.lefroy?.finishes?.[nrm(base).toUpperCase()]?.[finish])||safeUrl(media?.lefroyCatalogue?.finishes?.[nrm(base).toUpperCase()]?.[finish])):'')):'';
   const zucc=brand==='Zucchetti'?zucchettiRecord(media,base,p.reference):null;
   const exact=brand==='Nicolazzi'?'':zucc?zucc.image:record?safeUrl(record?.finishes?.[finish]):fallbackExact;
   const zuccCode=finish||(String(p.finish||'').trim().toLowerCase()==='chromé'?'CROMO':'');
   const zuccSwatch=zucc?.swatch||(zucc&&zuccCode?zucchettiAsset(media?.zucchetti?.swatches?.[zuccCode]):'');
   const swatch=brand==='Nicolazzi'&&typeof supplierFinishSwatchInfo==='function'?supplierFinishSwatchInfo(p):null;
   const finishSample=/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(swatch?.swatchUrl||'')?swatch.swatchUrl:'';
   const pressed=p.reference===active;
   return '<button type="button" class="mg-visual-finish'+(pressed?' is-current':'')+'" data-mg-finish="'+esc(p.reference)+'" aria-pressed="'+pressed+'">'+
    (!exact&&zuccSwatch?'<img src="'+esc(zuccSwatch)+'" alt="Échantillon fabricant (pas une photo du produit)" title="Échantillon fabricant · photo du produit non vérifiée" loading="lazy" decoding="async" onerror="this.remove()">':finishSample?'<img src="'+esc(finishSample)+'" alt="Échantillon de finition" loading="lazy">':exact?'<img src="'+esc(record?.finishes?.[finish]?lefroySizedImage(exact,300):exact)+'" alt="" loading="lazy" decoding="async" onerror="this.remove()">':'<span class="mg-finish-image-missing" aria-hidden="true">Finition à confirmer sur photo</span>')+
    '<span class="mg-finish-name">'+esc(p.finish||p.finishCode||'Standard')+'</span><small>'+esc(p.reference)+(p.officialOnly?' · Non tarifé':'')+'</small></button>';
  }).join('')+'</div>';
}
function isSupported(brand){return BRANDS.includes(brand)}
function open(brand,rows,roomId,onAdd,options={}){
 if(!isSupported(brand))return;
 if(brand==='Gessi')return root.HydroGessiAreaPro?.open?.(rows,roomId,onAdd);
 const source=Array.isArray(rows)?rows.filter(p=>p?.manufacturer===brand):[];
 let stage='collections',collection=null,category='',subcategory='',model=null,finishRef='',modelSearch='',modelPage=0,media={collections:{collections:{},models:{}},hotbath:{models:{},collections:{}}},overlay;
 let euroSpecs={};
 const zucchettiLive=Object.create(null),zucchettiPending=new Set(),zucchettiFailed=new Set();
 const loadSelectedZucchetti=()=>{
  const base=String(model?.base||'').trim().toUpperCase();
  if(brand!=='Zucchetti'||stage!=='finish'||!base||zucchettiPending.has(base)||zucchettiFailed.has(base)||
    Object.hasOwn(zucchettiLive,base)||typeof apiFetch!=='function')return;
  if(model.variants.every(x=>zucchettiRecord(media,base,x.reference).image))return;
  zucchettiPending.add(base);
  apiFetch('/api/zucchetti-finish-media?base='+encodeURIComponent(base)).then(result=>{
   if(result?.variants&&typeof result.variants==='object')zucchettiLive[base]=result;
   else zucchettiFailed.add(base);
  }).catch(()=>zucchettiFailed.add(base)).finally(()=>{
   zucchettiPending.delete(base);
   if(overlay?.isConnected&&stage==='finish'&&String(model?.base).toUpperCase()===base)render();
  });
 };
 if(brand==='Zucchetti')media.zucchettiLive=zucchettiLive;
 const state={brand,rows:source,roomId,media};
 let groups=groupProducts(source,brand);
 const visibleModelImage=(p,w=500)=>{const v=findModelVisual(brand,p,modelBase(p),media);return v.officialTap?lefroySizedImage(v.image,w):v.image;};
 const shown=()=>collection?.products||[];
 const filtered=()=>shown().filter(p=>(!category||String(p.category||'Autres')===category)&&(!subcategory||subtypeLabel(p)===subcategory));
 const tiles=(items,cls)=>'<div class="mg-grid '+cls+'">'+items.map(x=>{
   const name=esc(x.name),description=esc(x.note||'');
   const photo=x.image?'<span class="mg-tile-photo"><img loading="lazy" decoding="async" src="'+esc(x.image)+'" alt="'+name+'" onerror="this.parentNode.classList.add(\'mg-image-broken\')"><span class="mg-photo-unavailable" aria-hidden="true">Photographie indisponible</span></span>'
     :'<span class="mg-tile-photo mg-image-broken"><span class="mg-photo-unavailable">Photographie indisponible</span></span>';
   return '<button class="mg-tile '+(x.selected?'selected':'')+'" type="button" data-go="'+esc(x.action)+'" data-value="'+esc(x.key)+'" title="'+description+'" aria-label="'+name+(description?' · '+description:'')+'">'+
     photo+'<span class="mg-tile-meta"><strong>'+name+'</strong><small>'+description+'</small></span></button>';
 }).join('')+'</div>';
 const breadcrumb=()=>'<nav class="mg-breadcrumb" aria-label="Parcours du configurateur">'+[
  {name:brand,step:'collections'},...(collection?[{name:collection.name,step:'categories'}]:[]),
  ...(category?[{name:category,step:'subcategories'}]:[]),...(model?[{name:model.base,step:'models'}]:[])
 ].map((x,i)=>'<button type="button" data-step="'+esc(x.step)+'">'+esc(x.name)+'</button>').join('<span aria-hidden="true">›</span>')+'</nav>';
 function render(){
   let content='',header='',selected=null;
   if(stage==='collections'){
     header='Choisir une collection';
     const options=groups.map(g=>{const official=findCollectionVisual(brand,g.name,media);
       const firstImage=g.products.map(p=>visibleModelImage(p)).find(Boolean);
       return {name:g.name,key:g.name,action:'collection',image:official.image||firstImage||'',note:groupModels(g.products).length+' modèles'};
     });
     content=tiles(options,'mg-collections');
     if(!options.length)content='<p class="mg-empty">Le catalogue de cette marque est en cours de chargement. Revenez après la fin du chargement des tarifs.</p>';
   }else if(stage==='categories'){
     header=collection.name+' · Choisir un espace';
     const by=new Map();
     for(const p of shown()){const key=String(p.category||'Autres').trim()||'Autres';if(!by.has(key))by.set(key,[]);by.get(key).push(p);}
     const out=[...by].sort((a,b)=>a[0].localeCompare(b[0],'fr')).map(([name,list])=>{
       const hero=findCollectionVisual(brand,collection.name,media);
       const img=list.map(p=>visibleModelImage(p)).find(Boolean)||hero.image;
       return {name,key:name,action:'category',image:img,note:groupModels(list).length+' modèles · visuel illustratif'};
     });content=tiles(out,'mg-categories');
   }else if(stage==='subcategories'){
     header=collection.name+' · '+category;
     const subgroups=[...new Set(filtered().map(subtypeLabel).filter(Boolean))];
     if(subgroups.length>1){
       const choices=[{name:'Tous les modèles',key:'',action:'subcategory',note:'Voir toute la catégorie',image:['Lefroy Brooks','Nicolazzi'].includes(brand)?filtered().map(p=>visibleModelImage(p)).find(Boolean):''},
         ...subgroups.sort().map(n=>{const rows=filtered().filter(p=>subtypeLabel(p)===n);return {name:n,key:n,action:'subcategory',note:groupModels(rows).length+' modèles',image:['Lefroy Brooks','Nicolazzi'].includes(brand)?rows.map(p=>visibleModelImage(p)).find(Boolean):''}})];
       content=tiles(choices,'mg-subcategories');
     }else{stage='models';return render();}
   }else if(stage==='models'){
     header=collection.name+' · '+category;
     const models=groupModels(filtered()), term=nrm(modelSearch);
     const choices=models.filter(g=>!term||nrm(g.base+' '+g.variants[0]?.designation).includes(term));
     const PAGE=48,visible=choices.slice(modelPage*PAGE,(modelPage+1)*PAGE);
     content='<div class="mg-search"><label>Rechercher un modèle <input type="search" id="mgSearch" placeholder="Référence, désignation…" value="'+esc(modelSearch)+'"></label><span>'+choices.length+' modèles</span></div>'+
      tiles(visible.map(g=>{const p=g.variants.find(x=>safeUrl(x.image))||g.variants.find(x=>x.finishCode==='CP')||g.variants[0];
       return {name:g.base,key:g.base,action:'model',image:visibleModelImage(p),note:String(p?.designation||'').slice(0,100)+(g.variants.some(validPrice)?'':' · Non tarifé')};
      }),'mg-products mg-official-gallery')+(choices.length>PAGE?'<div class="mg-pagination"><button type="button" id="mgPrev" '+(modelPage===0?'disabled':'')+'>Précédent</button> Page '+(modelPage+1)+' / '+Math.ceil(choices.length/PAGE)+' <button type="button" id="mgNext" '+((modelPage+1)*PAGE>=choices.length?'disabled':'')+'>Suivant</button></div>':'');
     if(!choices.length)content='<div class="mg-empty">Aucun modèle ne correspond à cette recherche.</div>';
   }else if(stage==='finish'){
     header=collection.name+' · '+model.base;
     const variants=model.variants,first=variants.find(validPrice)||variants[0];
     if(!variants.some(p=>p.reference===finishRef))finishRef=first.reference;
     selected=variants.find(p=>p.reference===finishRef)||first;
     const imageResult=findModelVisual(brand,selected,model.base,media);
     const official=findCollectionVisual(brand,collection.name,media);
     const sku=nrm(model.base);
     const tapRecord=brand==='Lefroy Brooks'?lefroyModelRecord(model.base,media):null;
     const supplierPage=Object.entries(media.collections.modelPages?.[brand]||{})
       .find(([candidate])=>nrm(candidate)===sku)?.[1];
     // A verified model detail is more useful than the supplier homepage.
     const manufacturerPage=brand==='Lefroy Brooks'?(safeUrl(tapRecord?.productUrl)||safeUrl(media?.lefroyCatalogue?.models?.[sku.toUpperCase()]?.productUrl)):'';
     const link=safeUrl(supplierPage)||manufacturerPage||safeUrl(selected.manufacturerUrl)||official.url;
      const orderSku=brand==='Lefroy Brooks'?root.HydroLefroyEuroSpecs?.orderFor(selected,euroSpecs):'';
      const waitingEuroOrder=brand==='Lefroy Brooks'&&!orderSku&&root.HydroLefroyEuroSpecs?.docsFor(selected,euroSpecs).length;
     content='<section class="mg-detail"><div class="mg-photo">'+
       (imageResult.image?'<img src="'+esc(imageResult.officialTap?lefroySizedImage(imageResult.image,750):imageResult.image)+'" alt="'+esc(model.base)+'" onerror="this.style.display=\'none\'">':'<div class="mg-noimage">Image de référence indisponible</div>')+
       '<small>'+esc(imageResult.caption)+'</small></div><div class="mg-config"><div class="mg-ref">Référence de base : '+esc(model.base)+'</div><h3>'+esc(selected.designation||model.base)+'</h3>'+
       '<div class="mg-finish-caption">Choisir une finition</div>'+finishTiles(brand,variants,finishRef,model.base,media)+
       '<div class="mg-finalref">'+(orderSku?'Référence de commande Europe : ':'Référence catalogue : ')+'<b>'+esc(orderSku||selected.reference)+'</b></div>'+
        (waitingEuroOrder?'<small>Référence de commande Europe pour cette finition : à confirmer.</small>':'')+
       (validPrice(selected)?'<strong class="mg-price">'+euro(Number(selected.totalPrice??selected.price))+' HT</strong>':(selected.officialOnly?'<strong>Non chiffrable dans Hydropolis</strong><small>Référence fabricant absente du tarif EUR importé.</small>':'<strong>Prix à confirmer</strong>'))+
       (selected.internalReference?'<p class="mg-roughin">Corps / complément requis : '+esc(selected.internalReference)+' · '+euro(Number(selected.internalPrice||0))+' HT'+(Number(selected.totalPrice)>Number(selected.price)?' (inclus dans le prix affiché)':'')+'</p>':'')+
       '<a class="mg-official" target="_blank" rel="noopener noreferrer" href="'+esc(link)+'">Voir chez le fabricant</a>'+
       (tapRecord&&selected.technicalSheetUrl?'<a class="mg-official" target="_blank" rel="noopener noreferrer" href="'+esc(safeUrl(selected.technicalSheetUrl))+'">Fiche technique fabricant ↗</a>':'')+
       (brand==='Lefroy Brooks'?'<div class="mg-euro-specs"></div>':'')+
        (tapRecord?.notices||[]).map((n,i)=>'<a class="mg-official" title="'+esc(n.label)+'" target="_blank" rel="noopener noreferrer" href="'+esc(safeUrl(n.url))+'">Notice de pose'+(tapRecord.notices.length>1?' '+(i+1):'')+' ↗</a>').join('')+
       (!selected.technicalSheetUrl&&(tapRecord?.relatedDocuments||[]).length?'<small>Le fabricant fournit un document associé, non confirmé pour cette référence exacte.</small>':'')+
       '<button type="button" class="btn primary" id="mgAdd" '+(validPrice(selected)?'':'disabled')+'>Ajouter au projet</button></div></section>';
   }
   overlay.querySelector('.mg-content').innerHTML='<div class="mg-section-head"><h2>'+esc(header)+'</h2><small>Visuels fabricants · références et prix issus du catalogue Hydropolis</small></div>'+breadcrumb()+content;
   loadSelectedZucchetti();
   if(brand==='Lefroy Brooks'&&selected)root.HydroLefroyEuroSpecs?.renderButtons(overlay.querySelector('.mg-euro-specs'),[selected],euroSpecs);
   overlay.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{
     const next=b.dataset.step;
     if(next==='collections'){stage='collections';collection=null;category='';subcategory='';model=null;}
     else if(next==='categories'){stage='categories';category='';subcategory='';model=null;}
     else if(next==='subcategories'){stage='subcategories';subcategory='';model=null;}
     else if(next==='models'){stage='models';model=null;}
     render();
   });
   overlay.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{
     const key=b.dataset.value,act=b.dataset.go;
     if(act==='collection'){collection=groups.find(g=>g.name===key);category='';subcategory='';stage='categories';}
     else if(act==='category'){category=key;subcategory='';stage='subcategories';modelSearch='';modelPage=0;}
     else if(act==='subcategory'){subcategory=key;stage='models';modelPage=0;modelSearch='';}
     else if(act==='model'){model=groupModels(filtered()).find(g=>g.base===key);finishRef='';stage='finish';}
     render();
   });
   const search=overlay.querySelector('#mgSearch');
   if(search)search.oninput=()=>{modelSearch=search.value;modelPage=0;const sel=search.selectionStart;render();const again=overlay.querySelector('#mgSearch');again?.focus();if(again)again.setSelectionRange(sel,sel);};
   const prev=overlay.querySelector('#mgPrev'),next=overlay.querySelector('#mgNext');
   if(prev)prev.onclick=()=>{modelPage=Math.max(0,modelPage-1);render()};
   if(next)next.onclick=()=>{modelPage+=1;render()};
   overlay.querySelectorAll('[data-mg-finish]').forEach(button=>button.onclick=()=>{
     finishRef=button.dataset.mgFinish;render();
     [...overlay.querySelectorAll('[data-mg-finish]')].find(b=>b.dataset.mgFinish===finishRef)?.focus();
   });
   const add=overlay.querySelector('#mgAdd');
   if(add)add.onclick=()=>{if(!selected||!validPrice(selected))return;try{
    if(brand==='Lefroy Brooks'&&lefroyModelRecord(model.base,media)) {
     const v=findModelVisual(brand,selected,model.base,media);
     onAdd({...selected,...(v.image?{remoteImageUrl:v.image,imageSource:v.caption,imageFinishMatch:v.match}:{})});
    }else if(brand==='Zucchetti'){
     const v=zucchettiRecord(media,model.base,selected.reference);
     onAdd(selected,v.image?{zucchettiExactPhoto:v.image}:undefined);
    }else onAdd(selected);
    close()}catch(err){alert('Impossible d’ajouter la référence : '+(err?.message||String(err)))}};
 }
 function dispose(){overlay?.remove();root.removeEventListener('keydown',keyListener);}
 function close(){dispose();options.onClose?.();}
 function keyListener(e){if(e.key==='Escape')close();}
 overlay=document.createElement('div');
 overlay.className='mg-overlay';overlay.id='manufacturerGuidedSelector';
 overlay.innerHTML='<div class="mg-dialog" role="dialog" aria-modal="true" aria-label="Configurateur '+esc(brand)+'"><div class="mg-header"><span class="mg-brand">'+esc(brand)+'</span>'+(options.onBack?'<button class="btn ghost lf-family-back" type="button">← Toutes les familles</button>':'')+'<button class="mg-close" type="button" aria-label="Fermer">×</button></div><div class="mg-content"></div></div>';
 document.body.appendChild(overlay);
 overlay.querySelector('.mg-close').onclick=close;
 const familiesBack=overlay.querySelector('.lf-family-back');
 if(familiesBack){familiesBack.onclick=()=>{dispose();options.onBack();};familiesBack.focus();}
 overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
 root.addEventListener('keydown',keyListener);
 render();
 if(brand==='Lefroy Brooks')root.HydroLefroyEuroSpecs?.load().then(refs=>{if(overlay.isConnected){euroSpecs=refs;render();}});
 getMedia(brand).then(m=>{if(!overlay.isConnected)return;media=m;state.media=m;
  if(brand==='Zucchetti')media.zucchettiLive=zucchettiLive;
  if(brand==='Lefroy Brooks'){const name=collection?.name;groups=groupProducts(lefroyGuideRows(source,media),brand);collection=name?groups.find(g=>g.name===name)||collection:null;}render()});
 return state;
}
root.HydroManufacturerGuide={isSupported,open,openLefroyFamily:(rows,roomId,onAdd,options)=>open('Lefroy Brooks',rows,roomId,onAdd,options),displayCollection,modelBase,groupProducts,groupModels,findCollectionVisual,findModelVisual,finishTiles,getMedia,lefroyGuideRows};
})(window);

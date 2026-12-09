/* Hydropolis · Dornbracht visual configurator (Hotbath / Galassia interaction pattern).
 * Only catalog 2026 authorizes product references/prices. Manufacturer fr-fr
 * product pages authorize photos and required accessories; unknown FR items blocked.
 */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroDornbrachtConfigurator=api;
})(typeof window==='object'?window:null,function(root){
'use strict';
const COLL_IMAGES={
 'TARA':'https://media.cdn.dornbracht.com/v/Eos9BWx5/crop:6656x11832,fp:2573,0/fit-in:480x10000/quality:65/TARA_Champagne_01_V1.webp',
 'VAIA':'https://media.cdn.dornbracht.com/v/9SRLJ3GT/crop:6644x11812,fp:2652,0/fit-in:480x10000/quality:65/VAIA_Dark-Platinum_01_V1.webp',
 'META':'https://media.cdn.dornbracht.com/v/0y5liLFm/crop:4913x8734,fp:3367,0//fit-in:480x10000/quality:65/META_Chrome_02_V2.webp',
 'MEM':'https://media.cdn.dornbracht.com/v/i31MZyfD/crop:6551x11646,fp:2148,0/fit-in:480x10000/quality:65/MEM_Champagne_01_V1.webp',
 'CYO':'https://media.cdn.dornbracht.com/v/IAL1j2wd/crop:8532x11376,fp:101,0//fit-in:350x10000/quality:65/CYO_Dark-Platinum_01.webp',
 'IMO':'https://media.cdn.dornbracht.com/v/YhNfHqtF/crop:6551x11646,fp:2831,0/fit-in:480x10000/quality:65/IMO_new_Chrome_01_V1.webp',
 'MADISON':'https://media.cdn.dornbracht.com/v/8ipEDHH7/crop:6548x11640,fp:2895,0/fit-in:480x10000/quality:65/MADISON_Durabrass_01_V2.webp',
 'LISSÉ':'https://media.cdn.dornbracht.com/v/qjKXVfAx/crop:4960x6613,fp:0,304//fit-in:350x10000/quality:65/Lisse_5_035.webp'
};
const COLLECTION_ORDER=['TARA','TARA ULTRA','TARA CLASSIC','VAIA','META','META SQUARE','MEM','CYO','CL.1','IMO','LISSÉ','MADISON','LULU','ELIO','LOT','ENO','SYMETRICS','SYNC','CULT','JUST','SERIES SPECIFIC','ARTICLES GÉNÉRIQUES'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const euro=n=>Number(n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const good=p=>p?.manufacturer==='Dornbracht'&&p.reference&&Number(p.price)>0;
const PHOTO_CACHE=new Map(), DETAIL_CACHE=new Map();
const prepared=ref=>{
 const time=Date.now();
 const data=root?.HydroDornbrachtVerifiedTara;
 // Only compatibility snapshots expire; photo-only records remain exact.
 if(time>=Date.parse('2026-12-08T00:00:00Z')&&time<Date.parse('2027-01-08T00:00:00Z')&&
    data&&Object.hasOwn(data,ref)&&data[ref].reference===ref)return data[ref];
 return root?.HydroDornbrachtPreparedPhotos?.get(ref)||
  (data&&Object.hasOwn(data,ref)&&data[ref].reference===ref?{...data[ref],photoOnly:true}:null);
};
const MAX_PHOTO_REQUESTS=1, DETAIL_TIMEOUT_MS=12000, PHOTO_TIMEOUT_MS=6100;
const readPreview=ref=>{
 const saved=PHOTO_CACHE.get(ref);
 if(saved?.retryAt&&saved.retryAt<=Date.now()){PHOTO_CACHE.delete(ref);return null;}
 return saved||null;
};
async function boundedFetch(url,controller=new AbortController()){
 let timeout=false;
 const timer=setTimeout(()=>{timeout=true;controller.abort();},url.startsWith('/api/dornbracht-product-media')?PHOTO_TIMEOUT_MS:DETAIL_TIMEOUT_MS);
 try{const response=await fetch(url,{credentials:'same-origin',signal:controller.signal});return response.ok?await response.json():null;}
 catch(e){if(timeout)throw Error('Délai de vérification dépassé');throw e;}
 finally{clearTimeout(timer);}
}
function family(p){
 const cat=String(p.category||'Autres');
 const d=normalize(p.designation);
 // FAB-DIS descriptions sometimes classify bath mixers as shower products.
 // Group by the actual product purpose so all finishes of one base SKU stay together.
 if(/(?:melangeur|mitigeur|robinetterie).{0,75}bain|bain.{0,50}(?:melangeur|mitigeur|robinetterie)/.test(d))return 'Bain';
 if(cat==='Lavabo'){
  if(/bec (deverseur|déverseur)|bec lavabo/.test(d))return 'Becs de lavabo';
  if(/mitigeur|melangeur|mélangeur|robinet/.test(d))return 'Mitigeurs et mélangeurs';
 }
 if(cat==='Douche'){
  if(/douchette|pomme de douche|douche de tete|douche de tête|pomme de tete/.test(d))return 'Douchettes et pommes';
  if(/thermostat|mitigeur|melangeur|mélangeur/.test(d))return 'Commandes et thermostatiques';
  if(/barre|flexible|bras de douche/.test(d))return 'Barres, bras et flexibles';
 }
 return cat;
}
function mayNeedBody(p){
 const name=normalize(p?.designation);
 if(/corps (?:d.encastrement|encastre)|montage (?:encastre|encastré)|mitigeur.+(?:a encastrer|à encastrer)/.test(name)&&
   !/corps|mitigeur monocommande mural a encastrer$|mitigeur monocommande mural à encastrer$/.test(name))return true;
 return /(?:mitigeur|melangeur|mélangeur|robinet|thermostat|bec).{0,100}(?:mural|encastre|encastré)/.test(name) &&
  !/^\s*(?:mitigeur|mélangeur).*(?:à encastrer|a encastrer)$/.test(name);
}
function indexRows(rows){
 const originals=(rows||[]).filter(good),byRef=new Map(originals.map(p=>[p.reference,p])),collections=new Map();
 for(const p of originals){
  let c=collections.get(p.collection);if(!c){c={name:p.collection,rows:[],categories:new Map()};collections.set(p.collection,c)}
  c.rows.push(p);
  const cat=family(p);let fam=c.categories.get(cat);if(!fam){fam={label:cat,models:new Map()};c.categories.set(cat,fam)}
  const key=String(p.base||p.reference);
  let model=fam.models.get(key);
  if(!model){model={base:key,variants:[]};fam.models.set(key,model)}
  model.variants.push(p);
 }
 return {originals,byRef,collections};
}
function accessoryOptions(info,byRef){
 return (info?.accessories||[]).map(a=>{
  const row=byRef.get(a.reference);
  return {...a,row,priced:!!row&&Number.isFinite(Number(row.price))&&Number(row.price)>0,
   selectable:a.francePageVerified===true&&!!row&&Number(row.price)>0};
 });
}
function open(rows,roomId,onAdd,initial){
 if(typeof document==='undefined'||!Array.isArray(rows)||!rows.some(good)||typeof onAdd!=='function')
  return Promise.reject(Error('Dornbracht : tarif ou callback indisponible'));
 const index=indexRows(rows),$dummy=null;
 const sorted=[...index.collections.keys()].sort((a,b)=>
  (COLLECTION_ORDER.indexOf(a)<0?999:COLLECTION_ORDER.indexOf(a))-
  (COLLECTION_ORDER.indexOf(b)<0?999:COLLECTION_ORDER.indexOf(b))||a.localeCompare(b,'fr'));
 let collection=initial?.collection&&index.collections.has(initial.collection)?initial.collection:(sorted.includes('TARA')?'TARA':sorted[0]);
 let category=initial?.manufacturer==='Dornbracht'?family(initial):'',base=initial?.manufacturer==='Dornbracht'?String(initial.base||initial.reference):'',
 reference=initial?.reference||'',search='',selectedBody='',page=0,busy=false,closed=false;
 const media=DETAIL_CACHE,previews=PHOTO_CACHE,loading=new Set(),failures=new Map(),photoLoading=new Set(),photoTasks=[];
 const thumbnailRequests=new Map();
 let searchTimer=null,detail=null,selectedPhoto=null,visibleObserver=null,modelListCache=null;
 document.querySelector('.dornbracht-modal')?.remove();
 const overlay=document.createElement('div');overlay.className='galassia-modal dornbracht-modal';
 overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Configurateur Dornbracht');
 overlay.innerHTML='<div class="galassia-shell dornbracht-shell">'+
  '<header class="galassia-top"><div><span class="galassia-eyebrow">DORNBRACHT · FAB-DIS 2026</span><h2>Configurer Dornbracht</h2>'+
  '<p>Collection → famille → modèle → finition → accessoires nécessaires pour la France</p></div>'+
  '<button type="button" class="galassia-close" aria-label="Fermer">×</button></header>'+
  '<div class="galassia-body dornbracht-body"><aside class="galassia-collections dornbracht-collections"></aside>'+
  '<main class="galassia-browser dornbracht-browser"><div class="galassia-filters"><div class="galassia-path">Références exactes · photos fabricant · prix publics HT</div>'+
  '<label>Rechercher<input type="search" class="galassia-search" placeholder="Référence, catégorie, désignation…"></label></div>'+
  '<div class="galassia-subfamilies dornbracht-categories"></div><div class="galassia-models dornbracht-models"></div>'+
  '<nav class="dornbracht-pages"></nav></main><section class="galassia-selection dornbracht-selection"></section></div></div>';
 document.body.append(overlay);
 const $=s=>overlay.querySelector(s),$$=s=>[...overlay.querySelectorAll(s)];
 const close=()=>{closed=true;clearTimeout(searchTimer);detail?.controller.abort();selectedPhoto?.controller.abort();cancelThumbnails();photoTasks.length=0;photoLoading.clear();visibleObserver?.disconnect();document.removeEventListener('keydown',key);overlay.remove()};
 const key=e=>{if(e.key==='Escape')close()};
 document.addEventListener('keydown',key);$('.galassia-close').onclick=close;
 overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
 function applyPhotoResponse(ref,info){
  if(info?.ok&&info.reference===ref){
   previews.set(ref,{...info,...(info.image?{}:{retryAt:Date.now()+120000})});
   const baseRef=String(index.byRef.get(ref)?.base||ref.split('-')[0]);
   for(const p of (Array.isArray(info.relatedPhotos)?info.relatedPhotos.slice(0,40):[])){
    if(String(index.byRef.get(p?.reference)?.base||'')!==baseRef||
       !/^https:\/\/media\.cdn\.dornbracht\.com\/v\/[A-Za-z0-9]{6,20}\//.test(p.image||''))continue;
    previews.set(p.reference,{...p,ok:true,photoOnly:true});
   }
  }else previews.set(ref,{ok:false,reference:ref,image:'',retryAt:Date.now()+12000});
 }
 // Manufacturer accessories are checked only for the selected SKU.
 function fetchMedia(ref){
  if(!ref||media.has(ref)||loading.has(ref)||failures.has(ref))return;
  if(detail?.ref&&detail.ref!==ref)detail.controller.abort();
  const controller=new AbortController();
  detail={ref,controller};
  loading.add(ref);
  boundedFetch('/api/dornbracht-product-config?reference='+encodeURIComponent(ref),controller).then(info=>{
    if(!info?.ok||info.reference!==ref)throw Error('Fiche France indisponible');
    if(info.accessories?.some(a=>a.francePageVerified!==true))failures.set(ref,info);
    else media.set(ref,info);
    if(info.image||info.relatedPhotos)applyPhotoResponse(ref,info);
   }).catch(e=>{if(!controller.signal.aborted||e.message==='Délai de vérification dépassé')failures.set(ref,{ok:false,reference:ref,image:'',accessories:[]});})
   .finally(()=>{
    loading.delete(ref);if(detail?.controller===controller)detail=null;
    if(!closed&&overlay.isConnected){updateModelPhoto(ref);if(reference===ref)renderSelection();drainPhotos();}
   });
 }
 // The selected finish gets a direct prioritized photo request, independent
 // from the accessory verification and from the gallery request queue.
 function fetchSelectedPhoto(ref){
  if(selectedPhoto&&(selectedPhoto.ref!==ref||selectedPhoto.controller.signal.aborted)){
   selectedPhoto.controller.abort();selectedPhoto=null;
  }
  const queued=photoTasks.indexOf(ref);
  if(queued>=0){photoTasks.splice(queued,1);photoLoading.delete(ref);}
  if(closed||!ref||readPreview(ref)||prepared(ref)?.image||media.get(ref)?.image||selectedPhoto?.ref===ref)return;
  // Promote an already-started thumbnail without duplicating its HTTP request.
  // Other thumbnails no longer compete with the user's selected finish.
  cancelThumbnails(new Set([ref]));
  const existing=thumbnailRequests.get(ref);
  if(existing){selectedPhoto={ref,controller:existing};return;}
  const controller=new AbortController();
  selectedPhoto={ref,controller};
  boundedFetch('/api/dornbracht-product-media?reference='+encodeURIComponent(ref),controller).then(info=>{
   if(!closed&&!controller.signal.aborted)applyPhotoResponse(ref,info);
  }).catch(e=>{if(reference===ref&&!closed&&(!controller.signal.aborted||e.message==='Délai de vérification dépassé'))applyPhotoResponse(ref,null);})
   .finally(()=>{
    if(selectedPhoto?.controller===controller)selectedPhoto=null;
    if(!closed&&overlay.isConnected){updateModelPhoto(ref);if(reference===ref||readPreview(reference)?.image)refreshSelectedPhoto(reference);drainPhotos();}
   });
 }
 // Cards request only the photo. Accessory verification is not triggered on browsing.
 function fetchPreview(ref){
  if(closed||!ref||readPreview(ref)||prepared(ref)?.image||media.get(ref)?.image||loading.has(ref)||ref===reference)return;
  if(photoLoading.has(ref))return;
  photoLoading.add(ref);
  photoTasks.push(ref);
  drainPhotos();
 }
 function drainPhotos(){
  while(!closed&&!detail&&!selectedPhoto&&thumbnailRequests.size<MAX_PHOTO_REQUESTS&&photoTasks.length){
   const ref=photoTasks.shift(),controller=new AbortController();
   thumbnailRequests.set(ref,controller);
   boundedFetch('/api/dornbracht-product-media?reference='+encodeURIComponent(ref),controller).then(info=>{
     if(!closed&&!controller.signal.aborted)applyPhotoResponse(ref,info);
    }).catch(e=>{if(!closed&&(!controller.signal.aborted||e.message==='Délai de vérification dépassé'))applyPhotoResponse(ref,null);})
    .finally(()=>{
     if(thumbnailRequests.get(ref)===controller){thumbnailRequests.delete(ref);photoLoading.delete(ref);}
     if(selectedPhoto?.controller===controller)selectedPhoto=null;
     if(!closed&&overlay.isConnected){
      updateModelPhoto(ref);
      if(reference===ref||readPreview(reference)?.image)refreshSelectedPhoto(reference);
     }
     drainPhotos();
    });
  }
 }
 function cancelThumbnails(keep=new Set()){
  for(const [ref,controller] of thumbnailRequests){
   if(keep.has(ref))continue;
   thumbnailRequests.delete(ref);photoLoading.delete(ref);controller.abort();
  }
 }
 function updateModelPhoto(ref){
  const product=index.byRef.get(ref);if(!product)return;
  const image=prepared(ref)?.image||readPreview(ref)?.image||media.get(ref)?.image;
  const cards=$$('[data-model]').filter(b=>b.dataset.model===String(product.base||product.reference));
  for(const card of cards){
   const frame=card.querySelector('.galassia-model-photo');
   if(!frame)continue;
   const displayed=frame.querySelector('img');
   if(card.dataset.model===base&&ref!==reference)continue;
   if(!image){if(card.dataset.model===base)frame.textContent='Photo à vérifier';continue;}
   if(displayed&&(card.dataset.model!==base||displayed.getAttribute('src')===image))continue;
   const img=document.createElement('img');img.src=image;img.alt='Modèle '+String(product.base||product.reference);
   img.loading='lazy';img.decoding='async';img.onerror=()=>{if(img.parentNode!==frame)return;img.remove();frame.textContent='Photo indisponible'};
   frame.replaceChildren(img);
  }
 }
 function refreshSelectedPhoto(ref){
  if(reference!==ref)return;
  const panel=$('.dornbracht-selection .galassia-photo');
  const note=$('.dornbracht-selection .galassia-image-note');
  if(!panel||panel.querySelector('img')||!readPreview(ref))return;
  const image=readPreview(ref)?.image;
  if(!image){
   panel.textContent='Visuel exact indisponible';
   if(note)note.textContent=readPreview(ref)?.ok?'Aucune photo certifiée pour cette finition':'Le fabricant ne répond pas pour le moment. Réessayez en rouvrant la fiche.';
   return;
  }
  const img=document.createElement('img');img.src=image;img.alt='Finition exacte Dornbracht '+ref;
  img.fetchPriority='high';img.decoding='async';
  img.onerror=()=>{if(img.parentNode!==panel)return;img.remove();panel.textContent='Visuel exact indisponible';if(note)note.textContent='Aucune photo certifiée pour cette finition';};
  panel.replaceChildren(img);
  if(note)note.textContent='Photo sur la fiche officielle de la référence choisie';
 }
 const available=()=>index.collections.get(collection);
 const categories=()=>[...(available()?.categories.values()||[])].sort((a,b)=>a.label.localeCompare(b.label,'fr'));
 function activeCategory(){
  const values=categories();
  const preferred=['Mitigeurs et mélangeurs','Commandes et thermostatiques','Douchettes et pommes','Douche','Lavabo','Bain','Becs de lavabo'];
  if(!values.some(c=>c.label===category))category=preferred.map(p=>values.find(c=>c.label===p)).find(Boolean)?.label||values[0]?.label||'';
  return values.find(c=>c.label===category);
 }
 function models(){
  const needle=normalize(search.trim()),group=activeCategory();
  if(modelListCache&&modelListCache.group===group&&modelListCache.needle===needle)return modelListCache.list;
  const list=[...(group?.models.values()||[])].filter(m=>!needle||[m.base,...m.variants.flatMap(p=>[p.reference,p.designation,p.finish])].some(x=>normalize(x).includes(needle)))
   .sort((a,b)=>a.base.localeCompare(b.base,'fr',{numeric:true}));
  modelListCache={group,needle,list};return list;
 }
 function activeModel(){
  const list=models();if(!list.some(m=>m.base===base)){
   base=list[0]?.base||'';reference='';selectedBody='';page=0;
  }
  return list.find(m=>m.base===base);
 }
 function variant(){
  const m=activeModel();if(!m)return null;
  if(!m.variants.some(p=>p.reference===reference))reference=m.variants[0]?.reference||'';
  return m.variants.find(p=>p.reference===reference)||null;
 }
 function modelPhoto(m){
  const refs=m.variants.map(v=>v.reference);
  if(m.base===base&&refs.includes(reference))return prepared(reference)?.image||media.get(reference)?.image||readPreview(reference)?.image||'';
  const candidates=refs.map(r=>prepared(r)?.image||media.get(r)?.image||readPreview(r)?.image).filter(Boolean);
  return candidates.find(img=>img.startsWith('/dornbracht-verified/'))||candidates[0]||'';
 }
 function renderCollections(){
  let photoIndex=0;
  $('.dornbracht-collections').innerHTML=sorted.map(name=>{
   const total=index.collections.get(name).rows.length,url=COLL_IMAGES[name]||'';
   const imageIndex=url?photoIndex++:-1,eager=name===collection||(imageIndex>=0&&imageIndex<3);
   const priority=name===collection?'high':imageIndex>=0&&imageIndex<3?'auto':'low';
   return '<button type="button" class="galassia-family'+(collection===name?' active':'')+'" data-collection="'+esc(name)+'">'+
    (url?'<img src="'+esc(url)+'" loading="'+(eager?'eager':'lazy')+'" fetchpriority="'+priority+'" decoding="async" alt="Photo de collection '+esc(name)+'">':'<span class="galassia-no-photo">D</span>')+
    '<span>'+esc(name==='SERIES SPECIFIC'?'Autres produits de séries':name==='ARTICLES GÉNÉRIQUES'?'Articles génériques':name)+
    '<small>'+total.toLocaleString('fr-FR')+' références</small></span></button>';
  }).join('');
  $$('[data-collection]').forEach(b=>b.onclick=()=>{
   collection=b.dataset.collection;category='';base='';reference='';selectedBody='';search='';page=0;$('.galassia-search').value='';render();
  });
 }
 function renderCategories(){
  const cats=categories();activeCategory();
  $('.dornbracht-categories').innerHTML=cats.map(c=>'<button type="button" class="galassia-section'+(category===c.label?' active':'')+
   '" data-category="'+esc(c.label)+'"><strong>'+esc(c.label)+'</strong><small>'+c.models.size+' modèles</small></button>').join('');
  $$('[data-category]').forEach(b=>b.onclick=()=>{category=b.dataset.category;base='';reference='';selectedBody='';page=0;render(false)});
 }
 function renderModels(){
  const list=models();activeModel();
  if(page>Math.floor(Math.max(0,list.length-1)/36))page=0;
  const visible=list.slice(page*36,page*36+36);
  const viewportWidth=root?.innerWidth||1200;
  const eagerCount=viewportWidth<=780?6:viewportWidth<=1050?10:16;
  $('.dornbracht-models').innerHTML=visible.map((m,visibleIndex)=>{
   const photo=modelPhoto(m),min=Math.min(...m.variants.map(v=>Number(v.price)));
   const label=m.variants[0]?.designation||m.base;
   const selected=m.base===base;
   const eager=selected||visibleIndex<eagerCount;
   const priority=selected||visibleIndex<4?'high':visibleIndex<eagerCount?'auto':'low';
   return '<button type="button" class="galassia-model'+(selected?' active':'')+'" data-model="'+esc(m.base)+'">'+
    '<span class="galassia-model-photo">'+(photo?'<img src="'+esc(photo)+'" alt="Modèle '+esc(m.base)+'" loading="'+(eager?'eager':'lazy')+'" fetchpriority="'+priority+'" decoding="async" onerror="this.style.display=\'none\'">':
    '<span class="galassia-no-photo">Photo à vérifier</span>')+'</span><strong>'+esc(label)+'</strong><small>'+
    esc(m.base)+' · '+m.variants.length+' finition(s)</small><small>Dès '+euro(min)+' HT</small></button>';
  }).join('')||'<p class="galassia-empty">Aucune référence dans cette famille.</p>';
  $$('[data-model]').forEach(b=>b.onclick=()=>{base=b.dataset.model;reference='';selectedBody='';renderSelection();renderModels()});
  // Fetch thumbnails only when a card enters view. The selected SKU always
  // goes first; rendering other cards never holds up a current selection.
  visibleObserver?.disconnect();
  const desired=new Set(visible.map(m=>m.variants[0]?.reference).filter(Boolean));
  cancelThumbnails(desired);
  for(let i=photoTasks.length-1;i>=0;i--){
   if(!desired.has(photoTasks[i])){photoLoading.delete(photoTasks[i]);photoTasks.splice(i,1);}
  }
  if(root?.IntersectionObserver){
   const byBase=new Map(visible.map(m=>[m.base,m]));
   visibleObserver=new root.IntersectionObserver(entries=>{
    for(const entry of entries){
     if(!entry.isIntersecting)continue;
     visibleObserver.unobserve(entry.target);
     const m=byBase.get(entry.target.dataset.model);
     if(m&&m.base!==base&&!modelPhoto(m))fetchPreview(m.variants[0]?.reference);
    }
   },{root:$('.dornbracht-models')});
   $$('[data-model]').forEach(card=>visibleObserver.observe(card));
  }
  $('.dornbracht-pages').innerHTML=list.length>36?
   '<button type="button" data-page="-1" '+(!page?'disabled':'')+'>Précédent</button><span>Page '+(page+1)+' / '+Math.ceil(list.length/36)+'</span>'+
   '<button type="button" data-page="1" '+((page+1)*36>=list.length?'disabled':'')+'>Suivant</button>':'';
  $$('[data-page]').forEach(b=>b.onclick=()=>{page+=Number(b.dataset.page);renderModels()});
 }
 function renderSelection(){
  const item=variant(),m=activeModel();
  if(!item){selectedPhoto?.controller.abort();$('.dornbracht-selection').innerHTML='<p class="galassia-empty">Choisissez un modèle Dornbracht.</p>';return}
  if(detail?.ref&&detail.ref!==item.reference)detail.controller.abort();
  const failure=failures.get(item.reference);
  const snapshot=prepared(item.reference);
  const info=(snapshot&&!snapshot.photoOnly?snapshot:null)||media.get(item.reference)||failure,options=accessoryOptions(info,index.byRef);
  const usable=options.filter(o=>o.selectable);
  if(!usable.some(x=>x.reference===selectedBody))selectedBody=usable[0]?.reference||'';
  const body=usable.find(x=>x.reference===selectedBody)?.row;
  const hasNecessary=options.length>0;
  const needsChecking=mayNeedBody(item);
  const pending=loading.has(item.reference),unverified=!info;
  const photoPending=!prepared(item.reference)?.image&&!media.get(item.reference)?.image&&!readPreview(item.reference);
  const missing=!!info&&!info.ok,unconfirmed=options.filter(o=>!o.francePageVerified||!o.priced);
  // An absent photo never blocks a verified product. An unverified required
  // accessory list does: a tariff row alone cannot establish compatibility.
  const blocked=missing||(hasNecessary&&!body)||(needsChecking&&!!info&&!hasNecessary);
  const photo=snapshot?.image||info?.image||readPreview(item.reference)?.image;
  const price=Number(item.price),sum=price+(body?Number(body.price):0);
  const accessoryCards=hasNecessary?'<div class="dornbracht-accessory-options">'+options.map(o=>
   '<button type="button" data-body="'+esc(o.reference)+'" class="dornbracht-body-option'+(o.reference===selectedBody?' active':'')+
   '" '+(!o.selectable?'disabled':'')+'><b>'+esc(o.label||o.row?.designation||'Corps encastré')+'</b>'+
   '<span>Réf. '+esc(o.reference)+'</span><small>'+(o.francePageVerified?(o.priced?euro(o.row.price)+' HT':'Prix non présent dans le tarif 2026'):
     'Fiche produit France non vérifiée · non sélectionnable')+'</small></button>').join('')+'</div>':
   '<p class="dornbracht-missing">'+(pending?'Vérification des accessoires de la fiche officielle…':
      unverified?'Les accessoires nécessaires sont contrôlés avant l’ajout au projet.':
      needsChecking?'Fiche fabricant : corps d’encastrement à confirmer avant ajout.':'Aucun accessoire nécessaire identifié pour cet article.')+'</p>';
  const content='<div class="galassia-photo">'+(photo?'<img src="'+esc(photo)+'" alt="Finition de la référence Dornbracht" fetchpriority="high" onerror="this.replaceWith(document.createTextNode(\'Visuel exact indisponible\'))">':
   '<div class="galassia-no-photo">'+(photoPending?'Chargement du visuel exact…':'Visuel exact indisponible')+'</div>')+'</div>'+
   '<div class="galassia-image-note">'+(photo?'Photo sur la fiche officielle de la référence choisie':
      (photoPending?'Chargement indépendant du visuel de cette finition…':readPreview(item.reference)?.ok?'Aucune photo certifiée pour cette finition':'Visuel non disponible pour le moment'))+'</div>'+
   '<span class="galassia-eyebrow">'+esc(collection)+' · '+esc(category)+'</span><h3>'+esc(item.designation)+'</h3>'+
   '<div class="dornbracht-finishes"><strong>Finition, référence et prix public HT</strong><small>'+
    m.variants.length+' finition'+(m.variants.length>1?'s':'')+' tarifée'+(m.variants.length>1?'s':'')+' pour ce modèle. Sélectionner la référence :</small>'+
    '<div class="dornbracht-finish-tiles" role="group" aria-label="Finitions et prix Dornbracht">'+
    m.variants.slice().sort((a,b)=>String(a.finish||'').localeCompare(String(b.finish||''),'fr')).map(p=>
     '<button type="button" class="dornbracht-finish-tile'+(p.reference===reference?' active':'')+
      '" data-dornbracht-finish="'+esc(p.reference)+'" aria-pressed="'+(p.reference===reference)+'">'+
      '<b>'+esc(p.finish||'Pièce technique sans finition')+'</b><small>'+esc(p.reference)+'</small>'+
      '<strong>'+euro(p.price)+' HT</strong>'+(p.reference===reference?'<span>✓ Sélectionné</span>':'')+'</button>').join('')+'</div>'+
    '<label>Référence exacte<select class="dornbracht-variant">'+m.variants.map(p=>
    '<option value="'+esc(p.reference)+'"'+(p.reference===reference?' selected':'')+'>'+
     esc(p.finish||'Pièce technique sans finition')+' · '+esc(p.reference)+' · '+euro(p.price)+' HT</option>').join('')+'</select></label></div>'+
   '<div class="galassia-summary"><div><span>Référence</span><b>'+esc(item.reference)+'</b></div>'+
    '<div><span>Prix public HT</span><b>'+euro(price)+'</b></div>'+
    (body?'<div><span>Corps '+esc(body.reference)+'</span><b>'+euro(body.price)+'</b></div>':'')+
    '<div><span>Total public HT</span><b>'+euro(sum)+'</b></div>'+
    '<div><span>Remise d’achat</span><b>45 % + 10 % (50,5 % effectifs)</b></div>'+
    '<div><span>Coût d’achat estimé HT</span><b>'+euro(sum*.495)+'</b></div></div>'+
   '<div class="dornbracht-accessory"><strong>Accessoires nécessaires · marché français</strong>'+
    (missing?'<p class="dornbracht-missing">Fiche fabricant incomplète : accessoires nécessaires non vérifiés.</p>':accessoryCards)+
    (failure?'<button type="button" class="tiny dornbracht-retry">Relancer la vérification</button>':'')+
    (unconfirmed.length?'<small>Les références sans fiche française vérifiée ne sont pas disponibles à la sélection.</small>':'')+
    '</div>'+
   '<div class="galassia-docs"><a target="_blank" rel="noopener noreferrer" href="'+esc(info?.manufacturerUrl||item.manufacturerUrl)+'">Voir la fiche Dornbracht France</a>'+
    '<small>Prix et références : FAB-DIS 2026 · complément rattaché à la commande si nécessaire.</small></div>'+
   '<button type="button" class="galassia-add dornbracht-add" '+(busy||pending||blocked?'disabled':'')+'>'+
    (busy?'Ajout…':pending?'Vérification fabricant…':missing?'Fiche fabricant à vérifier':blocked?'Vérifier le corps compatible':unverified?'Vérifier avant ajout':'Ajouter la configuration au projet')+'</button>';
  $('.dornbracht-selection').innerHTML=content;
  const changeFinish=ref=>{if(ref===reference)return;detail?.controller.abort();reference=ref;selectedBody='';renderSelection();updateModelPhoto(reference)};
  const retry=$('.dornbracht-retry');
  if(retry)retry.onclick=()=>{failures.delete(item.reference);fetchMedia(item.reference);renderSelection();};
  $('.dornbracht-variant').onchange=e=>changeFinish(e.target.value);
  $$('[data-dornbracht-finish]').forEach(b=>b.onclick=()=>changeFinish(b.dataset.dornbrachtFinish));
  $$('[data-body]').forEach(b=>b.onclick=()=>{selectedBody=b.dataset.body;renderSelection()});
  $('.dornbracht-add').onclick=async()=>{
   if(busy||blocked||pending)return;
   if(unverified){fetchMedia(item.reference);renderSelection();return;}
   busy=true;renderSelection();
   try{
    const exactPhoto=prepared(item.reference)?.image||info.image||readPreview(item.reference)?.image||'';
    const selected={...item,dornbrachtConfigured:true,dornbrachtSelectedCollection:collection,
     dornbrachtVerifiedBody:body?.reference||'',dornbrachtManufacturerPage:info.manufacturerUrl,
     purchaseDiscount:50.5,image:exactPhoto,images:exactPhoto?[exactPhoto]:[],pdfImage:exactPhoto,
     imageSource:exactPhoto?'Dornbracht officiel · référence exacte':'',imageFinishMatch:exactPhoto?'exact':'missing'};
    root.HydroDornbrachtTechnicalDocs?.apply(selected,info.documents);
    await onAdd(selected,body?{...body,dornbrachtRequiredBody:true,requiredRoughIn:true,purchaseDiscount:50.5}:null,roomId);
    close();
   }catch(e){busy=false;renderSelection();alert('Dornbracht : '+(e.message||e))}
  };
  if(!photo)fetchSelectedPhoto(item.reference);else if(selectedPhoto?.ref!==item.reference)selectedPhoto?.controller.abort();

 }
 function render(resetSearch=true){
  if(closed||!overlay.isConnected)return;
  renderCollections();renderCategories();renderSelection();renderModels();
  if(resetSearch)$('.galassia-search').value=search;
 }
 $('.galassia-search').oninput=e=>{
  const input=e.target,position=input.selectionStart;
  search=input.value;page=0;base='';reference='';selectedBody='';
  clearTimeout(searchTimer);
  searchTimer=setTimeout(()=>{if(closed)return;render(false);input.focus();try{input.setSelectionRange(position,position)}catch{}},180);
 };
 render();
 return Promise.resolve(true);
}
return {open,indexRows,family,mayNeedBody,accessoryOptions,COLL_IMAGES};
});

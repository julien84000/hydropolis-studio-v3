/* Gessi Area Pro-inspired visual explorer. All priced articles are the ORIGINAL Hydropolis tariff objects. */
(function(root){
'use strict';
const SOURCE='https://areapro.gessi.com/fr';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const money=v=>Number(v).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const trusted=v=>/^(https:\/\/|\/(?!\/)|images\/)/i.test(String(v||''))?String(v):'';
const uniq=items=>[...new Set(items)];
function modelBase(p){
 const raw=String(p?.base||p?.reference||'').trim();
 const numeric=/^(\d{5})(?:[.#/_-]?\d{3})?$/.exec(raw);
 if(numeric)return numeric[1];
 const reference=String(p?.reference||'').trim(), m=/^(\d{5})(?:[.#/_-]?\d{3})?$/.exec(reference);
 return m?m[1]:raw;
}
function finishCode(p){
 const explicit=String(p?.finishCode||'').trim();
 if(explicit)return explicit;
 const ref=String(p?.reference||'');
 const b=modelBase(p);
 if(/^\d{5}$/.test(b)&&ref.startsWith(b)){
   const rest=ref.slice(b.length).replace(/^[.#/_-]/,'');
   if(/^\d{3}$/.test(rest))return rest;
 }
 return '';
}
function officialAsset(url,base,finish=''){
 const match=/^https:\/\/(?:gessistorage\.blob\.core\.windows\.net|gessistorage\.azureedge\.net)\/(zil|zi4)\/([^/?#]+)\.(?:png|jpe?g|webp)$/i.exec(String(url||''));
 if(!match||!/^\d{5}$/.test(base))return '';
 const name=match[2].toUpperCase();
 return finish?match[1].toLowerCase()==='zi4'&&name===base+'%23'+finish?url:'':
   match[1].toLowerCase()==='zil'&&name==='PF'+base?url:'';
}
function mediaByModel(payload){
 const map=new Map();
 for(const product of payload?.products||[]){
  const base=String(product?.code||'');
  if(!/^\d{5}$/.test(base))continue;
  const variants=new Map(),finishes=Object.create(null);
  for(const f of product.finishes||[]){
   if(!/^\d{3}$/.test(String(f?.code||'')))continue;
   const photo=officialAsset(f.image,base,f.code);
   if(!photo)continue;
   if(!variants.has(f.code))variants.set(f.code,new Set());
   variants.get(f.code).add(photo);
  }
  for(const [code,images] of variants)if(images.size===1)finishes[code]=[...images][0];
  const image=officialAsset(product.image,base);
  if(image||Object.keys(finishes).length)map.set(base,{image,finishes});
 }
 return map;
}
function exactImage(p,data){
 const b=modelBase(p),code=finishCode(p);
 return officialAsset(data?.officialMedia?.get(b)?.finishes?.[code],b,code)||
   trusted(data?.exactFinishImages?.[b]?.[code]);
}
function findImage(p,data){
 const exact=exactImage(p,data);
 const official=data?.officialMedia?.get(modelBase(p));
 const generic=official?.image||trusted(p?.image)||(Array.isArray(p?.images)?trusted(p.images[0]):'');
 if(exact)return {src:exact,match:'exact',fallback:generic===exact?'':generic};
 if(generic)return {src:generic,match:'illustrative'};
 return {src:'',match:'missing'};
}
function productPage(p){
 const base=modelBase(p),code=finishCode(p);
 if(!/^\d{5}$/.test(base))return SOURCE;
 return SOURCE+'/product/'+base+(code?'?finId='+encodeURIComponent(code):'');
}
function areaUrl(area){return SOURCE+'/'+encodeURIComponent(area?.id||'bathroom')}
function collectionUrl(area,name){
 if(!area||!name)return SOURCE;
 const slug=norm(name)==='gessi316'?'gessi316':String(name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 return areaUrl(area)+'/collections/'+slug;
}
// Keep the existing tariff index compatible while adding verified menu metadata.
function withOfficialMenu(data,menu){
 if(!Array.isArray(menu?.areas)||!menu.areas.length)return data;
 return {...data,areas:menu.areas.map(a=>({id:a.id,name:a.name,note:'Menu officiel Gessi',
   collections:a.collections.map(c=>c.name),collectionDetails:a.collections}))};
}
function collectionDetails(area,name){return area?.collectionDetails?.find(c=>norm(c.name)===norm(name))||null}
function officialPhoto(area,name){return trusted(collectionDetails(area,name)?.image)}
function officialName(source,areas){
 const key=norm(source);
 if(!key)return '';
 let found='';
 for(const a of areas)for(const name of a.collections){
   const n=norm(name);
   if(n===key)return name;
   // Real supplier tariff descriptions occasionally append a series or a catalogue type.
   if(key.startsWith(n)&&key.length>n.length&&n.length>=5&&!found)found=name;
 }
 return found;
}
// Several official collections span multiple universes (e.g. Inciso / Kitchen / Sensor Taps).
// Partition the original tariff objects: never duplicate an SKU across universes.
function selectArea(p,name,areas){
 const allowed=areas.filter(a=>a.collections.some(c=>norm(c)===norm(name)));
 if(allowed.length<=1)return allowed[0];
 const explicit=norm(p?.universe||p?.univers||p?.areaProArea||p?.environment||p?.catalogue||p?.catalog||p?.section||'');
 const chosen=allowed.find(a=>norm(a.id)===explicit||norm(a.name)===explicit);
 if(chosen)return chosen;
 const detail=norm([p?.category,p?.productType,p?.subcategory,p?.family,p?.collection,p?.designation].filter(Boolean).join(' '));
 if(allowed.some(a=>a.id==='kitchen')&&/(cuisine|kitchen|evier|sink)/.test(detail))return allowed.find(a=>a.id==='kitchen');
 if(allowed.some(a=>a.id==='sensor-taps')&&/(electronique|sensor|capteur|infrarouge)/.test(detail))return allowed.find(a=>a.id==='sensor-taps');
 if(allowed.some(a=>a.id==='private-wellness')&&/(wellness|hammam|sauna|spa)/.test(detail))return allowed.find(a=>a.id==='private-wellness');
 // Ambiguous records stay in their default catalogue instead of being copied everywhere.
 return allowed.find(a=>a.id==='bathroom')||allowed[0];
}
function buildIndex(rows,data){
 const areas=data?.areas||[],byName=new Map(),byAreaName=new Map(),unmapped=[];
 for(const p of rows||[]){
   if(p?.manufacturer!=='Gessi')continue;
   const name=officialName(p.collection,areas);
   if(!name){unmapped.push(p);continue}
   const area=selectArea(p,name,areas);
   if(!area){unmapped.push(p);continue}
   const key=norm(name),areaKey=area.id+'|'+key;
   if(!byName.has(key))byName.set(key,[]);
   if(!byAreaName.has(areaKey))byAreaName.set(areaKey,[]);
   byName.get(key).push(p);
   byAreaName.get(areaKey).push(p);
 }
 return {areas,byName,byAreaName,unmapped,total:(rows||[]).filter(p=>p?.manufacturer==='Gessi').length};
}
function listAreaCollections(index,area){
 const entries=(area?.collections||[]).map(name=>({name,details:collectionDetails(area,name),rows:index.byAreaName?.get(area.id+'|'+norm(name))||[]}));
 if(area?.id==='bathroom'&&index.unmapped.length)entries.push({name:'Autres références du tarif',rows:index.unmapped,notOfficial:true});
 return entries;
}
function modelsFor(rows){
 const grouped=new Map();
 for(const p of rows||[]){
   const base=modelBase(p);if(!base)continue;
   if(!grouped.has(base))grouped.set(base,[]);
   grouped.get(base).push(p);
 }
 return [...grouped].map(([base,variants])=>({base,variants})).sort((a,b)=>a.base.localeCompare(b.base,'fr',{numeric:true}));
}
function typesFor(rows){
 const groups=new Map();
 for(const p of rows||[]){
   const name=String(p.productType||p.category||'Autres produits').trim()||'Autres produits';
   if(!groups.has(name))groups.set(name,[]);
   groups.get(name).push(p);
 }
 return [...groups].map(([name,items])=>({name,rows:items})).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
}
function bestPhoto(rows,data){for(const p of rows||[]){const m=findImage(p,data);if(m.src)return m.src}return '';}
function hasPrice(p){const v=Number(p?.totalPrice??p?.price);return Number.isFinite(v)&&v>0}
function card(o){
 const image=o.image?'<img src="'+esc(o.image)+'" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.add(\'gessi-image-error\')">':'';
 const unavailable=o.unavailable?' gessi-no-tariff':'';
 return '<button type="button" class="gessi-card'+unavailable+'" data-action="'+esc(o.action)+'" data-key="'+esc(o.key)+'" '+(o.unavailable?'disabled title="Aucune référence de ce groupe dans le tarif Hydropolis"':'')+'>'+
 '<span class="gessi-card-image">'+image+'<span class="gessi-card-placeholder">Visuel non disponible</span></span>'+
 '<span class="gessi-card-info"><strong>'+esc(o.name)+'</strong><small>'+esc(o.note||'')+'</small></span></button>';
}
function selectionMedia(p,choice){
 if(p?.manufacturer!=='Gessi')return {};
 const code=modelBase(p),finish=finishCode(p);
 const out={};
 const isExact=choice?.photo?.match==='exact'&&!!officialAsset(choice?.photo?.src,code,finish);
 const image=isExact?choice.photo.src:officialAsset(choice?.photo?.src,code)||officialAsset(choice?.photo?.fallback,code);
 if(image)Object.assign(out,{image,images:[image],pdfImage:image,pdfImages:[image],
  imageSource:isExact?'Photo officielle Gessi · finition exacte':'Photo officielle du modèle Gessi · finition illustrative',
  imageFinishMatch:isExact?'exact':'model-only',gessiOfficialSelectionImage:true});
 if(root.HydroVerifiedManufacturerDocs){
  const hydrated=root.HydroVerifiedManufacturerDocs.apply({...p},code);
  for(const key of ['technicalSheetUrl','technicalSheetType','technicalSheetLabel','installationGuideUrl','installationGuideType','installationGuideLabel'])
    if(hydrated[key]&&hydrated[key]!==p[key])out[key]=hydrated[key];
 }
 if(choice?.technicalCode===code&&!out.technicalSheetUrl)Object.assign(out,technicalDocument(p));
 return out;
}
function technicalDocument(p){
 if(p?.manufacturer!=='Gessi')return {};
 const code=modelBase(p);
 if(!/^\d{5}$/.test(code)||p.customTechnicalSheet||p.technicalSheetAsset?.file||p.technicalSheetUrl)return {};
 return {technicalSheetUrl:'/api/gessi/technical-pdf/'+code,technicalSheetType:'pdf',technicalSheetLabel:'Synthèse Gessi · données Area Pro'};
}
function technicalMarkup(record){
 const fields=Array.isArray(record?.technical)?record.technical:[];
 const docs=root.HydroVerifiedManufacturerDocs?.fields({manufacturer:'Gessi'},record?.code)||{};
 const link=(url,label)=>url?'<a class="gessi-site-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+label+' ↗</a>':'';
 const originals=link(docs.sheet,'Fiche fabricant PDF')+link(docs.notice,'Notice de pose PDF')+link(docs.planLink,'Plan coté : source externe');
 if(!fields.length)return originals||'<p class="gessi-tech-empty">Caractéristiques détaillées non communiquées par le service officiel. Consultez la fiche du fabricant pour les PDF disponibles.</p>';
 const exact=!docs.sheet&&/^\d{5}$/.test(String(record?.code||''))?'<a class="gessi-site-link" href="/api/gessi/technical-pdf/'+record.code+'" target="_blank" rel="noopener noreferrer">Ouvrir la synthèse PDF Studio ↗</a>':'';
 return '<dl class="gessi-tech-list">'+fields.slice(0,60).map(x=>'<div><dt>'+esc(x.name)+'</dt><dd>'+esc(x.value)+'</dd></div>').join('')+'</dl>'+
 '<p class="gessi-tech-source">Caractéristiques officielles Gessi'+(exact?' · la synthèse PDF est mise en page par Hydropolis Studio.':'.')+'</p>'+originals+exact;
}
function open(rows,roomId,onAdd){
 const source=(rows||[]).filter(p=>p?.manufacturer==='Gessi');
 if(typeof document==='undefined')throw Error('Navigateur requis');
 const overlay=document.createElement('div');overlay.className='gessi-overlay';overlay.id='gessiAreaProOverlay';
 overlay.innerHTML='<section role="dialog" aria-modal="true" aria-label="Explorateur visuel Gessi" class="gessi-dialog">'+
 '<header class="gessi-top"><div><small>HYDROPOLIS STUDIO · GESSI</small><h2>Area Pro <span>Collections</span></h2></div><button type="button" class="gessi-close" aria-label="Fermer">×</button></header>'+
 '<div class="gessi-layout"><nav class="gessi-menu" aria-label="Univers Gessi"></nav><main class="gessi-main"><div class="gessi-body"><p>Chargement des collections…</p></div></main></div>'+
 '</section>';
 document.body.appendChild(overlay);
 let data=null,index=null,area=null,collection=null,type='',model=null,reference='',stage='areas',search='',page=0;
 const technicalCache=new Map();
 const officialCache=new Map(),officialPending=new Map(),mediaCache=new Map();let activeSeries=null,seed=null;
 function collectionKey(){return collection?.details?.id&&area?.id?area.id+'|'+collection.details.id:'';}
 function scopedMedia(){return {...data,officialMedia:mediaCache.get(collectionKey())};}
 async function loadTechnical(base){
   if(!/^\d{5}$/.test(base))return;
   let record=technicalCache.get(base);
   if(!record){
     try{
       const response=await fetch('/api/gessi/technical/'+base,{headers:{Accept:'application/json'}});
       if(!response.ok)throw Error('Gessi '+response.status);
       const payload=await response.json();
       if(payload.code!==base)throw Error('Référence technique non concordante');
       record=payload;technicalCache.set(base,record);
     }catch(error){
       record={code:base,technical:[]};
       // An upstream failure must not disable pricing, configuration or adding an item.
     }
   }
   if(stage==='finish'&&model?.base===base){
     const target=body.querySelector('#gessi-tech-content');
     if(target)target.innerHTML=technicalMarkup(record);
   }
 }
 function fetchOfficial(params){
  const key=params.toString();
  if(officialCache.has(key))return Promise.resolve(officialCache.get(key));
  if(officialPending.has(key))return officialPending.get(key);
  const request=fetch('/api/gessi/official-products?'+params,{headers:{Accept:'application/json'}})
    .then(r=>{if(!r.ok)throw Error('Gessi '+r.status);return r.json();})
    .then(payload=>{officialCache.set(key,payload);return payload;}).finally(()=>officialPending.delete(key));
  officialPending.set(key,request);return request;
 }
 function loadFamilyMedia(){
  const key=collectionKey();if(!key||mediaCache.has(key))return;
  const curated=seed?.collections?.[collection.details.id];
  if(curated?.area===area.id){
    mediaCache.set(key,mediaByModel(curated));
    return;
  }
  // Start browsing immediately; hydrate priced cards once with manufacturer data.
  mediaCache.set(key,null);
  const params=new URLSearchParams({area:area.id,collection:collection.details.id});
  void fetchOfficial(params).then(payload=>{
   mediaCache.set(key,mediaByModel(payload));
   if(overlay.isConnected&&collectionKey()===key&&['types','models','finish'].includes(stage)){
     const active=document.activeElement,wasSearch=active?.id==='gessi-search',pos=wasSearch?active.selectionStart:null;
     render();
     if(wasSearch){const input=body.querySelector('#gessi-search');if(input){input.focus();if(pos!==null)input.setSelectionRange(pos,pos);}}
   }
  }).catch(()=>{});
 }
 async function loadOfficial(){
  const details=collection?.details;if(!details?.id||!area?.id)return;
  const params=new URLSearchParams({area:area.id,collection:details.id});
  if(activeSeries?.id)params.set('serie',activeSeries.id);
  const key=params.toString(),target=body.querySelector('#gessi-official-results');
  if(!target)return;
  let payload=officialCache.get(key);
  if(!payload){
   try{
    payload=await fetchOfficial(params);
    if(!activeSeries?.id&&collectionKey())mediaCache.set(collectionKey(),mediaByModel(payload));
   }catch(error){
    if(stage==='official'&&body.querySelector('#gessi-official-results'))body.querySelector('#gessi-official-results').innerHTML=
     '<p class="gessi-empty">Catalogue officiel temporairement indisponible. <a href="'+esc(collectionUrl(area,collection.name))+'" target="_blank" rel="noopener noreferrer">Consulter Gessi ↗</a></p>';
    return;
   }
  }
  if(stage!=='official'||!body.querySelector('#gessi-official-results')||key!==new URLSearchParams({
    area:area.id,collection:collection.details.id,...(activeSeries?.id?{serie:activeSeries.id}:{})
   }).toString())return;
  const listed=Array.isArray(payload.products)?payload.products:[];
  const priced=modelsFor(collectionRows());
  const PAGE=36,at=Math.min(page,Math.max(0,Math.ceil(listed.length/PAGE)-1));
  page=at;
  target.innerHTML='<p class="gessi-tech-source">'+listed.length+' références produits issues du fabricant'+
   (payload.incomplete?' sur '+esc(payload.total)+' annoncées — liste partielle, consulter Gessi pour les suivantes':'')+
   '. Les tarifs ne proviennent que du catalogue Hydropolis.</p>'+
   '<div class="gessi-grid gessi-products">'+listed.slice(at*PAGE,(at+1)*PAGE).map(item=>{
    const found=priced.some(x=>x.base===item.code);
    return card({action:'official-model',key:item.code,name:item.code,
     note:(found?'Tarif Hydropolis disponible · ':'Tarif indisponible · ')+(item.description||item.name||'Produit Gessi'),
     image:item.image});
   }).join('')+'</div>'+
   (listed.length>PAGE?'<div class="gessi-pager"><button type="button" id="gessi-official-prev" '+(at===0?'disabled':'')+'>Précédent</button><span>Page '+(at+1)+' / '+Math.ceil(listed.length/PAGE)+'</span><button type="button" id="gessi-official-next" '+((at+1)*PAGE>=listed.length?'disabled':'')+'>Suivant</button></div>':'')+
   '<a class="gessi-site-link" href="'+esc(collectionUrl(area,collection.name))+'" target="_blank" rel="noopener noreferrer">Voir tous les produits sur Area Pro ↗</a>';
  target.querySelectorAll('[data-action="official-model"]').forEach(b=>b.onclick=()=>{
   const found=priced.find(x=>x.base===b.dataset.key);
   if(found){model=found;reference='';stage='finish';render()}
   else root.open?.(SOURCE+'/product/'+encodeURIComponent(b.dataset.key),'_blank','noopener');
  });
  const prev=target.querySelector('#gessi-official-prev'),next=target.querySelector('#gessi-official-next');
  if(prev)prev.onclick=()=>{page-=1;loadOfficial()};
  if(next)next.onclick=()=>{page+=1;loadOfficial()};
 }
 const body=overlay.querySelector('.gessi-body'),menu=overlay.querySelector('.gessi-menu');
 const previousFocus=document.activeElement;
 const close=()=>{overlay.remove();root.removeEventListener('keydown',onKey);previousFocus?.focus?.()};
 const onKey=e=>{
  if(e.key==='Escape'){e.preventDefault();close()}
  if(e.key==='Tab'){
   const controls=[...overlay.querySelectorAll('button:not([disabled]),a[href],input,select')].filter(el=>el.getClientRects().length);
   const first=controls[0],last=controls[controls.length-1];
   if(e.shiftKey&&(document.activeElement===first||!overlay.contains(document.activeElement))){e.preventDefault();last?.focus()}
   else if(!e.shiftKey&&(document.activeElement===last||!overlay.contains(document.activeElement))){e.preventDefault();first?.focus()}
  }
 };
 overlay.querySelector('.gessi-close').focus();
 overlay.querySelector('.gessi-close').onclick=close;
 overlay.onclick=e=>{if(e.target===overlay)close()};
 root.addEventListener('keydown',onKey);
 function collectionRows(){return collection?.rows||[]}
 function typeRows(){return type?collectionRows().filter(p=>String(p.productType||p.category||'Autres produits').trim()===type):collectionRows()}
 function renderMenu(){
   menu.innerHTML='<small class="gessi-menu-heading">EXPLOREZ LES UNIVERS</small>'+index.areas.map(a=>{
     const count=listAreaCollections(index,a).reduce((n,g)=>n+g.rows.length,0);
     return '<button type="button" class="'+(area?.id===a.id?'active':'')+'" data-area="'+esc(a.id)+'">'+esc(a.name)+'<small>'+count.toLocaleString('fr-FR')+'</small></button>';
   }).join('')+'<a href="'+SOURCE+'" target="_blank" rel="noopener noreferrer">Site officiel Gessi Area Pro ↗</a>';
   menu.querySelectorAll('[data-area]').forEach(b=>b.onclick=()=>{area=index.areas.find(a=>a.id===b.dataset.area);collection=null;model=null;type='';stage='collections';search='';page=0;render()});
 }
 function render(){
  if(!overlay.isConnected)return;
  renderMenu();
  if(['types','models','finish'].includes(stage))loadFamilyMedia();
  const viewMedia=scopedMedia();
  const back='<nav class="gessi-crumb" aria-label="Navigation">'+
    '<button type="button" data-stage="areas">Gessi</button>'+
    (area?' <span>›</span> <button type="button" data-stage="collections">'+esc(area.name)+'</button>':'')+
    (collection?' <span>›</span> <button type="button" data-stage="'+(collection.details?.series?.length?'series':'types')+'">'+esc(collection.name)+'</button>':'')+
    (activeSeries&&stage==='official'?' <span>›</span> <span>'+esc(activeSeries.name)+'</span>':'')+
    (type?' <span>›</span> <button type="button" data-stage="models">'+esc(type)+'</button>':'')+
    (model?' <span>›</span> <span>'+esc(model.base)+'</span>':'')+'</nav>';
  let html='',heading='',sub='';
  if(stage==='areas'){
   heading='Choisissez votre univers';sub='L’architecture officielle du menu Gessi Area Pro';
   html='<div class="gessi-grid gessi-univers">'+index.areas.map(a=>{
    const groups=listAreaCollections(index,a),rows=groups.flatMap(g=>g.rows);
    return card({key:a.id,action:'area',name:a.name,note:groups.filter(g=>!g.notOfficial).length+' collections officielles',image:a.collectionDetails?.find(c=>trusted(c.image))?.image||bestPhoto(rows,data)});
   }).join('')+'</div>';
  }else if(stage==='collections'){
   heading=area.name;sub='Collections officielles Gessi · choisissez une collection illustrée';
   html='<div class="gessi-grid gessi-collections">'+listAreaCollections(index,area).map(c=>card({
    action:'collection',key:c.name,name:c.name,note:c.rows.length?modelsFor(c.rows).length+' modèles du tarif':'Pas de référence tarifée',image:officialPhoto(area,c.name)||bestPhoto(c.rows,data)
   })).join('')+'</div><a class="gessi-site-link" href="'+esc(areaUrl(area))+'" target="_blank" rel="noopener noreferrer">Voir toutes les collections sur Area Pro ↗</a>';
  }else if(stage==='series'){
   heading=collection.name;sub='Sous-séries officielles Gessi · sélectionnez les photographies constructeur';
   const series=collection.details?.series||[];
   html='<div class="gessi-grid gessi-collections">'+series.map(c=>card({
    action:'series',key:c.id,name:c.name,image:trusted(c.image),note:'Sous-série officielle · découvrir les produits'
   })).join('')+'</div>'+
   (collectionRows().length?'<button type="button" id="gessi-tariff-models" class="gessi-aux-button">Explorer les '+modelsFor(collectionRows()).length+' modèles tarifés (séries non rapprochées)</button>':'')+
   '<button type="button" id="gessi-entire-collection" class="gessi-aux-button">Voir toute la collection officielle</button>';
  }else if(stage==='official'){
   heading=activeSeries?.name||collection.name;sub='Véritables références et photographies du catalogue Gessi · aucune tarification inventée';
   html='<div id="gessi-official-results"><p>Chargement des produits Gessi…</p></div>';
  }else if(stage==='types'){
   heading=collection.name;sub=collectionRows().length?'Sélectionnez une famille de produits':'Collection officielle · tarif Hydropolis non disponible';
   html=(!collectionRows().length?'<p class="gessi-empty">Les articles de cette collection ne sont pas encore intégrés au tarif Hydropolis. Consultez les références et configurations sur le site officiel Gessi.</p>':'')+'<div class="gessi-grid gessi-types">'+typesFor(collectionRows()).map(c=>card({
    action:'type',key:c.name,name:c.name,note:modelsFor(c.rows).length+' modèles',image:bestPhoto(c.rows,viewMedia)
   })).join('')+'</div><a class="gessi-site-link" href="'+esc(collection.notOfficial?areaUrl(area):collectionUrl(area,collection.name))+'" target="_blank" rel="noopener noreferrer">Voir la collection chez Gessi ↗</a>';
  }else if(stage==='models'){
   heading=type||collection.name;sub=collection.name+' · choisissez un produit avant sa finition';
   const models=modelsFor(typeRows());
   const matching=models.filter(m=>!search||norm(m.base+' '+m.variants[0]?.designation).includes(norm(search)));
   const PAGE=36;page=Math.min(page,Math.max(0,Math.ceil(matching.length/PAGE)-1));
   html='<div class="gessi-searchbar"><label>Rechercher une référence ou un produit <input id="gessi-search" type="search" placeholder="Référence, description…" value="'+esc(search)+'"></label><span>'+matching.length.toLocaleString('fr-FR')+' modèles</span></div>'+
    '<div class="gessi-grid gessi-products">'+matching.slice(page*PAGE,(page+1)*PAGE).map(m=>card({
    action:'model',key:m.base,name:m.base,note:String(m.variants[0]?.designation||m.variants[0]?.category||'Gessi').slice(0,95),image:bestPhoto(m.variants,viewMedia)
    })).join('')+'</div>'+
    (matching.length>PAGE?'<div class="gessi-pager"><button id="gessi-prev" '+(page===0?'disabled':'')+'>Précédent</button><span>Page '+(page+1)+' / '+Math.ceil(matching.length/PAGE)+'</span><button id="gessi-next" '+((page+1)*PAGE>=matching.length?'disabled':'')+'>Suivant</button></div>':'');
   if(!matching.length)html+='<p class="gessi-empty">Aucun résultat dans ce groupe.</p>';
  }else if(stage==='finish'){
   heading='Configurez votre référence';sub=collection.name+' · produit '+model.base;
   const variants=model.variants;
   if(!variants.some(p=>p.reference===reference))reference=variants[0]?.reference||'';
   const p=variants.find(x=>x.reference===reference)||variants[0],pic=findImage(p,viewMedia),code=finishCode(p);
   const officialDocs=root.HydroVerifiedManufacturerDocs?.fields(p,model.base);
   const img=pic.src?'<img src="'+esc(pic.src)+'" '+(pic.fallback?'data-model-fallback="'+esc(pic.fallback)+'" ':'')+'alt="Produit '+esc(model.base)+'">':'';
   html='<div class="gessi-detail"><div class="gessi-large-photo">'+img+'<div class="gessi-image-placeholder">Visuel non disponible</div>'+
    '<small>'+(pic.match==='exact'?'Photographie Gessi correspondant au code finition '+esc(code):pic.match==='illustrative'?'Photo du modèle : la finition représentée peut différer':'Aucune photographie vérifiée pour cette référence')+'</small></div>'+
    '<div class="gessi-configuration"><span class="gessi-kicker">RÉFÉRENCE DE BASE · '+esc(model.base)+'</span><h3>'+esc(p.designation||p.productType||model.base)+'</h3>'+
    '<div class="gessi-reference-list"><span>Finition &amp; référence tarifée</span><div class="gessi-finish-grid" role="group" aria-label="Choisir la finition">'+variants.map(v=>{
      const code=finishCode(v),photo=exactImage(v,viewMedia);
      return '<button type="button" class="gessi-finish-choice" data-finish="'+esc(v.reference)+'" aria-pressed="'+(v.reference===reference)+'">'+
       (photo?'<img class="gessi-finish-product" src="'+esc(photo)+'" alt="" loading="lazy" onerror="this.style.display=\'none\'">':code?'<img class="gessi-finish-swatch" src="https://gessistorage.azureedge.net/finiturethumb/'+encodeURIComponent(code)+'.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'">':'')+
       '<span>'+esc(v.finish||code||'Standard')+'</span><small>'+esc(v.reference)+'</small></button>';
    }).join('')+'</div></div>'+
    '<div class="gessi-swatchbox">'+(code?'<span class="gessi-swatch"><img alt="" src="https://gessistorage.azureedge.net/finiturethumb/'+encodeURIComponent(code)+'.jpg" onerror="this.style.display=\'none\'"></span>':'')+
    '<div><small>FINITION SÉLECTIONNÉE</small><b>'+esc(p.finish||code||'Standard')+'</b></div></div>'+
    '<div class="gessi-selection">Référence finale <b>'+esc(p.reference)+'</b></div>'+
    (hasPrice(p)?'<strong class="gessi-price">'+money(p.totalPrice??p.price)+' <small>HT · tarif Hydropolis</small></strong>':'<p class="gessi-no-price">Prix public non disponible : ajout impossible</p>')+
    (p.internalReference?'<p class="gessi-required">Corps / complément : '+esc(p.internalReference)+' · '+money(Number(p.internalPrice||0))+' HT'+(Number(p.totalPrice)>Number(p.price)?' (prix total indiqué ci-dessus)':'')+'</p>':'')+
    '<section class="gessi-tech-panel" aria-label="Fiche technique Gessi"><h4>Fiche technique du produit</h4><div id="gessi-tech-content" aria-live="polite">'+(officialDocs?.sheet||officialDocs?.notice||officialDocs?.planLink?technicalMarkup({code:model.base}):'Chargement des données fabricant…')+'</div></section>'+
    '<a class="gessi-site-link" href="'+esc(productPage(p))+'" target="_blank" rel="noopener noreferrer">Consulter la fiche Gessi et ses éventuels PDF ↗</a>'+
    '<button id="gessi-add" type="button" class="gessi-add" '+(hasPrice(p)?'':'disabled')+'>Ajouter cette référence au projet</button></div></div>';
  }
  body.innerHTML=back+'<div class="gessi-heading"><span>GESSI · AREA PRO</span><h2>'+esc(heading)+'</h2><p>'+esc(sub)+'</p></div>'+html;
  const large=body.querySelector('.gessi-large-photo img');
  if(large){
    const failed=()=>{
     const label=large.parentNode.querySelector('small');
     if(large.dataset.modelFallback){const url=large.dataset.modelFallback;delete large.dataset.modelFallback;large.src=url;label.textContent='Photo du modèle : la finition représentée peut différer';}
     else{large.parentNode.classList.add('gessi-image-error');label.textContent='Aucune photographie vérifiée n’a pu être affichée';}
    };
    large.addEventListener('error',failed);if(large.complete&&!large.naturalWidth)failed();
  }
  body.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{const st=b.dataset.stage;stage=st;if(st==='areas'){area=null;collection=null;model=null;type=''}else if(st==='collections'){collection=null;model=null;type=''}else if(st==='series'){activeSeries=null;model=null;type=''}else if(st==='types'){model=null;type='';activeSeries=null}else if(st==='models'){model=null}page=0;search='';render()});
  body.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{
    const action=b.dataset.action,key=b.dataset.key;
    if(action==='area'){area=index.areas.find(a=>a.id===key);stage='collections';collection=null;model=null;type=''}
    if(action==='collection'){collection=listAreaCollections(index,area).find(c=>c.name===key);
     activeSeries=null;stage=collection?.details?.series?.length?'series':collectionRows().length?'types':'official';model=null;type=''}
    if(action==='series'){activeSeries=collection.details.series.find(c=>c.id===key);stage='official';model=null;type=''}

    if(action==='type'){type=key;stage='models';model=null}
    if(action==='model'){model=modelsFor(typeRows()).find(m=>m.base===key);reference='';stage='finish'}
    page=0;search='';render();
  });
  const tariffButton=body.querySelector('#gessi-tariff-models');
  if(tariffButton)tariffButton.onclick=()=>{activeSeries=null;type='';stage='types';render()};
  const entireButton=body.querySelector('#gessi-entire-collection');
  if(entireButton)entireButton.onclick=()=>{activeSeries=null;page=0;stage='official';render()};
  if(stage==='official')loadOfficial();
  const inp=body.querySelector('#gessi-search');if(inp)inp.oninput=()=>{search=inp.value;page=0;const pos=inp.selectionStart;render();const next=body.querySelector('#gessi-search');if(next){next.focus();if(pos!==null)next.setSelectionRange(pos,pos)}};
  const prev=body.querySelector('#gessi-prev'),next=body.querySelector('#gessi-next');
  if(prev)prev.onclick=()=>{page=Math.max(0,page-1);render()};
  if(next)next.onclick=()=>{page+=1;render()};
  body.querySelectorAll('[data-finish]').forEach(button=>button.onclick=()=>{
    reference=button.dataset.finish;render();
    [...body.querySelectorAll('[data-finish]')].find(b=>b.dataset.finish===reference)?.focus();
  });
  if(stage==='finish')loadTechnical(model?.base||'');
  const add=body.querySelector('#gessi-add');
  if(add)add.onclick=()=>{
    const p=model.variants.find(v=>v.reference===reference);
    if(!p||!hasPrice(p))return;
    const photo=findImage(p,scopedMedia()),technicalCode=technicalCache.get(model.base)?.technical?.length?model.base:'';
    try{if(photo.src||technicalCode)onAdd(p,{photo,technicalCode});else onAdd(p);close()}catch(e){root.alert?.('Ajout impossible : '+(e?.message||String(e)))}
  };
 }
 Promise.all([
  fetch('/gessi-area-pro-data.json',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Gessi '+r.status);return r.json()}),
  fetch('/gessi-area-pro-menu.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Menu '+r.status);return r.json()}).catch(()=>null),
  fetch('/gessi-verified-product-media.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null)
 ]).then(([legacy,official,verified])=>{
   seed=verified?.schema===1?verified:null;
   const x=withOfficialMenu(legacy,official);
   if(!overlay.isConnected)return;
   data=x;index=buildIndex(source,data);render();
 }).catch(e=>{if(overlay.isConnected)body.innerHTML='<p class="gessi-error">Impossible de charger le menu Gessi : '+esc(e.message)+'</p><a href="'+SOURCE+'" target="_blank" rel="noopener noreferrer">Ouvrir Area Pro ↗</a>'});
 return {brand:'Gessi',rows:source,roomId,close};
}
root.HydroGessiAreaPro= {mediaByModel,selectionMedia,technicalDocument,technicalMarkup,withOfficialMenu,collectionDetails,officialPhoto,open,buildIndex,listAreaCollections,selectArea,modelsFor,typesFor,modelBase,finishCode,findImage,productPage,officialName};
})(window);

/* Alpi: preserve the original product photo and switch only the rendered view. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroAlpiProjectVisual=api;
})(typeof window==='object'?window:null,function(root){
'use strict';
const targets={
 CR:{rgb:[205,207,207],strength:.74,label:'Chrome'},
 NK:{rgb:[173,169,152],strength:.73,label:'Nickel brossé'},
 BR:{rgb:[119,91,67],strength:.83,label:'Vieux bronze'},
 POR:{rgb:[204,164,88],strength:.81,label:'Doré PVD'},
 POS:{rgb:[188,158,99],strength:.81,label:'Or brossé PVD'},
 POI:{rgb:[199,165,101],strength:.82,label:'Or anglais PVD'},
 PGS:{rgb:[94,95,101],strength:.85,label:'Gun metal brossé PVD'},
 BI:{rgb:[235,232,223],strength:.84,label:'Blanc mat'},
 NE:{rgb:[43,40,38],strength:.90,label:'Noir mat'},
 PRS:{rgb:[189,180,167],strength:.78,label:'Perlé PVD'}
};
const localCopies=Object.freeze({
 'https://alpirubinetterie.com/wp-content/uploads/2022/09/LG14600_F-400x600.jpg':'/alpi-model-media/lg14600-cr.webp'
});
const simulationCopies=Object.freeze({
 ...localCopies,
 'https://alpirubinetterie.com/wp-content/uploads/2022/08/LO41100_F-1-400x600.jpg':'/alpi-model-media/lo41100-cr.webp',
 'https://alpirubinetterie.com/wp-content/uploads/2022/08/LO89163_F-400x600.jpg':'/alpi-model-media/lo89163-cr.webp'
});
const bundled=typeof module==='object'&&module.exports?require('./alpi-official-media-index'):root?.HydroAlpiOfficialMedia||{};
const bundledPath=/^\/alpi-official-media\/[0-9a-f]{20}\.webp$/;
const originals=new Map(Object.entries(bundled).map(([remote,local])=>[local,remote]));
function displaySource(value){const src=source(value);return localCopies[src]||bundled[src]||simulationCopies[src]||src;}
function alpi(row){return row?.manufacturer==='Alpi';}
function source(value){
 if(typeof value!=='string'||value.length>800)return '';
 if(/^\/alpi-pdf-media\/[a-z\d]+\.webp$/.test(value)||Object.values(simulationCopies).includes(value)||(bundledPath.test(value)&&originals.has(value)))return value;
 try{
  const u=new URL(value);
  return u.protocol==='https:'&&u.hostname==='alpirubinetterie.com'&&!u.port&&!u.username&&!u.password&&!u.search&&!u.hash
    &&/^\/wp-content\/uploads\//.test(u.pathname)&&/\.(?:png|jpe?g|webp|avif)$/i.test(u.pathname)?u.href:'';
 }catch{return '';}
}
function targetCode(value){const c=String(value||'').trim().toUpperCase();return ({OR:'POR',OI:'POI',OS:'POS'})[c]||c;}
function photoFields(photo){
 const src=source(localCopies[photo?.image]||photo?.image);
 if(!src||!['exact','model'].includes(photo?.kind)||photo.match==='official-facade-preview')return {};
 const exact=photo.kind==='exact';
 return {image:src,images:[src],pdfImage:src,pdfImages:[src],remoteImageUrl:src,remoteImages:[src],
  imageFinishMatch:exact?'exact':'model-only',imageSource:'Alpi · photo du modèle',imageStatus:exact?'Photo fabricant · finition exacte':'Photo du modèle · finition illustrative',
  alpiPhotoReference:photo.reference||'',alpiPhotoMatch:photo.match||''};
}
function supports(p){
 return alpi(p)&&!p.customImage&&p.imageFinishMatch==='model-only'&&!!source(p.image)&&
   !/(?:MBO|MNO|MTL)$/.test(p.reference||'')&&Object.hasOwn(targets,targetCode(p.finishCode));
}
function simulationSource(value){const src=source(value);return simulationCopies[src]||bundled[src]||src;}
function urlFor(p){
 return supports(p)?'/api/alpi-finish-simulation?source='+encodeURIComponent(simulationSource(p.image))+'&finish='+encodeURIComponent(targetCode(p.finishCode))+'&rev=2':'';
}
function view(p){
 if(!alpi(p))return null;
 const src=p.customImage?p.image:source(p.image);
 if(!src)return {src:'',caption:'Photo du modèle non disponible',scope:'none'};
 if(p.customImage)return {src,caption:'Photo personnalisée',scope:'custom'};
 if(p.alpiVisualMode==='simulation'&&supports(p))return {src:urlFor(p),original:src,caption:'Simulation de finition · rendu indicatif non contractuel',scope:'simulation'};
 const exact=p.imageFinishMatch==='exact';
 // Start with the same direct image as the catalogue grid. Proxying is only a fallback.
 return {src:displaySource(src),original:src,caption:exact?'Photo fabricant · finition exacte':'Photo du modèle · finition illustrative',scope:exact?'exact':'model'};
}
function setMode(p,mode){
 if(!alpi(p)||!['photo','simulation'].includes(mode)||(mode==='simulation'&&!supports(p)))return false;
 p.alpiVisualMode=mode;p.imageSimulation=mode==='simulation';
 return true;
}
const pending=new Set();
function fallbackUrl(value){
 const trusted=source(originals.get(value)||value);
 return trusted.startsWith('https://')?'/api/image-proxy?url='+encodeURIComponent(trusted):'';
}
function mount(selected,save,refresh){
 if(!root?.document)return;
 const byId=new Map((selected||[]).filter(alpi).map(p=>[String(p.id),p]));
 for(const label of root.document.querySelectorAll('#roomsEditor .room-product .room-prod-img > label[data-id]')){
  const p=byId.get(String(label.dataset.id));if(!p)continue;
  const actions=label.closest('.room-product')?.querySelector('.image-actions');if(!actions)continue;
  actions.parentElement.querySelector('.alpi-photo-controls')?.remove();
  actions.querySelector('.alpi-add-technical-pdf')?.remove();
  const input=actions.parentElement.querySelector('.article-editor .edit-tech-file');
  if(input&&!p.customTechnicalSheet){
   const upload=root.document.createElement('button');upload.type='button';
   upload.className='tiny alpi-add-technical-pdf';upload.textContent='Ajouter une fiche PDF';
   upload.onclick=()=>{input.closest('details').open=true;input.click();};
   actions.prepend(upload);
  }
  const shown=view(p);if(!shown?.src||shown.scope==='custom')continue;
  const holder=root.document.createElement('div');holder.className='hotbath-photo-controls alpi-photo-controls';
  const group=root.document.createElement('div');group.className='hotbath-photo-tabs';group.setAttribute('role','group');
  group.setAttribute('aria-label','Visuel Alpi '+p.reference);
  const caption=root.document.createElement('small');caption.className='hotbath-photo-caption'+(shown.scope==='simulation'?' simulated':'');
  caption.textContent=shown.caption;
  for(const [mode,name] of [['photo','Photo'],['simulation','Simuler finition']]){
   const b=root.document.createElement('button');b.type='button';b.className='hotbath-photo-mode';b.dataset.mode=mode;b.textContent=name;
   const active=(mode==='simulation')===(shown.scope==='simulation');b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
   b.disabled=(mode==='simulation'&&!supports(p))||pending.has(p);
   if(mode==='simulation'&&b.disabled)b.title=shown.scope==='exact'?'La photo montre déjà la finition sélectionnée.':'Simulation non disponible pour ce visuel ou cette finition.';
   b.onclick=async()=>{
    if(pending.has(p)||active)return;
    if(mode==='simulation'){
     const url=urlFor(p);if(!url)return;
     pending.add(p);b.disabled=true;caption.textContent='Simulation en cours…';
     try{
      const res=await root.fetch(url,{signal:AbortSignal.timeout(18000)});
      if(!res.ok||!/^image\//i.test(res.headers.get('content-type')||''))throw Error('Simulation indisponible sur cette photo.');
      await res.blob();
      if(url!==urlFor(p))return;
     }catch(e){caption.textContent='Simulation indisponible · photo originale conservée';b.disabled=false;return;}
     finally{pending.delete(p);}
    }
    if(setMode(p,mode)){save?.();refresh?.();}
   };
   group.append(b);
  }
  holder.append(group,caption);actions.before(holder);
  if(shown.scope==='simulation'){
    const img=label.querySelector('img');
    img?.addEventListener('error',()=>{if(p.alpiVisualMode==='simulation'){setMode(p,'photo');save?.();refresh?.();}},{once:true});
  }
 }
}
return {alpi,source,displaySource,simulationSource,targets,targetCode,photoFields,view,fallbackUrl,supports,urlFor,setMode,mount};
});

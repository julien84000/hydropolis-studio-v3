(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroTreemmeMedia=api;
})(typeof window==='object'?window:null,function(){
 'use strict';
 // Palette publique du configurateur Treemme (materials.php).
 const palette=Object.freeze({"CC": "#c8c8c8", "DZ": "#C5A06A", "NL": "#d1c6ba", "NN": "#2e2e2e", "NF": "#bfb5aa", "CZ": "#8c8982", "HH": "#655F5C", "SZ": "#c79d8d", "DD": "#f7d380", "UZ": "#D8B56F", "BB": "#fafaf5", "US": "#d2b266", "KK": "#d9c7b4", "PVD01": "#655F5C", "PVD03": "#a87d65", "PVD04": "#d1bc92", "PVD06": "#9e8468", "PVD08": "#806f60", "PVD09": "#ccbf96", "IS": "#cfccc1"});
 const simulationNote='Simulation de finition · rendu indicatif non contractuel';
 function finishTarget(p){
  const code=p?.finishCode;
  const key=p?.treemmeTariff==='inox-2026'&&/^(01|03|04|06|08|09)$/.test(code)?'PVD'+code:code;
  const hex=Object.hasOwn(palette,key)?palette[key]:'';
  return hex?{rgb:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),strength:.92}:null;
 }
 function simulationInput(c){
  const ref=c?.reference||'';
  if(c?.manufacturer!=='Treemme'||!/^[A-Z0-9]{6,24}$/.test(ref)||
    c.imageFinishMatch!=='model-only'||!c.treemmeImageReference||c.treemmeImageReference===ref||
    c.treemmeHandleCode||!composition(c)||c.treemmeImageComposition!==composition(c))return null;
  const source=imageUrl(c.image),target=finishTarget(c);
  return source&&target?{source,target}:null;
 }
 function simulationUrl(c){
  const spec=simulationInput(c);
  return spec?'/api/treemme-finish-simulation/'+c.reference+(spec.source==='/treemme/media/it3601ccpvzz.webp'?'?rev=2':''):'';
 }
 function imageUrl(u){
  try{
   if(/^\/treemme\/media\/[a-zA-Z0-9._/-]+\.(?:webp|png|jpg)$/.test(u)&&!u.includes('..')&&!u.startsWith('/treemme/media/swatch-'))return u;
   const p=new URL(u);
   return p.protocol==='https:'&&p.hostname==='cdn.rubinetterie3m.it'&&/^\/storage\/prodotti\/immagini\//i.test(p.pathname)&&!p.username&&!p.password?p.href:'';
  }catch{return '';}
 }
 function composition(p){
  const seg=String(p?.sourceReference||'').trim().toUpperCase().split(/\s+/);
  if(seg.length<4||seg.join('')!==p?.reference)return '';
  const position=seg[0]==='IT'&&/^RT/.test(seg[1])?3:2;
  if(seg[position]!==p.finishCode)return '';
  // Same mount, dimensions, and handle. Only the metal finish is ignored.
  seg[position]='FIN';
  return seg.join(' ');
 }
 function fields(data,ref){
  const info=data?.variants&&Object.hasOwn(data.variants,ref)?data.variants[ref]:null;
  const u=imageUrl(info?.image);
  if(!u)return null;
  let source;
  try{const x=new URL(info.source);source=x.protocol==='https:'&&['www.rubinetterie3m.it','configuratore.rubinetterie3m.it'].includes(x.hostname)&&!x.username&&!x.password?x.href:'';}catch{}
  if(!source)return null;
  const kind=['render','model-render'].includes(info.kind)?info.kind:'photo';
  return {image:u,imageSource:kind==='render'?'Treemme · rendu officiel de la finition':kind==='model-render'?'Rendu 3D Studio · modèle et finition Treemme':'Treemme · photo fabricant de la référence',
   imageFinishMatch:'exact',treemmeImageKind:kind,treemmeImageReference:ref,treemmeImageSourceUrl:source};
 }
 function pdfUrl(u,type){
  try{
   const p=new URL(u),category=type==='sheet'?'data-sheet':'instruction';
   return p.protocol==='https:'&&p.hostname==='www.rubinetterie3m.it'&&
    p.pathname.startsWith('/fr/prd-'+category+'/')&&/\.pdf$/i.test(p.pathname)&&!p.username&&!p.password?p.href:'';
  }catch{return '';}
 }
 function applyDocuments(p,data){
  if(p?.manufacturer!=='Treemme')return p;
  const x=data?.drawings&&Object.hasOwn(data.drawings,p.reference)?data.drawings[p.reference]:null;
  if(Array.isArray(x)&&/^[a-f0-9]{16}$/.test(x[0])&&Number.isSafeInteger(x[1])&&x[1]>0&&
    !p.drawingUrl&&!p.drawingAsset?.file&&!p.customDrawing)Object.assign(p,{
     drawingUrl:'/treemme/drawings/'+x[0]+'.webp',drawingType:'image',
     drawingLabel:'Plan coté fabricant · extrait du catalogue Treemme',treemmeDrawingSourcePage:x[1]});
  const refs=data?.documents;
  const d=refs&&Object.hasOwn(refs,p.reference)?refs[p.reference]:null;
  if(!d)return p;
  const sheet=pdfUrl(d.technicalSheetUrl,'sheet'),notice=pdfUrl(d.installationGuideUrl,'notice');
  if(sheet&&!p.customTechnicalSheet&&!p.technicalSheetAsset?.file&&!p.technicalSheetUrl)
   Object.assign(p,{technicalSheetUrl:sheet,technicalSheetType:'pdf',technicalSheetLabel:'Fiche fabricant Treemme'});
  if(notice&&!p.installationGuideAsset?.file&&!p.installationGuideUrl)
   Object.assign(p,{installationGuideUrl:notice,installationGuideType:'pdf',installationGuideLabel:'Notice de pose Treemme'});
  return p;
 }
 function applyViewer(p,data){
  const vs=data?.viewers;
  const d=vs&&Object.hasOwn(vs,p.reference)?vs[p.reference]:null;
  if(!d||!/^\w{8,20}$/.test(d.model)||!/^([A-Z]{2}|PVD\d{2})$/.test(d.finish))return;
  const q=new URLSearchParams({model:d.model,lang:'fr'});
  p.treemmeOfficialViewerUrl='https://configuratore.rubinetterie3m.it/?'+q.toString();
  p.treemmeViewerFinish=d.finish;
 }
 function applySwatch(p,data){
  const finish=p.finishCode;
  // The printed stainless-steel tariff drops the PVD prefix. The six codes
  // have a single meaning in this tariff, also for products without a 3D viewer.
  const inoxPvd=p.treemmeTariff==='inox-2026'&&/^(01|03|04|06|08|09)$/.test(finish);
  const code=p.treemmeViewerFinish||(inoxPvd?'PVD'+finish:finish);
  const u=data?.swatches&&Object.hasOwn(data.swatches,code)?data.swatches[code]:null;
  if(u==='https://configuratore.rubinetterie3m.it/images/materials/'+code+'.jpg'||(u&&u==='/treemme/media/swatch-'+code.toLowerCase()+'.webp'))p.treemmeOfficialSwatch=u;
 }
 function hydrate(rows,data){
  const exact=new Map(), exactRefs=new Map();
  let changed=0,illustrations=0;
  const scoped=rows.filter(x=>x?.manufacturer==='Treemme');
  for(const p of scoped){
   applyDocuments(p,data);applyViewer(p,data);applySwatch(p,data);
   const f=fields(data,p.reference);
   if(f&&(!imageUrl(p.image)||p.imageFinishMatch!=='exact'||['render','model-render'].includes(p.treemmeImageKind)&&f.treemmeImageKind==='photo')){
    const previous=imageUrl(p.image);
    if(previous&&p.imageFinishMatch==='model-only'&&previous!==f.image)p.treemmeImageFallback=previous;
    Object.assign(p,f);changed++;
   }
   if(p.imageFinishMatch!=='exact'||!imageUrl(p.image))continue;
   const key=composition(p);
   if(!key)continue;
   exactRefs.set(p.reference,p);
   const existing=exact.get(key);
   if(!existing||existing.finishCode!=='CC'&&p.finishCode==='CC')exact.set(key,p);
  }
  for(const p of scoped){
   if(p.imageFinishMatch==='exact'&&imageUrl(p.image))continue;
   const key=composition(p),previous=exactRefs.get(p.treemmeImageReference);
   const sample=previous&&composition(previous)===key&&previous.image===p.image?previous:exact.get(key);
   if(!sample)continue;
   p.image=sample.image;
   p.imageSource='Treemme · même modèle, finition illustrative';
   p.imageFinishMatch='model-only';
   p.treemmeImageReference=sample.reference;
   p.treemmeImageComposition=composition(sample);
   p.treemmeImageKind=sample.treemmeImageKind;
   illustrations++;
  }
  for(const p of scoped){
   if(imageUrl(p.image))continue;
   const group=data?.modelPhotos&&Object.hasOwn(data.modelPhotos,p.reference)?data.modelPhotos[p.reference]:null;
   const url=imageUrl(group?.image);
   if(!url||!/^\/treemme\/media\//.test(url)||group.material!=='symbol'&&!composition(p))continue;
   const material=group.material,handle=/^K[1236]$/.test(p.treemmeHandleCode||'')?'marble':/^R[O2]$/.test(p.treemmeHandleCode||'')?'crystal':'';
   if(material==='symbol'?p.finishCode!=='ZZ':material==='sample'?p.treemmeHandleCode:(!handle||material!==handle))continue;
   p.image=url;
   p.imageSource=material==='symbol'?'Pictogramme technique Treemme · pas de photo fabricant':handle?'Treemme · même modèle, manette illustrative':'Treemme · même modèle, finition illustrative';
   p.imageFinishMatch='model-only';
   p.treemmeImageKind=material==='symbol'?'pictogram':handle?'handle-illustration':'catalogue-illustration';
   illustrations++;
  }
  return {exact:scoped.filter(p=>p.imageFinishMatch==='exact'&&imageUrl(p.image)).length,
   illustrated:scoped.filter(p=>imageUrl(p.image)).length,changed,illustrations,total:scoped.length};
 }
 function projectImage(p,c){
  if(p?.manufacturer!=='Treemme')return null;
  if(p.customImage||p.customImageAsset?.file)return {src:p.image||'',manual:true};
  const verified=c?.manufacturer==='Treemme'&&c.reference===p.reference&&c.imageFinishMatch==='exact'&&
   (!c.treemmeImageReference||c.treemmeImageReference===p.reference)&&imageUrl(c.image);
  if(verified)return {src:verified,catalogue:c};
  const simulated=c?.reference===p.reference&&p.treemmeVisualMode==='simulation'&&simulationUrl(c);
  return {src:simulated||'',catalogue:simulated?c:null,simulated:!!simulated};
 }
 function applyProjectImage(p,c){
  const view=projectImage(p,c);
  if(!view||view.manual)return false;
  const src=view.src,imgs=src?[src]:[],source=view.simulated?simulationNote:view.catalogue?.imageSource||'';
  const fields={image:src,images:imgs,pdfImage:src,pdfImages:imgs,remoteImageUrl:src,remoteImages:imgs,
   imageSource:source,imageStatus:source||'Visuel de la finition non disponible',imageFinishMatch:view.simulated?'simulation':src?'exact':'missing',
   treemmeImageKind:view.catalogue?.treemmeImageKind||'',treemmeImageReference:view.simulated?view.catalogue.treemmeImageReference:src?p.reference:'',
   treemmeImageSourceUrl:view.catalogue?.treemmeImageSourceUrl||''};
  const changed=Object.keys(fields).some(k=>Array.isArray(fields[k])?
    !Array.isArray(p[k])||p[k].length!==fields[k].length||p[k][0]!==fields[k][0]:p[k]!==fields[k]);
  if(changed)Object.assign(p,fields);
  return changed;
 }
 let pending;
 function load(){
  if(!pending)pending=fetch('/treemme-product-media.json.gz',{cache:'no-cache'}).then(async r=>{
   if(!r.ok||typeof DecompressionStream!=='function')return null;
   return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
  }).catch(()=>{pending=null;return null;});
  return pending;
 }
 return {hydrate,load,imageUrl,composition,applyDocuments,projectImage,applyProjectImage,simulationInput,simulationUrl,simulationNote};
});

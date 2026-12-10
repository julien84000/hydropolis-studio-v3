(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroTreemmeMedia=api;
})(typeof window==='object'?window:null,function(){
 'use strict';
 function imageUrl(u){
  try{
   if(/^\/treemme\/media\/[a-zA-Z0-9._/-]+\.(?:webp|png|jpg)$/.test(u)&&!u.includes('..'))return u;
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
  const kind=info.kind==='render'?'render':'photo';
  return {image:u,imageSource:kind==='render'?'Treemme · rendu officiel de la finition':'Treemme · photo fabricant de la référence',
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
  const u=data.swatches?.[d.finish];
  if(u==='https://configuratore.rubinetterie3m.it/images/materials/'+d.finish+'.jpg')p.treemmeOfficialSwatch=u;
 }
 function hydrate(rows,data){
  const exact=new Map();
  let changed=0,illustrations=0;
  const scoped=rows.filter(x=>x?.manufacturer==='Treemme');
  for(const p of scoped){
   applyDocuments(p,data);applyViewer(p,data);
   const f=fields(data,p.reference);
   if(f&&(!imageUrl(p.image)||p.imageFinishMatch!=='exact'||p.treemmeImageKind==='render'&&f.treemmeImageKind==='photo')){
    const previous=imageUrl(p.image);
    if(previous&&p.imageFinishMatch==='model-only'&&previous!==f.image)p.treemmeImageFallback=previous;
    Object.assign(p,f);changed++;
   }
   if(p.imageFinishMatch!=='exact'||!imageUrl(p.image))continue;
   const key=composition(p);
   if(!key)continue;
   const existing=exact.get(key);
   if(!existing||existing.finishCode!=='CC'&&p.finishCode==='CC')exact.set(key,p);
  }
  for(const p of scoped){
   if(imageUrl(p.image))continue;
   const sample=exact.get(composition(p));
   if(!sample)continue;
   p.image=sample.image;
   p.imageSource='Treemme · même modèle, finition illustrative';
   p.imageFinishMatch='model-only';
   p.treemmeImageReference=sample.reference;
   p.treemmeImageKind=sample.treemmeImageKind;
   illustrations++;
  }
  return {exact:scoped.filter(p=>p.imageFinishMatch==='exact'&&imageUrl(p.image)).length,
   illustrated:scoped.filter(p=>imageUrl(p.image)).length,changed,illustrations,total:scoped.length};
 }
 let pending;
 function load(){
  if(!pending)pending=fetch('/treemme-product-media.json.gz',{cache:'no-cache'}).then(async r=>{
   if(!r.ok||typeof DecompressionStream!=='function')return null;
   return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
  }).catch(()=>{pending=null;return null;});
  return pending;
 }
 return {hydrate,load,imageUrl,composition,applyDocuments};
});

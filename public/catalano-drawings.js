/* Pre-rendered dimensioned drawings, bound to verified Catalano references. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroCatalanoDrawings=api;
})(typeof window==='object'?window:null,function(root){
 'use strict';
 let refs={},sheets={},pending=null,drawingsLoaded=false,sheetsLoaded=false;
 const clean=v=>String(v||'').replace(/\s+/g,'');
 const safePath=/^\/catalano-drawings\/[0-9a-f]{16}\.webp$/;
 const safeSheet=/^https:\/\/www\.ceramicacatalano\.it\/download-cms\/schede-tecniche\/[A-Za-z0-9%_/-]+\.pdf$/;
 const safeSource=/^https:\/\/www\.(?:catalano\.it\/wp-content\/uploads\/2025\/09\/CATALANO-Catalogo-Generale-2024\.pdf#page=\d+|ceramicacatalano\.it\/download-cms\/schede-tecniche\/[A-Za-z0-9%_/-]+\.pdf)$/;
 function load(fetcher=root?.fetch){
   if(drawingsLoaded&&sheetsLoaded)return Promise.resolve(true);
   if(pending)return pending;
   if(!fetcher)return Promise.resolve(false);
   const get=path=>Promise.resolve().then(()=>fetcher(path,{cache:'no-cache'})).then(r=>{
    if(!r.ok)throw Error('HTTP '+r.status);
    return r.json();
   }).then(data=>{
    if(data?.schema!==1||!data.references||typeof data.references!=='object')throw Error('Index invalide');
    return data.references;
   });
   pending=Promise.allSettled([
    drawingsLoaded?null:get('/catalano-drawings-index.json').then(data=>{refs=data;drawingsLoaded=true;}),
    sheetsLoaded?null:get('/catalano-sheets-index.json').then(data=>{sheets=data;sheetsLoaded=true;})
   ]).then(()=>drawingsLoaded||sheetsLoaded).finally(()=>{pending=null;});
   return pending;
 }
 function lookup(row){
   if(row?.manufacturer!=='Catalano')return null;
   const sku=clean(row.reference);
   if(!/^\d{10}$/.test(sku))return null;
   const x=refs[sku];
   if(!x||!/^\d{10}$/.test(x.reference)||sku.slice(0,6)!==x.model||x.reference.slice(0,-4)!==sku.slice(0,-4)||
      x.collection!==row.collection||(row.base&&String(row.base)!==x.model)||!safeSource.test(x.source))return null;
   const url='/catalano-drawings/'+x.id+'.webp';
   if(!safePath.test(url))return null;
   return {drawingUrl:url,drawingType:'image',
    drawingLabel:Number.isInteger(x.page)?'Plan coté Catalano · catalogue p. '+x.page:'Plan coté Catalano · fiche constructeur',
    source:x.source};
 }
 function lookupTechnicalSheet(row){
   if(row?.manufacturer!=='Catalano')return '';
   const sku=clean(row.reference);
   if(!/^\d{10}$/.test(sku))return '';
   const x=sheets[sku];
   if(x&&typeof x.reference==='string'&&/^\d{10}$/.test(x.reference)&&safeSheet.test(x.url)&&
     /^https:\/\/www\.catalano\.it\/en\/products\/[a-z0-9/-]+\/$/.test(x.productPage)&&
     x.collection===row.collection&&(!row.base||String(row.base)===sku.slice(0,6))&&
     ((x.match==='exact'&&sku===x.reference)||(x.match==='listed-variant'&&sku!==x.reference&&sku.slice(0,6)===x.reference.slice(0,6))))return x.url;
   const source=lookup(row)?.source;
   return safeSheet.test(source||'')?source:'';
 }
 function apply(row){
   const fields=lookup(row);
   let changed=false;
   // Direct manufacturer sheets explicitly matched in the validated drawing index.
   // A catalogue page is never passed off as a product datasheet.
   const sheet=lookupTechnicalSheet(row);
   if(sheet&&!row.technicalSheetUrl&&!row.technicalSheetAsset?.file&&!row.customTechnicalSheet){
     Object.assign(row,{technicalSheetUrl:sheet,technicalSheetType:'pdf',technicalSheetLabel:'Fiche technique officielle Catalano'});
     changed=true;
   }
   if(!fields||(row.drawingUrl&&['pdf','image'].includes(row.drawingType)))return changed;
   if(row.drawingUrl&&row.drawingType==='dwg'&&!row.cadDrawingUrl)row.cadDrawingUrl=row.drawingUrl;
   const {source,...drawing}=fields;
   Object.assign(row,drawing,{drawingPage:1});
   return true;
 }
 return {load,lookup,lookupTechnicalSheet,apply,safePath};
});

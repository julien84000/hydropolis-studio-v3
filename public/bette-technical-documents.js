/* Hydropolis Bette manufacturer PDFs, indexed by verified model drawing number. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.HydroBetteTechnicalDocs=api;})(typeof window==='object'?window:null,function(){
'use strict';
const ORIGIN='https://content.my-bette.com/produkt_downloads/';
function modelCode(product){
 if(!/^bette$/i.test(String(product?.manufacturer||'')))return '';
 const variant=product.betteConfiguration;
 const ref=String(product.reference||product.base||'').trim().toUpperCase();
 if(/\bsur[ -]?mesure\b|\bbespoke\b/i.test([product.designation,variant?.option].join(' ')))return '';
 const m=ref.match(/^([A-Z]*\d{4,5}[A-Z0-9]*?)(?:-(\d{3})(?:[A-Z0-9]+(?:,[A-Z0-9]+)*)?|$)$/);
 return m?.[1]||'';
}
function documentHref(relative){
 return relative&&/^[A-Za-z0-9_./%+()-]+\.pdf$/i.test(relative)&&!relative.includes('..')?ORIGIN+relative:'';
}
function resolve(product,index){
 const key=modelCode(product);
 const row=key&&Object.hasOwn(index||{},key)?index[key]:null;
 if(!row)return {};
 const [plan,sheet,guide]=row.map(documentHref);
 if(!plan)return {};
 return {drawingUrl:plan,technicalSheetUrl:sheet,installationGuideUrl:guide};
}
function hydrate(products,index){
 let changed=false;
 for(const product of products||[]){
  const docs=resolve(product,index);
  if(docs.drawingUrl&&!product.drawingUrl){
   Object.assign(product,{drawingUrl:docs.drawingUrl,drawingType:'pdf',drawingLabel:'Dessin 2D officiel Bette',drawingPage:1});changed=true;
  }
  if(docs.technicalSheetUrl&&!product.customTechnicalSheet&&!product.technicalSheetAsset?.file&&!product.technicalSheetUrl){
   Object.assign(product,{technicalSheetUrl:docs.technicalSheetUrl,technicalSheetType:'pdf',technicalSheetLabel:'Fiche technique officielle Bette',technicalSheetPage:1});changed=true;
  }
  if(docs.installationGuideUrl&&!product.installationGuideAsset?.file&&!product.installationGuideUrl){
   Object.assign(product,{installationGuideUrl:docs.installationGuideUrl,installationGuideLabel:'Notice de pose officielle Bette'});changed=true;
  }
 }
 return changed;
}
return {modelCode,resolve,hydrate};
});

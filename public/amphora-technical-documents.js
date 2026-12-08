/* Reference-checked Amphora PDFs from the maker's labelled product downloads. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./amphora-technical-index'):root?.HydroAmphoraTechnicalIndex);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.HydroAmphoraTechnicalDocs=api;})(typeof window==='object'?window:null,function(index){
'use strict';
function referenceBase(reference){
 return String(reference||'').trim().match(/^(RE\d{3}[A-Z0-9]*)(?:\.EXT)?(?:\.(?:BS|BB|BC))?$/i)?.[1]?.toUpperCase()||'';
}
function officialUrl(value){
 try{const u=new URL(String(value));return u.protocol==='https:'&&u.hostname==='www.amphoradesign.it'&&!u.username&&!u.password&&!u.port?u:null;}catch{return null;}
}
function officialPdf(value){
 const u=officialUrl(value);
 return !!u&&u.pathname.startsWith('/wp-content/uploads/')&&/\.pdf$/i.test(u.pathname);
}
function download(row,label){
 if(!row||!officialPdf(row[0]))return null;
 return {url:row[0],pages:Math.max(1,Math.min(100,Number(row[1])||1)),type:'pdf',page:1,label,source:'amphora-official-product-download'};
}
function lookup(reference){
 const row=index?.[referenceBase(reference)];
 return {drawing:download(row?.drawing,'Dessin technique officiel Amphora'),installationGuide:download(row?.guide,'Notice de pose officielle Amphora')};
}
function hydrate(products){
 for(const p of products||[]){
  if(!/^amphora$/i.test(String(p?.manufacturer||'')))continue;
  const docs=lookup(p.reference||p.base);
  const old=officialUrl(p.drawingUrl);
  const broken=!!old&&(!old.pathname.startsWith('/wp-content/uploads/')||!/\.(?:pdf|jpe?g|png|webp)$/i.test(old.pathname));
  if(docs.drawing&&(!p.drawingUrl||broken|| (officialPdf(p.drawingUrl)&&p.drawingUrl!==docs.drawing.url))){
   Object.assign(p,{drawingUrl:docs.drawing.url,drawingType:'pdf',drawingLabel:docs.drawing.label,drawingPage:1});
  }else if(!docs.drawing&&broken){
   Object.assign(p,{drawingUrl:'',drawingType:'',drawingLabel:''});
  }
  if(docs.installationGuide&&!p.installationGuideAsset?.file&&!p.installationGuideUrl){
   Object.assign(p,{installationGuideUrl:docs.installationGuide.url,installationGuideLabel:docs.installationGuide.label});
  }
 }
}
function pageCount(p,field,url){
 if(!/^amphora$/i.test(String(p?.manufacturer||'')))return 1;
 const item=lookup(p.reference||p.base)[field];
 return item?.url===url?item.pages:1;
}
function localPreview(p,url,page){
 if(!/^amphora$/i.test(String(p?.manufacturer||''))||referenceBase(p.reference||p.base)!=='RE044')return '';
 const docs=lookup(p.reference||p.base);
 const n=Number(page);
 if(docs.drawing?.url===url&&n===1)return '/amphora-docs/re044-plan-1.webp';
 if(docs.installationGuide?.url===url&&(n===1||n===2))return '/amphora-docs/re044-guide-'+n+'.webp';
 return '';
}
return {referenceBase,lookup,hydrate,pageCount,officialPdf,localPreview};
});

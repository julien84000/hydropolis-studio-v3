/* Private exact-reference Euro spec sheets. Do not persist bearer credentials in links or project data. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroLefroyEuroSpecs=api;
})(typeof window==='object'?window:null,function(root){
 'use strict';
 const docPath='/api/lefroy-specs/pdf/';
 const SHA=/^[a-f0-9]{64}$/;
 const normal=input=>{
  if(typeof input!=='string'||input.length>75||!/^[A-Za-z0-9 ._\-]+$/.test(input))return '';
  const key=input.toUpperCase().replace(/[ ._\-]/g,'');
  return /^[A-Z0-9]{3,48}$/.test(key)?key:'';
 };
 const activeToken=()=>typeof cloud!=='undefined'&&typeof cloud.token==='string'?cloud.token:'';
 const cleanRefs=raw=>{
  const result=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return result;
  const rows=Object.entries(raw);
  if(rows.length>6000)return result;
  for(const [key,hashes] of rows){
   if(key!==normal(key)||!Array.isArray(hashes)||!hashes.length||hashes.length>4||
     hashes.some(h=>typeof h!=='string'||!SHA.test(h)))continue;
   result[key]=[...new Set(hashes)];
  }
  return result;
 };
 const formatOrderSku=value=>typeof value==='string'&&value===value.trim()&&/^[A-Z0-9][A-Z0-9 ._\-]{1,63}$/.test(value)&&normal(value)?value:'';
 const empty=()=>({references:Object.create(null),orderReferences:Object.create(null)});
 function cleanBundle(raw){
  const references=cleanRefs(raw?.references),orderReferences=Object.create(null);
  if(raw?.orderReferences&&typeof raw.orderReferences==='object'&&!Array.isArray(raw.orderReferences))
   for(const [key,value] of Object.entries(raw.orderReferences))if(Object.hasOwn(references,key)&&formatOrderSku(value))orderReferences[key]=value;
  return {references,orderReferences};
 }
 let state=null;
 async function load({fresh=false,token=activeToken()}={}){
  if(!token||!root)return empty();
  if(!fresh&&state?.token===token&&state.deadline>Date.now())return state.promise;
  const entry={token,deadline:Date.now()+120000};
  state=entry;
  entry.promise=(async()=>{
   try{
    const response=await root.fetch('/api/lefroy-specs/manifest',{headers:{Authorization:'Bearer '+token},
     cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
    if(!response.ok)throw Error('Inventaire des fiches indisponible.');
    const data=await response.json();
    return activeToken()===token?cleanBundle(data):empty();
   }catch{
    if(state===entry)state=null;
    return empty();
   }
  })();
  return entry.promise;
 }
 function docsFor(product,refs){
  if(product?.manufacturer!=='Lefroy Brooks')return [];
  const ref=normal(product.reference||product.labelReference);
  return (refs?.references?.[ref]||[]).filter(h=>typeof h==='string'&&SHA.test(h)).map(sha=>({sha,url:docPath+sha,reference:ref}));
 }
 function orderFor(product,refs){
  if(product?.manufacturer!=='Lefroy Brooks')return '';
  return formatOrderSku(refs?.orderReferences?.[normal(product.reference)]);
 }
 function orderFromNewItem(product){
  return product?.manufacturer==='Lefroy Brooks'?formatOrderSku(product.lefroyEuroOrderReference):'';
 }
 function applyOrderToNewItem(product,refs){
  if(product?.manufacturer==='Lefroy Brooks'){
   delete product.lefroyEuroOrderReference;
   const sku=orderFor(product,refs);
   if(sku)product.lefroyEuroOrderReference=sku;
  }
 }
 function applyToTechnicalSnapshot(items,refs){
  for(const item of items||[]){
   if(item?.manufacturer==='Lefroy Brooks')delete item.lefroyEuroTechnicalSheetUrls;
   const docs=docsFor(item,refs);
   if(!docs.length)continue;
   // This function is called only on a detached technical-export snapshot.
   // Preserve private project uploads, and leave notices and drawings independent.
   if(!item.customTechnicalSheet)item.technicalSheetUrl='';
   item.lefroyEuroTechnicalSheetUrls=docs.map(d=>d.url);
  }
 }
 function renderButtons(host,products,refs){
  if(!host||!root)return;
  host.replaceChildren();
  const shown=new Set();
  for(const item of products||[]){
   const docs=docsFor(item,refs);
   docs.forEach((v,i)=>{
    const key=v.sha+'|'+v.reference;
    if(shown.has(key))return;
    shown.add(key);
    const button=root.document.createElement('button');
    button.type='button';button.className='mg-official lf-euro-spec-download';
    button.textContent='Fiche technique Europe (PDF) · '+v.reference+(docs.length>1?' · '+(i+1):'');
    button.onclick=async()=>{
     const token=activeToken();
     if(!token)return root.alert('Reconnectez-vous pour récupérer ce PDF.');
     button.disabled=true;
     try{
      const response=await root.fetch(v.url,{headers:{Authorization:'Bearer '+token},cache:'no-store',
       credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
      if(!response.ok||activeToken()!==token||!(response.headers.get('content-type')||'').startsWith('application/pdf'))throw Error();
      const blob=await response.blob();
      if(activeToken()!==token||blob.size>10*1024*1024||blob.size<12)throw Error();
      const url=root.URL.createObjectURL(blob),a=root.document.createElement('a');
      a.href=url;a.download='Lefroy-Brooks-Europe-'+v.reference+(docs.length>1?'-'+(i+1):'')+'.pdf';
      root.document.body.append(a);a.click();a.remove();
      root.setTimeout(()=>root.URL.revokeObjectURL(url),45000);
     }catch{root.alert('Fiche technique Europe indisponible. Réessayez.');}
     finally{button.disabled=false;}
    };
    host.append(button);
   });
  }
 }
 return {load,normal,cleanRefs,cleanBundle,docsFor,orderFor,orderFromNewItem,applyOrderToNewItem,applyToTechnicalSnapshot,renderButtons};
});

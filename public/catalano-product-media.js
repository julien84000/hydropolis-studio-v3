/* Client-side Catalano manufacturer SKU photos.
 * Only exact reference, or same manufacturer base + same type + same collection.
 * No arbitrary model search or editorial photos on product cards.
 */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.HydroCatalanoProductMedia=api;})(typeof window==='object'?window:null,function(root){
'use strict';
const cached=new Map(),inflight=new Map();
const sheetPhoto=/^\/catalano-official-photos\/(0511700001|0511750001)\.webp$/;
function trustedImage(url){
 if(sheetPhoto.test(url))return true;
 try{const u=new URL(url);return u.protocol==='https:'&&u.hostname==='www.catalano.it'&&
  /^\/wp-content\/uploads\/\d{4}\/\d{2}\/[^?#]+\.(webp|png|jpe?g)$/i.test(u.pathname);}
 catch{return false}
}
function imageCode(url){
 const local=String(url||'').match(sheetPhoto);if(local)return local[1];
 if(!trustedImage(url))return '';
 const filename=decodeURIComponent(new URL(url).pathname.split('/').pop()).replace(/-\d{2,4}x\d{2,4}(?=\.)/,'');
 if(/^PORTASCIUGAMANI_Elice-35x23_04603600061\.webp$/i.test(filename))return '0460360061';
 const m=filename.match(/(?:^|[_-])(\d{10})(?=\.(webp|png|jpe?g)$)/i);
 if(m)return m[1];
 const dashed=filename.match(/(?:^|[_-])(\d{2})-(\d{4})-?(\d{4})(?=\.(webp|png|jpe?g)$)/i);
 return dashed?dashed[1]+dashed[2]+dashed[3]:'';
}
function fullSize(url){
 if(!trustedImage(url))return '';
 const original=url.replace(/-\d{2,4}x\d{2,4}(?=\.(?:webp|png|jpe?g)$)/i,'');
 return original!==url&&trustedImage(original)?original:'';
}
const cleanRow=row=>row?.manufacturer==='Catalano'&&/^\d{10}$/.test(String(row.reference||''))&&row.base&&row.collection&&row.category;
const officialProduct=url=>/^https:\/\/www\.catalano\.it\/(?:en\/products|prodotti)\/[^?#]+\/$/.test(String(url||''));
const sharedBases={'051170':'051150','051175':'051155','011170':'011150','011175':'011155','072045':'072046','055115':'055105','055100':'055110'};
let tonalitaData=null;
function verify(value,row,scope){
 if(!value||!cleanRow(row)||!trustedImage(value.image))return null;
 if(value.collection!==row.collection||value.category!==row.category||value.base!==row.base)return null;
 if(scope==='exact'){
  if(value.reference!==row.reference||imageCode(value.image)!==row.reference)return null;
 }else if(scope==='shared'){
  const sourceBase=sharedBases[row.base];
  if(!sourceBase||value.reference!==row.reference||
   value.sourceReference!==sourceBase+row.reference.slice(6)||imageCode(value.image)!==value.sourceReference||
   !officialProduct(value.productUrl))return null;
 }else if(scope==='model'){
  if(!String(value.reference).startsWith(row.base))return null;
  if(value.verifiedTile){
   // Manufacturer server binds this photo to a single product tile whose
   // data-codes all share this base + category + collection. Finishes remain
   // indicative; collection hero photographs are not accepted.
   if(imageCode(value.image)||!officialProduct(value.productUrl))return null;
   const name=decodeURIComponent(new URL(value.image).pathname.split('/').pop()).toUpperCase();
   if(/^(?:CATALANO[_-]|SET[_-])/.test(name))return null;
  }else if(imageCode(value.image)!==value.reference)return null;
 }else return null;
 return {src:value.image,image:value.image,scope,sourceReference:value.sourceReference||value.reference,productUrl:value.productUrl||''};
}
function get(row){
 if(!cleanRow(row))return {src:'',scope:'missing'};
 const collection=cached.get(row.collection);
 if(!collection)return {src:'',scope:'missing'};
 return verify(collection.exact?.[row.reference],row,'exact')||
  verify(collection.shared?.[row.reference],row,'shared')||
  verify(collection.models?.[row.base+'|'+row.category],row,'model')||
  {src:'',scope:'missing'};
}
async function load(collection,{fetcher=root?.fetch}={}){
 if(!collection||typeof collection!=='string'||collection.length>100||!fetcher)return false;
 if(collection==='Tonalità'?tonalitaData:cached.has(collection))return true;
 if(inflight.has(collection))return inflight.get(collection);
 const promise=(async()=>{
  try{
   const r=await fetcher('/api/catalano-product-media?collection='+encodeURIComponent(collection),{credentials:'same-origin'});
   if(!r.ok)return false;
   const data=await r.json();
   if(data?.ok!==true||data.collection!==collection)return false;
   if(collection==='Tonalità'){
    if(data.tonalita?.schema!==1||!data.tonalita.references||!data.collections)return false;
    tonalitaData=data.tonalita;
    for(const [name,value] of Object.entries(data.collections)){
     if(value?.collection!==name||!value.exact||!value.models)continue;
     // Keep any better links already served from the individual collection.
     const previous=cached.get(name);
     if(previous)cached.set(name,{...value,exact:{...value.exact,...previous.exact},models:{...value.models,...previous.models},shared:{...value.shared,...previous.shared}});
     else cached.set(name,value);
    }
    return true;
   }
   if(!data.exact||!data.models)return false;
   cached.set(collection,data);return true;
  }catch{return false}
 })();
 inflight.set(collection,promise);
 try{return await promise}finally{inflight.delete(collection)}
}
function setFixture(collection,data){cached.set(collection,data)}
function clear(){cached.clear();inflight.clear();tonalitaData=null}
function tonalita(){return tonalitaData;}
return {get,load,tonalita,fullSize,verify,trustedImage,imageCode,setFixture,clear};
});
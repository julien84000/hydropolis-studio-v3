'use strict';
// The exact French PDP publicly embeds SKU-specific product imagery for every
// other finish of the model. Images never assert compatibility or price.
function readFrenchProduct($,reference){
 const raw=$('#__NUXT_DATA__[type="application/json"]').text();
 if(!raw||raw.length>1500000)return null;
 let data;
 try{data=JSON.parse(raw);}catch{return null;}
 if(!Array.isArray(data))return null;
 const read=i=>Number.isSafeInteger(i)&&i>=0&&i<data.length?data[i]:undefined;
 const root=read(data[0]?.[1]),state=read(read(root?.data)?.[1]);
 const details=read(read(state?.['pdp-init:fr:fr:'+reference])?.details);
 return read(details?.productNumber)===reference?{details,read}:null;
}
const productImage=id=>/^[A-Za-z0-9]{6,20}$/.test(id||'')?'https://media.cdn.dornbracht.com/v/'+id+'///fit-in:500x10000/quality:65/image.webp':'';
function referencePhotos($,reference){
 const data=readFrenchProduct($,reference);
 if(!data)return [];
 const {details,read}=data;
 const rootRef=String(reference).split('-')[0];
 const variants=read(details.variants);
 const entries=[details,...(Array.isArray(variants)?variants.slice(0,40).map(read):[])];
 const links=new Map();
 $('a[href^="/fr-fr/produits/"]').each((_,e)=>{
  try{
   const url=new URL($(e).attr('href'),'https://www.dornbracht.com');
   if(url.hostname==='www.dornbracht.com'&&url.protocol==='https:')links.set(url.pathname.split('/')[3],url.href);
  }catch{}
 });
 const rows=new Map();
 for(const entry of entries){
  const sku=read(entry?.productNumber), alt=read(entry?.formattedProductNumber), code=read(entry?.variantCode);
  if(typeof sku!=='string'||!/^([0-9A-Z]{7,14})(?:-[0-9A-Z]{2,3})?$/.test(sku)||sku.split('-')[0]!==rootRef||
     (sku.includes('-')&&sku.split('-')[1]!==code)||String(alt||'').replace(/\s/g,'')!==sku||rows.has(sku))continue;
  const images=read(entry?.images);
  if(!Array.isArray(images))continue;
  const hero=images.map(read).find(image=>read(image?.type)==='Product Image A (PA)');
  const src=read(read(hero?.medium)?.url);
  let u;
  try{u=new URL(src);}catch{continue;}
  if(u.protocol!=='https:'||u.hostname!=='media.cdn.dornbracht.com')continue;
  const id=u.pathname.match(/^\/v\/([A-Za-z0-9]{6,20})\//)?.[1];
  if(!productImage(id))continue;
  rows.set(sku,{reference:sku,imageId:id,image:productImage(id),
   manufacturerUrl:links.get(sku)||'https://www.dornbracht.com/fr-fr/produits/'+sku,
   title:read(entry?.title)||''});
 }
 const photos=[...rows.values()];
 const frequencies=new Map();
 for(const photo of photos)frequencies.set(photo.imageId,(frequencies.get(photo.imageId)||0)+1);
 // A shared image is not reliable proof of a finish. The exact hero
 // remains usable for its own detail when the page labels it with the SKU.
 return photos.filter(photo=>frequencies.get(photo.imageId)===1);
}
module.exports={readFrenchProduct,referencePhotos,productImage};

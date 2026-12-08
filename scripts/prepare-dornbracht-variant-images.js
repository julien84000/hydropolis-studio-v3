'use strict';
// Usage: node scripts/prepare-dornbracht-variant-images.js folder VAIA [models...]
// The folder contains saved exact French product pages and jobs.tsv with the
// manufacturer reference from the price catalogue. It never requests products.
const fs=require('node:fs'),path=require('node:path');
const cheerio=require('cheerio');
const {referencePhotos}=require('../dornbracht-variant-images');
const root=path.join(__dirname,'..');
const [folder,collection,...include]=process.argv.slice(2);
if(!folder||!collection)throw Error('Missing capture folder or collection');
const pub=path.join(root,'public');
const rows=fs.readdirSync(pub).filter(f=>/^catalog_dornbracht_\d+\.json$/.test(f))
 .flatMap(f=>JSON.parse(fs.readFileSync(path.join(pub,f),'utf8')))
 .filter(r=>r.collection===collection&&Number(r.price)>0);
const SKUs=new Map(rows.map(r=>[r.reference,r]));
const jobs=fs.readFileSync(path.join(folder,'jobs.tsv'),'utf8').trim().split('\n').map(l=>l.split('\t'));
const out={};
for(const [base,ref] of jobs){
 if(include.length&&!include.includes(base))continue;
 const saved=path.join(folder,base+'.html');
 if(!fs.existsSync(saved)||SKUs.get(ref)?.base!==base)continue;
 const $=cheerio.load(fs.readFileSync(saved,'utf8'));
 for(const photo of referencePhotos($,ref)){
  if(SKUs.get(photo.reference)?.base!==base)continue;
  const url=new URL(photo.manufacturerUrl);
  const slug=url.pathname.split('/').slice(4).join('/');
  out[photo.reference]=[photo.imageId,slug,
   +(fs.existsSync(path.join(pub,'dornbracht-verified',photo.reference+'.webp')))];
 }
}
const map=JSON.stringify(Object.fromEntries(Object.entries(out).sort(([a],[b])=>a.localeCompare(b))));
console.log(`/* Exact official Dornbracht France SKU-photo index. Photo only, never accessory validation. */
(function(root,entries){
 const get=ref=>{
  if(!Object.hasOwn(entries,ref))return null;
  const [id,slug,local]=entries[ref];
  const sourceImage='https://media.cdn.dornbracht.com/v/'+id+'///fit-in:500x10000/quality:65/image.webp';
  return {ok:true,reference:ref,image:local?'/dornbracht-verified/'+ref+'.webp':sourceImage,sourceImage,
   manufacturerUrl:'https://www.dornbracht.com/fr-fr/produits/'+ref+(slug?'/'+slug:''),
   source:'Dornbracht officiel · photo de la référence',scope:'reference',photoOnly:true,accessories:[]};
 };
 const api={get,entries};
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.HydroDornbrachtPreparedPhotos=api;
})(typeof window==='object'?window:null,
${map});`);

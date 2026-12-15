'use strict';
// Offline review only. Never serialize source objects or write an active tariff.
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const read=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'../public',name)));
const key=x=>JSON.stringify([x.reference,x.finishCode??'',x.option??'']);
function group(rows){
 const index=new Map();
 for(const row of rows){
  if(typeof row.reference!=='string'||!row.reference.trim()||
     [row.finishCode,row.option].some(v=>v!=null&&typeof v!=='string'))throw Error('Clé de variante invalide');
  const id=key(row);
  if(!index.has(id))index.set(id,[]);
  index.get(id).push(row);
 }
 return index;
}
const valid=x=>Number.isSafeInteger(x?.publicPriceCents)&&x.publicPriceCents>0;
function compare(oldRows,candidates){
 const old=group(oldRows),next=group(candidates);
 const report={added:[],corrected:[],unchanged:[],review:[],absent:[]};
 for(const id of new Set([...old.keys(),...next.keys()])){
  const before=old.get(id)||[],after=next.get(id)||[];
  const x=before[0],y=after[0];
  const status=before.length>1||x?.pricingStatus==='needs-review'?'review':
   !after.length?'absent':after.length!==1||!valid(y)||y.taxBasis!=='HT'||y.currency!=='EUR'||
   y.pricingStatus!=='verified'||!Number.isSafeInteger(y.page)||y.page<1?'review':
   !valid(x)?'added':x.publicPriceCents===y.publicPriceCents?'unchanged':'corrected';
  report[status].push(JSON.parse(id));
 }
 return report;
}
function inventory(){
 const cielo=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../public/cielo-public-prices.json.gz')))).rows;
 const models=read('sanycces-catalogue.json').models;
 const s=read('sira_tariff_2024.json');
 const line=(reference,price,option='')=>({reference,option,publicPriceCents:Math.round(price*100)});
 return {
  Cielo:cielo,
  Sanycces:models.flatMap(m=>(m.variants||[]).filter(v=>v.taxBasis==='HT'&&v.currency==='EUR').map(v=>({...line(v.ref,v.price),finishCode:v.finish}))),
  Sira:[...s.products.map(p=>line(p.code,p.price)),...Object.entries(s.extras).map(([ref,p])=>line(ref,p.price)),
   ...Object.entries(s.arctic).flatMap(([ref,widths])=>Object.entries(widths).map(([width,price])=>line(ref,price,width)))],
  missingModels:models.filter(m=>['Robinetterie','Parois de douche','Receveurs de douche'].includes(m.family)&&!m.variants?.length).map(m=>[m.family,m.id])
 };
}
module.exports={inventory,compare};
if(require.main===module){
 const {missingModels,...brands}=inventory();
 if(!process.argv[2]){
  console.log(JSON.stringify({cieloReview:compare(brands.Cielo,[]).review,missingModels,counts:Object.fromEntries(Object.entries(brands).map(([k,v])=>[k,v.length]))},null,2));
 }else{
  let input;
  try{input=JSON.parse(fs.readFileSync(process.argv[2]));}catch{throw Error('Fichier public illisible')}
  if(!Object.hasOwn(brands,input.brand)||!Array.isArray(input.rows))throw Error('Marque ou lignes invalides');
  const report=compare(brands[input.brand],input.rows);
  console.log(JSON.stringify({counts:Object.fromEntries(Object.entries(report).map(([k,v])=>[k,v.length])),report},null,2));
 }
}

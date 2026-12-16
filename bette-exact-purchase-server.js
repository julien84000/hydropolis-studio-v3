"use strict";

const fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
const {readTerms}=require("./negotiated-supplier-server");
const route="/api/supplier-purchase/bette-exact";
const exactCode=value=>typeof value==="string"&&/^[A-Z0-9][A-Z0-9,-]{1,39}$/.test(value);
const toCents=value=>Number.isFinite(value)&&value>0&&value<=10000000?Math.round(value*100):null;

function buildBetteIndex(config,accessories){
 const index=new Map();
 function add(reference,kind,price,edition){
  const cents=toCents(price);
  if(!exactCode(reference)||!cents||!edition)return;
  const previous=index.get(reference);
  if(!index.has(reference))index.set(reference,{kind,cents,edition});
  else if(previous?.kind!==kind||previous?.cents!==cents||previous?.edition!==edition)index.set(reference,null);
 }
 if(config?.manufacturer==="Bette"&&config?.tariff2027?.pages===358){
  for(const g of config.groups||[]){
   for(const v of g.variants||[]){
    if(v.tariffSourceYear!==2027||v.tariffStatus==="unconfirmed-2027"||v.tariffEffectiveDate!=="2027-01-01"||
       !Number.isInteger(v.tariffSourcePage)||v.tariffSourcePage<1||v.tariffSourcePage>358||
       !["Bain","Douche","Lavabo"].includes(v.category||g.category))continue;
    add(v.reference,"bath",v.price,v.tariffEffectiveDate);
   }
  }
 }
 if(accessories?.source==="Tarif Bette France HT · 01/01/2027"){
  for(const [key,item] of Object.entries(accessories.items||{})){
   if(item.reference===key&&Number.isInteger(item.page)&&item.page>=1&&item.page<=358)add(key,"accessory",item.price,"2027-01-01");
  }
 }
 return index;
}
function loadBetteIndex(){
 const file=name=>fs.readFileSync(path.join(__dirname,"public","brand-data",name),"utf8").trim();
 const read=encoded=>JSON.parse(zlib.gunzipSync(Buffer.from(encoded,"base64"),{maxOutputLength:64*1024*1024}));
 const config=read(["01","02","03"].map(n=>file("bette-config-"+n+".b64")).join(""));
 return buildBetteIndex(config,read(file("bette-compatible-accessories-01.b64")));
}
function validBetteLine(row){
 return row!==null&&typeof row==="object"&&!Array.isArray(row)&&Object.keys(row).every(k=>["reference","catalogUnitCents","quantity"].includes(k))&&
  typeof row.reference==="string"&&row.reference.length<=80&&
  Number.isSafeInteger(row.catalogUnitCents)&&row.catalogUnitCents>=0&&row.catalogUnitCents<=1000000000&&
  Number.isFinite(row.quantity)&&row.quantity>0&&row.quantity<=999;
}
function estimateBetteExact(items,rule,index){
 if(!Array.isArray(items)||!items.length||items.length>400||!items.every(validBetteLine))return {status:"invalid"};
 if(rule?.type!=="category")return {status:"not-configured"};
 if(!index?.size)return {status:"source-unavailable"};
 return {status:"ok",rows:items.map((item,indexNo)=>{
  const match=index.get(item.reference);
  const rate=rule.classes.get(match?.kind);
  if(!match||match.cents!==item.catalogUnitCents||!Number.isSafeInteger(rate))return {index:indexNo,status:"pending"};
  const unitCents=Math.round(match.cents*(1000000-rate)/1000000);
  return {index:indexNo,status:"estimated",unitCents,totalCents:Math.round(unitCents*item.quantity),tariffEffectiveDate:match.edition};
 })};
}
function install(app,{requireAuth,requireAdmin,env=process.env,loadIndex=loadBetteIndex}){
 const rule=readTerms(env.HYDRO_NEGOTIATED_SUPPLIER_TERMS)?.get("bette");
 let index;
 app.post(route,(_req,res,next)=>{
  res.set({"Cache-Control":"private, no-store, max-age=0","Pragma":"no-cache","Surrogate-Control":"no-store","Vary":"Authorization"});next();
 },requireAuth,requireAdmin,(req,res)=>{
  if(rule&&index===undefined){try{index=loadIndex()}catch{index=null;}}
  const out=estimateBetteExact(req.body?.items,rule,index);
  res.status(out.status==="invalid"?400:out.status==="ok"?200:503).json(out);
 });
}
module.exports={buildBetteIndex,loadBetteIndex,estimateBetteExact,install};

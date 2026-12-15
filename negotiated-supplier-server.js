"use strict";

const route="/api/supplier-purchase/estimate";
const blocked=new Set(["marazzi","whitebirk","whitebird","irsap","clou","florim","cedit","alpi","41zero42","treemme","recor","vismaravetro","samo","radaway"]);
const validKey=/^[\p{L}\p{N}][\p{L}\p{N} &.'’_/-]{0,99}$/u;
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const norm=v=>v.normalize("NFC").trim().toLocaleLowerCase("fr");
const key=v=>typeof v==="string"&&validKey.test(v)&&!["__proto__","constructor","prototype"].includes(norm(v));
const rate=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const keys=(v,...allowed)=>Object.keys(v).every(k=>allowed.includes(k));
function readTerms(raw){
 if(typeof raw!=="string"||!raw||Buffer.byteLength(raw)>16000)return null;
 try{
  const v=JSON.parse(raw);
  if(!object(v)||v.schema!=="hydro-supplier-purchase-v1"||!keys(v,"schema","suppliers")||!object(v.suppliers))return null;
  const entries=Object.entries(v.suppliers), out=new Map();
  if(!entries.length||entries.length>80)return null;
  for(const [name,rule] of entries){
   if(!key(name)||blocked.has(norm(name))||out.has(norm(name))||!object(rule))return null;
   let r;
   if(rule.type==="uniform"&&keys(rule,"type","discountPpm")&&rate(rule.discountPpm)&&!["bette","catalano","ceramica cielo","hotbath","zucchetti"].includes(norm(name))){
    r={type:"uniform",discountPpm:rule.discountPpm};
   }else if(rule.type==="collection"&&["hotbath","zucchetti"].includes(norm(name))&&keys(rule,"type","discountPpm","collections")&&rate(rule.discountPpm)&&object(rule.collections)){
    const cs=Object.entries(rule.collections);if(!cs.length||cs.length>40)return null;
    const overrides=new Map();
    for(const [label,bp] of cs){if(!key(label)||!rate(bp)||overrides.has(norm(label)))return null;overrides.set(norm(label),bp);}
    if(!overrides.has(norm(name)==="hotbath"?"archie":"kos"))return null;
    r={type:"collection",discountPpm:rule.discountPpm,overrides};
   }else if(rule.type==="category"&&["bette","catalano","ceramica cielo"].includes(norm(name))&&keys(rule,"type","classes")&&object(rule.classes)){
    const expected=norm(name)==="bette"?["bath","accessory"]:norm(name)==="ceramica cielo"?["furniture","ceramic","solid-surface"]:["sanitaryware","accessory","seat-cover"];
    if(!keys(rule.classes,...expected)||!expected.every(k=>rate(rule.classes[k])))return null;
    r={type:"category",classes:new Map(expected.map(k=>[k,rule.classes[k]]))};
   }else return null;
   out.set(norm(name),r);
  }
  return out;
 }catch{return null;}
}
// Resolve Catalano from an exact, unique public catalogue reference. Do not
// derive a class from a reference prefix, a user-editable quote caption or an unknown family.
function catalanoClasses(rows){
 const out=new Map();
 for(const r of rows){
  if(typeof r.reference!=="string"||!r.reference||r.manufacturer!=="Catalano")continue;
  const label=String(r.designation||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
  const cls=/^(?:Abattant|Siege|Couvercle|Seat|Coprivaso)\b/i.test(label)?"seat-cover":
   r.category==="Accessoires"||/^(?:Siphon|Bonde|Porte[ -]serviettes|Kit)\b/i.test(label)?"accessory":
   (r.category==="WC"&&/^(?:WC|Bidet|Urinal)\b/i.test(label)||
    r.category==="Lavabo"&&/^(?:Lavabo|Vasque|Lave[ -]mains)\b/i.test(label)||
    r.category==="Douche"&&/^Receveur\b/i.test(label)||
    r.category==="Bain"&&/^Baignoire\b/i.test(label))?"sanitaryware":null;
  out.set(r.reference,out.has(r.reference)&&out.get(r.reference)!==cls?null:cls);
 }
 return out;
}
function cieloClasses(tariffRows){
 const out=new Map();
 for(const r of tariffRows){
  const sku=[r.reference,r.finishCode].filter(Boolean).join(" ").trim();
  if(!sku||!r.collection||r.pricingStatus!=="public-source")continue;
  const label=norm(String(r.designation||""));
  const type=String(r.customsCode||"");
  const mixed=/\b(?:cabinet|vanity|meuble)\b.*\b(?:with|including|avec)\s+(?:(?:an?|integrated|ceramic)\s+)*(?:wash\s?basin|basin|vasque)\b/i.test(label);
  const fixture=!mixed&&(type==="69109000"||!type&&/\b(?:ceramic|ceramique)\b/.test(label)&&/\b(?:wc|bidet|wash\s?basin|vasque|lavabo|receveur)\b/.test(label)&&!/\b(?:top|lid|cap|drain|bonde|solid surface)\b/.test(label));
  const furnitureMaterial=/\b(?:lacquered|wooden|wood essence|plywood|laqu[eé]e?|bois)\b/.test(label);
  const cabinet=(type==="94036090"||!type&&furnitureMaterial)&&!mixed&&/\b(?:cabinet|vanity|meuble|floor module)\b/i.test(label)&&
   !/\b(?:top|mirror|hinge|frame|cladding|shelf|spare|support|kit|door for|vasque incluse)\b/i.test(label);
  const solidSurface=!mixed&&/\bsolid[\s-]+surface\b/i.test(label)&&(!type||/^(?:39221000|39229000|39249000)$/.test(type));
  const cls=solidSurface?"solid-surface":fixture?"ceramic":cabinet?"furniture":null;
  const k=sku+"|"+norm(r.collection);
  out.set(k,out.has(k)&&out.get(k)!==cls?null:cls);
 }
 return out;
}
function loadCieloClasses(){
 const fs=require("node:fs"),path=require("node:path"),zlib=require("node:zlib");
 const book=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,"public/cielo-public-prices.json.gz"))));
 const {pricingIndex}=require("./public/cielo-configurator");
 const rows=[...pricingIndex(book).values()].flat();
 // The verified standalone LGVA ceramic, missing in Excel, is also used
 // in the quote configurator (manufacturer price-list n°33, p.614).
 if(book.edition==="2025 / n°33"&&!rows.some(r=>r.reference==="LGVA"&&norm(r.collection)==="le giare")){
  rows.push({reference:"LGVA",collection:"Le Giare",designation:"WC à poser Le Giare",customsCode:"69109000",pricingStatus:"public-source"});
 }
 return cieloClasses(rows);
}
function itemValid(r){
 return object(r)&&keys(r,"manufacturer","reference","collection","category","betteAccessory","configuredBette","catalogUnitCents","quantity")&&
  key(r.manufacturer)&&["reference","collection","category"].every(k=>typeof r[k]==="string"&&r[k].length<=120&&!/[<>\u0000-\u001f]/.test(r[k]))&&
  ["betteAccessory","configuredBette"].every(k=>typeof r[k]==="boolean")&&
  Number.isSafeInteger(r.catalogUnitCents)&&r.catalogUnitCents>=0&&r.catalogUnitCents<=1000000000&&
  typeof r.quantity==="number"&&Number.isFinite(r.quantity)&&r.quantity>0&&r.quantity<=999;
}
function estimate(items,rules,catalano,cielo=new Map()){
 if(!rules)return {status:"not-configured"};
 if(!Array.isArray(items)||!items.length||items.length>400||!items.every(itemValid))return {status:"invalid"};
 const rows=items.map((r,index)=>{
  const maker=norm(r.manufacturer),rule=rules.get(maker);
  if(!rule)return {index,status:"not-managed"};
  let bp;
  if(rule.type==="uniform")bp=rule.discountPpm;
  else if(rule.type==="collection"){
   if(r.collection.trim())bp=rule.overrides.get(norm(r.collection))??rule.discountPpm;
  }else if(maker==="bette"){
   const cat=norm(r.category);
   const cls=r.betteAccessory||["accessoire","accessoires"].includes(cat)?"accessory":
    r.configuredBette||["bain","baignoire","baignoires","lavabo","douche"].includes(cat)?"bath":null;
   bp=rule.classes.get(cls);
  }else if(maker==="catalano")bp=rule.classes.get(catalano.get(r.reference));
  else if(maker==="ceramica cielo")bp=rule.classes.get(cielo.get(r.reference.trim()+"|"+norm(r.collection)));
  if(!rate(bp)||r.catalogUnitCents===0)return {index,status:"pending"};
  const unitCents=Math.round(r.catalogUnitCents*(1000000-bp)/1000000);
  return {index,status:"estimated",unitCents,totalCents:Math.round(unitCents*r.quantity)};
 });
 return {status:"ok",rows};
}
function install(app,{requireAuth,requireAdmin,env=process.env}){
 const rules=readTerms(env.HYDRO_NEGOTIATED_SUPPLIER_TERMS);
 const categories=rules?.has("catalano")?catalanoClasses(require("./public/catalog_catalano.json")):new Map();
 const cielo=rules?.has("ceramica cielo")?loadCieloClasses():new Map();
 const privateResponse=(_req,res,next)=>{
  res.set({"Cache-Control":"private, no-store, max-age=0","Pragma":"no-cache","Surrogate-Control":"no-store","Vary":"Authorization"});next();
 };
 app.post(route,privateResponse,requireAuth,requireAdmin,(req,res)=>{
  const out=estimate(req.body?.items,rules,categories,cielo);
  res.status(out.status==="invalid"?400:out.status==="not-configured"?503:200).json(out);
 });
}
module.exports={readTerms,estimate,catalanoClasses,cieloClasses,loadCieloClasses,install};

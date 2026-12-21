"use strict";

const {readSanyccesPurchaseTerms}=require("./sanycces-purchase-server");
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
    const expected=norm(name)==="bette"?["bath","accessory"]:norm(name)==="ceramica cielo"?["furniture","ceramic"]:["sanitaryware","accessory","seat-cover"];
    // Preserve the two existing Cielo rates while the optional third key is configured.
    if(norm(name)==="ceramica cielo"&&Object.hasOwn(rule.classes,"solid-surface"))expected.push("solid-surface");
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
// Cielo manufacturer tariff 2025 / n°33: reviewed Solid Surface entries.
// Tuples are source row, full SKU/finish and compatible customs code; raw
// material names were used for evidence only, not for runtime classification.
const cieloSolidSurfaceRows=Object.freeze({
 "accessori":[[18,"ACBI","39249000"],[31,"ACM12","39249000"],[32,"ACM30","39249000"],[33,"ACM50","39249000"],[34,"ACM72","39249000"],[35,"ACMP1","39249000"],[36,"ACMP2","39249000"],[37,"ACMP3","39249000"],[38,"ACMP4","39249000"],[39,"ACMP5","39249000"]],
 "arcadia":[[420,"CIBELE BI","39229000"],[421,"CIBELE AN","39229000"],[422,"CIBELE BR","39229000"],[423,"CIBELEL BI","39229000"],[424,"CIBELEL AN","39229000"],[425,"CIBELEL BR","39229000"],[426,"CIBELEL AG","39229000"],[427,"CIBELEL AV","39229000"],[428,"CIBELEL BA","39229000"],[429,"CIBELEL CM","39229000"],[430,"CIBELEL LN","39229000"],[431,"CIBELEL LV","39229000"],[432,"CIBELEL PM","39229000"],[433,"DABAT BI","39229000"],[434,"DABAT AN","39229000"],[435,"DABAT BR","39229000"],[436,"DABAT AG","39229000"],[437,"DABAT AV","39229000"],[438,"DABAT BA","39229000"],[439,"DABAT CM","39229000"],[440,"DABAT LN","39229000"],[441,"DABAT LV","39229000"],[442,"DABAT PM","39229000"],[443,"FEBAT BI","39229000"],[444,"FEBAT AN","39229000"],[445,"FEBAT BR","39229000"],[446,"FEBAT AG","39229000"],[447,"FEBAT AV","39229000"],[448,"FEBAT BA","39229000"],[449,"FEBAT CM","39229000"],[450,"FEBAT LN","39229000"],[451,"FEBAT LV","39229000"],[452,"FEBAT PM","39229000"]],
 "elle":[[1191,"ELM50","39229000"]],
 "i catini":[[2249,"CABATBZ","39221000"],[2250,"CABATBZ BR","39221000"],[2251,"CABATBZ AN","39221000"],[2252,"CABATBZ AG","39221000"],[2253,"CABATBZ AV","39221000"],[2254,"CABATBZ BA","39221000"],[2255,"CABATBZ CM","39221000"],[2256,"CABATBZ LN","39221000"],[2257,"CABATBZ LV","39221000"],[2258,"CABATBZ PM","39221000"],[2259,"CABATCM","39221000"],[2260,"CABATCM BR","39221000"],[2261,"CABATCM AN","39221000"],[2262,"CABATCM AG","39221000"],[2263,"CABATCM AV","39221000"],[2264,"CABATCM BA","39221000"],[2265,"CABATCM CM","39221000"],[2266,"CABATCM LN","39221000"],[2267,"CABATCM LV","39221000"],[2268,"CABATCM PM","39221000"],[2269,"CABATNM","39221000"],[2270,"CABATNM BR","39221000"],[2271,"CABATNM AN","39221000"],[2272,"CABATNM AG","39221000"],[2273,"CABATNM AV","39221000"],[2274,"CABATNM BA","39221000"],[2275,"CABATNM CM","39221000"],[2276,"CABATNM LN","39221000"],[2277,"CABATNM LV","39221000"],[2278,"CABATNM PM","39221000"],[2279,"CABAT","39221000"],[2280,"CABAT BR","39221000"],[2281,"CABAT AN","39221000"],[2282,"CABAT AG","39221000"],[2283,"CABAT AV","39221000"],[2284,"CABAT BA","39221000"],[2285,"CABAT CM","39221000"],[2286,"CABAT LN","39221000"],[2287,"CABAT LV","39221000"],[2288,"CABAT PM","39221000"],[2755,"CASBATBZ","39221000"],[2756,"CASBATBZ BR","39221000"],[2757,"CASBATBZ AN","39221000"],[2758,"CASBATBZ AG","39221000"],[2759,"CASBATBZ AV","39221000"],[2760,"CASBATBZ BA","39221000"],[2761,"CASBATBZ CM","39221000"],[2762,"CASBATBZ LN","39221000"],[2763,"CASBATBZ LV","39221000"],[2764,"CASBATBZ PM","39221000"],[2765,"CASBATCM","39221000"],[2766,"CASBATCM BR","39221000"],[2767,"CASBATCM AN","39221000"],[2768,"CASBATCM AG","39221000"],[2769,"CASBATCM AV","39221000"],[2770,"CASBATCM BA","39221000"],[2771,"CASBATCM CM","39221000"],[2772,"CASBATCM LN","39221000"],[2773,"CASBATCM LV","39221000"],[2774,"CASBATCM PM","39221000"],[2775,"CASBATNM","39221000"],[2776,"CASBATNM BR","39221000"],[2777,"CASBATNM AN","39221000"],[2778,"CASBATNM AG","39221000"],[2779,"CASBATNM AV","39221000"],[2780,"CASBATNM BA","39221000"],[2781,"CASBATNM CM","39221000"],[2782,"CASBATNM LN","39221000"],[2783,"CASBATNM LV","39221000"],[2784,"CASBATNM PM","39221000"],[2785,"CASBAT","39221000"],[2786,"CASBAT BR","39221000"],[2787,"CASBAT AN","39221000"],[2788,"CASBAT AG","39221000"],[2789,"CASBAT AV","39221000"],[2790,"CASBAT BA","39221000"],[2791,"CASBAT CM","39221000"],[2792,"CASBAT LN","39221000"],[2793,"CASBAT LV","39221000"],[2794,"CASBAT PM","39221000"]],
 "sella":[[6399,"SEPO BI","39249000"],[6400,"SEPO AN","39249000"],[6401,"SEPO BR","39249000"],[6402,"SEPOSF BI","39249000"],[6403,"SEPOSF AN","39249000"],[6404,"SEPOSF BR","39249000"]],
 "siwa":[[7182,"SWM10","39249000"],[7183,"SWM20","39249000"]]
});
function cieloSolidSurfaceSourceKeys(edition){
 const exact=new Set();
 if(edition!=="2025 / n°33")return exact;
 for(const [collection,rows] of Object.entries(cieloSolidSurfaceRows)){
  for(const [row,sku,code] of rows)exact.add([collection,row,sku,code].join("|"));
 }
 return exact;
}
function cieloClasses(tariffRows,edition){
 const out=new Map(),solidSurfaceKeys=cieloSolidSurfaceSourceKeys(edition);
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
  const solidSurface=solidSurfaceKeys.has([norm(r.collection),r.workbookRow,sku,type].join("|"));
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
 return cieloClasses(rows,book.edition);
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
// The estimates already round each net line as the margin panel does.
// Use their sum for the grouped supplier order, not a second rounded discount.
function sanyccesOrder(items,rows,terms){
 if(terms.thresholdBasis!=="net"||terms.freeShippingThreshold===null)return null;
 const selected=items.flatMap((item,i)=>norm(item.manufacturer)==="sanycces"?[rows[i]]:[]);
 if(!selected.length)return null;
 const thresholdCents=Math.round(terms.freeShippingThreshold*100);
 if(selected.some(row=>row.status!=="estimated"))return {thresholdCents,netCents:null,freightCents:null,status:"pending"};
 const netCents=selected.reduce((sum,row)=>sum+row.totalCents,0);
 const freightCents=netCents>=thresholdCents?0:terms.belowThresholdShipping===null?null:Math.round(terms.belowThresholdShipping*100);
 return {thresholdCents,netCents,freightCents,status:netCents>=thresholdCents?"franco":freightCents===null?"pending":"priced"};
}
function install(app,{requireAuth,requireAdmin,env=process.env}){
 const sanyccesTerms=readSanyccesPurchaseTerms(env);
 let rules=readTerms(env.HYDRO_NEGOTIATED_SUPPLIER_TERMS);
 if(sanyccesTerms.discountPercent!==null){
  rules??=new Map();
  rules.set("sanycces",{type:"uniform",discountPpm:Math.round(sanyccesTerms.discountPercent*10000)});
 }
 const categories=rules?.has("catalano")?catalanoClasses(require("./public/catalog_catalano.json")):new Map();
 const cielo=rules?.has("ceramica cielo")?loadCieloClasses():new Map();
 const privateResponse=(_req,res,next)=>{
  res.set({"Cache-Control":"private, no-store, max-age=0","Pragma":"no-cache","Surrogate-Control":"no-store","Vary":"Authorization"});next();
 };
 app.post(route,privateResponse,requireAuth,requireAdmin,(req,res)=>{
  const out=estimate(req.body?.items,rules,categories,cielo);
  if(out.status==="ok"&&sanyccesTerms.discountPercent!==null){
   const sanycces=sanyccesOrder(req.body.items,out.rows,sanyccesTerms);
   if(sanycces)out.sanyccesOrder=sanycces;
  }
  res.status(out.status==="invalid"?400:out.status==="not-configured"?503:200).json(out);
 });
}
module.exports={readTerms,estimate,catalanoClasses,cieloClasses,loadCieloClasses,install};

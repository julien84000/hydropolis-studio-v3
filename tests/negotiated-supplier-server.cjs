"use strict";
const assert=require("node:assert/strict"), express=require("express");
const {readTerms,estimate,catalanoClasses,loadCieloClasses,cieloClasses,install}=require("../negotiated-supplier-server");
const config={schema:"hydro-supplier-purchase-v1",suppliers:{
  Sanycces:{type:"uniform",discountPpm:123400},
  Hotbath:{type:"collection",discountPpm:234500,collections:{Archie:345600}},
  Zucchetti:{type:"collection",discountPpm:345600,collections:{KOS:456700}},
  Bette:{type:"category",classes:{bath:111100,accessory:222200}},
  Catalano:{type:"category",classes:{sanitaryware:321000,accessory:432100,"seat-cover":543200}}
}};
const env={HYDRO_NEGOTIATED_SUPPLIER_TERMS:JSON.stringify(config)};
const rules=readTerms(env.HYDRO_NEGOTIATED_SUPPLIER_TERMS);
assert.equal(rules.size,5);
for(const manufacturer of ["Marazzi","Whitebirk","IRSAP","Clou"]){
 assert.equal(readTerms(JSON.stringify({...config,suppliers:{[manufacturer]:{type:"uniform",discountPpm:123400}}})),null);
}
assert.equal(readTerms(JSON.stringify({...config,suppliers:{Bette:{type:"uniform",discountPpm:123400}}})),null);
assert.equal(readTerms(JSON.stringify({...config,suppliers:{Zucchetti:{type:"collection",discountPpm:123400,collections:{Unrelated:234500}}}})),null);
assert.equal(readTerms('{ "schema":"hydro-supplier-purchase-v1","suppliers":{"__proto__":{}}}'),null);
const item=(manufacturer,overrides={})=>({manufacturer,reference:"sample",collection:"",category:"",betteAccessory:false,configuredBette:false,catalogUnitCents:10000,quantity:2,...overrides});
const rows=[
 item("Sanycces"),item("Hotbath",{collection:"aRCHIE"}),item("Zucchetti",{collection:"KOS"}),item("Zucchetti"),
 item("Bette",{configuredBette:true}),item("Bette",{configuredBette:true,betteAccessory:true}),item("Bette",{category:"Accessoires"}),
 item("Bette",{category:"Unclassified"}),item("Catalano",{reference:"seat"}),item("Catalano",{reference:"fixture"}),item("Catalano",{reference:"drain"}),item("Catalano"),
 item("Marazzi"),item("Whitebirk"),item("IRSAP")
];
const categories=catalanoClasses([
 {manufacturer:"Catalano",reference:"seat",category:"Accessoires",designation:"Abattant de test"},
 {manufacturer:"Catalano",reference:"fixture",category:"Douche",designation:"Receveur H3"},
 {manufacturer:"Catalano",reference:"drain",category:"Douche",designation:"Bonde"}
]);
const prices=estimate(rows,rules,categories);
assert.deepEqual(prices.rows.map(r=>r.unitCents??r.status),[8766,6544,5433,"pending",8889,7778,7778,"pending",4568,6790,5679,"pending","not-managed","not-managed","not-managed"]);
assert.equal(prices.rows[0].totalCents,17532);
const fractional=readTerms(JSON.stringify({...config,suppliers:{Bette:{type:"category",classes:{bath:123450,accessory:222200}}}}));
assert.equal(estimate([item("Bette",{configuredBette:true,catalogUnitCents:100000})],fractional,categories).rows[0].unitCents,87655);

assert.equal(estimate([item("Sanycces",{quantity:0})],rules,categories).status,"invalid");
assert.equal(estimate(rows,null,categories).status,"not-configured");
const cieloRule=readTerms(JSON.stringify({...config,suppliers:{"Ceramica Cielo":{type:"category",classes:{furniture:112200,ceramic:331100,"solid-surface":224400}}}}));
const cielo=loadCieloClasses();
assert.ok(cielo.size>10000);
assert.equal(cielo.get("TIMOCC TL|arcadia"),"furniture");
assert.equal(cielo.get("THLAT|theo"),"ceramic");
assert.equal(cielo.get("ITVAK FU|itaca"),"ceramic");
assert.equal(cielo.get("LGVA|le giare"),"ceramic");
assert.ok([...cielo].some(([k,v])=>k.startsWith("ITMTSSXL ")&&v==="furniture"));
assert.ok([...cielo].some(([k,v])=>k.startsWith("ITRPN")&&v===null));
assert.deepEqual(estimate([
 item("Ceramica Cielo",{reference:"THLAT",collection:"Theo",category:"Meubles"}),
 item("Ceramica Cielo",{reference:"TIMOCC TL",collection:"Arcadia",category:"Lavabo"}),
 item("Ceramica Cielo",{reference:"THLAT XX",collection:"Theo"}),
 item("Ceramica Cielo",{reference:"THLAT",collection:"Autre"})
],cieloRule,categories,cielo).rows.map(r=>r.unitCents??r.status),[6689,8878,"pending","pending"]);
const examples=cieloClasses([
 {reference:"A",collection:"Test",customsCode:"94036090",designation:"cabinet with ceramic washbasin",pricingStatus:"public-source"},
 {reference:"B",collection:"Test",customsCode:"94036090",designation:"frame and plywood cladding",pricingStatus:"public-source"},
 {reference:"C",collection:"Test",customsCode:"39221000",designation:"solid surface bathtub",pricingStatus:"public-source"}
]);
assert.deepEqual([...examples.values()],[null,null,null]);
assert.equal(cielo.get("CABATBZ BR|i catini"),"solid-surface");
assert.equal(cielo.get("SWM10|siwa"),"solid-surface");
assert.notEqual(cielo.get("LGBAT|le giare"),"solid-surface");
assert.equal(estimate([item("Ceramica Cielo",{reference:"CABATBZ BR",collection:"I Catini",catalogUnitCents:10000})],cieloRule,categories,cielo).rows[0].unitCents,7756);

(async()=>{
 const app=express();app.use(express.json());
 const requireAuth=(req,res,next)=>{
  if(!req.get("authorization"))return res.sendStatus(401);
  req.user={role:req.get("authorization")==="Bearer isolated-admin"?"admin":"member"};next();
 };
 const requireAdmin=(req,res,next)=>req.user?.role==="admin"?next():res.sendStatus(403);
 install(app,{requireAuth,requireAdmin,env:{...env,SANYCCES_DISCOUNT_PERCENT:"50",SANYCCES_FRANCO_EUR:"400",SANYCCES_FRANCO_BASIS:"net"}});
 const srv=app.listen(0,"127.0.0.1");
 try{
  await new Promise(resolve=>srv.once("listening",resolve));
  const url="http://127.0.0.1:"+srv.address().port+"/api/supplier-purchase/estimate";
  const send=authorization=>fetch(url,{method:"POST",headers:{"Content-Type":"application/json",...(authorization?{authorization}:{})},body:JSON.stringify({items:[rows[0]]})});
  for(const [role,status] of [[undefined,401],["Bearer isolated-member",403],["Bearer isolated-admin",200]]){
   const res=await send(role);assert.equal(res.status,status);
   assert.match(res.headers.get("cache-control"),/private, no-store/);
   if(status===200)assert.deepEqual(await res.json(),{status:"ok",rows:[{index:0,status:"estimated",unitCents:5000,totalCents:10000}],sanyccesOrder:{thresholdCents:40000,netCents:10000,freightCents:null,status:"pending"}});
   else assert.doesNotMatch(await res.text(),/8766|123400|Sanycces/);
  }
  const post=async(items,user="isolated-admin")=>{
   const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",authorization:"Bearer "+user},body:JSON.stringify({items})});
   return res;
  };
  const sany=(cents,quantity=1)=>item("Sanycces",{catalogUnitCents:cents,quantity});
  const roundedFranco=await (await post([sany(39999,2),rows[0]])).json();
  assert.equal(roundedFranco.rows[0].unitCents,20000);
  assert.equal(roundedFranco.sanyccesOrder.status,"franco");
  const before=await (await post([sany(79998),rows[1]])).json();
  assert.deepEqual(before.sanyccesOrder,{thresholdCents:40000,netCents:39999,freightCents:null,status:"pending"});
  const at=await (await post([sany(30000),sany(50000),rows[1]])).json();
  assert.equal(at.rows[2].unitCents,6544);
  assert.deepEqual(at.sanyccesOrder,{thresholdCents:40000,netCents:40000,freightCents:0,status:"franco"});
  const unknown=await (await post([sany(100000),sany(0)])).json();
  assert.deepEqual(unknown.sanyccesOrder,{thresholdCents:40000,netCents:null,freightCents:null,status:"pending"});
  assert.equal((await post([sany(80000)],"isolated-member")).status,403);
  console.log("Conditions privées : validation, priorité des catégories, refus membre/anonyme et aucun cache.");
 }finally{srv.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

assert.equal([...cielo.values()].filter(x=>x==="solid-surface").length,132);
assert.equal(cielo.get("CIBELEL BI|arcadia"),"solid-surface");
assert.equal(cielo.get("CABAT AV|i catini"),"solid-surface");
assert.equal(cielo.get("ACBI|accessori"),"solid-surface");
assert.equal(cielo.get("ACDI BZ|accessori"),null);
const sampleSolidRow=item("Ceramica Cielo",{reference:"CIBELEL BI",collection:"Arcadia",category:"WC"});
const unknownSolidFinish=item("Ceramica Cielo",{reference:"CIBELEL XX",collection:"Arcadia",category:"Solid Surface"});
const ceramicRow=item("Ceramica Cielo",{reference:"THLAT",collection:"Theo"});
const furnitureRow=item("Ceramica Cielo",{reference:"TIMOCC TL",collection:"Arcadia"});
const supplierRules=(classes)=>readTerms(JSON.stringify({...config,suppliers:{"Ceramica Cielo":{type:"category",classes}}}));
const estimateCases=(rules)=>estimate([sampleSolidRow,unknownSolidFinish,ceramicRow,furnitureRow],rules,categories,cielo).rows.map(r=>r.unitCents??r.status);
assert.deepEqual(estimateCases(cieloRule),[7756,"pending",6689,8878]);
assert.deepEqual(estimateCases(supplierRules({furniture:112200,ceramic:331100})),["pending","pending",6689,8878]);
assert.equal(supplierRules({furniture:112200,ceramic:331100,"solid-surface":"224400"}),null);
const auditedRow={reference:"CIBELEL",finishCode:"BI",collection:"Arcadia",workbookRow:423,customsCode:"39229000",pricingStatus:"public-source"};
assert.equal(cieloClasses([auditedRow],"2025 / n°33").get("CIBELEL BI|arcadia"),"solid-surface");
assert.equal(cieloClasses([auditedRow],"2027").get("CIBELEL BI|arcadia"),null);
for(const edits of [{workbookRow:999}, {finishCode:"XX"},{collection:"Test"},{customsCode:"39221999"}]){
 assert.ok([...cieloClasses([{...auditedRow,...edits,designation:"solid surface bathtub"}],"2025 / n°33").values()].every(x=>x===null));
}
assert.equal(cieloClasses([auditedRow,{...auditedRow,workbookRow:999}],"2025 / n°33").get("CIBELEL BI|arcadia"),null);

// V186 Arcadia: the two parent models are verified Solid Surface for
// each printed finish; their required separate waste never inherits it.
const arcadia=["DABAT","FEBAT"].flatMap(ref=>["BI","AN","BR","AG","AV","BA","CM","LN","LV","PM"].map(finish=>item("Ceramica Cielo",{reference:ref+" "+finish,collection:"Arcadia"})));
const waste=item("Ceramica Cielo",{reference:"SHCOMEC",collection:"Ricambi e accessori"});
assert.deepEqual(estimate([...arcadia,waste],cieloRule,categories,cielo).rows.map(r=>r.unitCents??r.status),[...Array(20).fill(7756),"pending"]);

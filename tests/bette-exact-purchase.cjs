"use strict";
const assert=require("node:assert/strict"), express=require("express");
const {buildBetteIndex,loadBetteIndex,estimateBetteExact,install}=require("../bette-exact-purchase-server");
const {readTerms}=require("../negotiated-supplier-server");
const payload={schema:"hydro-supplier-purchase-v1",suppliers:{Bette:{type:"category",classes:{bath:121100,accessory:232200}}}};
const env={HYDRO_NEGOTIATED_SUPPLIER_TERMS:JSON.stringify(payload)};
const rule=readTerms(env.HYDRO_NEGOTIATED_SUPPLIER_TERMS).get("bette");
const base={manufacturer:"Bette",tariff2027:{pages:358},groups:[{category:"Bain",variants:[
 {reference:"1234-000",price:100,tariffSourceYear:2027,tariffSourcePage:78,tariffEffectiveDate:"2027-01-01"},
 {reference:"1111-000",price:120,tariffSourceYear:2027,tariffSourcePage:55,tariffEffectiveDate:"2027-01-01"},
 {reference:"2222-000",price:100,tariffSourceYear:2026,tariffEffectiveDate:"2026-01-01"},
 {reference:"3333-000",price:100,tariffSourceYear:2027,tariffStatus:"unconfirmed-2027",tariffSourcePage:75,tariffEffectiveDate:"2027-01-01"}
]}]};
const acc={source:"Tarif Bette France HT · 01/01/2027",items:{
 "B060-901":{reference:"B060-901",page:55,price:100},
 "1111-000":{reference:"1111-000",page:54,price:120},
 "B999-000":{reference:"B999-901",page:55,price:100},
 "B888-000":{reference:"B888-000",page:0,price:100}
}};
const idx=buildBetteIndex(base,acc);
const line=(reference,catalogUnitCents=10000,quantity=2)=>({reference,catalogUnitCents,quantity});
const input=["1234-000","B060-901","1111-000","2222-000","3333-000","B999-000","B888-000","1234-000AE","B060-000"].map(x=>line(x));
input.push(line("1234-000",9999));
assert.deepEqual(estimateBetteExact(input,rule,idx).rows.map(r=>r.totalCents??r.status),[17578,15356,...Array(8).fill("pending")]);
assert.deepEqual(estimateBetteExact(input,null,idx),{status:"not-configured"});
assert.deepEqual(estimateBetteExact(input,rule,new Map()),{status:"source-unavailable"});
assert.deepEqual(estimateBetteExact([{...input[0],category:"accessoire"}],rule,idx),{status:"invalid"});
assert.deepEqual(estimateBetteExact([{...input[0],quantity:0}],rule,idx),{status:"invalid"});
const real=loadBetteIndex();
assert.ok(real.size>50000);
assert.equal(real.get("7350-401T2").kind,"bath");
assert.equal(real.get("B060-901").kind,"accessory");
async function routeChecks(secret,expectedAdmin){
 const app=express();app.use(express.json());
 const requireAuth=(req,res,next)=>!req.get("authorization")?res.sendStatus(401):next();
 const requireAdmin=(req,res,next)=>req.get("authorization")==="Bearer isolated-admin"?next():res.sendStatus(403);
 let loadCount=0;
 install(app,{requireAuth,requireAdmin,env:secret,loadIndex:()=>{loadCount++;return idx;}});
 const server=app.listen(0,"127.0.0.1");
 try{
  await new Promise(resolve=>server.once("listening",resolve));
  for(const [role,status] of [[undefined,401],["Bearer isolated-member",403],["Bearer isolated-admin",expectedAdmin]]){
   const res=await fetch("http://127.0.0.1:"+server.address().port+"/api/supplier-purchase/bette-exact",{method:"POST",
    headers:{"Content-Type":"application/json",...(role?{Authorization:role}:{})},body:JSON.stringify({items:input})});
   assert.equal(res.status,status);assert.match(res.headers.get("cache-control"),/private, no-store/);
   if(status!==200)assert.doesNotMatch(await res.text(),/17578|15356|121100|232200/);
   else assert.equal((await res.json()).rows[0].totalCents,17578);
  }
  assert.equal(loadCount,expectedAdmin===200?1:0);
 }finally{server.close();}
}
Promise.resolve().then(()=>routeChecks(env,200)).then(()=>routeChecks({},503)).then(()=>console.log("Comparaison Bette : source exacte, ambiguïtés et protection admin vérifiées.")).catch(e=>{console.error(e);process.exitCode=1;});

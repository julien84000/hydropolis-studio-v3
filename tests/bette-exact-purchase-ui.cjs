"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const ui=fs.readFileSync(path.join(__dirname,"../public/app.js"),"utf8");
const start=ui.indexOf("let betteExactMarginSnapshot"),end=ui.indexOf("function renderMarginDashboard(){",start);
assert.ok(start>0&&end>start);
const dashboardEnd=ui.indexOf("function bindGeodisClientFreight(){",end);
assert.ok(dashboardEnd>end);
assert.match(ui.slice(end,dashboardEnd),/renderBetteExactMargin\(\);/);
const script=ui.slice(start,end);
function driver(){
 let panel=null;const requests=[];
 const controls={active:true};
 const host={insertAdjacentElement(_,rhs){panel=rhs;}};
 const $=sel=>sel==="#view-margin"?{classList:{contains:()=>controls.active}}:sel==="#marginKpis"?host:sel==="#betteExactMargin"?panel:sel==="#betteExactMargin [role=status]"?panel?.children[1]:null;
 const document={createElement:()=>({children:[],textContent:"",setAttribute(){},append(...nodes){this.children.push(...nodes)},remove(){panel=null}})};
 const state={selected:[],commercial:{supplierDiscounts:{Bette:50}}},cloud={user:{role:"admin"},token:"session-test",currentProjectId:"A"};
 const sent=[];
 const ctx=vm.createContext({document,$,state,cloud,euro:n=>n.toFixed(2),isRealSelectedProduct:()=>true,itemQuantity:p=>p.qty,quoteLineNetUnit:p=>p.sale,catalogPurchaseBase:p=>p.catalog,
  authRequest(_,args){sent.push(JSON.parse(args.body));return new Promise((resolve,reject)=>requests.push({resolve,reject}));}});
 vm.runInContext(script,ctx);
 return {controls,state,cloud,sent,requests,render:ctx.renderBetteExactMargin,text:()=>panel?.children[1]?.textContent};
}
const row=(id,fields={})=>({id,manufacturer:"Bette",reference:"1234-000",qty:2,sale:150,catalog:100,...fields});
const ok=(net=10000)=>({status:"ok",rows:[{index:0,status:"estimated",totalCents:net,tariffEffectiveDate:"2027-01-01"}]});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 const d=driver();
 d.cloud.user.role="member";d.state.selected=[row("b")];d.render();assert.equal(d.sent.length,0);assert.equal(d.text(),undefined);
 d.cloud.user.role="admin";d.controls.active=false;d.render();assert.equal(d.sent.length,0);
 d.controls.active=true;d.state.selected.push(row("m",{pricingStatus:"user-entered",purchasePrice:65}));
 const saved=JSON.stringify(d.state);d.render();d.render();
 assert.deepEqual(d.sent,[{items:[{reference:"1234-000",catalogUnitCents:10000,quantity:2}]}]);
 d.requests[0].resolve(ok());await tick();
 assert.match(d.text(),/230\.00 HT · Marge avant port 370\.00 HT/);
 assert.equal(JSON.stringify(d.state),saved);
 d.cloud.currentProjectId="B";d.render();assert.match(d.text(),/Vérification/);
 d.cloud.currentProjectId="C";d.render();d.requests[1].resolve(ok(900001));await tick();
 assert.doesNotMatch(d.text(),/9000|230\.00/);
 d.requests[2].resolve({status:"ok",rows:[{index:0,status:"pending"}]});await tick();assert.match(d.text(),/1 référence.*non calculée/);
 d.state.selected[0].reference="changed";d.render();d.requests[3].reject({status:503});await tick();assert.match(d.text(),/Barème interne Bette.*non calculée/);
 d.cloud.user.role="member";d.render();assert.equal(d.text(),undefined);
 console.log("Comparaison Bette : affichage admin, non-mutation et résultats obsolètes contrôlés.");
})().catch(err=>{console.error(err);process.exitCode=1;});

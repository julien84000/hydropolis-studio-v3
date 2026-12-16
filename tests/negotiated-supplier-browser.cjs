"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{spawn}=require("node:child_process");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"provider-admin-qa-")),port=18984,origin="http://127.0.0.1:"+port;
const policy=JSON.stringify({schema:"hydro-supplier-purchase-v1",suppliers:{Sanycces:{type:"uniform",discountPpm:123450},Bette:{type:"category",classes:{bath:121100,accessory:232200}}}});
const server=spawn(process.execPath,["server.js"],{env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:tmp,DATABASE_URL:"",NODE_ENV:"development",HYDRO_NEGOTIATED_SUPPLIER_TERMS:policy},stdio:["ignore","ignore","inherit"]});
const send=(url,body,token)=>fetch(origin+url,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body)});
(async()=>{
 let b;
 try{
  for(let n=0;n<100;n++){try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
  const login=await (await send("/api/auth/setup",{name:"Admin QA",username:"qaadmin",password:"qa-local-only-password"})).json();
  assert.ok(login.token);
  const admin=login.token;
  const u=await (await send("/api/users",{name:"Member QA",username:"qamember",password:"qa-member-only-password"},admin)).json();assert.ok(u.user?.id);
  const member=await (await send("/api/auth/login",{username:"qamember",password:"qa-member-only-password"})).json();assert.ok(member.token);
  assert.equal((await send("/api/supplier-purchase/estimate",{})).status,401);
  assert.equal((await send("/api/supplier-purchase/estimate",{},member.token)).status,403);
  const project=await (await send("/api/projects",{name:"QA",data:{project:{name:"QA"},rooms:[{id:"r1",title:"QA",manual:[]}],selected:[]}},admin)).json();
  b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});
  const p=await b.newPage();
  await p.addInitScript(({token,id})=>{localStorage.setItem("hydropolis-auth-token",token);localStorage.setItem("hydropolis-last-project",id);},{token:admin,id:project.project.id});
  await p.route("**/*",route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
  await p.goto(origin);
  await p.waitForFunction(()=>typeof cloud!=="undefined"&&cloud.currentProjectId);
  const original=await p.evaluate(()=>{
   state.selected=[{id:"qa-private",roomId:"r1",manufacturer:"Sanycces",designation:"Article test",reference:"SYNTHETIC",collection:"QA",category:"Bain",quantity:1,price:1000,totalPrice:1000,catalogTotalPrice:1000}];
   state.commercial.clientDiscount=0;
   showView("margin");renderMarginDashboard();
   return JSON.stringify(state.selected);
  });
  const button=p.getByRole("button",{name:"Calculer les coûts négociés"});
  await button.click();
  await p.getByText("Coûts actualisés pour cette sélection.",{exact:false}).waitFor();
  assert.match(await p.locator("#marginKpis").innerText(),/876,55/);
  assert.equal(await p.evaluate(()=>JSON.stringify(state.selected)),original);
  assert.equal(await p.evaluate(()=>projectFinancials().purchaseCostsPending),true);
  await p.evaluate(()=>{state.selected[0].quantity=2;renderMarginDashboard();});
  assert.match(await p.locator("#marginKpis").innerText(),/Non calculé ici/);
  assert.equal((await send("/api/supplier-purchase/bette-exact",{})).status,401);
  assert.equal((await send("/api/supplier-purchase/bette-exact",{},member.token)).status,403);
  const betteOriginal=await p.evaluate(()=>{
   const row=(id,reference,price,more={})=>({id,roomId:"r1",manufacturer:"Bette",designation:"Article test",reference,collection:"QA",category:"Bain",quantity:1,price,totalPrice:price,catalogTotalPrice:price,...more});
   state.selected=[row("qa-bath","7350-401T2",1063),row("qa-drain","B060-901",335),row("qa-manual","ZZZZ-000",100,{pricingStatus:"user-entered",purchasePrice:50})];
   state.commercial.supplierDiscounts.Bette=50;
   showView("project"); showView("margin");
   return JSON.stringify([state.selected,state.commercial.supplierDiscounts]);
  });
  const bette=p.locator("#betteExactMargin").getByRole("status");
  await p.locator("#betteExactMargin").getByText("Base tarifaire fabricant du 01/01/2027.",{exact:false}).waitFor();
  const amount=(106300*878900/1000000+33500*767800/1000000+5000)/100;
  const eu=n=>n.toLocaleString("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2}).replace(/\s/g," ");
  assert.match((await bette.innerText()).replace(/\s/g," "),new RegExp("Coût d’achat "+eu(amount).replace(".","\\.")+" €"));
  assert.equal(await p.evaluate(()=>JSON.stringify([state.selected,state.commercial.supplierDiscounts])),betteOriginal);
  await p.evaluate(()=>{state.selected[0].reference="7350-401T2UNKNOWN"; renderMarginDashboard();});
  await p.locator("#betteExactMargin").getByText("1 référence(s) ou prix de base Bette à confirmer.",{exact:false}).waitFor();
  assert.doesNotMatch(await bette.innerText(),/Coût d’achat/);
  await p.close();
  console.log("Session réelle : membre refusé, marge admin recalculée, état projet inchangé, cache invalidé.");
 }finally{if(b)await b.close();server.kill();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

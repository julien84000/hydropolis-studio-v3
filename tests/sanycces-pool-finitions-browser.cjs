"use strict";
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const catalogue=require("../public/sanycces-catalogue.json"), cfg=require("../public/sanycces-configurator");
const pool=catalogue.models.filter(m=>m.collection==="Pool");
assert.equal(pool.flatMap(m=>m.variants||[]).filter(v=>v.finish==="NB Inox brossé").length,24);
assert.equal(pool.flatMap(m=>m.variants||[]).filter(v=>v.finish==="RM Raw Metal").length,24);
assert.ok(catalogue.models.filter(m=>m.collection!=="Pool").some(m=>m.variants?.some(v=>v.finish==="NB Nickel brossé")));
assert.deepEqual(cfg.quoteBundle(catalogue.models,"pool-2","MEN006R18SSRM").map(v=>v.price),[223,206]);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900}});
  await p.route("**/*",route=>{
   const u=new URL(route.request().url());
   if(u.pathname==="/sanycces-catalogue.json")return route.fulfill({json:catalogue});
   if(u.pathname.endsWith(".json"))return route.fulfill({json:[]});
   if(u.origin==="https://studio.test")return route.fulfill({contentType:"text/html; charset=utf-8",body:"<meta charset='utf-8'>"});
   return route.fulfill({contentType:"image/svg+xml",body:"<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'/>"});
  });
  await p.goto("https://studio.test/");
  await p.addScriptTag({path:require.resolve("../public/sanycces-configurator.js")});
  await p.evaluate(()=>SanyccesConfigurator.open("",{modelId:"pool-2",onAdd:r=>{window.saved=r;return true;}}));
  await p.getByRole("heading",{name:"Pool · mitigeur mural de lavabo",exact:true}).waitFor();
  await p.getByLabel("Version / dimension").selectOption("MEN006R18SS");
  const nb=p.getByRole("button",{name:"Choisir NB Inox brossé",exact:true});
  const rm=p.getByRole("button",{name:"Choisir RM Raw Metal",exact:true});
  assert.match(await nb.locator("img").getAttribute("src"),/image_706\.jpg$/);
  assert.match(await rm.locator("img").getAttribute("src"),/image_705\.jpg$/);
  await rm.click();
  assert.match(await p.locator(".sanycces-info details").innerText(),/MEN006R18SSRM.*223,00/);
  assert.match(await p.locator(".sanycces-detail-photos").innerText(),/finition non vérifiée/);
  await nb.click();
  await p.getByRole("checkbox",{name:/Commande à gauche/}).check();
  await p.getByRole("button",{name:"Ajouter au devis",exact:true}).click();
  assert.deepEqual(await p.evaluate(()=>saved.map(x=>[x.reference,x.price,x.finish])),[["MEN006R18SSNB",251,"NB Inox brossé"],["MEN000SS",206,"Standard"]]);
  await p.close();
 }}finally{await browser.close();}
 console.log("Pool MEN006R18SS : finitions et pastilles fabricant, prix/body et commande à gauche sur mobile et ordinateur.");
})().catch(err=>{console.error(err);process.exitCode=1;});

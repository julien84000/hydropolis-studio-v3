"use strict";
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const covers=require("../public/irsap-collection-covers.json").map(x=>({...x,supportedEnergy:Object.keys(x.cover.byEnergy)}));
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});
 try{for(const width of [390,1440]){
   const page=await b.newPage({viewport:{width,height:900}});
   await page.route("https://www.irsap.com/**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'}));
   await page.setContent('<meta charset="UTF-8">');
   await page.addScriptTag({path:require.resolve("../public/irsap-configurator.js")});
   await page.evaluate(groups=>HydroIrsap.open({groups,loadRows:async()=>[]}),covers);
   for(const [kind,label] of [["seche-serviettes","Sèche-serviettes"],["radiateurs","Radiateurs"]]){
    await page.getByRole("button",{name:label,exact:true}).click();
    for(const mode of [...new Set(covers.filter(x=>x.kind===kind).flatMap(x=>x.supportedEnergy))]){
     await page.locator('.irsap-mode-card[data-mode="'+mode+'"]').click();
     const cards=page.locator(".irsap-card");
     const expected=covers.filter(x=>x.kind===kind&&x.supportedEnergy.includes(mode));
     assert.equal(await cards.count(),expected.length);
     for(const g of expected){
      const card=cards.filter({has:page.getByText(g.name,{exact:true})});
      assert.equal(await card.locator("img").getAttribute("src"),g.cover.byEnergy[mode].image);
     }
    }
   }
   await page.close();
 }}finally{await b.close();}
 console.log("IRSAP : les 57 couvertures de collections s’affichent selon le mode, sur mobile et ordinateur.");
})().catch(err=>{console.error(err);process.exitCode=1;});

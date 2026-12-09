'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:10294';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-bette-quote-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10294',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
 let browser,logs='';
 server.stderr.on('data',c=>logs+=c);
 try{
  let ready=false;
  for(let i=0;i<130;i++){try{ready=(await fetch(base+'/api/auth/status')).ok;if(ready)break}catch{}await wait(100);}
  assert(ready,'Local server not ready: '+logs);
  const auth=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Bette quote test',username:'bette-stock',password:'bette-stock-test-password'})})).json();
  assert.ok(auth.token);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof state!=='undefined'&&!!window.HydroBetteConfigurator);
  await page.evaluate(async ()=>{
   if(!state.rooms.length)state.rooms=[{id:'room',title:'Salle de bains de test',manual:[]}];
   await window.HydroBetteConfigurator.open({manufacturer:'Bette'},state.rooms[0].id);
  });
  const modal=page.locator('#brandConfigurator');
  await modal.locator('[data-bette-family="baths"]').click();
  await modal.locator('[data-bette-facet="baignoires-ilot"]').click();
  assert.equal(await modal.locator('.brand-category-grid .bette-family-card').count(),8);
  assert.equal(await modal.locator('[data-bette-group]').count(),8);
  assert.equal(await modal.locator('[data-bette-unpriced]').count(),0);
  assert.match(await modal.locator('.bette-section-heading img').getAttribute('src'),/Freistehende-Badewanne/);
  await modal.locator('[data-bette-group="bettestarlet-oval-silhouette"]').click();
  assert.deepEqual(await modal.locator('#bcGroup option').evaluateAll(options=>options.map(x=>x.value)),['bettestarlet-oval-silhouette']);
  await modal.locator('.bette-back-to-families').click();
  assert.equal(await modal.locator('.brand-category-grid .bette-family-card').count(),8);
  await modal.locator('[data-bette-back="sections"]').click();
  await modal.locator('[data-bette-facet="baignoires-avec-tablier"]').click();
  assert.equal(await modal.locator('[data-bette-group]').count(),0);
  assert.match(await modal.locator('[role=status]').innerText(),/Aucun modèle confirmé/);
  await modal.locator('[data-bette-back="sections"]').click();
  await modal.locator('[data-bette-back="families"]').click();
  await modal.locator('[data-bette-family="showers"]').click();
  await modal.locator('[data-bette-facet="receveurs-de-douche-rectangulaires"]').click();
  await modal.getByRole('button',{name:/BetteUltra 700-900 mm/}).first().click();
  const dimensions=await modal.locator('#bcDim option').allTextContents();
  assert.ok(dimensions.some(x=>x.includes('900 mm')));
  assert.ok(dimensions.every(x=>!x.includes('1600 mm')&&!x.includes('1800 mm')));
  await modal.locator('.brand-config-close').click();
  for(const [reference,cover,basePrice,coverPrice] of [['3466-000TX','B804-852',2584,10376],['A220-000HLW1,TX','B805-853',861,5404]]){
   await page.evaluate(async reference=>window.HydroBetteConfigurator.open({manufacturer:'Bette',reference},state.rooms[0].id),reference);
   await modal.locator('[data-bette-restore]').click();
   assert(await modal.locator('.brand-config-confirm').isDisabled());
   await modal.locator('[data-bette-accessory="upholstery"]').selectOption(cover);
   assert(!(await modal.locator('.brand-config-confirm').isDisabled()));
   await modal.locator('.brand-config-confirm').click();
   await page.waitForFunction(ref=>state.selected.some(p=>p.reference===ref),reference);
   const saved=await page.evaluate(({reference,cover})=>({base:state.selected.find(p=>p.reference===reference),cover:state.selected.find(p=>p.reference===cover),quote:quoteRows().filter(r=>r.reference===reference||r.reference===cover).map(r=>r.reference)}),{reference,cover});
   assert.equal(saved.base.price,basePrice);assert.equal(saved.cover.price,coverPrice);
   assert.equal(saved.base.betteConfiguration.accessories.upholstery,cover);
   assert(saved.quote.includes(reference)&&saved.quote.includes(cover));
   await page.evaluate(async ref=>window.HydroBetteConfigurator.open(state.selected.find(p=>p.reference===ref),state.rooms[0].id),reference);
   await modal.locator('[data-bette-restore]').click();
   assert.equal(await modal.locator('[data-bette-accessory="upholstery"]').inputValue(),cover);
   await modal.locator('.brand-config-close').click();
  }
  console.log('Bette France : huit baignoires îlot, vide sans faux repli, retour au filtre et dimensions exactes de BetteUltra 700–900.');
 }catch(e){console.error(logs.slice(-3000));throw e;}
 finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

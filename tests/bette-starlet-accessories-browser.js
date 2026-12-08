'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:10287';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-bette-quote-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10287',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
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
  async function restore(reference){
   await page.evaluate(async ref=>{
    if(!state.rooms.length)state.rooms=[{id:'room',title:'Salle de bains de test',manual:[]}];
    await window.HydroBetteConfigurator.open({manufacturer:'Bette',reference:ref,collection:'BetteStarlet'},state.rooms[0].id);
   },reference);
   await page.locator('[data-bette-restore]').click();
  }
  await restore('1450-440PLUS');
  const option=key=>page.locator('select[data-bette-accessory="'+key+'"]');
  assert.match(await page.locator('.recor-config-summary').innerText(),/1450-440PLUS/);
  await option('handles').selectOption('B090-901');
  await option('frame').selectOption('Z13');
  const drains=page.locator('input[data-bette-accessory="spillover"]');
  assert.deepEqual(await drains.evaluateAll(els=>els.map(x=>x.value).sort()),['','B531-901','B602-901','B606-901','B619-901','B620-901','B640-440','B641-440']);
  const drainPhoto=page.locator('.bette-drain-card img[src="/bette-drains/B640.jpg"]');
  await drainPhoto.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('.bette-drain-card img[src="/bette-drains/B640.jpg"]')?.naturalWidth>0);
  await page.locator('input[data-bette-accessory="spillover"][value="B640-440"]').check();
  await page.locator('input[data-bette-accessory="mountsupport"][value="B57-0400"]').check();
  assert.match(await page.locator('.recor-config-summary').innerText(),/1450-440Z13,PLUS,1GR/);
  await page.locator('.brand-config-confirm').click();
  await page.waitForFunction(()=>state.selected.some(p=>p.reference==='1450-440Z13,PLUS,1GR'));
  const check=await page.evaluate(()=>{
    const bath=state.selected.find(x=>x.reference==='1450-440Z13,PLUS,1GR');
    return [bath.price,state.selected.filter(x=>x.accessoryFor===bath.id).map(x=>[x.reference,x.price]).sort(),
      quoteRows().filter(x=>['1450-440Z13,PLUS,1GR','B090-901','B57-0400','B640-440'].includes(x.reference)).length];
  });
  assert.deepEqual(check,[1791,[['B090-901',195],['B57-0400',200],['B640-440',333]],4]);
  await restore('1730-008');
  await option('whirl').selectOption('B350-000');
  assert.equal(await drains.count(),0);
  assert.match(await page.locator('.recor-config-summary').innerText(),/1730-008AJETP/);
  await page.locator('.brand-config-close').click();
  await restore('5930-000AS,T1');
  const showerOptions=await drains.evaluateAll(els=>els.map(x=>x.value));
  assert(showerOptions.includes('B568-000AX'));
  assert(!showerOptions.includes('B568-000AY'));
  assert(!showerOptions.includes('B568-000'));
  assert.match(await page.locator('.recor-config-summary').innerText(),/5930-000AS,T1/);
  await page.locator('.brand-config-close').click();
  await restore('2680-440CFXXK');
  assert.deepEqual(await drains.evaluateAll(els=>els.map(x=>x.value).sort()),
    ['','B533-901','B601-901','B605-901','B625-901','B626-901','B642-440','B643-440']);
  await page.locator('input[data-bette-accessory=spillover][value="B626-901"]').check();
  await page.locator('.brand-config-confirm').click();
  await page.waitForFunction(()=>state.selected.some(p=>p.reference==='B626-901'&&p.price===803));
  console.log('Starlet Snow, Starlet Oval Silhouette et Ultra Sense : vidages et devis contrôlés dans Chromium.');
 }catch(e){console.error(logs.slice(-3000));throw e;}
 finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

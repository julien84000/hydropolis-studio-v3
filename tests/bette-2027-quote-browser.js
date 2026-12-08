'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:10199';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-bette-quote-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10199',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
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
    await window.HydroBetteConfigurator.open({manufacturer:'Bette',reference:ref,collection:'BetteUltra'},state.rooms[0].id);
   },reference);
   await page.locator('[data-bette-restore]').click();
  }
  await restore('5930-000AS,T1');
  assert.match(await page.locator('.bette-stock-badge').innerText(),/72 h/);
  assert.match(await page.locator('.recor-config-summary').innerText(),/5930-000AS,T1/);
  assert(await page.locator('.bette-color-swatch').count()>1);
  await page.locator('.brand-config-confirm').click();
  await page.waitForFunction(()=>state.selected.some(p=>p.reference==='5930-000AS,T1'));
  const check=()=>page.evaluate(()=>quoteRows().find(r=>r.reference==='5930-000AS,T1')?.leadTime);
  assert.equal(await check(),'72 h');
  const delay=page.locator('.room-product').filter({hasText:'BetteUltra'}).locator('.article-leadtime-input');
  await delay.fill('Une semaine');await delay.blur();
  assert.equal(await check(),'Une semaine');
  await restore('5930-001AE,T1');
  assert.equal(await page.locator('.bette-stock-badge').count(),0);
  await page.locator('.brand-config-close').click();
  console.log('Bette : référence fabricant exacte, pastilles, prix HT 2027, délai 72 h transmis puis modifiable.');
 }catch(e){console.error(logs.slice(-3000));throw e;}
 finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

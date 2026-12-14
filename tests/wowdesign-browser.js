'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),zlib=require('node:zlib');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const rows=require('../public/catalog_wowdesign.json').filter(p=>p.pricingStatus==='manufacturer-authenticated');
const cwd=path.resolve(__dirname,'..'),port=17643,base='http://127.0.0.1:'+port;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-wow-'));
// Synthetic prices isolate the test from any live/authorized tariff payload.
const prices=Object.fromEntries(rows.map(p=>['WOW Design|'+p.reference,1300]));
const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),DATABASE_URL:'',
 HYDRO_DATA_DIR:data,WOWDESIGN_PUBLIC_2026_06_GZ_B64:zlib.gzipSync(JSON.stringify(prices)).toString('base64')},
 stdio:['ignore','pipe','pipe']});
let logs='';server.stderr.on('data',x=>logs+=x);
(async()=>{
 let browser;
 try{
  let ready=false;
  for(let i=0;i<80;i++){try{if((await fetch(base+'/api/auth/status')).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,100));}
  assert.ok(ready,logs);
  assert.equal((await fetch(base+'/api/catalogue-prices/wowdesign')).status,401);
  const r=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test WOW',username:'wow-test',password:'isolated-test-long-pass'})});
  const {token}=await r.json();assert.ok(token);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({serviceWorkers:'block'});
  // Verify identifiers in the DOM, not network/CDN availability of external assets.
  await page.route('https://www.wowdesigneu.com/**',r=>r.abort());
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof catalogIndex!=='undefined'&&catalogIndex.maker('WOW Design').length>=1212,null,{timeout:60000});
  await page.locator('[data-view="catalog"]').first().click();
  await page.locator('#manufacturerFilter').selectOption('WOW Design');
  await page.locator('.wowdesign-open').click();
  const modal=page.locator('#wowdesign-configurator');
  await modal.locator('[data-collection="WOW Design|Nouvelle"]').click();
  assert.ok(await modal.locator('.z42-model').count()>=35);
  await modal.locator('[data-fl="thick"]').selectOption({label:'8,5 mm'});
  assert.equal(await modal.locator('[data-model="WOW Design|139389"]').count(),0);
  await modal.locator('[data-model="WOW Design|139379"]').click();
  assert.match(await modal.getByRole('link',{name:/Données techniques du modèle/}).getAttribute('href'),/#page=22$/);
  await modal.locator('[data-fl="amount"]').fill('27');
  assert.match(await modal.locator('.z42-quote').innerText(),/59 boîte\(s\).*27,199 m²/s);
  await modal.locator('[data-fl="safety"]').check();
  assert.match(await modal.locator('.z42-quote').innerText(),/65 boîte\(s\).*29,965 m²/s);
  await modal.locator('[data-fl-add]').click();
  const saved=await page.evaluate(()=>{const p=state.selected.find(x=>x.reference==='139379');return {ref:p.reference,q:itemQuantity(p),packing:quoteTilePacking(p,itemQuantity(p)),margin:projectFinancials().wowCostPending};});
  assert.equal(saved.q,29.965);assert.match(saved.packing,/65 boîtes × 0,461 m²/);assert.equal(saved.margin,true);
  console.log('Catalogue → WOW Design → Nouvelle → 139379 → marge 10 % → devis: OK');
 }finally{
  await browser?.close();
  server.kill();
 }
})().catch(error=>{console.error(error);process.exitCode=1;});

'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10291,origin='http://127.0.0.1:'+port;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-alpi-2026-'));
const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:data,DATABASE_URL:''},stdio:['ignore','ignore','pipe']});
let browser;
(async()=>{
 for(let i=0;i<110;i++){try{if((await fetch(origin+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,150));}
 const acct=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test ALPI',username:'isolated-test',password:'isolated-alpi-use-only-password'})})).json();
 assert.ok(acct.token);
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),acct.token);
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.HydroAlpiConfigurator&&typeof catalogIndex!=='undefined'&&catalogIndex.maker('Alpi').length===4646);
  await page.evaluate(()=>{
    if(!state.rooms.length)state.rooms=[{id:'room-alpi-test',title:'Salle de bains de test',manual:[]}];
    showView('catalog');document.querySelector('#manufacturerFilter').value='Alpi';renderCatalog();
  });
  const modal=page.locator('#alpiConfigurator');
  await page.locator('.alpi-configurator-open').click();
  await panel('LONDON','LOEL876');
  assert.match(await modal.locator('.alpi-price-panel').innerText(),/328,60/);
  const related=modal.locator('.alpi-related-item').filter({hasText:'INC1L876'});
  await related.waitFor();
  assert.equal(await related.locator('input').isChecked(),true);
  const drawing=modal.locator('.alpi-doc-links a').first();
  await drawing.waitFor();
  const url=await drawing.getAttribute('href');
  assert.match(url,/\/alpi-catalogue-drawings\//);
  assert.equal((await fetch(new URL(url,origin))).status,200);
  await modal.locator('.alpi-add').click();
  await page.waitForFunction(()=>state.selected.some(x=>x.reference==='LOEL876CR'));
  const selection=await page.evaluate(()=>state.selected.filter(x=>['LOEL876CR','INC1L876'].includes(x.reference)).map(x=>[x.reference,x.price,x.accessoryFor??null,x.id]));
  assert.equal(selection.length,2);
  assert.equal(selection[1][2],selection[0][3]);
  assert.deepEqual(selection.map(r=>r[1]),[328.6,175.96]);
  await page.locator('.alpi-configurator-open').click();
  await panel('UNA','UN18L863D');
  await modal.getByText('Corps d’encastrement fourni',{exact:true}).waitFor();
  assert.equal(await modal.locator('.alpi-related-item').count(),0);
  await modal.locator('.alpi-add').click();
  await page.waitForFunction(()=>state.selected.some(x=>x.reference==='UN18L863DCR'));
  assert.equal(await page.evaluate(()=>state.selected.filter(x=>x.reference==='INC3L863D').length),0);
  assert.equal(errors.length,0,errors.join('\n'));
  await page.close();
  async function panel(collection,base){
   await modal.locator('[data-open-collection="'+collection+'"]').click();
   await modal.locator('.alpi-search').fill(base);
   await modal.locator('[data-open-model$="|'+base+'"]').first().click();
  }
 }
 console.log('ALPI 06-2026 : navigation réelle, dessin, façade et corps lié, ensemble livré complet sur bureau et mobile.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

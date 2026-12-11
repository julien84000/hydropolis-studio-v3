'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10142,base='http://127.0.0.1:'+port;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-z42-'));
const rows=require('../public/catalog_41zero42.json');
const fixture={period:'2027-01',prices:Object.fromEntries(rows.map(r=>[r.reference,12345])),crateCents:8500};
fixture.prices['4101164']=10768;fixture.prices['4101290']=2184;
const encoded=process.env.ZERO42_TEST_PRICES_PATH?fs.readFileSync(process.env.ZERO42_TEST_PRICES_PATH).toString('base64'):Buffer.from(JSON.stringify(fixture)).toString('base64');
const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:data,DATABASE_URL:'',ZERO42_TARIFF_2027_B64:encoded},stdio:['ignore','pipe','pipe']});
let browser,logs='';
server.stderr.on('data',d=>logs+=d);server.stdout.on('data',d=>logs+=d);
(async()=>{
 for(let i=0;i<100;i++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,150));}
 const acct=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Z42',username:'zero42-test',password:'zero42-test-strong-password'})})).json();
 assert.ok(acct.token,logs.slice(-1000));
 assert.equal((await fetch(base+'/api/catalogue-prices/41zero42')).status,401);
 let browserArgs={headless:true};if(process.env.CHROMIUM_BIN)browserArgs={...browserArgs,executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage']};
 browser=await chromium.launch(browserArgs);
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),acct.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('#manufacturerFilter option[value="41zero42"]').waitFor({state:'attached',timeout:60000});
  await page.evaluate(()=>{showView('catalog');document.querySelector('#manufacturerFilter').value='41zero42';document.querySelector('#manufacturerFilter').dispatchEvent(new Event('change'));});
  await page.locator('.zero42-open').click({timeout:15000});
  const modal=page.locator('#zero42-configurator');
  await modal.getByRole('button',{name:'Biscuit',exact:true}).waitFor();
  assert.equal(await modal.locator('.z42-cover').count(),31);
  assert.ok(await modal.evaluate(e=>e.scrollWidth<=e.clientWidth));
  await modal.getByRole('button',{name:'Biscuit',exact:true}).click();
  await modal.locator('[data-z42="format"]').selectOption('5×20 cm');
  await modal.locator('[data-z42="ref"]').selectOption('4101164');
  await modal.locator('[data-z42="amount"]').fill('1');
  await modal.getByText('148,60', {exact:false}).first().waitFor();
  await modal.getByText('3 boîte(s) · 1,38 m² commandés').waitFor();
  await modal.getByRole('button',{name:'Ajouter au devis'}).click();
  assert.deepEqual(await page.evaluate(()=>{const p=state.selected.find(x=>x.reference==='4101164'); return [p.requestedSqm,itemQuantity(p),quoteLineUnit(p),quoteRows().find(x=>x.reference==='4101164')?.qty];}),[1,1.38,107.68,1.38]);
  const selected=await page.evaluate(()=>{const p=state.selected.find(x=>x.reference==='4101164');return [p.id, p.technicalSheetUrl];});
  assert.ok(selected[1]);
  await page.evaluate(id=>setProductQuantity(id,0.92),selected[0]);
  assert.equal(await page.evaluate(()=>itemQuantity(state.selected.find(x=>x.reference==='4101164'))),.92);
  await page.close();
 }
 console.log('41zero42 Chromium desktop/mobile : 31 cartes, connexion tarif, boîte entière, prix et quantité du devis, fiche de collection');
})().catch(e=>{console.error(e,logs.slice(-1700));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();server.kill();});

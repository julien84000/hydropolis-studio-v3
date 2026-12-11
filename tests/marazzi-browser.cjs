'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const zlib=require('node:zlib'),{spawn}=require('node:child_process'),{chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10292,origin='http://127.0.0.1:'+port;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-marazzi-'));
const rows=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/catalog_marazzi.json.gz'))));
const fake=cents=>zlib.gzipSync(JSON.stringify(Object.fromEntries(rows.map(r=>['Marazzi|'+r.reference,cents])))).toString('base64');
const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:data,DATABASE_URL:'',MARAZZI_PUBLIC_2027_GZ_B64:fake(10000),MARAZZI_NET_2027_GZ_B64:fake(8500)},stdio:['ignore','ignore','pipe']});
let browser;
(async()=>{
 for(let i=0;i<130;i++){try{if((await fetch(origin+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,150));}
 for(const ep of ['/api/catalogue-prices/marazzi','/api/purchase-conditions/marazzi']){
  const res=await fetch(origin+ep);assert.equal(res.status,401);assert.match(res.headers.get('cache-control'),/no-store/);
 }
 const acct=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Marazzi',username:'isolated-test',password:'isolated-marazzi-use-only-password'})})).json();
 assert.ok(acct.token);
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),acct.token);
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.HydroFlorim&&typeof catalogIndex!=='undefined'&&catalogIndex.maker('Marazzi').length===6159);
  await page.evaluate(()=>{
    if(!state.rooms.length)state.rooms=[{id:'room-test',title:'Salle de bains de test',manual:[]}];
    showView('catalog');document.querySelector('#manufacturerFilter').value='Marazzi';renderCatalog();
  });
  const modal=page.locator('#marazzi-configurator');
  await page.locator('.marazzi-open').click();
  await modal.getByRole('button',{name:'Par effet',exact:true}).waitFor();
  assert.equal(await modal.locator('.fl-stock').count(),0);
  await modal.getByRole('button',{name:'Par collection',exact:true}).click();
  await modal.getByLabel('Rechercher une collection').fill('Terracotto');
  await modal.locator('[data-collection="Marazzi|terracotto"]').click();
  await modal.getByLabel('Décor ou référence').fill('MQXL');
  await modal.locator('[data-model="Marazzi|MQXL"]').click();
  assert.match(await modal.locator('.z42-detail').innerText(),/0,9556 m² \/ boîte/);
  assert.equal(await modal.locator('.fl-stock').count(),0);
  await modal.locator('[data-fl="amount"]').fill('1');
  await modal.getByText('2 boîte(s)',{exact:false}).waitFor();
  await modal.getByRole('button',{name:'Ajouter au devis'}).click();
  await page.waitForFunction(()=>state.selected.some(x=>x.reference==='MQXL'));
  await page.waitForFunction(()=>purchaseCostFor(state.selected.find(x=>x.reference==='MQXL'))===85);
  const x=await page.evaluate(()=>{
   const row=state.selected.find(x=>x.reference==='MQXL');
   const quote=quoteRows().find(x=>x.reference==='MQXL');
   return [itemQuantity(row),quoteLineUnit(row),purchaseCostFor(row),quote.qty,quote.leadTime,
    ('purchasePrice' in row)||('net' in row),florimPackaging().rows.length,projectFinancials().marazziMissingCosts];
  });
  assert.deepEqual(x,[1.9112,100,85,1.9112,'',false,0,0]);
  assert.equal(errors.length,0,errors.join('\n'));
  await page.close();
 }
 console.log('Marazzi : prix privés protégés, ajout par boîte depuis le parcours réel, Android et bureau.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

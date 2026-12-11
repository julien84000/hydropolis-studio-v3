'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10293,origin='http://127.0.0.1:'+port;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-tile-release-'));
const rates={weight:[22000,33000,10000,9700,8500],truck:7500,pickup:1800,crates:{'240x320':6600,'160x320':5700,'120x280':4900,'120x120':1700,'80x180':2700}};
const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:data,DATABASE_URL:'',TILE_FREIGHT_SASSUOLO_2026:JSON.stringify(rates)},stdio:['ignore','ignore','pipe']});
let browser;
(async()=>{
 for(let i=0;i<130;i++){try{if((await fetch(origin+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,150));}
 const priv=await fetch(origin+'/api/purchase-conditions/tile-freight');
 assert.equal(priv.status,401);assert.match(priv.headers.get('cache-control'),/no-store/);
 const acct=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Carrelage',username:'isolated-test',password:'isolated-tile-only-password'})})).json();
 assert.ok(acct.token);
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),acct.token);
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.HydroFlorim&&typeof catalogIndex!=='undefined'&&catalogIndex.maker('Fioranese').length===1156);
  await page.evaluate(()=>{
    if(!state.rooms.length)state.rooms=[{id:'room-test',title:'Salle de bains de test',manual:[]}];
    showView('catalog');document.querySelector('#manufacturerFilter').value='Fioranese';renderCatalog();
  });
  const modal=page.locator('#fioranese-configurator');
  await page.locator('.fioranese-open').click();
  await modal.getByRole('button',{name:'Effet couleur',exact:true}).click();
  await modal.getByLabel('Format',{exact:true}).selectOption('90,6 × 90,6 cm');
  await modal.getByLabel('Finition',{exact:true}).selectOption('Naturel rectifié');
  await modal.locator('[data-collection="Fioranese|Alchimia"]').click();
  assert.equal(await modal.getByLabel('Format',{exact:true}).inputValue(),'90,6 × 90,6 cm');
  assert.equal(await modal.getByLabel('Finition',{exact:true}).inputValue(),'Naturel rectifié');
  await modal.locator('[data-model="Fioranese|AL901R"]').click();
  assert.equal(await modal.locator('[data-fl=safety]').isChecked(),false);
  await modal.locator('[data-fl=amount]').fill('27');
  await modal.getByText('17 boîte(s)',{exact:false}).waitFor();
  await modal.locator('[data-fl=safety]').check();
  await modal.getByText('19 boîte(s)',{exact:false}).waitFor();
  await modal.getByRole('button',{name:'Ajouter au devis'}).click();
  await page.waitForFunction(()=>state.selected.some(x=>x.reference==='AL901R'));
  const check=await page.evaluate(()=>{
   const row=state.selected.find(x=>x.reference==='AL901R'),quote=quoteRows().find(x=>x.reference==='AL901R');
   const packing=quote.packing, original=itemQuantity(row);
   setProductQuantity(row.id,25);
   return [original,packing,row.tileSafetyRequested,itemQuantity(row)];
  });
  assert.equal(check[0],31.1904);
  assert.match(check[1],/19 boîtes × 1,6416 m² = 31,1904 m² commandés/);
  assert.equal(check[2],25);assert.equal(check[3],27.9072);
  const shipping=await page.evaluate(()=>{
   const sample=catalogIndex.get('Florim|767065');
   state.selected=[{...sample,id:'test-tile',roomId:state.rooms[0].id,price:200,totalPrice:200,quantity:26.88,florimRequested:26.88}];
   state.commercial.tileFreight={pickups:1};
   showView('margin');renderMarginDashboard();
   const f=projectFinancials();return [f.tileTransport.gross,f.tileTransport.total,f.negotiatedSupplierShipping,quoteRows().some(x=>/Gazzotti/.test(x.designation))];
  });
  assert.deepEqual(shipping,[479.216,287,287,false]);
  assert.match(await page.locator('#tileFreightSection').innerText(),/Port fournisseur carrelage/);
  assert.equal(errors.length,0,errors.join('\n'));
  await page.close();
 }
 console.log('Carrelage : filtres dès l’effet, Fioranese, surface exacte, marge 10 % et port interne validés sur deux tailles.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

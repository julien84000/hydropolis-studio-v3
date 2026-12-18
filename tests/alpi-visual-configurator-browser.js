'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const origin='http://127.0.0.1:10290';
const nap=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-alpi-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10290',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','ignore','pipe']});
 let browser;
 try{
  for(let i=0;i<60;i++){try{if((await fetch(origin+'/api/auth/status')).ok)break;}catch{}await nap(200)}
  const auth=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Alpi',username:'isolated-alpi',password:'isolated-alpi-only-test-password'})})).json();
  assert.ok(auth.token);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1250,height:850}});
  const failures=[];page.on('pageerror',e=>failures.push(e.message));
  const imageFixture=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf5kAAAAASUVORK5CYII=','base64');
  // UI safety and URL assertions must not depend on third-party latency.
  await page.route('https://alpirubinetterie.com/wp-content/uploads/**',route=>{
    const col=route.request().url().match(/LO41RM([0-9]+)_F-200x600.jpg$/);
    if(col&&process.env.HYDRO_ALPI_PHOTO_FIXTURES)
      return route.fulfill({status:200,contentType:'image/jpeg',path:path.join(process.env.HYDRO_ALPI_PHOTO_FIXTURES,col[1]+'.jpg')});
    return route.fulfill({status:200,contentType:'image/png',body:imageFixture});
  });
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.HydroAlpiConfigurator&&typeof catalogIndex!=='undefined'&&catalogIndex.maker('Alpi').length>3000);
  await page.locator('#manufacturerFilter option[value=Alpi]').waitFor({state:'attached'});
  await page.evaluate(()=>{
    if(!state.rooms.length)state.rooms=[{id:'room',title:'Salle de bains de test',manual:[]}];
    showView('catalog');document.querySelector('#manufacturerFilter').value='Alpi';renderCatalog();
  });
  await page.locator('.alpi-configurator-open').click();
  const cover=page.locator('[data-open-collection=PORTOFINO] img');
  await cover.waitFor();
  assert.match(await cover.getAttribute('data-alpi-remote'),/portofino-600x600/);
  await page.locator('[data-open-collection=PORTOFINO]').click();
  await page.locator('.alpi-search').fill('PO177');
  await page.locator('[data-open-model$="|PO177"]').click();
  assert.equal(await page.locator('[data-alpi-finish]').count(),5);
  await page.locator('.alpi-finish-select').selectOption('PO177CRMTL');
  assert.match(await page.locator('.alpi-photo-detail').innerText(),/Photo officielle · PO177CRMTL/);
  await page.locator('[data-alpi-finish=NK]').click();
  assert.match(await page.locator('.alpi-price-panel').innerText(),/PO177NKMTL/);
  assert.match(await page.locator('.alpi-photo-detail').innerText(),/Photo officielle · PO177NKMTL/);
  await page.locator('.alpi-finish-select').selectOption('PO177NKMBO');
  assert.match(await page.locator('.alpi-photo-detail').innerText(),/indicative/);
  assert.match(await page.locator('.alpi-price-panel').innerText(),/PO177NKMBO/);
  await page.locator('.alpi-check-accessories').click();
  await page.locator('.alpi-manual-ack').check();
  await page.locator('.alpi-add').click();
  await page.waitForFunction(()=>state.selected.some(x=>x.reference==='PO177NKMBO'));
  const added=await page.evaluate(()=>state.selected.find(x=>x.reference==='PO177NKMBO'));
  assert.equal(added.imageFinishMatch,'missing');
  assert.equal(added.alpiConfiguration.photoMatch,'missing');
  await page.locator('.alpi-configurator-open').click();
  await page.locator('[data-open-collection=LONDON]').click();
  await page.locator('[data-alpi-family=COLONNESDEDOUCHE]').click();
  const columns=page.locator('.alpi-model-card');
  assert.equal(await columns.count(),7);
  const suffixes=['2251','6151','1151','3250','2250','3150','2150'];
  for(const [i,suffix] of suffixes.entries()){
    const pic=columns.nth(i).locator('img');
    await pic.scrollIntoViewIfNeeded();
    assert.match(await pic.getAttribute('data-alpi-remote'),new RegExp('LO41RM'+suffix+'_F-200x600.jpg$'));
    await pic.evaluate(el=>el.decode());
    assert((await pic.boundingBox()).height>40);
  }
  await page.locator('[data-alpi-family=""]').click();
  await page.locator('.alpi-search').fill('LO41L163D');
  const london = page.locator('.alpi-model-card').filter({has:page.locator('[data-open-model$="|LO41L163D"]')});
  assert.match(await london.locator('img').getAttribute('data-alpi-remote'),/LO41L163D_F-400x600.jpg$/);
  await london.locator('[data-open-model]').click();
  assert.match(await page.locator('.alpi-photo-detail').innerText(),/indicative.*LO ELV163D CR/);
  assert.match(await page.locator('.alpi-price-panel').innerText(),/LO41L163DCR/);
  const body=page.locator('.alpi-related-item').filter({hasText:'INC1L163D'});
  await body.waitFor();
  assert.match(await body.innerText(),/Corps hors tarif importé/);
  assert.match(await body.locator('a').getAttribute('href'),/#page=10$/);
  assert(await body.locator('input').isDisabled());
  assert(await page.locator('.alpi-add').isDisabled());
  await page.locator('[data-alpi-finish=BR]').click();
  assert.match(await page.locator('.alpi-price-panel').innerText(),/LO41L163DBR/);
  assert.match(await page.locator('.alpi-photo-detail').innerText(),/indicative/);
  assert(!failures.some(msg=>/catch/.test(msg)),failures.join('\n'));
  console.log('Alpi : entrée catalogue, collection, Portofino, finitions et poignées, ajout de la référence avec aucune photo indicative exportée.');
 }finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-guided-')),origin='http://127.0.0.1:10311';
const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10311',HYDRO_DATA_DIR:data,DATABASE_URL:''},stdio:'ignore'});
let browser;
(async()=>{
 let ready=false;
 for(let i=0;i<200;i++){try{if((await fetch(origin+'/api/auth/status')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready,'serveur local prêt');
 const {token}=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Concepteur témoin',username:'guide-demo',password:'isolated-guided-test'})})).json();
 assert.ok(token);
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),token);
  await p.route(url=>url.origin!==origin,route=>route.abort());
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.HydroCatalogGuided&&typeof catalogReady!=='undefined'&&catalogReady,{},{timeout:90000});
  await p.evaluate(()=>showView('catalog'));
  const input=p.locator('#catalogGuidedInput');
  assert.ok(await input.isVisible());
  await input.fill('marbre 120 x 120 cm R10 plutôt vert');
  await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('#catalogGuidedStatus').textContent.includes('couleur demandée'),{}, {timeout:8000}).catch(async e=>{console.error(await p.locator('#catalogGuidedStatus').innerText(),errors);throw e;});
  assert.match(await p.locator('button[data-guided-clear="tileFormat"]').innerText(),/120 × 120/);
  assert.match(await p.locator('button[data-guided-clear="tileR"]').innerText(),/R10/);
  assert.equal(await p.locator('#catalogGuidedStyle').isVisible(),false);
  assert.equal(await p.locator('#catalogGuidedTileFormat').inputValue(),'120 × 120 cm');
  assert.equal(await p.locator('#catalogGuidedTileR').inputValue(),'R10');
  await p.locator('#catalogGuidedTileR').selectOption('R11');
  assert.match(await p.locator('button[data-guided-clear="tileR"]').innerText(),/R11/);
  assert.equal(await p.locator('#catalogGuidedTileFormat').inputValue(),'120 × 120 cm');

  await input.fill('Un mitigeur mural rétro, doré mais pas brillant');
  await input.press('Enter');
  await p.locator('#results .v11-product-card').first().waitFor();
  assert.match(await p.locator('#resultCount').innerText(),/^[1-9]/);
  assert.equal(await p.locator('#catalogGuidedStyle').inputValue(),'Rétro');
  assert.equal(await p.locator('#catalogGuidedTone').inputValue(),'Doré');
  assert.equal(await p.locator('#catalogGuidedSurface').inputValue(),'__combined__');
  assert.ok(await p.locator('button[data-guided-clear="installation"]').isVisible());
  assert.doesNotMatch((await p.locator('#results article .meta').allTextContents()).join(' '),/poli|brillant/i);
  await p.locator('#catalogGuidedSurface').selectOption('Brossé');
  assert.equal(await p.locator('#catalogGuidedSurface').inputValue(),'Brossé');
  assert.equal(await p.locator('#catalogGuidedTileR').isVisible(),false);
  await p.locator('#catalogGuidedMetal').selectOption('Laiton');
  assert.equal(await p.locator('#catalogGuidedTone').inputValue(),'');
  await p.locator('#catalogGuidedHoles').selectOption('3 trous');
  assert.match(await p.locator('button[data-guided-clear="holes"]').innerText(),/3 trous/);

  await p.route('**/api/catalog/interpret',route=>{
   assert.deepEqual(route.request().postDataJSON(),{query:'Un robinet lavabo avec le style des années 30'});
   return route.fulfill({json:{source:'groq',status:'ok',filters:{style:['Rétro']}}});
  });
  await p.locator('#catalogGuidedAi').check();
  await input.fill('Un robinet lavabo avec le style des années 30');
  await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('#catalogGuidedStatus').textContent.includes('Groq'));
  assert.equal(await p.locator('#catalogGuidedStyle').inputValue(),'Rétro');
  assert.match(await p.locator('button[data-guided-clear="usage"]').innerText(),/Lavabo/);
  await p.locator('#brandRail [data-maker="Coalbrook"]').click();
  assert.equal(await p.locator('#catalogGuidedFilters').isVisible(),false);
  assert.equal(await p.locator('#manufacturerFilter').inputValue(),'Coalbrook');
  await p.locator('.coalbrook-explorer-open').first().waitFor();
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('Recherche guidée et parcours par marque vérifiés sur bureau et mobile.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

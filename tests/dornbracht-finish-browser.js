'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:10288';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-dorn-finish-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10288',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','ignore','pipe']});
 let browser,logs='';
 server.stderr.on('data',c=>logs+=c);
 try{
  let ready=false;
  for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/auth/status')).ok;if(ready)break}catch{}await wait(100);}
  assert(ready,'Local server not ready: '+logs);
  const auth=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Dornbracht',username:'dorn-finish-test',password:'isolated-dorn-finish-password'})})).json();
  assert.ok(auth.token);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  const calls=[],photoCalls=[],genericPhotoCalls=[];
  let holdMemPhoto=false,releaseMemPhoto,markMemPhotoStarted;
  const memPhotoStarted=new Promise(resolve=>{markMemPhotoStarted=resolve;});
  await page.route('**/api/manufacturer-image',route=>{
    try{
      const payload=route.request().postDataJSON()||{};
      if(/^Dornbracht$/i.test(String(payload.manufacturer||'')))genericPhotoCalls.push(payload.reference);
    }catch{}
    return route.fulfill({status:503,body:'{}',contentType:'application/json'});
  });
  await page.route('**/api/dornbracht-product-media?**',async r=>{
    const ref=new URL(r.request().url()).searchParams.get('reference');
    photoCalls.push(ref);
    if(ref==='20713782-46'&&holdMemPhoto){
      markMemPhotoStarted();
      await new Promise(resolve=>{releaseMemPhoto=resolve;});
    }
    return r.fulfill({status:503,body:'{}',contentType:'application/json'});
  });
  await page.route('**/api/dornbracht-product-config?**',r=>{calls.push(new URL(r.request().url()).searchParams.get('reference'));return r.fulfill({status:503,body:'{}',contentType:'application/json'});});
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof catalogIndex!=='undefined'&&catalogIndex.maker('Dornbracht').some(x=>x.reference==='20705882-46')&&window.HydroDornbrachtVerifiedTara);
  await page.evaluate(()=>{
   const rows=catalogIndex.maker('Dornbracht');
   setupAutomaticCatalogImages([
    rows.find(x=>x.reference==='20705809-46'),
    rows.find(x=>x.reference==='20713782-46')
   ].filter(Boolean));
  });
  await wait(250);
  assert.deepEqual(genericPhotoCalls,[],'Dornbracht catalog scrolling uses exact local assets and does not start generic manufacturer scrapes');
  await page.evaluate(()=>{
   if(!state.rooms.length)state.rooms=[{id:'room',title:'Salle de bains de test',manual:[]}];
   const item=catalogIndex.maker('Dornbracht').find(x=>x.reference==='20705882-00');
   launchDornbrachtConfigurator(item);
  });
  const selectedPhoto=page.locator('.dornbracht-selection .galassia-photo img');
  assert.match(await selectedPhoto.getAttribute('src'),/20705882-00.webp$/);
  for(const reference of ['20705882-46','20705882-06','20705882-46']){
   await page.locator('[data-dornbracht-finish="'+reference+'"]').click();
   assert.match(await selectedPhoto.getAttribute('src'),new RegExp(reference+'\\.webp$'));
   assert(await page.locator('.dornbracht-add').isEnabled());
  }
  await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo img')?.naturalWidth===500);
  assert(!calls.some(x=>x.startsWith('20705882-')));
  await page.locator('.dornbracht-add').click();
  await page.waitForFunction(()=>state.selected.some(x=>x.reference==='20705882-46'));
  const saved=await page.evaluate(()=>state.selected.find(x=>x.reference==='20705882-46'));
  assert.equal(saved.price,3767.8);
  assert.equal(saved.image,'/dornbracht-verified/20705882-46.webp');
  assert.equal(saved.pdfImage,saved.image);
  assert.equal(saved.imageFinishMatch,'exact');
  await page.evaluate(()=>{
   const item=catalogIndex.maker('Dornbracht').find(x=>x.reference==='13512892-10');
   launchDornbrachtConfigurator(item);
  });
  const button=page.locator('.dornbracht-add');
  await page.waitForFunction(()=>document.querySelector('.dornbracht-add').textContent==='Vérifier avant ajout');
  await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo').textContent.includes('indisponible'));
  assert.ok(photoCalls.includes('13512892-10'),'Selected photo endpoint independently tried despite unavailable details');
  assert.ok(!calls.includes('13512892-10'),'No compatibility check before clicking add');
  await button.click();
  await page.locator('.dornbracht-retry').waitFor();
  assert.ok(calls.includes('13512892-10'));
  assert.ok(await button.isDisabled());
  await page.locator('[data-dornbracht-finish="13512892-42"]').click();
  assert.match(await selectedPhoto.getAttribute('src'),/13512892-42.webp$/);
  await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo img')?.naturalWidth===500);
  assert.equal(await button.innerText(),'Vérifier avant ajout','Photo-only evidence cannot bypass accessory verification');
  assert.ok(!calls.includes('13512892-42'));
  assert.equal(await page.evaluate(()=>state.selected.some(x=>x.reference.startsWith('13512892-'))),false);
  await page.locator('.galassia-close').click();
  const vaiaStart=Date.now();
  await page.evaluate(()=>{
   const item=catalogIndex.maker('Dornbracht').find(x=>x.reference==='20705809-00');
   launchDornbrachtConfigurator(item);
  });
  assert.match(await selectedPhoto.getAttribute('src'),/20705809-00.webp$/);
  const configuratorReadyMs=Date.now()-vaiaStart;
  await page.waitForFunction(()=>document.querySelector('.dornbracht-models [data-model] .galassia-model-photo img')?.naturalWidth===500);
  const firstThumbnailMs=Date.now()-vaiaStart;
  const exactFinishStart=Date.now();
  await page.locator('[data-dornbracht-finish="20705809-46"]').click();
  assert.ok((await selectedPhoto.getAttribute('src')).endsWith('20705809-46.webp'));
  const exactPhotoSourceMs=Date.now()-exactFinishStart;
  await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo img')?.naturalWidth===500);
  const exactPhotoReadyMs=Date.now()-exactFinishStart;
  for(const reference of ['20705809-00','20705809-42','20705809-46']){
   await page.locator('[data-dornbracht-finish="'+reference+'"]').click();
   assert.ok((await selectedPhoto.getAttribute('src')).endsWith(reference+'.webp'));
  }
  await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo img')?.naturalWidth===500);
  assert(!photoCalls.some(x=>x.startsWith('20705809-')));
  assert(!calls.some(x=>x.startsWith('20705809-')));
  assert.equal(await button.innerText(),'Vérifier avant ajout');
  assert.match(await page.locator('[data-model="20705819"] img').getAttribute('src'),/20705819-00.webp$/);
  console.log('VAIA : photos exactes de Chrome, Bronze et Champagne brossé sous requêtes fournisseur bloquées ; grille visible et aucun contrôle de fiche avant ajout.');
  console.log('Bec TARA : photo séparée du contrôle, Blanc mat absent non remplacé, Bronze officiel exact, vérification à l’ajout seulement.');
  await page.locator('[data-collection="MEM"]').click();
  await page.locator('[data-model="20713782"]').click();
  holdMemPhoto=true;
  const memPhotoStart=Date.now();
  await page.locator('[data-dornbracht-finish="20713782-46"]').click();
  await memPhotoStarted;
  const memPlaceholderMs=Date.now()-memPhotoStart;
  assert.equal(await selectedPhoto.count(),0,'An unprepared MEM finish clears the previous VAIA image before the photo API responds');
  const memPanelWhilePending=await page.locator('.dornbracht-selection .galassia-photo').evaluate(el=>el.innerHTML);
  assert.doesNotMatch(memPanelWhilePending,/20705809|VAIA/i);
  releaseMemPhoto();
  holdMemPhoto=false;
  await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo')?.textContent.includes('indisponible'));
  const memOfflinePhotoMs=Date.now()-memPhotoStart;
  assert.equal(await selectedPhoto.count(),0,'An unprepared MEM finish never keeps the previous VAIA image');
  const memPanel=await page.locator('.dornbracht-selection .galassia-photo').evaluate(el=>el.innerHTML);
  assert.doesNotMatch(memPanel,/20705809|VAIA/i);
  const memSummary=await page.locator('.dornbracht-selection .galassia-summary').innerText();
  assert.match(memSummary,/20713782-46/);
  assert.match(memSummary,/Prix public HT/);
  assert.ok(await page.locator('[data-dornbracht-finish]').count()>1,'MEM finishes remain selectable when the manufacturer is unavailable');
  assert.ok(await page.locator('[data-collection="VAIA"]').count()>0,'collection navigation remains available');
  assert.equal(await button.innerText(),'Vérifier avant ajout');
  assert.ok(await button.isEnabled());
  assert.ok(photoCalls.includes('20713782-46'),'The selected exact finish alone requests its missing photo');
  assert.ok(!calls.includes('20713782-46'),'Accessory verification does not start before the user asks');
  const verifyStart=Date.now();
  await button.click();
  await page.locator('.dornbracht-retry').waitFor();
  const verifyFailureUiMs=Date.now()-verifyStart;
  assert.ok(calls.includes('20713782-46'),'The exact selected finish is still checked before addition');
  assert.ok(await button.isDisabled(),'Failed manufacturer verification keeps the add action blocked');
  assert.equal(await page.evaluate(()=>state.selected.some(x=>x.reference==='20713782-46')),false);
  assert.deepEqual(genericPhotoCalls,[],'No background Dornbracht page scrapes were started');

  console.log('Chrome → Champagne → Platine → Champagne : images et référence exactes, ajout sans vérification distante, même photo au projet/PDF.');
  console.log('VAIA → MEM hors ligne : ancienne photo retirée immédiatement; références, prix, finitions et navigation utilisables; ajout toujours bloqué après échec de vérification.');
  console.log('Fixture locale hors ligne (pas Render): '+JSON.stringify({configuratorReadyMs,firstThumbnailMs,exactPhotoSourceMs,exactPhotoReadyMs,memPlaceholderMs,memOfflinePhotoMs,verifyFailureUiMs,genericDornbrachtRequests:genericPhotoCalls.length}));
 }finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

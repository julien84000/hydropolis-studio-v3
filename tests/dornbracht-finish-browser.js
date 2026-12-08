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
  const calls=[],photoCalls=[];
  await page.route('**/api/dornbracht-product-media?**',r=>{photoCalls.push(new URL(r.request().url()).searchParams.get('reference'));return r.fulfill({status:503,body:'{}',contentType:'application/json'});});
  await page.route('**/api/dornbracht-product-config?**',r=>{calls.push(new URL(r.request().url()).searchParams.get('reference'));return r.fulfill({status:503,body:'{}',contentType:'application/json'});});
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof catalogIndex!=='undefined'&&catalogIndex.maker('Dornbracht').some(x=>x.reference==='20705882-46')&&window.HydroDornbrachtVerifiedTara);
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
  await page.evaluate(()=>{
   const item=catalogIndex.maker('Dornbracht').find(x=>x.reference==='20705809-46');
   launchDornbrachtConfigurator(item);
  });
  assert.match(await selectedPhoto.getAttribute('src'),/20705809-46.webp$/);
  for(const reference of ['20705809-00','20705809-42','20705809-46']){
   await page.locator('[data-dornbracht-finish="'+reference+'"]').click();
   assert.match(await selectedPhoto.getAttribute('src'),new RegExp(reference+'\\.webp$'));
  }
  await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo img')?.naturalWidth===500);
  assert(!photoCalls.some(x=>x.startsWith('20705809-')));
  assert(!calls.some(x=>x.startsWith('20705809-')));
  assert.equal(await button.innerText(),'Vérifier avant ajout');
  assert.match(await page.locator('[data-model="20705819"] img').getAttribute('src'),/20705819-00.webp$/);
  console.log('VAIA : photos exactes de Chrome, Bronze et Champagne brossé sous requêtes fournisseur bloquées ; grille visible et aucun contrôle de fiche avant ajout.');
  console.log('Bec TARA : photo séparée du contrôle, Blanc mat absent non remplacé, Bronze officiel exact, vérification à l’ajout seulement.');
  console.log('Chrome → Champagne → Platine → Champagne : images et référence exactes, ajout sans vérification distante, même photo au projet/PDF.');
 }finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

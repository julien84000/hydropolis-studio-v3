'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),port=process.env.SIRA_TEST_PORT||10366,base='http://127.0.0.1:'+port;
const snapshot=require('../sira-verified-media.json');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-sira-'));
 const server=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:dir,DATABASE_URL:''},stdio:['ignore','ignore','pipe']});
 let browser;
 try {
  for(let i=0;i<100;i++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,140))}
  const auth=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Sira',username:'sira-test',password:'sira-test-password-2026'})}).then(x=>x.json());assert.ok(auth.token);
  browser=await chromium.launch(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH,args:['--no-sandbox']}:{});
  const ocean=snapshot.CR2.variants.OB.image,white=snapshot.CR2.variants.PW.image;
  const jpeg=process.env.SIRA_REAL_OCEAN_IMAGE&&fs.readFileSync(process.env.SIRA_REAL_OCEAN_IMAGE);
  for(const width of [1270,390]){
   const page=await browser.newPage({serviceWorkers:'block',viewport:{width,height:900}});
   await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
   await page.route(/^https:\/\/siraconcrete\.com\//,r=>jpeg&&r.request().url()===ocean?
     r.fulfill({contentType:'image/jpeg',body:jpeg}):r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>'}));
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.HydroOfficialMedia&&state.rooms.length&&CATALOG.some(p=>p.manufacturer==='Sira Concrete'&&p.collection==='Bathtub Collection'),null,{timeout:60000});
   await page.evaluate(()=>{const p=CATALOG.find(p=>p.manufacturer==='Sira Concrete'&&p.collection==='Bathtub Collection');addCatalogProduct(p.reference,state.rooms[0].id,productKey(p));});
   const dlg=page.getByRole('dialog',{name:'Configurer Sira Concrete'});
   await dlg.locator('[data-model=CR2]').click();
   await dlg.locator('.sira-color').selectOption('PW');
   await dlg.locator('.sira-preview img[src="'+white+'"]').waitFor();
   await dlg.locator('.sira-color').selectOption('OB');
   const img=dlg.locator('.sira-preview img[src="'+ocean+'"]');
   await img.waitFor();
   await page.waitForFunction(()=>document.querySelector('.sira-preview img')?.naturalWidth>0);
   if(jpeg)assert.equal(await img.evaluate(el=>el.naturalWidth),1200);
   assert.match(await dlg.locator('.sira-preview').innerText(),/Photo officielle · Ocean Blue/);
   assert.match(await dlg.locator('.sira-price').innerText(),/4\s?650/);
   await dlg.locator('.sira-add').click();
   const rec=await page.evaluate(()=>state.selected.find(x=>x.reference==='CR2OB'));
   assert.equal(rec?.price,4650);
   for(const k of ['image','pdfImage','remoteImageUrl'])assert.equal(rec[k],ocean);
   assert.equal(rec.imageFinishMatch,'exact');assert.match(rec.technicalSheetUrl,/Creek-Spec-Sheet-3\.pdf/);
   await page.close();
  }
  console.log('Sira desktop/mobile: Creek PW → OB with real metadata endpoint, exact model photo and quote/presentation image.');
 }finally{if(browser)await browser.close();server.kill();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
// Isolated Chromium fixture: no production service, credentials or customer data.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const baseline=process.argv.includes('--baseline');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(predicate){for(let i=0;i<60;i++){if(predicate())return;await wait(25);}throw Error('Expected browser request did not arrive');}
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{} )});
 try{
  const page=await browser.newPage();
  const requests=[],aborted=[];
  page.on('requestfailed',request=>aborted.push(request.url()));
  await page.route('**/*',route=>route.abort());
  await page.route('http://hydro.test/**',route=>{
   const url=new URL(route.request().url());
   if(url.pathname.startsWith('/api/')){requests.push({route,reference:url.searchParams.get('reference'),kind:url.pathname});return;}
   return route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'});
  });
  await page.goto('http://hydro.test/');
  await page.evaluate(()=>{
   // Trigger visible-card observation deterministically; HTTP responses remain pending.
   window.IntersectionObserver=class{constructor(callback){this.callback=callback;this.live=true;}observe(target){queueMicrotask(()=>{if(this.live)this.callback([{target,isIntersecting:true}]);});}unobserve(){}disconnect(){this.live=false;}};
   const image=color=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="'+color+'"/></svg>');
   window.testImages={chrome:image('silver'),champagne:image('gold'),mem:image('blue'),stale:image('red')};
   const entries={'20705809-00':{image:window.testImages.chrome,photoOnly:true},'20705809-46':{image:window.testImages.champagne,photoOnly:true}};
   window.HydroDornbrachtPreparedPhotos={get:ref=>entries[ref]||null};
   const row=(reference,collection,finish)=>({manufacturer:'Dornbracht',reference,base:reference.split('-')[0],collection,finish,category:'Lavabo',designation:'Mitigeur de test',price:100,manufacturerUrl:'https://www.dornbracht.com/fr-fr/produits/'+reference});
   window.testRows=[row('20705809-00','VAIA','Chrome'),row('20705809-46','VAIA','Champagne brossé'),row('20705819-00','VAIA','Chrome'),row('20713782-00','MEM','Chrome'),row('20713782-46','MEM','Champagne brossé')];
  });
  await page.addScriptTag({content:fs.readFileSync(process.env.DORNBRACHT_MODULE_PATH||path.join(__dirname,'../public/dornbracht-configurator.js'),'utf8')});
  await page.evaluate(()=>window.HydroDornbrachtConfigurator.open(window.testRows,'fixture',()=>{},window.testRows[0]));
  await until(()=>requests.some(r=>r.reference==='20705819-00'));
  if(!baseline){
   const collectionPhoto=page.locator('[data-collection="VAIA"] img');
   const selectedPhoto=page.locator('[data-model="20705809"] img');
   assert.equal(await collectionPhoto.getAttribute('loading'),'eager','The active collection photo must not be deferred');
   assert.equal(await collectionPhoto.getAttribute('fetchpriority'),'high','The active collection photo gets first priority');
   assert.equal(await selectedPhoto.getAttribute('loading'),'eager','The active Chrome model photo must load immediately');
   assert.equal(await selectedPhoto.getAttribute('fetchpriority'),'high','The active Chrome model photo gets high priority');
   assert.equal(await selectedPhoto.getAttribute('decoding'),'async');
   assert.equal(await selectedPhoto.getAttribute('src'),await page.evaluate(()=>window.testImages.chrome),'The Chrome thumbnail must stay tied to the exact Chrome reference');
  }
  await page.evaluate(()=>window.originalGridCard=document.querySelector('[data-model="20705809"]'));
  const started=Date.now();
  await page.locator('[data-dornbracht-finish="20705809-46"]').click();
  const finishMs=Date.now()-started;
  assert.equal(await page.locator('.dornbracht-selection .galassia-photo img').getAttribute('src'),await page.evaluate(()=>window.testImages.champagne));
  const gridPreserved=await page.evaluate(()=>window.originalGridCard===document.querySelector('[data-model="20705809"]'));
  await page.locator('[data-collection="MEM"]').click();
  await until(()=>requests.some(r=>r.reference==='20713782-00'));
  await page.locator('[data-dornbracht-finish="20713782-46"]').click();
  await until(()=>requests.some(r=>r.reference==='20713782-46'));
  assert.equal(await page.locator('.dornbracht-selection .galassia-photo img').count(),0);
  assert.match(await page.locator('.galassia-summary').innerText(),/20713782-46/);
  assert.equal(requests.filter(r=>r.kind.includes('product-config')).length,0);
  await wait(100);
  const obsoleteThumbnailAborted=aborted.some(url=>url.includes('reference=20705819-00'));
  const images=await page.evaluate(()=>window.testImages);
  const current=requests.find(r=>r.reference==='20713782-46');
  await current.route.fulfill({json:{ok:true,reference:'20713782-46',image:images.mem}});
  await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo img')?.getAttribute('src')===window.testImages.mem);
  for(const old of requests.filter(r=>r!==current))await old.route.fulfill({json:{ok:true,reference:old.reference,image:images.stale}}).catch(()=>{});
  await wait(100);
  assert.equal(await page.locator('.dornbracht-selection .galassia-photo img').getAttribute('src'),images.mem,'Late responses must never overwrite the selected finish');
  await page.locator('.dornbracht-add').click();
  await until(()=>requests.some(r=>r.kind.includes('product-config')));
  const verify=requests.find(r=>r.kind.includes('product-config'));
  await verify.route.fulfill({status:503,json:{}});
  await page.locator('.dornbracht-retry').waitFor();
  assert.equal(await page.locator('.dornbracht-add').isDisabled(),true);
  console.log('Dornbracht navigation fixture '+JSON.stringify({baseline,finishMs,gridPreserved,obsoleteThumbnailAborted,latePhotoIgnored:true,accessoryGatePreserved:true}));
  if(!baseline){assert.equal(gridPreserved,true,'A finish change must retain model card nodes');assert.equal(obsoleteThumbnailAborted,true,'Changing collection must abort obsolete thumbnails');}
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

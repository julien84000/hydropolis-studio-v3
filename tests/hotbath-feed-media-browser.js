'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10068,base='http://127.0.0.1:'+port;
const taxonomy=require('../public/brand-guide-hotbath-taxonomy.json');
const png=fs.readFileSync(process.env.HOTBATH_TEST_PHOTO);
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-hotbath-public-feed-'));
 const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:'ignore'});
 let browser;
 try{
  for(let k=0;k<120;k++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,120))}
  const setup=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({name:'Hotbath Feed Test',username:'hotbath-feed',password:'hotbath-feed-long-password'})});
  const auth=await setup.json();assert(auth.token,'Missing isolated auth token');
  browser=await chromium.launch({headless:true,executablePath:process.env.HYDRO_CHROMIUM_BINARY,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1540,height:980},serviceWorkers:'block'});
  await page.route(/https:\/\/hotbath\.com\/images\/compano\//,route=>route.fulfill({status:200,contentType:'image/png',body:png}));
  await page.route(/\/api\/hotbath-(?:live|italian)-media\?/,route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,image:'',scope:'missing'})}));
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof catalogIndex!=='undefined'&&catalogIndex.maker('Hotbath').length>=2554&&!!window.HydroHotbathGalassia,{timeout:60000});
  await page.evaluate(()=>{window.HydroHotbathGalassia.open(catalogIndex.maker('Hotbath'),'r1',(p,r)=>{window.__hotbathSelected={p,r}});});
  await page.locator('.hotbath-collections [data-collection="Cobber"]').click();
  const group=taxonomy.collections.Cobber.find(g=>g.refs?.includes('CB095-15'));
  assert(group,'CB095-15 absent from official taxonomy');
  await page.locator('.hotbath-categories [data-category="'+(group.id||group.label)+'"]').click();
  const card=page.locator('.hotbath-models [data-model="CB095-15"]');
  assert.match(await card.locator('img').getAttribute('src'),/\/CB095\/CB095-15/);
  await card.click();
  await page.locator('.hotbath-variant').selectOption('CB095-15.BCP');
  const picture=page.locator('.hotbath-selection .galassia-photo img');
  assert.match(await picture.getAttribute('src'),/\/CB095\/CB095-15BCP_02\.png/);
  await page.waitForFunction(()=>document.querySelector('.hotbath-selection .galassia-photo img')?.naturalWidth===600);
  assert.match(await page.locator('.hotbath-selection .galassia-image-note').innerText(),/finition exacte/);
  await page.locator('.hotbath-variant').selectOption('CB095-15.CR');
  assert.match(await page.locator('.hotbath-selection .galassia-image-note').innerText(),/finition illustrative/);
  await page.locator('.hotbath-variant').selectOption('CB095-15.BCP');
  await page.locator('.hotbath-add').click();
  const saved=await page.evaluate(()=>window.__hotbathSelected?.p);
  assert.equal(saved.reference,'CB095-15.BCP');
  assert.equal(saved.imageFinishMatch,'exact');
  assert.match(saved.hotbathPhotoOriginal,/CB095-15BCP_02\.png/);
  console.log('Hotbath navigateur : grille, finition exacte, illustration correctement indiquée, transmission au projet.');
 }finally{if(browser)await browser.close().catch(()=>{});server.kill('SIGTERM');fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

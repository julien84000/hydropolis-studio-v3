'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const origin='http://127.0.0.1:10292';
const nap=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-amph26-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10292',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','ignore','pipe']});
 let browser;
 try{
  for(let i=0;i<60;i++){try{if((await fetch(origin+'/api/auth/status')).ok)break;}catch{}await nap(200)}
  const auth=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Amphora',username:'isolated-amph26',password:'isolated-amphora-test-2026'})})).json();
  assert.ok(auth.token);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1250,height:850}});
  await page.route('**/api/amphora-finish-media?**',r=>r.fulfill({status:200,json:{exactFinish:false}}));
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.HydroAmphoraConfigurator&&typeof catalogIndex!=='undefined'&&catalogIndex.maker('Amphora').length===171);
  await page.locator('#manufacturerFilter option[value=Amphora]').waitFor({state:'attached'});
  await page.evaluate(()=>{
    if(!state.rooms.length)state.rooms=[{id:'room',title:'Salle de bains de test',manual:[]}];
    const old={id:'legacy',manufacturer:'Amphora',reference:'RE012.EXT.BS',price:680,catalogPrice:680};
    state.selected.push(old);
    harmonizeSavedCatalogProducts();
    if(old.price!==680)throw new Error('Un ancien prix a été remplacé');
    state.selected=state.selected.filter(x=>x!==old);
    showView('catalog');document.querySelector('#manufacturerFilter').value='Amphora';renderCatalog();
  });
  await page.locator('.amphora-direct-open').click();
  await page.locator('.amphora-search').fill('RE012');
  await page.locator('[data-base=RE012]').click();
  assert.match(await page.locator('.amphora-finish.active').innerText(),/670,00/);
  assert.match(await page.locator('.amphora-rough-in').innerText(),/320,00/);
  assert.match(await page.locator('.amphora-detail').innerText(),/990,00/);
  await page.locator('[data-base=RE012L]').click();
  assert.match(await page.locator('.amphora-finish.active').innerText(),/680,00/);
  await page.locator('.amphora-add').click();
  await page.waitForFunction(()=>state.selected.some(x=>x.reference==='RE012L.EXT.BS')&&state.selected.some(x=>x.reference==='INT.04'));
  const [trim,body]=await page.evaluate(()=>[state.selected.find(x=>x.reference==='RE012L.EXT.BS'),state.selected.find(x=>x.reference==='INT.04')]);
  assert.equal(trim.catalogPrice,680);assert.equal(body.catalogPrice,320);assert.equal(body.accessoryFor,trim.id);
  console.log('Amphora 2026 : vrais parcours catalogue/devis, corps à 320 € distinct et prix des devis existants conservés.');
 }finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

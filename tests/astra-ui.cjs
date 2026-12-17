const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-guided-')),origin='http://127.0.0.1:10311';
const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{PATH:process.env.PATH,PORT:'10311',HYDRO_DATA_DIR:data,DATABASE_URL:'',GROQ_API_KEY:'',HYDRO_CATALOG_GROQ:'0'},stdio:'ignore'});
let browser;
(async()=>{
 let ready=false;
 for(let i=0;i<200;i++){try{if((await fetch(origin+'/api/auth/status')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready,'serveur local prêt');
 const {token}=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Concepteur témoin',username:'guide-demo',password:'isolated-guided-test'})})).json();
 assert.ok(token);
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:950},isMobile:width===390,hasTouch:width===390,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),token);
  await p.route(url=>url.origin!==origin,route=>route.abort());
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.HydroCatalogGuided&&typeof catalogReady!=='undefined'&&catalogReady,{},{timeout:90000});
  await p.evaluate(()=>showView('catalog'));
  const input=p.locator('#catalogGuidedInput');
  assert.ok(await input.isVisible());
  const queries=require('./astra-search.cjs');
  await p.locator('#catalogGuidedAi').uncheck();
  for(const i of [7,8,9,2,0,1,3,5,6,4,10,11]){
   if(i===0)await p.selectOption('#manufacturerFilter','Florim');
   await input.fill(queries[i]);
   await p.evaluate(()=>{document.querySelector('#catalogGuidedStatus').textContent='';});
   await input.press('Enter');
   await p.waitForFunction(()=>catalogReady&&!guidedRequest&&/Recherche locale/.test(document.querySelector('#catalogGuidedStatus').textContent),null,{timeout:90000});
   const refs=await p.evaluate(()=>guidedLastRows.map(r=>r.reference));
   const cards=p.locator('#results .v11-product-card');
   console.log(width,queries[i],refs.length);
   if(i>=10){
    assert.equal(refs.length,0);
    assert.equal(await cards.count(),0);
    assert.match(await p.locator('#resultCount').innerText(),/aucun résultat exact/i);
    continue;
   }
   assert.ok(await cards.first().isVisible());
   if(i===0){
    assert.equal(refs.length,13);
    assert.equal(await p.locator('#manufacturerFilter').inputValue(),'');
   }
   const expected={0:'MEN3',1:'793695',3:'TH1233PB',4:'505304',5:'7813MT',6:'PDR10070',7:'RECOR-CROSBY-137-X-76-WHITE',8:'0118501001',9:'83304979-33'};
   if(i===2)assert.ok(refs.some(ref=>/^SHCOLAR60\b/.test(ref)));
   else assert.ok(refs.includes(expected[i]),queries[i]);
   if(i===8)assert.ok(!refs.includes('0119551001'));
   if(i===9)assert.ok(!refs.includes('83304979-00'));
  }
  assert.deepEqual(errors,[]);
  await p.close();
 }
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

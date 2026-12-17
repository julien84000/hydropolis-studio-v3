const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-resigres-')),origin='http://127.0.0.1:10322';
const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10322',HYDRO_DATA_DIR:data,DATABASE_URL:'',GROQ_API_KEY:'',HYDRO_CATALOG_GROQ:'0'},stdio:'ignore'});
let browser;
(async()=>{
 let ready=false;
 for(let i=0;i<200;i++){try{if((await fetch(origin+'/api/auth/status')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready,'serveur local prêt');
 const {token}=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Concepteur témoin',username:'resigres-demo',password:'isolated-guided-test'})})).json();
 assert.ok(token);
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),token);
  await p.route(url=>url.origin!==origin,route=>route.abort());
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof catalogReady!=='undefined'&&catalogReady);
  for(const [ref,field] of [
   ['RES-EXTRAPLANO-LATERAL','#rg49Width'],
   ['RES-ATENEA','.rg50-shape'],
   ['RES-SELENE','.rg50-shape'],
   ['RES-FRAME','.rg50-confirm'],
   ['RES-TIROIRS-SUR-MESURE','.rg50-confirm']
  ]){
   await p.evaluate(ref=>{showView('catalog');if(!productFromCatalogSources(ref))throw Error('Missing local reference '+ref);addCatalogProduct(ref);},ref);
   const overlay=p.locator('#resigresConfigurator');
   await overlay.locator(field).first().waitFor();
   const dialog=overlay.getByRole('dialog');
   const collect=()=>dialog.evaluate(el=>({
    controls:[...el.querySelectorAll('button, input, select')].map(e=>[e.id,e.tagName,e.textContent.trim(),e.value,e.disabled]),
    media:[...el.querySelectorAll('img')].map(e=>[e.getAttribute('src'),e.getAttribute('alt')]),
    quote:el.parentNode._q
   }));
   const disable=flag=>p.evaluate(flag=>{document.querySelector('link[href^="configurator-visual-resigres.css"]').disabled=flag;},flag);
   await disable(true);
   const before=await collect();
   await disable(false);
   await p.waitForFunction(()=>getComputedStyle(document.querySelector("#resigresConfigurator [role=dialog]")).backgroundColor==="rgb(248, 248, 246)",null,{timeout:10000});
   assert.deepEqual(await collect(),before,ref);
   assert.equal(await dialog.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(248, 248, 246)');
   assert(await dialog.evaluate(el=>el.getBoundingClientRect().width<=innerWidth),'modal fits '+ref);
   assert(await dialog.locator('.v1146-modal-head button').evaluate(el=>el.getBoundingClientRect().height>=44));
   await dialog.getByRole('button',{name:'Annuler'}).click();
   await overlay.waitFor({state:'detached'});
  }
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('Resigres 390 et 1440 : cinq parcours, contrôles et photos préservés.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

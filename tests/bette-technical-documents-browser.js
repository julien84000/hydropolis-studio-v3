'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:10271';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bette-doc-browser-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10271',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','ignore','pipe']});
 let browser,logs='';
 server.stderr.on('data',c=>logs+=c);
 try{
  let ready=false;
  for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/auth/status')).ok;if(ready)break}catch{}await wait(100);}
  assert(ready,'Local server not ready: '+logs);
  const auth=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Bette',username:'bette-doc-test',password:'isolated-bette-test-password'})})).json();
  assert.ok(auth.token);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof state!=='undefined'&&typeof renderRooms==='function'&&window.HydroBetteTechnicalIndex);
  await page.evaluate(()=>{
   loadState({project:{name:'Projet de test'},rooms:[{id:'room',title:'Salle de bains de test',manual:[]}],selected:[
    {id:'snow',roomId:'room',manufacturer:'Bette',reference:'1450-440PLUS',designation:'BetteStarlet Snow',collection:'BetteStarlet',price:1326,qty:1},
    {id:'flanell',roomId:'room',manufacturer:'Bette',reference:'1730-008',designation:'BetteStarlet Flanell',collection:'BetteStarlet',price:1106,qty:1}
   ]});
   renderRooms();showView('project');
  });
  for(const [id,code] of [['snow','1450'],['flanell','1730']]){
   const sheet=page.locator('.techsheet-check[data-id="'+id+'"]');
   const plan=page.locator('.drawing-check[data-id="'+id+'"]');
   await sheet.check();await plan.check();
   const docs=await page.evaluate(id=>state.selected.find(x=>x.id===id),id);
   assert(docs.includeTechnicalSheet&&docs.includeDrawing);
   assert.match(docs.drawingUrl,new RegExp('BE2D_Starlet_'+code+'\\.pdf$'));
   assert.match(docs.technicalSheetUrl,/DS-BetteStarlet-BW_0054-FR\.pdf$/);
  }
  await page.evaluate(()=>{showView('preview');buildDocument();});
  assert.equal(await page.locator('.drawing-visual img[src*="BE2D_Starlet_1450"]').count(),1);
  assert.equal(await page.locator('.drawing-visual img[src*="BE2D_Starlet_1730"]').count(),1);
  assert((await page.locator('img[src*="DS-BetteStarlet-BW_0054-FR"]').count())>=1);
  for(const code of ['1450','1730']){
   const url=await page.locator('.drawing-visual img[src*="BE2D_Starlet_'+code+'"]').getAttribute('src');
   const response=await page.request.get(new URL(url,base).href,{timeout:35000});
   assert(response.ok()&&/image/.test(response.headers()['content-type']),`Plan ${code}: ${response.status()} ${logs.slice(-800)}`);
  }
  console.log('Projet Bette déjà enregistré : fiches et dessins cochables et intégrés dans le dossier, plans téléchargés et rendus.');
 }finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:10197';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-document-test-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10197',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
 let browser,logs='';
 server.stderr.on('data',c=>logs+=c);
 try{
  let ready=false;
  for(let retry=0;retry<120;retry++){try{ready=(await fetch(base+'/api/auth/status')).ok;if(ready)break}catch{}await wait(100);}
  assert(ready,'Local server not ready: '+logs);
  const local='/api/catalog-pdf-page?file=%2Fsbordoni%2Ftechnical%2F7200.pdf';
  assert.deepEqual(await (await fetch(base+local+'&metadata=1')).json(),{pages:1});
  assert.equal((await fetch(base+local+'&page=1')).headers.get('content-type'),'image/png');
  assert.equal((await fetch(base+local+'&page=2')).status,400);
  const auth=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Documents test',username:'doc-test',password:'doc-test-local-password'})})).json();
  assert.ok(auth.token);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof state!=='undefined'&&typeof renderRooms==='function'&&!!document.querySelector('#v12PreviewHead'));
  const dialogs=[];page.on('dialog',async d=>{dialogs.push(d.message());await d.dismiss();});
  const manual='https://hidrobox.com/wp-content/uploads/2025/07/mus_247_NeoPlus_Shower_Tray_0223-03.pdf';
  // With the official notice URL, the real app renders the page targets. The
  // upstream is deterministic in CI: return its recorded 12-page count and a valid image.
  const sbImage=Buffer.from(await (await fetch(base+local+'&page=1')).arrayBuffer());
  const requestedPages=new Set();
  await page.route('**/api/pdf-page-image?*',async route=>{
   const u=new URL(route.request().url());
   if(u.searchParams.get('url')!==manual)return route.continue();
   if(u.searchParams.get('metadata')==='1')return route.fulfill({json:{pages:12}});
   requestedPages.add(Number(u.searchParams.get('page')));
   return route.fulfill({body:sbImage,contentType:'image/png'});
  });
  await page.evaluate(async manual=>{
   const room={id:'test-room',title:'Salle de bains de test',manual:[]};
   const p={id:'s',roomId:room.id,manufacturer:'Sbordoni',reference:'7200',collection:'Classic',designation:'Vasque',price:100};
   const h={id:'h',roomId:room.id,manufacturer:'Hidrobox',reference:'NEOPLUS',collection:'Neo Plus',designation:'Receveur',price:100,installationGuideUrl:manual};
   state.project.name='Documents test';state.rooms=[room];state.selected=[p,h];
   window.HydroSbordoniDocuments.migrate(p);
   showView('project');renderRooms();
   window.print=()=>{window.printCount=(window.printCount||0)+1;window.dispatchEvent(new Event('afterprint'));};
  },manual);
  const sb=page.locator('[data-product-id="s"] .article-documents');
  const hb=page.locator('[data-product-id="h"] .article-documents');
  await sb.locator('summary').click();await hb.locator('summary').click();
  assert.match(await sb.innerText(),/Référence exacte/);
  assert.match(await hb.innerText(),/Collection \/ famille/);
  await sb.locator('.techsheet-check').check();
  await hb.locator('.install-check').check();
  await page.evaluate(()=>exportClientPdf());
  assert.equal(await page.evaluate(()=>window.printCount),1);
  assert.equal(await page.locator('#document img[data-technical-document]').count(),13);
  assert.deepEqual([...requestedPages].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i+1));
  assert.deepEqual(dialogs,[]);
  await page.route('**/api/catalog-pdf-page?*',route=>route.fulfill({status:404,body:'Indisponible'}));
  await page.evaluate(()=>{state.selected[0].technicalSheetUrl='/sbordoni/technical/MISSING.pdf';});
  const error=await page.evaluate(()=>exportClientPdf().then(()=>'',e=>e.message));
  assert.match(error,/Fiche produit.*7200/);
  assert.equal(await page.evaluate(()=>window.printCount),1);
  console.log('Documents : cases à cocher, fiche Sbordoni, 12 pages de notice, erreur d’export explicite.');
 }catch(e){console.error(logs.slice(-3000));throw e;}
 finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

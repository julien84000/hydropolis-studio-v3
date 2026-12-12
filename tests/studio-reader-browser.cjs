'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-reader-')), origin='http://127.0.0.1:10296';
const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10296',HYDRO_DATA_DIR:data,DATABASE_URL:''},stdio:'ignore'});
let browser;
(async()=>{
 for(let i=0;i<150;i++){try{if((await fetch(origin+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,105));}
 const {token}=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Concepteur témoin',username:'reader-demo',password:'isolated-reader-test'})})).json();
 assert.ok(token);
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),token);
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.HydroDossierCanvas&&window.HydroV12Dossier&&typeof state!=='undefined'&&catalogReady);
  await p.evaluate(()=>{
   state.project.name='Maison témoin';state.project.client='Client exemple';
   state.project.cover='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="750"><rect width="1000" height="750" fill="#afada0"/></svg>');
   state.rooms=[{id:'one',title:'Salle de bains principale',subtitle:'',manual:[]}];
   state.selected=[{id:'basin',roomId:'one',manufacturer:'Fabricant exemple',designation:'Vasque en céramique',reference:'VA-001',price:120,totalPrice:120,quantity:1,finish:'Blanc mat',image:'/sbordoni/dossier/5770-Y5770.jpg',images:[]}];
   showView('project');
  });
  const reader=p.locator('#view-preview');
  assert.equal(await p.locator('.studio-deliverables article').count(),3);
  assert.ok(await p.locator('#projectTechnicalPdfBtn').isVisible());
  if(process.env.STUDIO_SCREEN_DIR)await p.locator('.studio-deliverables').screenshot({path:process.env.STUDIO_SCREEN_DIR+'/projet-'+width+'.png'});
  await p.locator('#studioRoomsVisualBtn').click();
  assert.ok(await p.locator('#studioRoomsVisual').isVisible());
  assert.equal(await p.locator('#roomsEditor').isVisible(),false);
  const card=p.locator('#studioRoomsVisual .studio-room-product');
  assert.match(await card.innerText(),/Vasque en céramique/);
  assert.match(await card.innerText(),/Blanc mat/);
  await card.click();
  const editor=p.locator('#roomsEditor details.article-editor');
  assert.equal(await editor.getAttribute('open'),'');
  assert.equal(await p.evaluate(()=>document.activeElement?.tagName),'SUMMARY');
  await p.evaluate(()=>{state.selected[0].finish='Blanc brillant';state.selected[0].quantity=2;renderRooms();});
  await p.locator('#studioRoomsVisualBtn').click();
  assert.match(await card.innerText(),/Blanc brillant/);
  assert.equal(await card.locator('.studio-room-product-meta b').textContent(),'2');
  if(process.env.STUDIO_SCREEN_DIR) {
   await p.locator('#studioRoomsVisual .studio-room-image img').first().waitFor();
   await p.waitForFunction(()=>document.querySelector('#studioRoomsVisual img')?.naturalWidth>0);
   await p.locator('#studioRoomsVisual').screenshot({path:process.env.STUDIO_SCREEN_DIR+'/Vue-visuelle-'+width+'.png'});
  }
  await p.locator('#studioRoomsEditBtn').click();
  await p.locator('#projectClientReaderBtn').click();
  assert.ok(await p.locator('#studioReaderTitle').getByText('Aperçu client').isVisible());
  for(const s of ['#v11ProjectBar','#v12DossierStudio','#canvasStudio','#layoutResetAllBtn'])assert.equal(await p.locator(s).isVisible(),false,s);
  const pages=await reader.locator('#document > .page').count();assert.ok(pages>=3);
  await reader.locator('#v12PagedPreview').click();await reader.locator('#v12PageNext').click();
  assert.ok(await reader.locator('#v12PageCounter').getByText('Page 2 / '+pages).isVisible());
  await reader.locator('#v12PagedPreview').click();
  const geometry=await reader.locator('#document > .page').first().boundingBox();assert.ok(geometry.width<width,'A4 needs to fit the visible width');
  if(process.env.STUDIO_SCREEN_DIR)await reader.locator('#document > .page').first().screenshot({path:process.env.STUDIO_SCREEN_DIR+'/apercu-'+width+'.png'});
  await reader.locator('#layoutEditBtn').click();
  assert.ok(await reader.locator('#canvasStudio').isVisible());
  assert.ok(await reader.locator('.layout-delete-page').first().isVisible());
  await reader.locator('#canvasEdit').click();
  assert.ok(await p.locator('body.canvas-editing').count());
  await reader.locator('#layoutEditBtn').click();
  assert.equal(await p.locator('body.canvas-editing').count(),0);
  assert.equal(await reader.locator('.layout-delete-page,.layout-controls').count(),0);
  assert.equal(await reader.locator('#document > .page').count(),pages);
  await reader.locator('#studioReaderBack').click();
  assert.equal(await p.evaluate(()=>document.activeElement?.id),'projectClientReaderBtn');
  await p.locator('#projectQuoteShortcut').click();
  assert.equal(await p.evaluate(()=>document.activeElement?.id),'projectQuoteDestination');
  assert.ok(await p.locator('#hydropolisDevisExportBtn').isVisible());
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('Projet, aperçu mobile et bureau, pagination, retour, devis et commandes d’édition validés.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

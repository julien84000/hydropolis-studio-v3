const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const appPath=process.env.CIELO_STUDIO_APP||path.join(root,'public/app.js');
const app=fs.readFileSync(appPath,'utf8');
const add=app.slice(app.indexOf('function addCieloToProject('),app.indexOf('function addSanyccesToProject('));
const create=app.slice(app.indexOf('function createSelectedProductRecord('),app.indexOf('function commitSelectedRecords('));
assert.ok(add.includes('const row=createSelectedProductRecord(p,roomId)'));
const pub=path.resolve(__dirname,'../public');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const officialIndex=JSON.parse(fs.readFileSync(path.join(pub,'cielo-official-configurator-catalogue.json'),'utf8'));
 const modelIds=new Set(officialIndex.collections.flatMap(g=>g[3].map(p=>p[0])));
 const familyIds=new Set(officialIndex.types.flatMap(f=>f[3]));
 assert.equal(modelIds.size,752);assert.deepEqual([...familyIds].sort(),[...modelIds].sort());
 const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(7500);
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()), name=u.pathname.split('/').pop();
  if(u.host==='studio.test'&&name.startsWith('cielo-')&&fs.existsSync(path.join(pub,name))){
   return r.fulfill({contentType:name.endsWith('.gz')?'application/gzip':'application/json',body:fs.readFileSync(path.join(pub,name))});
  }
  if(u.host==='configuratore.ceramicacielo.it')return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><h1>Cielo test preview</h1>'});
  if(u.host==='studio.test')return r.fulfill({contentType:'text/html',body:'<button id="open">Cielo</button>'});
  return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ddd"/></svg>'});
 });
 await page.goto('https://studio.test/');
 await page.addStyleTag({path:path.join(pub,'cielo-configurator.css')});
 const pilot=path.join(pub,'configurator-visual-pilot.css');
 if(fs.existsSync(pilot))await page.addStyleTag({path:pilot});
 await page.addScriptTag({path:path.join(pub,'cielo-configurator.js')});
 await page.addScriptTag({content:`
 const cloud={loadingProject:false,currentProjectId:'test'};
 const roomById=id=>id==='demo'?{id,title:'Salle de bains test'}:null;
 const normalizedRoomId=x=>x;
 const cachedManufacturerImage=()=>null,recorEmbeddedVisual=()=>'';
 const state={selected:[]};
 const commitSelectedRecords=rs=>{window.lastCommitSize=rs.length;state.selected.push(...rs);localStorage.setItem('test-project',JSON.stringify(state));return rs.map(r=>r.id);};
 const toast=()=>{};
 ${create.replace('function createSelectedProductRecord(p,roomId,parentId=""){','function createSelectedProductRecord(p,roomId,parentId=""){if(window.rejectSeat&&p.productType==="Abattant WC")return null;')}
 ${add}
 document.querySelector('#open').onclick=()=>HydroCieloConfigurator.openStudio({onAdd:async item=>addCieloToProject(item,'demo','test')});
 `});
 await page.locator('#open').click();

 const query=page.getByRole('searchbox',{name:'Rechercher chez Cielo',exact:true});
 await query.waitFor();
 for(const [id,left,right,cost,img,doc] of [
  ['314','SPLUQLSX','SPLUQLDX','1\\s032,00','20230403-6501-luc-quadrato.webp','SPLUQLDX-SPLUQLSX.pdf'],
  ['315','SPLURLSX','SPLURLDX','1\\s266,00','20230403-6506-luc-rettangolare-2.webp','SPLURLDX_SPLURLSX.pdf']
 ]){
  await query.fill(left);
  const card=page.locator('button[data-cielo-card="'+id+'"]');
  await card.click();
  const back=page.getByRole('button',{name:'Retour',exact:true});
  assert.equal(await back.isVisible(),true);
  assert.equal(await back.evaluate(el=>el.classList.contains('studio-conf-back')&&el.getBoundingClientRect().height>=32),true);
  assert.equal(await page.locator('#cielo-configurator').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  assert.equal(await query.isVisible(),false);
  await back.click();
  assert.equal(await query.inputValue(),left);
  assert.equal(await card.isVisible(),true);
  await card.click();
  assert.equal(await page.locator('.cielo-add').count(),0);
  await page.getByRole('button',{name:'Éclairage à droite',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Ajouter '+right+' au devis',exact:true}).count(),1);
  await page.getByRole('button',{name:'Éclairage à gauche',exact:true}).click();
  assert.match(await page.locator('.cielo-selected-price').innerText(),new RegExp(cost));
  assert.match(await page.locator('.cielo-gallery img').getAttribute('src'),new RegExp(img));
  assert.match(await page.locator('.cielo-photo-note').innerText(),/gauche/);
  await page.getByRole('button',{name:'Ajouter '+left+' au devis',exact:true}).click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('test-project')).selected.at(-1));
  assert.equal(saved.reference,left);
  assert.match(saved.image,new RegExp(img));
  assert.match(saved.pdfImage,new RegExp(img));
  assert.match(saved.technicalSheetUrl,new RegExp(doc));
  await page.locator('#open').click();
 }
 await page.close();
 }
 }finally{await browser.close();}
 console.log('Luc: both cards, both sides, verified pricing and saving exact media to the project on desktop and mobile');
})().catch(err=>{console.error(err);process.exitCode=1;});

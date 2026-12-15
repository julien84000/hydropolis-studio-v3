'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {spawn}=require('node:child_process');
const root=process.cwd();
(async()=>{
 const fixture=process.env.IRSAP_PRIVATE_FIXTURE;
 assert.ok(fixture,'IRSAP_PRIVATE_FIXTURE points to an authorized private local test dataset');
 const tmp=fs.mkdtempSync('/tmp/scope-catalogue-db-'),port=18977,origin='http://127.0.0.1:'+port;
 const server=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:tmp,DATABASE_URL:'',NODE_ENV:'development'},stdio:['ignore','inherit','inherit']});
 let browser;
 try{
  for(let i=0;i<80;i++){try{await fetch(origin+'/');break;}catch{}await new Promise(r=>setTimeout(r,150));}
  const login=await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'QA Catalogue',username:'catalogueqa',password:'isolated-catalogue-qa-only'})}).then(r=>r.json());
  assert.ok(login.token,JSON.stringify(login));
  const headers={Authorization:'Bearer '+login.token};
  const upload=await fetch(origin+'/api/irsap-catalogue',{method:'PUT',headers:{...headers,'Content-Type':'application/gzip'},body:fs.readFileSync(fixture)});
  assert.equal(upload.status,201);
  const hidden=await fetch(origin+'/api/irsap-catalogue/browse');
  assert.equal(hidden.status,401);
  const project=await fetch(origin+'/api/projects',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({name:'Projet QA Catalogue',data:{project:{name:'Projet QA Catalogue'},rooms:[{id:'r1',title:'Salle de bains QA',manual:[]}],selected:[]}})}).then(r=>r.json());
  assert.ok(project.project?.id);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:950}});page.setDefaultTimeout(45000);
   await page.addInitScript(({token,id})=>{localStorage.setItem('hydropolis-auth-token',token);localStorage.setItem('hydropolis-last-project',id);},{token:login.token,id:project.project.id});
   await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   const cards=page.locator('#results .v11-product-card');
   const open=()=>page.evaluate(()=>showView('catalog'));
   const select=maker=>page.locator('#brandRail [data-maker="'+maker+'"]').click();
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof cloud!=='undefined'&&cloud.currentProjectId);
   await open();await select('IRSAP');
   await cards.first().waitFor();
   assert.equal(await page.locator('#irsap-configurator').count(),0);
   assert.equal(await cards.count(),32);
   assert.match(await page.locator('#catalogPagination').innerText(),/Page 1 \/ 1489/);
   await page.getByRole('button',{name:'Suivant',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#catalogPagination').textContent.includes('Page 2 /'));
   await page.locator('#searchInput').fill('SEG050F01A401NNN');
   const ir=page.locator('[data-reference="SEG050F01A401NNN"]');await ir.waitFor();
   assert.match(await ir.locator('.price-box').innerText(),/2.963,15.*HT/s);
   assert.match(await ir.locator('.price-box').innerText(),/1,75.*HT à part/s);
   await ir.getByRole('button',{name:'Ajouter au projet'}).click();
   await page.waitForFunction(()=>state.selected.some(x=>x.reference==='SEG050F01A401NNN'&&x.irsapEcoHT===1.75));
   await open();await select('Ceramica Cielo');
   await cards.first().waitFor();assert.equal(await page.locator('#cielo-configurator').count(),0);assert.equal(await cards.count(),32);
   await page.locator('#searchInput').fill('SHCOLAT40 LN');
   const ci=page.locator('[data-reference="SHCOLAT40 LN"]');await ci.waitFor();
   assert.match(await ci.locator('.price-box').innerText(),/725(?:,00)?\s*€ HT/);
   assert.equal(await ci.getByRole('link',{name:/Fiche technique/}).getAttribute('href'),'https://img.ceramicacielo.it/prodotti-pdf/SHCOLAT40.pdf');
   await ci.getByRole('button',{name:'Ajouter au projet'}).click();
   await page.waitForFunction(()=>state.selected.some(x=>x.reference==='SHCOLAT40 LN'&&x.price===725));
   await page.close();
  }
  console.log('Studio catalogue normal : IRSAP et Cielo, pages, recherche et ajout réels, ordinateur/mobile.');
 }finally{await browser?.close();server.kill();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

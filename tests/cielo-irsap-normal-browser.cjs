'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {spawn}=require('node:child_process');
const root=process.cwd();
(async()=>{
 const fixture=process.env.IRSAP_PRIVATE_FIXTURE;
 // Local private pack is optional. CI uses public-facing synthetic test data only.
 const input=fixture?fs.readFileSync(fixture):require('node:zlib').gzipSync(JSON.stringify({
  schema:'hydropolis-irsap-v1',studioEffective:'2025-01-01',manufacturerEffective:'2027-01-04',
  rows:Array.from({length:65},(_,i)=>({reference:i?'QA'+String(i).padStart(3,'0'):'SEG050F01A401NNN',
   kind:'seche-serviettes',range:'QA',energy:'electrique',designation:'IRSAP QA',tariffDate:'2027-01-04',
   finishCode:'01',finishLabel:'Blanc',price4:29631500,eco4:17500,status:'A',tariffUnitQuantity:1,
   unit:'EA',heightMm:1200,widthMm:500,powerW:500,powerBasis:'W',photo:'',technicalSheet:'',installation:''}))
 }));
 const tmp=fs.mkdtempSync('/tmp/scope-catalogue-db-'),port=18977,origin='http://127.0.0.1:'+port;
 const server=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:tmp,DATABASE_URL:'',NODE_ENV:'development'},stdio:['ignore','inherit','inherit']});
 let browser;
 try{
  for(let i=0;i<80;i++){try{await fetch(origin+'/');break;}catch{}await new Promise(r=>setTimeout(r,150));}
  const login=await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'QA Catalogue',username:'catalogueqa',password:'isolated-catalogue-qa-only'})}).then(r=>r.json());
  assert.ok(login.token);
  const headers={Authorization:'Bearer '+login.token};
  const upload=await fetch(origin+'/api/irsap-catalogue',{method:'PUT',headers:{...headers,'Content-Type':'application/gzip'},body:input});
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
   assert.match(await page.locator('#catalogPagination').innerText(),fixture?/Page 1 \/ 1489/:/Page 1 \/ 3/);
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
   await open();await select('');
   for(const ref of ['SEG050F01A401NNN','SHCOLAT40 LN']){
    await page.locator('#searchInput').fill(ref);
    const exact=page.locator('#results article[data-reference="'+ref+'"]');
    await exact.waitFor();assert.equal(await exact.count(),1);
    assert.equal(await page.locator('#manufacturerFilter').inputValue(),'');
   }
   console.log(width,'px : listes, pagination, ajout et recherche toutes marques OK');
   await page.close();
  }
  console.log('Studio catalogue normal : IRSAP et Cielo, pages, recherche et ajout réels, ordinateur/mobile.');
 }finally{await browser?.close();server.kill();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

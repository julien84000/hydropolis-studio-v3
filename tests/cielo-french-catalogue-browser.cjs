'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {spawn}=require('node:child_process');
const root=process.cwd();
(async()=>{
 const tmp=fs.mkdtempSync('/tmp/scope-catalogue-db-'),port=18977,origin='http://127.0.0.1:'+port;
 const server=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:tmp,DATABASE_URL:'',NODE_ENV:'development'},stdio:['ignore','inherit','inherit']});
 let browser;
 try{
  for(let i=0;i<80;i++){try{await fetch(origin+'/');break;}catch{}await new Promise(r=>setTimeout(r,150));}
  const login=await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'QA Catalogue',username:'catalogueqa',password:'isolated-catalogue-qa-only'})}).then(r=>r.json());
  assert.ok(login.token);
  const headers={Authorization:'Bearer '+login.token};
  const project=await fetch(origin+'/api/projects',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({name:'Projet QA Catalogue',data:{project:{name:'Projet QA Catalogue'},rooms:[{id:'r1',title:'Salle de bains QA',manual:[]}],selected:[{id:'legacy-fr-fixture',roomId:'r1',reference:'OLD-QA',manufacturer:'Ceramica Cielo',designation:'Legacy washbasin saved as entered',price:42,totalPrice:42,quantity:1}]}})}).then(r=>r.json());
  assert.ok(project.project?.id);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  for(const width of [1440]){
   const page=await browser.newPage({viewport:{width,height:950}});page.setDefaultTimeout(45000);
   await page.addInitScript(({token,id})=>{localStorage.setItem('hydropolis-auth-token',token);localStorage.setItem('hydropolis-last-project',id);},{token:login.token,id:project.project.id});
   await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   const cards=page.locator('#results .v11-product-card');
   const open=()=>page.evaluate(()=>showView('catalog'));
   const select=maker=>page.locator('#brandRail [data-maker="'+maker+'"]').click();
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof cloud!=='undefined'&&cloud.currentProjectId);
   await open();await select('Ceramica Cielo');
   await cards.first().waitFor();
   const old=await page.evaluate(()=>JSON.stringify(state.selected.find(x=>x.id==='legacy-fr-fixture')));
   assert.match(old,/Legacy washbasin saved as entered/);
   await page.locator('#searchInput').fill('ITVAK AV');
   const wc=page.locator('[data-reference="ITVAK AV"]');await wc.waitFor();
   assert.match(await wc.innerText(),/WC à poser sans bride Itaca/);
   await page.getByRole('button',{name:'Configurer Cielo',exact:true}).click();
   const panel=page.locator('#cielo-configurator');
   const search=panel.getByRole('searchbox',{name:'Rechercher chez Cielo'});
   await search.fill('ITVAK AV');
   await panel.locator('.cielo-card').filter({hasText:'WC à poser sans bride Itaca'}).first().click();
   await panel.getByRole('button',{name:/ITVAK AV/}).click();
   const seat=panel.getByRole('combobox',{name:'Abattant assorti'});
   assert.match(await seat.innerText(),/frein de chute.*CPVITTF AV/);
   await seat.selectOption('0');
   await panel.getByRole('button',{name:'Ajouter cuvette et abattant au devis'}).click();
   await page.waitForFunction(()=>state.selected.some(x=>x.reference==='CPVITTF AV'));
   const stateAfter=await page.evaluate(()=>({old:JSON.stringify(state.selected.find(x=>x.id==='legacy-fr-fixture')),wc:state.selected.find(x=>x.reference==='ITVAK AV'),seat:state.selected.find(x=>x.reference==='CPVITTF AV'),quote:quoteRows()}));
   assert.equal(stateAfter.old,old);
   const quoted=stateAfter.quote.find(x=>x.reference==='ITVAK AV');const quotedSeat=stateAfter.quote.find(x=>x.reference==='CPVITTF AV');
   assert.match(quoted.designation,/WC à poser sans bride Itaca/);assert.match(quotedSeat.designation,/frein de chute/);
   assert.equal(stateAfter.quote.find(x=>x.reference==='OLD-QA')?.designation,'Legacy washbasin saved as entered');
   assert.match(stateAfter.wc.designation,/WC à poser sans bride Itaca/);
   assert.equal(stateAfter.wc.price,797);assert.equal(stateAfter.seat.price,326);
   assert.equal(stateAfter.wc.finish,'AVENA');assert.equal(stateAfter.seat.finish,'AVENA');
   assert.equal(stateAfter.seat.accessoryFor,stateAfter.wc.id);
   console.log(width,'px : catalogue et nouveau devis WC + abattant, ancien devis inchangé');
   await page.close();
  }
 }finally{await browser?.close();server.kill();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

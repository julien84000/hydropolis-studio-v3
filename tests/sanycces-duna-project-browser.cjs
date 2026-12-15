'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {spawn}=require('node:child_process');
const root=process.cwd();
(async()=>{
 const tmp=fs.mkdtempSync('/tmp/scope-catalogue-db-'),port=18988,origin='http://127.0.0.1:'+port;
 const server=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:tmp,DATABASE_URL:'',NODE_ENV:'development'},stdio:['ignore','inherit','inherit']});
 let browser;
 try{
  for(let i=0;i<80;i++){try{await fetch(origin+'/');break;}catch{}await new Promise(r=>setTimeout(r,150));}
  const login=await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'QA Catalogue',username:'catalogueqa',password:'isolated-catalogue-qa-only'})}).then(r=>r.json());
  assert.ok(login.token);
  const headers={Authorization:'Bearer '+login.token};
  const project=await fetch(origin+'/api/projects',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({name:'Projet QA Catalogue',data:{project:{name:'Projet QA Catalogue'},rooms:[{id:'r1',title:'Salle de bains QA',manual:[]}],selected:[]}})}).then(r=>r.json());
  assert.ok(project.project?.id);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:950}});page.setDefaultTimeout(20000);
   await page.addInitScript(({token,id})=>{localStorage.setItem('hydropolis-auth-token',token);localStorage.setItem('hydropolis-last-project',id);},{token:login.token,id:project.project.id});
   await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
   await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof cloud!=='undefined'&&cloud.currentProjectId&&CATALOG.some(p=>p.reference==='SBKITWC'));
   await page.evaluate(()=>{state.selected=[];showView('catalog');});
   await page.locator('#brandRail [data-maker="Sanycces"]').click();
   await page.locator('#searchInput').fill('PILV301UWM');
   await page.locator('article[data-reference="PILV301UWM"]').getByRole('button',{name:'Voir le modèle'}).click();
   await page.getByRole('heading',{name:'Duna · vasque sur piédestal mural',exact:true}).waitFor();
   await page.getByRole('radio',{name:/LV401D43CA$/}).check();
   await page.getByRole('radio',{name:/PILV301UCMA$/}).check();
   await page.getByLabel(/RAL \/ NCS.*PILV301UCMA/).fill('RAL 9016');
   await page.getByRole('checkbox',{name:/Étagère Duna · marbre de Carrare/}).check();
   await page.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
   const records=await page.evaluate(()=>state.selected.map(x=>({ref:x.reference,unit:quoteLineUnit(x),room:x.roomId,id:x.id,parent:x.accessoryFor,tech:x.technicalSheetUrl})));
   assert.deepEqual(records.map(x=>[x.ref,x.unit]),[['LV401D43CA',1760],['PILV301UCMA',1430],['ACLV40102CA',385]]);
   assert.ok(records.every(x=>x.room===records[0].room));
   assert.ok(records.slice(1).every(x=>x.parent===records[0].id));
   assert.ok(records[0].tech&&records[1].tech&&records[0].tech!==records[1].tech);
   console.log(width,'Duna mural ajouté via la liste, 3575 € HT, options et fiches conservées');
   await page.close();
  }
 }finally{if(browser)await browser.close();server.kill();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

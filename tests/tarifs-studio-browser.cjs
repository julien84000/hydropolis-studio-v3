'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {spawn}=require('node:child_process');
const root=process.cwd();
(async()=>{
 const tmp=fs.mkdtempSync('/tmp/scope-catalogue-db-'),port=18978,origin='http://127.0.0.1:'+port;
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
   await page.evaluate(()=>{
    state.selected=[];state.project.client='Test local';state.project.location='Avignon';
    state.project.date='2027-01-05';state.showSupplierReferences=true;
    state.commercial.clientDiscount=0;showView('catalog');
   });
   async function line(ref,price,qty=1){
    const value=await page.evaluate(ref=>{
     const x=state.selected.find(x=>x.reference===ref);
     return x&&[quoteLineUnit(x),itemQuantity(x)];
    },ref);
    assert.deepEqual(value,[price,qty],ref);
   }
   await page.evaluate(()=>HydroSiraConfigurator.open({manufacturer:'Sira Concrete',collection:'Arctic',siraKind:'countertop'},state.rooms[0].id));
   await page.locator('.sira-width').selectOption('120');
   await page.locator('.sira-color').selectOption('PW');
   await page.locator('.sira-holes').selectOption('1');
   await page.locator('.sira-supports').check();await page.locator('.sira-waste').check();
   assert.match(await page.locator('.sira-price').innerText(),/2.070/);
   await page.locator('.sira-add').click();
   await line('AR1_120_C_PW_1',1650);await line('SP1',140,2);await line('VL1PW',140);
   console.log(width,'Sira T008 OK');
   for(const [collection,reference,kit,price] of [['Neoclassica','5033','SBKIT33/44',18],['Romana','9020','SBKITWC',15]]){
    await page.evaluate(p=>{showView('catalog');HydroSbordoniWCConfigurator.open(p,state.rooms[0].id)},{collection,reference});
    assert.ok((await page.locator('.sb-wc-fixings').innerText()).includes(kit));
    await page.locator('.sb-wc-confirm').click();
    await page.evaluate(ref=>setProductQuantity(state.selected.find(p=>p.reference===ref).id,2),reference);
    await line(kit,price,2);
   }
   console.log(width,'Sbordoni OK');
   await page.evaluate(()=>{showView('catalog');return HydroCieloConfigurator.openStudio({onAdd:p=>addCieloToProject(p,state.rooms[0].id,cloud.currentProjectId)}).then(()=>true)});
   await page.getByRole('searchbox',{name:'Rechercher chez Cielo',exact:true}).fill('ITVAK FU');
   await page.locator('.cielo-card').first().click();
   await page.getByRole('button',{name:/ · ITVAK FU$/}).click();
   await page.getByRole('button',{name:'Ajouter ITVAK FU au devis',exact:true}).click();
   await line('ITVAK FU',797);
   console.log(width,'Cielo OK');
   await page.evaluate(()=>{showView('catalog');return SanyccesConfigurator.open('',{onAdd:p=>addSanyccesToProject(p,state.rooms[0].id,cloud.currentProjectId)})});
   const san=page.locator('#sanycces-configurator');
   await san.locator('input[type=search]').fill('MEN006R18SSNB');
   await san.locator('.sanycces-product').first().click();
   await san.getByLabel('Version / dimension').selectOption('MEN006R18SS');
   await san.getByLabel('Finition',{exact:true}).last().selectOption('NB Inox brossé');
   await san.getByText('Commande à gauche',{exact:false}).click();
   await san.getByRole('button',{name:'Ajouter au devis',exact:true}).click();
   await line('MEN006R18SSNB',251);await line('MEN000SS',206);
   console.log(width,'Sanycces OK');
   await page.evaluate(()=>{
    showView('margin');const open=window.open.bind(window);
    window.open=(...args)=>{const w=open(...args);if(w)w.print=()=>{};return w};
   });
   await page.locator('#hydropolisDevisDetailsBtn').click();
   await page.locator('[name=offerNumber]').fill('0000012345');
   await page.locator('[name=billingAddress]').fill('Avignon');
   await page.locator('#hydropolisDevisForm button[type=submit]').click();
   const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('#hydropolisDevisExportBtn').click()]);
   await popup.locator('#devisPrint').waitFor();
   const bytes=await popup.pdf({preferCSSPageSize:true,printBackground:true});
   const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
   const pdf=await getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
   let text='';
   for(let n=1;n<=pdf.numPages;n++)text+=(await (await pdf.getPage(n)).getTextContent()).items.map(x=>x.str).join('');
   for(const ref of ['ITVAK FU','AR1_120_C_PW_1','SBKITWC','SBKIT33/44','SP1','VL1PW','MEN006R18SSNB','MEN000SS'])
    assert.ok(text.replace(/\s/g,'').includes(ref.replace(/\s/g,'')),ref+' absent du PDF');
   console.log(width,'PDF contrôlé',pdf.numPages);
   await pdf.destroy();await popup.close();await page.close();
  }
 }finally{await browser?.close();server.kill();fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright'),{PDFDocument}=require('pdf-lib'),{createHash}=require('node:crypto');
const port=18591,base='http://127.0.0.1:'+port,dir=fs.mkdtempSync(path.join(os.tmpdir(),'lefroy186-fixture-'));
const server=spawn(process.execPath,['server.js'],{env:{PATH:process.env.PATH,HOME:process.env.HOME,PORT:String(port),HYDRO_DATA_DIR:dir,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
let browser,log='';server.stderr.on('data',d=>log+=d);server.stdout.on('data',d=>log+=d);
(async()=>{
 for(let i=0;i<140;i++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,140));}
 const acct=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Lefroy',username:'testlefroyv186',password:'isolated-lefroy-test-password'})})).json();
 assert.ok(acct.token);
 const fixture=await PDFDocument.create();fixture.addPage().drawText('FICHE EUROPE SYNTHETIQUE', {x:90,y:300});
 const bytes=Buffer.from(await fixture.save());const sha=createHash('sha256').update(bytes).digest('hex');
 browser=await chromium.launch({...(process.env.LEFROY_BROWSER_BINARY?{executablePath:process.env.LEFROY_BROWSER_BINARY}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [1440,390]){
  let officialGets=0;
  const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block',acceptDownloads:true});page.setDefaultTimeout(10000);
  await page.route(/.*/,async route=>{
   const u=new URL(route.request().url());if(u.origin!==base)return route.abort();
   if(u.pathname==='/api/lefroy-specs/manifest'){
    assert.equal(route.request().headers().authorization,'Bearer '+acct.token);
    return route.fulfill({json:{revision:'a'.repeat(64),references:{LB1799NK:[sha]},orderReferences:{LB1799NK:'LBE1799NK'}}});
   }
   if(u.pathname==='/api/lefroy-specs/pdf/'+sha){
    assert.equal(route.request().headers().authorization,'Bearer '+acct.token);officialGets++;
    return route.fulfill({contentType:'application/pdf',body:bytes});
   }
   if(u.pathname==='/api/technical-export-pdf')return route.abort();
   return route.continue();
  });
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),acct.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.locator('#manufacturerFilter option[value="Lefroy Brooks"]').waitFor({state:'attached',timeout:45000});
  await page.evaluate(()=>{showView('catalog');document.querySelector('#manufacturerFilter').value='Lefroy Brooks';document.querySelector('#manufacturerFilter').dispatchEvent(new Event('change'));});
  const launcher=page.locator('#results .manufacturer-guide-open');
  await launcher.click();
  const chooser=page.locator('dialog.lf-family-dialog');
  assert.deepEqual(await chooser.locator('button[data-lf-family] strong').allTextContents(),['Robinetterie','Lavabos','WC','Bidets']);
  assert.equal(await page.locator('.lf-launcher:visible,.lf-direct-catalog-entry:visible').count(),0,'One visible brand launcher');
  assert.equal(await chooser.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  for(const kind of ['basin','wc','bidet']){
   const choice=chooser.locator('[data-lf-family="'+kind+'"]');
   await choice.click();
   const guided=page.locator('#lefroyGuidedOverlay');
   await guided.locator('.lf-kind button.selected[value="'+kind+'"]').waitFor();
   assert.match(await guided.locator('.lf-total').innerText(),/HT/);
   await guided.getByRole('button',{name:'← Toutes les familles',exact:true}).click();
   await chooser.waitFor();
   assert.equal(await choice.evaluate(el=>el===document.activeElement),true,'Back restores family focus');
   assert.equal(await guided.count(),0);
  }
  await chooser.getByRole('button',{name:/Robinetterie/}).click();
  await page.locator('#manufacturerGuidedSelector').getByRole('button',{name:'← Toutes les familles',exact:true}).click();
  await chooser.getByRole('button',{name:/Robinetterie/}).click();
  const modal=page.locator('#manufacturerGuidedSelector');
  const go=(dest,value)=>modal.locator('[data-go="'+dest+'"][data-value="'+value+'"]');
  await go('collection','Components').click();
  await go('category','Douche').click();
  const subs=await modal.locator('[data-go="subcategory"]').evaluateAll(es=>es.map(e=>e.dataset.value));let opened=false;
  for(const name of subs){
   await go('subcategory',name).click();await modal.locator('#mgSearch').fill('LB1799');
   if(await go('model','LB1799').count()){await go('model','LB1799').click();opened=true;break;}
   await modal.locator('[data-step="subcategories"]').click();
  }
  assert.ok(opened,'LB1799 model reachable');
  const choose=ref=>modal.locator('[data-mg-finish="'+ref+'"]');
  await choose('LB1799NK').click();
  await modal.getByText('LBE1799NK',{exact:true}).waitFor();
  assert.match(await modal.locator('.mg-price').innerText(),/231/);
  const old=await page.evaluate(()=>state.selected.length);
  const sheetEvent=page.waitForEvent('download');await modal.getByRole('button',{name:/Fiche technique Europe.*LB1799NK/}).click();
  const sheet=await sheetEvent;assert.equal((await PDFDocument.load(fs.readFileSync(await sheet.path()))).getPageCount(),1);
  const alt=choose('LB1799CP');if(await alt.count()){await alt.click();assert.equal(await modal.getByRole('button',{name:/Fiche technique Europe/}).count(),0);await choose('LB1799NK').click();}
  await modal.locator('#mgAdd').click();
  await page.waitForFunction(n=>state.selected.length===n+1,old);
  assert.deepEqual(await page.evaluate(()=>{const p=state.selected.at(-1);return [p.reference,p.lefroyEuroOrderReference,p.price];}),['LB1799NK','LBE1799NK',231]);
  await page.evaluate(()=>{showView('margin');const open=window.open;window.open=(...args)=>{const w=open(...args);if(w)w.print=()=>{};return w;};});
  const [quote]=await Promise.all([page.waitForEvent('popup'),page.locator('#hydropolisDevisExportBtn').click()]);
  await quote.locator('#devisPrint').waitFor();
  await quote.getByText('LBE1799NK',{exact:true}).first().waitFor();
  assert.match((await quote.locator('.sheet').allTextContents()).join(' '),/231[,.]00/);
  await quote.close();
  await page.evaluate(()=>showView('project'));
  const dossierEvent=page.waitForEvent('download',{timeout:50000});await page.locator('#projectTechnicalPdfBtn').click();
  const dossier=await dossierEvent;const doc=await PDFDocument.load(fs.readFileSync(await dossier.path()));assert.ok(doc.getPageCount()>=2);
  assert.equal(officialGets,2);
  await page.evaluate(()=>showView('exports'));
  const orderEvent=page.waitForEvent('download');await page.locator('#exportsLefroyOrderBtn').click();
  const csv=fs.readFileSync(await (await orderEvent).path(),'utf8');assert.match(csv,/LBE1799NK.+LB1799NK/);
  console.log('Lefroy Chromium '+width+': finition exacte, téléchargement authentifié, projet prix inchangé, PDF technique et commande Europe vérifiés avec PDF synthétique.');
  await page.close();
 }
})().catch(e=>{console.error(e.message,log.slice(-900));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});});

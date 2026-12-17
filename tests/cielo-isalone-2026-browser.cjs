'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const pub=path.resolve(__dirname,'../public'),s=fs.readFileSync(path.join(pub,'app.js'),'utf8');
const add=s.slice(s.indexOf('function addCieloToProject('),s.indexOf('function addSanyccesToProject('));
const create=s.slice(s.indexOf('function createSelectedProductRecord('),s.indexOf('function commitSelectedRecords('));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}});
   await page.route('**/*',r=>{
    const u=new URL(r.request().url()),name=u.pathname.split('/').pop();
    if(u.host==='studio.test'&&name.startsWith('cielo-')&&fs.existsSync(path.join(pub,name))){
     return r.fulfill({contentType:name.endsWith('.gz')?'application/gzip':'application/json',body:fs.readFileSync(path.join(pub,name))});
    }
    if(u.host==='studio.test')return r.fulfill({contentType:'text/html',body:'<button id="open">Cielo</button>'});
    return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'});
   });
   await page.goto('https://studio.test/');
   await page.addStyleTag({path:path.join(pub,'cielo-configurator.css')});
   if(fs.existsSync(path.join(pub,'configurator-visual-pilot.css')))await page.addStyleTag({path:path.join(pub,'configurator-visual-pilot.css')});
   await page.addStyleTag({path:path.join(pub,'configurator-visual-specialists.css')});
   await page.addStyleTag({path:path.join(pub,'configurator-visual-atelier.css')});
   await page.addScriptTag({path:path.join(pub,'cielo-configurator.js')});
   await page.addScriptTag({content:[
    "const cloud={loadingProject:false,currentProjectId:'test'};",
    "const roomById=id=>id==='demo'?{id,title:'Salle de bains test'}:null;",
    "const normalizedRoomId=x=>x;const cachedManufacturerImage=()=>null,recorEmbeddedVisual=()=>'';",
    "const toast=()=>{};window.lines=[];",
    "const commitSelectedRecords=rs=>{if(window.failOnce){window.failOnce=false;throw Error('Échec transaction test');}window.lines=rs;return rs.map(r=>r.id);};",create,add,
    "document.querySelector('#open').onclick=()=>HydroCieloConfigurator.openStudio({initialReference:window.findCielo||'1157',onAdd:async item=>addCieloToProject(item,'demo','test')});"
   ].join('\n')});
   await page.locator('#open').click();
   await page.getByRole('button',{name:'Catino Rectangulaire 80 avec tablette',exact:true}).click();
   const dialog=page.locator('#cielo-configurator');
   const field=name=>dialog.getByRole('combobox',{name,exact:true});
   const buttonAdd=dialog.getByRole('button',{name:'Ajouter les 3 éléments au devis',exact:true});
   await field('Vasque et perçage').selectOption('CALAR80SF SM');
   await field('Finition de la structure').selectOption('CASTR80 NM');
   assert.equal(await buttonAdd.count(),0);
   await field('Finition de la tablette').selectOption('CAPIR80M MB');
   assert.match(await dialog.locator('.cielo-wc-total').textContent(),/2.?398,00.*HT/);
   assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   await page.evaluate(()=>window.failOnce=true);await buttonAdd.click();
   assert.match(await dialog.locator('.cielo-detail-status').textContent(),/Échec transaction/);
   assert.deepEqual(await page.evaluate(()=>window.lines),[]);
   await buttonAdd.click();await dialog.waitFor({state:'detached'});
   const lines=await page.evaluate(()=>window.lines);
   assert.deepEqual(lines.map(x=>[x.reference,x.price]),[['CALAR80SF SM',924],['CASTR80 NM',858],['CAPIR80M MB',616]]);
   assert.equal(lines[0].image,'');
   assert.ok(lines.slice(1).every(x=>x.accessoryFor===lines[0].id&&x.quantityPerParent===1));
   await page.evaluate(()=>window.findCielo='TEBAT BI');
   await page.locator('#open').click();
   await dialog.locator('[data-cielo-card="tarif-TEBAT|teti"]').click();
   await field('Finition de la baignoire').selectOption('TEBAT BI');
   assert.equal(await field('Vidage obligatoire').inputValue(),'SHCOMEC');
   assert.match(await dialog.locator('.cielo-wc-total').textContent(),/4.?843,00.*HT/);
   await field('Finition de la baignoire').selectOption('TEBAT AN');
   assert.match(await dialog.locator('.cielo-wc-total').textContent(),/7.?395,00.*HT/);
   await dialog.getByRole('button',{name:'Ajouter les 2 éléments au devis',exact:true}).click();
   await dialog.waitFor({state:'detached'});
   assert.deepEqual(await page.evaluate(()=>window.lines.map(x=>[x.reference,x.price])),[['TEBAT AN',7260],['SHCOMEC',135]]);
   await page.close();
 }
 console.log('ISalone 2026 : Catino 80 et Teti, prix exacts et ajout atomique, 390 et 1440 px.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

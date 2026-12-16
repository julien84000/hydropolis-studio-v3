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
    "document.querySelector('#open').onclick=()=>HydroCieloConfigurator.openStudio({initialReference:'Elle',onAdd:async item=>addCieloToProject(item,'demo','test')});"
   ].join('\n')});
   await page.locator('#open').click();
   await page.getByRole('button',{name:'Meuble vasque Elle Ovale',exact:true}).click();
   const dialog=page.locator('#cielo-configurator');
   const field=name=>dialog.getByRole('combobox',{name,exact:true});
   const addButton=dialog.getByRole('button',{name:'Ajouter les 3 éléments au devis',exact:true});
   await field('Finition vasque et crédence').selectOption('EKLAOSF');
   assert.equal(await addButton.count(),0);
   await field('Finition de la structure').selectOption('ELSTO CM');
   assert.match(await dialog.locator('.cielo-wc-total').innerText(),/1.?602,00.*HT/);
   assert.match(await dialog.innerText(),/fixation murale non chiffrés/);
   assert.match(await dialog.innerText(),/sans trou.*sans miroir/);
   assert.match(await dialog.locator('.cielo-wc-total').innerText(),/Sous-total des 3 éléments/);
   assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   await page.evaluate(()=>window.failOnce=true);await addButton.click();
   assert.match(await dialog.locator('.cielo-detail-status').innerText(),/Échec transaction/);
   assert.deepEqual(await page.evaluate(()=>window.lines),[]);
   await addButton.click();await dialog.waitFor({state:'detached'});
   const lines=await page.evaluate(()=>window.lines);
   assert.deepEqual(lines.map(x=>[x.reference,x.price]),[['EKLAOSF',739],['ELP70',281],['ELSTO CM',582]]);
   assert.match(lines[0].technicalSheetUrl,/EKLAO_ELP70_ELSTO_ELSTOSP/);
   assert.match(lines[0].designation,/mobilier seul, hors fixation murale, raccordement et miroir/);
   assert.equal(lines[0].image,'');
   assert.ok(lines.slice(1).every(x=>x.accessoryFor===lines[0].id&&x.quantityPerParent===1));
   await page.locator('#open').click();
   await page.getByRole('button',{name:'Meuble vasque Elle Ovale',exact:true}).click();
   await field('Finition vasque et crédence').selectOption('EKLAOSF');
   await field('Finition de la structure').selectOption('ELSTO CM');
   await field('Miroir').selectOption('avec');
   assert.equal(await dialog.getByRole('button',{name:'Ajouter les 4 éléments au devis',exact:true}).count(),0);
   assert.match(await dialog.innerText(),/Miroir Cemento non proposé/);
   await field('Finition de la structure').selectOption('ELSTOSP NM');
   assert.match(await dialog.locator('.cielo-wc-total').innerText(),/2.?940,00.*HT/);
   assert.match(await dialog.innerText(),/miroir assorti chiffré séparément/);
   assert.match(await dialog.innerText(),/alimentation électrique éventuelle non comprises/);
   assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   const addFour=dialog.getByRole('button',{name:'Ajouter les 4 éléments au devis',exact:true});
   await page.evaluate(()=>{window.failOnce=true;window.lines=[];});await addFour.click();
   assert.deepEqual(await page.evaluate(()=>window.lines),[]);
   await addFour.click();await dialog.waitFor({state:'detached'});
   const mirrorLines=await page.evaluate(()=>window.lines);
   assert.deepEqual(mirrorLines.map(x=>[x.reference,x.price]),[['EKLAOSF',739],['ELP70',281],['ELSTOSP NM',582],['ELSPO NM',1338]]);
   assert.ok(mirrorLines.slice(1).every(x=>x.accessoryFor===mirrorLines[0].id&&x.quantityPerParent===1));
   assert.match(mirrorLines[0].designation,/alimentation du miroir/);
   await page.close();
 }
 console.log('Elle Ovale : trois composants HT et insertion atomique vérifiés en 390 et 1440 px.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

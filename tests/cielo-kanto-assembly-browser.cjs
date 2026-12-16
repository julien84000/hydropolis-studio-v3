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
   await page.addScriptTag({path:path.join(pub,'cielo-configurator.js')});
   await page.addScriptTag({content:[
    "const cloud={loadingProject:false,currentProjectId:'test'};",
    "const roomById=id=>id==='demo'?{id,title:'Salle de bains test'}:null;",
    "const normalizedRoomId=x=>x;const cachedManufacturerImage=()=>null,recorEmbeddedVisual=()=>'';",
    "const toast=()=>{};window.lines=[];",
    "const commitSelectedRecords=rs=>{if(window.failOnce){window.failOnce=false;throw Error('Échec transaction test');}window.lines=rs;return rs.map(r=>r.id);};",create,add,
    "document.querySelector('#open').onclick=()=>HydroCieloConfigurator.openStudio({initialReference:'Kanto',onAdd:async item=>addCieloToProject(item,'demo','test')});"
   ].join('\n')});
   await page.locator('#open').click();
   await page.getByRole('button',{name:'Vasque Kanto avec tablette en céramique',exact:true}).click();
   const dialog=page.locator('#cielo-configurator');
   const field=name=>dialog.getByRole('combobox',{name,exact:true});
   const addButton=dialog.getByRole('button',{name:'Ajouter l’ensemble au devis',exact:true});
   await field('Vasque').selectOption('KALSTRSF');
   assert.equal(await dialog.getByRole('option',{name:'GLOSS WHITE',exact:true}).count(),0);
   assert.match(await dialog.locator('.cielo-detail-status').innerText(),/Blanc brillant.*confirmer/);
   await field('Vasque').selectOption('KALS');await field('Finition coordonnée').selectOption('GLOSS WHITE');
   assert.equal(await addButton.count(),0);
   await field('Bonde et siphon').selectOption('chrome');
   assert.match(await dialog.locator('.cielo-wc-total').innerText(),/1.?102,00.*HT/);
   assert.match(await dialog.locator('.cielo-prices').innerText(),/corps Chrome.*clapet céramique GLOSS WHITE.*PIL01B/);
   assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   await page.evaluate(()=>window.failOnce=true);await addButton.click();
   assert.match(await dialog.locator('.cielo-detail-status').innerText(),/Échec transaction/);
   assert.deepEqual(await page.evaluate(()=>window.lines),[]);
   await addButton.click();await dialog.waitFor({state:'detached'});
   const lines=await page.evaluate(()=>window.lines);
   assert.deepEqual(lines.map(x=>[x.reference,x.price]),[['KALS',371],['KAML',326],['KAFI NM',170],['PIL01B',98],['SISP',137]]);
   assert.equal(lines[0].finish,'GLOSS WHITE');assert.equal(lines[3].finish,'GLOSS WHITE');
   assert.ok(lines.slice(1).every(x=>x.accessoryFor===lines[0].id&&x.quantityPerParent===1));
   await page.close();
 }
 console.log('Kanto : prix HT, blocage variante divergente, finitions et insertion atomique vérifiés en 390 et 1440 px.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

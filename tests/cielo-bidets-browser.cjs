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
    "const commitSelectedRecords=rs=>{window.lines=rs;return rs.map(r=>r.id);};",create,add,
    "document.querySelector('#open').onclick=()=>HydroCieloConfigurator.openStudio({initialReference:'ERBS',onAdd:async item=>addCieloToProject(item,'demo','test')});"
   ].join('\n')});
   await page.locator('#open').click();
   await page.getByRole('button',{name:'Bidet suspendu Era',exact:true}).click();
   await page.getByRole('button',{name:'GLOSS WHITE · ERBS',exact:true}).click();
   const dialog=page.locator('#cielo-configurator');
   assert.match(await dialog.locator('.cielo-selected-price').innerText(),/ERBS .*445,00.*HT/);
   assert.match(await dialog.locator('.cielo-finish-note').allTextContents().then(x=>x.join(' ')),/Fixations du bidet incluses/);
   assert.ok(await dialog.getByRole('button',{name:'Ajouter ERBS au devis',exact:true}).isDisabled());
   await dialog.getByRole('combobox',{name:'Bonde assortie'}).selectOption({label:(await dialog.getByRole('option',{name:/PIL01B .*Chrome .*98,00/}).textContent())});
   assert.match(await dialog.locator('.cielo-wc-total').innerText(),/543,00.*HT/);
   assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   await dialog.getByRole('button',{name:'Ajouter bidet et bonde au devis',exact:true}).click();
   await dialog.waitFor({state:'detached'});
   const lines=await page.evaluate(()=>window.lines);
   assert.deepEqual(lines.map(x=>[x.reference,x.price]),[['ERBS',445],['PIL01B',98]]);
   assert.equal(lines[1].accessoryFor,lines[0].id);assert.equal(lines[1].quantityPerParent,1);
   await page.close();
 }
 console.log('Bidet Era : choix obligatoire, devis HT exact et insertion liée contrôlés en 390 et 1440 px.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

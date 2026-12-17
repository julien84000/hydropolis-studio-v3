'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {permitted,bundles,choose,publicAccessory}=require('../irsap-hydraulic-accessories');
const pub=path.resolve(__dirname,'../public');
const app=fs.readFileSync(path.join(pub,'app.js'),'utf8');
const add=app.slice(app.indexOf('async function addIrsapToProject'),app.indexOf('async function openIrsapCatalogue'));
const data={manufacturerEffective:'2027-01-04'};
const covers=JSON.parse(fs.readFileSync(path.join(pub,'irsap-collection-covers.json')));
const swatches=JSON.parse(fs.readFileSync(path.join(pub,'irsap-finish-samples.json')));
const url='https://www.irsap.com/resources/images/products/technical_documents/FR/STEP_E_ELETTRICO.pdf';
const image=covers.find(g=>g.name==='Arpa 23').cover.image;
const row=(x)=>({finish:{code:'01',label:'Blanc standard'},status:'price-verified',saleHT:400,ecoHT:1.75,...x});
const raw=[
 row({reference:'SI105500801A482A',kind:'radiateurs',range:'Arpa 23',energy:'eau-chaude',designation:'Arpa 23 radiateur eau chaude vertical',heightMm:550,widthMm:266,powerW:219,powerBasis:'DT50',saleHT:407.22,photo:image,photoMatch:'model-only'}),
 row({reference:'EIS053B01IR01NNN',kind:'seche-serviettes',range:'Ares',energy:'eau-chaude',designation:'Fixture Ares chauffage central',heightMm:818,widthMm:530,powerW:500,powerBasis:'DT50'}),
 row({reference:'EIS053G01A403NNN',kind:'seche-serviettes',range:'Ares',energy:'mixte',designation:'Fixture Ares mixte IR',heightMm:818,widthMm:530,powerW:300,powerBasis:'DT50'}),
 row({reference:'CHE050B01IR01NNN',kind:'seche-serviettes',range:'Kalimba',energy:'eau-chaude',designation:'Fixture Kalimba',heightMm:1784,widthMm:500,powerW:800,powerBasis:'DT50'}),
 row({reference:'test-step-electric-fixture',kind:'seche-serviettes',range:'Step E',energy:'electrique',designation:'Fixture Step E',heightMm:1255,widthMm:500,powerW:450,powerBasis:'W',technicalSheet:url,technicalSheetScope:'variant-table',photo:image,photoMatch:'model-only'}),
 row({reference:'test-horizontal-step-fixture',kind:'seche-serviettes',range:'Step',energy:'eau-chaude',designation:'Fixture Step horizontal',heightMm:500,widthMm:700,powerW:390,powerBasis:'DT50',photo:image,photoMatch:'model-only'}),
 ];
const rows=raw.map(r=>({...r,availableAccessories:permitted(data,r).map(publicAccessory),availableAccessoryBundles:bundles(data,r)}));
const quotes=Object.fromEntries(rows.map(r=>[r.reference,r]));
const products=new Map();
for(const r of rows){
 const key=r.kind+'|'+r.range;
 const g=products.get(key)||{kind:r.kind,name:r.range,supportedEnergy:[],sections:{},cover:covers.find(c=>c.kind===r.kind&&c.name===r.range)?.cover};
 if(!g.supportedEnergy.includes(r.energy))g.supportedEnergy.push(r.energy);
 if(r.range==='Step')g.sections['eau-chaude']=['horizontal'];
 products.set(key,g);
}
const groups=[...products.values()];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(10000);
   await page.route('https://www.irsap.com/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'}));
   await page.setContent('<button id="open">IRSAP</button>');
   await page.addScriptTag({path:path.join(pub,'irsap-configurator.js')});
   for(const name of ['irsap-configurator.css','configurator-visual-pilot.css','configurator-visual-atelier.css']){
    if(fs.existsSync(path.join(pub,name)))await page.addStyleTag({path:path.join(pub,name)});
   }
   await page.exposeFunction('fixtureQuote',(reference,codes)=>{
    const data=quotes[reference],chosen=data&&choose({manufacturerEffective:'2027-01-04'},data,codes);
    return chosen?{...data,accessories:chosen}:null;
   });
   await page.addScriptTag({content:[
    "const cloud={loadingProject:false,currentProjectId:'test',token:'fake'};",
    "const roomById=id=>id==='demo'?{id,title:'Test'}:null;",
    "const createSelectedProductRecord=(p,r,parent='')=>({...p,id:p.reference,room:r,parent});",
    "window.lines=[];const commitSelectedRecords=rs=>{window.lines=rs;return rs.map(x=>x.id)};",
    "const apiFetch=async u=>{const q=new URLSearchParams(u.split('?')[1]);const r=await fixtureQuote(q.get('reference'),q.get('options')?.split(',')||[]);if(!r)throw Error('Composition refusée');if(window.failOnce){window.failOnce=false;return {...r,accessories:r.accessories.slice(1)}}return r};",
    add,
    "const groups="+JSON.stringify(groups)+",rows="+JSON.stringify(rows)+",swatches="+JSON.stringify(swatches)+";",
    "document.querySelector('#open').onclick=()=>HydroIrsap.open({groups,swatches,onAdd:r=>addIrsapToProject(r,'demo','test','fake'),loadRows:async g=>rows.filter(r=>r.kind===g.kind&&r.range===g.name)});"
   ].join('\n')});
   await page.locator('#open').click();
   let dlg=page.locator('#irsap-configurator');
   const group=(s)=>dlg.getByRole('button',{name:s,exact:true});
   const card=(s)=>dlg.locator('.irsap-card').filter({has:page.getByText(s,{exact:true})});
   const select=(name)=>dlg.getByRole('combobox',{name,exact:true});
   const text=async s=>assert.match(await dlg.textContent(),s);
   const setup=async(dim,w)=>{await select('Dimensions').selectOption(dim);await select('Puissance').selectOption(w);await select('Finition').selectOption('01');};
   await group('Radiateurs').click();
   await dlg.locator('.irsap-mode-card[data-mode="'+'eau-chaude'+'"]').click();
   await card('Arpa 23').click();
   const tile=dlg.locator('.irsap-format-card');
   await tile.waitFor();
   assert.match(await tile.textContent(),/550.*266/);
   assert.match(await tile.textContent(),/219 W/);
   assert.equal(await tile.locator('img').getAttribute('src'),image);
   await tile.click();
   assert.equal(await select('Dimensions').inputValue(),'550x266');
   assert.equal(await select('Puissance').inputValue(),'219|DT50');
   await select('Finition').selectOption('01');
   await text(/407,22.*HT/);
   assert.equal(await dlg.locator('.irsap-result-image').getAttribute('alt'),'Photo de modèle, finition illustrative');
   await group('← Retour aux collections').click();
   assert.equal(await dlg.locator('.irsap-mode-card[data-mode=eau-chaude]').getAttribute('aria-pressed'),'true');
   await card('Arpa 23').click();
   await text(/407,22.*HT/);
   assert.equal(await select('Dimensions').inputValue(),'550x266');
   await group('Sèche-serviettes').click();
   await dlg.locator('.irsap-mode-card[data-mode="'+'electrique'+'"]').click();
   await card('Step E').click();
   await setup('1255x500','450|W');
   assert.equal(await dlg.getByRole('link',{name:'Fiche technique (tableau des variantes)'}).getAttribute('href'),url);
   await group('← Retour aux collections').click();
   await dlg.locator('.irsap-mode-card[data-mode="'+'mixte'+'"]').click();
   await card('Ares').click();
   await setup('818x530','300|DT50');
   await select('Télécommande IR').selectOption('REELETTRASM40');
   await text(/505,67.*HT/);
   await group('← Retour aux collections').click();
   await dlg.locator('.irsap-mode-card[data-mode="'+'eau-chaude'+'"]').click();
   await card('Kalimba').click();
   await setup('1784x500','800|DT50');
   await select('Passer en mixte').selectOption('01');
   await text(/940,80.*HT/);
   await group('← Retour aux collections').click();
   await card('Kalimba').click();
   assert.equal(await select('Passer en mixte').inputValue(),'01');
   await text(/940,80.*HT/);
   await page.evaluate(()=>window.failOnce=true);
   await group('Ajouter le sèche-serviettes et le kit mixte au devis').click();
   await text(/Aucun article ajouté/);
   assert.deepEqual(await page.evaluate(()=>window.lines),[]);
   await group('Ajouter le sèche-serviettes et le kit mixte au devis').click();
   await dlg.waitFor({state:'detached'});
   const lines=await page.evaluate(()=>window.lines);
   assert.deepEqual(lines.map(x=>x.reference),['CHE050B01IR01NNN','VALKITSQMISTS01','ANRE0800GFP01']);
   assert.deepEqual(lines.map(x=>x.price),[400,255.48,285.32]);
   assert.equal(lines.slice(1).every(x=>x.parent===lines[0].id),true);
   await page.close();
 }
 console.log('IRSAP 390/1440 : radiateur, électrique, mixte, reprise du retour et ajout atomique.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

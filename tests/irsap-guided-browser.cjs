'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const source=path.resolve(__dirname,'../public/irsap-configurator.js');
const groups=[
 {kind:'seche-serviettes',name:'QA',supportedEnergy:['electrique','eau-chaude','mixte']},
 {kind:'radiateurs',name:'QA Ventilé',supportedEnergy:['ventile']}
];
const base={kind:'seche-serviettes',range:'QA',energy:'electrique',designation:'Configuration test',
 finish:{code:'01',label:'Blanc'},heightMm:1200,widthMm:500,powerW:500,powerBasis:'W',status:'price-verified',saleHT:120,ecoHT:2};
const rows=[
 {...base,reference:'QA001'},
 {...base,reference:'QA002'},
 {...base,reference:'QA003',powerW:750,finish:{code:'02',label:'Noir'}},
 {...base,reference:'QA004',heightMm:1600,powerW:1000},
 {...base,reference:'QA005',energy:'mixte',powerBasis:'DT50'},
 {...base,reference:'QA006',energy:'eau-chaude',powerBasis:'DT50',heightMm:null,widthMm:null},
 {...base,reference:'QA007',kind:'radiateurs',range:'QA Ventilé',energy:'ventile',powerBasis:'DT50'}
];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:900}});p.setDefaultTimeout(7500);
 await p.setContent('<button id="open">IRSAP</button>');await p.addScriptTag({path:source});
 await p.evaluate(({groups,rows})=>document.querySelector('#open').onclick=()=>HydroIrsap.open({groups,loadRows:g=>rows.filter(r=>r.kind===g.kind&&r.range===g.name),onAdd:async r=>(window.choice=r,true)}),{groups,rows});
 await p.locator('#open').click();
 assert.equal(await p.locator('.irsap-card').count(),0);
 await p.locator('.irsap-mode-card[data-mode="'+'electrique'+'"]').click();
 await p.getByRole('button',{name:'QA',exact:false}).first().click();
 await p.getByLabel('Dimensions').selectOption('1200x500');
 assert.match(await p.getByLabel('Puissance',{exact:true}).innerText(),/500 W/);
 assert.doesNotMatch(await p.getByLabel('Puissance',{exact:true}).innerText(),/1000 W/);
 await p.getByLabel('Puissance',{exact:true}).selectOption('500|W');
 assert.doesNotMatch(await p.getByLabel('Finition',{exact:true}).innerText(),/Noir/);
 await p.getByLabel('Finition',{exact:true}).selectOption('01');
 assert.equal(await p.getByRole('button',{name:/Ajouter/}).count(),0);
 await p.getByLabel('Référence fabricant').selectOption('QA002');
 await p.getByRole('button',{name:'Ajouter QA002 au devis'}).click();
 const saved=await p.evaluate(()=>window.choice);assert.equal(saved.reference,'QA002');assert.equal(saved.saleHT,120);assert.equal(saved.ecoHT,2);
 await p.locator('#irsap-configurator').waitFor({state:'detached'});await p.locator('#open').click();await p.getByRole('button',{name:'Radiateurs',exact:true}).click();
 await p.locator('.irsap-mode-card[data-mode="'+'ventile'+'"]').click();
 await p.getByRole('button',{name:'QA Ventilé',exact:false}).first().click();await p.getByLabel('Dimensions').selectOption('1200x500');
 assert.match(await p.getByLabel('Puissance',{exact:true}).innerText(),/ΔT 50 °C/);await p.close();
 }
 }finally{await browser.close();}
 console.log('IRSAP : chauffage → gamme → H × l → W selon régime → finition → référence exacte, desktop et mobile.');
})().catch(e=>{console.error(e);process.exitCode=1;});

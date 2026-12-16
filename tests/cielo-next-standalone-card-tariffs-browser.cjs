'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),z=require('node:zlib');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const c=require('../public/cielo-cards-by-type.json'),s=require('../public/cielo-evidence-seed.json'),x=require('../public/cielo-model-codes-extra.json');
const manifest=require('../public/cielo-official-configurator-catalogue.json');
const b=JSON.parse(z.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('**/*',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'}));
  await page.setContent('<button id="open">Cielo</button>');
  await page.addStyleTag({path:require.resolve('../public/cielo-configurator.css')});
  await page.addScriptTag({path:require.resolve('../public/cielo-configurator.js')});
  await page.evaluate(({c,s,x,b,manifest})=>document.querySelector('#open').onclick=()=>HydroCieloConfigurator.open(s,c,b,x,{priceBasis:'HT',verifiedAddRefs:true,officialManifest:manifest,onAdd(item){window.result=item;return true;}}),{c,s,x,b,manifest});
  await page.locator('#open').click();
  await page.getByRole('searchbox',{name:'Rechercher chez Cielo'}).fill('FISPCGLSXL');
  await page.locator('[data-cielo-card="342"]').click();
  await page.getByRole('button',{name:'SMERALDO · FISPCGLSXL SM',exact:true}).click();
  assert.match(await page.locator('.cielo-selected-price').innerText(),/2\s063,00/);
  await page.getByRole('button',{name:'Ajouter FISPCGLSXL SM au devis',exact:true}).click();
  const q=await page.evaluate(()=>[window.result.reference,window.result.price,window.result.collection]);
  assert.deepEqual(q,['FISPCGLSXL SM',2063,'Filo']);
  await page.close();
 }}finally{await browser.close();}
 console.log('Filo gauche laqué : recherche, finition, prix et ajout sur mobile et bureau.');
})().catch(err=>{console.error(err);process.exitCode=1;});

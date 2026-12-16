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
  await page.evaluate(({c,s,x,b,manifest})=>{document.querySelector('#open').onclick=()=>HydroCieloConfigurator.open(s,c,b,x,{priceBasis:'HT',verifiedAddRefs:true,officialManifest:manifest,onAdd(item){window.result=item;return true;}})},{c,s,x,b,manifest});
  await page.locator('#open').click();
  const search=page.getByRole('searchbox',{name:'Rechercher chez Cielo'});
  await search.fill('Dafne');
  await page.locator('[data-cielo-card="official-69"]').click();
  assert.equal(await page.locator('.cielo-bath-assembly .cielo-finish').count(),10);
  await page.getByRole('button',{name:'MATT WHITE · DABAT BI',exact:true}).click();
  assert.match(await page.locator('.cielo-selected-price').innerText(),/4\s451,00/);
  await page.getByRole('button',{name:'Retour',exact:true}).click();
  assert.equal(await search.inputValue(),'Dafne');
  await search.fill('Febe');
  await page.locator('[data-cielo-card="official-70"]').click();
  await page.getByRole('button',{name:'AGAVE · FEBAT AG',exact:true}).click();
  assert.match(await page.locator('.cielo-selected-price').innerText(),/7\s154,00/);
  assert.match(await page.locator('.cielo-photo-note').innerText(),/finition illustrative/);
  assert.equal(await page.locator('#cielo-configurator').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  await page.getByRole('button',{name:'Ajouter la baignoire et son vidage au devis',exact:true}).click();
  const refs=await page.evaluate(()=>[window.result.reference,...window.result.cieloComponents.map(x=>x.reference)]);
  assert.deepEqual(refs,['FEBAT AG','SHCOMEC']);
  await page.close();
 }}finally{await browser.close();}
 console.log('Dafne et Febe : mobile et bureau, finition, total HT et vidage obligatoire.');
})().catch(err=>{console.error(err);process.exitCode=1;});

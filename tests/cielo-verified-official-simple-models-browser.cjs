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
  await search.fill('681');
  await page.locator('[data-cielo-card="official-681"]').click();
  await page.getByRole('button',{name:'SMERALDO · CALAT45 SM',exact:true}).click();
  assert.match(await page.locator('.cielo-selected-price').innerText(),/832,00/);
  await page.getByRole('button',{name:'Retour',exact:true}).click();
  assert.equal(await search.inputValue(),'681');
  await search.fill('811');
  await page.locator('[data-cielo-card="official-811"]').click();
  assert.equal(await page.locator('.cielo-finish').count(),0,'no companion presentation linked without proof');
  await page.getByRole('button',{name:'Retour',exact:true}).click();
  await search.fill('122');
  await page.locator('[data-cielo-card="official-122"]').click();
  await page.getByRole('button',{name:'GLOSS BLACK · SHBA40N',exact:true}).click();
  assert.match(await page.locator('.cielo-selected-price').innerText(),/532,00/);
  await page.getByRole('button',{name:'Ajouter SHBA40N au devis',exact:true}).click();
  const chosen=await page.evaluate(()=>[window.result.reference,window.result.collection,window.result.price,window.result.imageFinishMatch]);
  assert.deepEqual(chosen,['SHBA40N','Shui',532,'model-only']);
  await page.getByRole('button',{name:'Retour',exact:true}).click();
  await search.fill('682');
  await page.locator('[data-cielo-card="official-682"]').click();
  // Workbook rows 2429 and 2430 have the same raw SKU and no printed code,
  // but distinct finishes and prices confirmed in the edition 33 palette.
  for(const [label,ref,price] of [['GLOSS WHITE','CALAO55',702],['GLOSS BLACK','CALAO55 N',914]]){
   await page.getByRole('button',{name:label+' · '+ref,exact:true}).click();
   assert.match(await page.locator('.cielo-selected-price').innerText(),new RegExp(price+',00'));
   await page.getByRole('button',{name:'Ajouter '+ref+' au devis',exact:true}).click();
   const chosen=await page.evaluate(()=>[window.result.reference,window.result.collection,window.result.price,window.result.finish]);
   assert.deepEqual(chosen,[ref,'I Catini',price,label]);
  }
  await page.close();
 }}finally{await browser.close();}
 console.log('Galerie Cielo : les mêmes références et prix HT sur mobile et bureau, avec exclusion d’une composition non vérifiée.');
})().catch(err=>{console.error(err);process.exitCode=1;});

const assert=require('node:assert/strict');
const fs=require('node:fs'),z=require('node:zlib');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const c=require('../public/cielo-cards-by-type.json'),s=require('../public/cielo-evidence-seed.json'),x=require('../public/cielo-model-codes-extra.json');
const b=JSON.parse(z.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('**/*',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'}));
  await page.setContent('<button id="open">Cielo</button>');
  await page.addStyleTag({path:require.resolve('../public/cielo-configurator.css')});
  await page.addScriptTag({path:require.resolve('../public/cielo-configurator.js')});
  await page.evaluate(({c,s,x,b})=>{document.querySelector('#open').onclick=()=>HydroCieloConfigurator.open(s,c,b,x,{priceBasis:'HT',verifiedAddRefs:true,onAdd(item){window.result=item;return true;}})},{c,s,x,b});
  await page.locator('#open').click();
  await page.getByRole('button',{name:'Itaca',exact:true}).click();
  await page.getByRole('button',{name:'Lavabo ovale sur colonne Itaca',exact:true}).click();
  await page.getByLabel('Sortie d’évacuation',{exact:true}).selectOption('mur');
  await page.getByLabel('Trop-plein',{exact:true}).selectOption('non');
  assert.equal(await page.locator('.cielo-pedestal .cielo-finish').count(),26);
  await page.getByRole('button',{name:'GLOSS WHITE',exact:true}).click();
  assert.match(await page.locator('.cielo-selected-price').innerText(),/1\s042,00/);
  await page.getByLabel('Sortie d’évacuation',{exact:true}).selectOption('sol');
  assert.match(await page.locator('.cielo-selected-price').innerText(),/1\s016,00/);
  await page.getByLabel('Trop-plein',{exact:true}).selectOption('oui');
  await page.getByRole('button',{name:'OLTREMARE',exact:true}).click();
  assert.match(await page.locator('.cielo-selected-price').innerText(),/1\s403,00/);
  assert.match(await page.locator('.cielo-pedestal').innerText(),/Visuel du modèle · finition non illustrée/);
  assert.equal(await page.locator('#cielo-configurator').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  await page.getByRole('button',{name:'Ajouter la configuration au devis',exact:true}).click();
  const refs=await page.evaluate(()=>[window.result.reference,...window.result.cieloComponents.map(x=>x.reference)]);
  assert.deepEqual(refs,['ITLAOTR OL','ITCOLC OL','PROTIB','SHFRSI']);
  await page.close();
 }}finally{await browser.close();}
 console.log('Itaca native Cielo: desktop and mobile, matched finishes/price live, atomic add payload.');
})().catch(err=>{console.error(err);process.exitCode=1;});

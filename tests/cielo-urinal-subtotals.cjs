'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const pub=process.env.CIELO_FIXTURE_PUBLIC||path.join(__dirname,'../public');
const source=process.env.CIELO_SOURCE||path.join(pub,'cielo-configurator.js');
const Cielo=require(source);
const json=name=>JSON.parse(fs.readFileSync(path.join(pub,name)));
const book=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(pub,'cielo-public-prices.json.gz'))));
const opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true},prices=Cielo.pricingIndex(book);
const api=Cielo.joinPrices(Cielo.visualSeed(json('cielo-evidence-seed.json'),json('cielo-cards-by-type.json'),json('cielo-model-codes-extra.json')),book);
const p=api.rows.filter(x=>['31','244','404'].includes(x.id));
assert.equal(p.length,3);
assert.equal(new Set(p.flatMap(x=>x.tariffs.map(r=>[r.reference,r.finishCode].join('|')))).size,51);
for(const model of p)for(const r of model.tariffs)assert.equal(Cielo.quoteSelection(model,r,opts),null);
const white=x=>x.tariffs.find(r=>r.finish==='GLOSS WHITE');
assert.deepEqual(Cielo.urinalSubtotals(p.find(x=>x.id==='244'),white(p.find(x=>x.id==='244')),prices).map(k=>[k.reference,k.totalCents]),[['ORKITERB',76000]]);
assert.deepEqual(Cielo.urinalSubtotals(p.find(x=>x.id==='31'),white(p.find(x=>x.id==='31')),prices).map(k=>[k.reference,k.totalCents]),[['ORKITBB',63600],['ORKITBC',64000]]);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('**/*',r=>{const u=new URL(r.request().url()),n=u.pathname.split('/').pop();
   if(u.host==='studio.test'&&n.startsWith('cielo-')&&fs.existsSync(path.join(pub,n)))return r.fulfill({contentType:n.endsWith('.gz')?'application/gzip':'application/json',body:fs.readFileSync(path.join(pub,n))});
   if(u.host==='studio.test')return r.fulfill({contentType:'text/html',body:'<button id="open">Cielo</button>'});
   return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'});
  });
  await page.goto('https://studio.test/');
  await page.addStyleTag({path:path.join(pub,'cielo-configurator.css')});
  await page.addScriptTag({path:source});
  for(const [ref,name,total] of [['EROR','Urinoir suspendu Era','760,00'],['ORBLM','Urinoir suspendu Mini Ball','636,00']]){
   await page.evaluate(r=>{document.querySelector('#open').onclick=()=>HydroCieloConfigurator.openStudio({initialReference:r,onAdd(){throw Error('must not add')}});},ref);
   await page.locator('#open').click();
   await page.getByRole("searchbox",{name:"Rechercher chez Cielo"}).fill(ref);
   await page.getByRole('button',{name,exact:true}).first().click();
   await page.getByRole('button',{name:'GLOSS WHITE · '+ref,exact:true}).click();
   const dialog=page.locator('#cielo-configurator');
   const body=await dialog.innerText();
   assert.ok(body.includes(total));assert.ok(body.includes('hors commande de chasse et flexible ½″'));assert.ok(!body.includes('ORKITERC'));
   assert.equal(await dialog.getByRole('button',{name:/Ajouter/}).count(),0);
   assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   await dialog.getByRole('button',{name:'Fermer',exact:true}).click();
  }
  await page.close();
 }}finally{await browser.close();}
 console.log('Cielo : 3 cartes, 51 cuves, sous-totaux vérifiés sur mobile/ordinateur; aucun ajout partiel.');
})().catch(err=>{console.error(err);process.exitCode=1;});

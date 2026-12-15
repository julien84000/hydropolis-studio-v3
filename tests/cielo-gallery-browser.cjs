const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const cards=require('../public/cielo-cards-by-type.json'), seed=require('../public/cielo-evidence-seed.json');
const api=require('../public/cielo-configurator');
const d=api.visualSeed(seed,cards);
const supplemental=require('../public/cielo-model-codes-extra.json');
const extra=api.visualSeed(seed,cards,supplemental);
assert.equal(extra.rows.filter(p=>p.refs.length).length,106);
const itaca=extra.rows.find(p=>p.id==='343');
assert.deepEqual(itaca.refs,['ITLAO','ITLAOTR']);
assert.ok(itaca.docs.includes('https://img.ceramicacielo.it/prodotti-pdf/ITLAO.pdf'));

const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const source=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.resolve(__dirname,'../public/cielo-public-prices.json.gz'))));
assert.equal(source.rows.length,10416);
const merged=api.joinPrices(api.visualSeed(seed,cards,supplemental),source);
assert.equal(merged.rows.reduce((n,r)=>n+r.tariffs.length,0),10416);
assert.equal(merged.rows.flatMap(x=>x.tariffs).filter(x=>x.pricingStatus==='needs-review').length,13);
const book={...source,rows:source.rows.filter(r=>r.reference==='SHCOLAT40')};

assert.equal(d.collections.length,39);assert.equal(d.types.size,18);assert.equal(d.rows.length,308);
assert.equal(d.rows.filter(p=>p.docs.length).length,20);assert.equal(d.rows.filter(p=>!p.image).length,0);
assert.equal(api.official('https://img.ceramicacielo.it/finiture/x.jpg','image'),'');
assert.equal(api.exactDoc('https://img.ceramicacielo.it/prodotti-pdf/SHBA.pdf','SHBA45'),'');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='img.ceramicacielo.it'
   ?r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ddd"/></svg>'}):r.abort());
  await page.setContent('<button id="open">Cielo</button>');
  await page.addStyleTag({path:require.resolve('../public/cielo-configurator.css')});
  await page.addScriptTag({path:require.resolve('../public/cielo-configurator.js')});
  await page.evaluate(({seed,cards,book})=>document.querySelector('#open').onclick=()=>HydroCieloConfigurator.open(seed,cards,book),{seed,cards,book});
  await page.locator('#open').click();
  assert.equal(await page.locator('.cielo-card').count(),39);
  await page.getByRole('button',{name:'Shui Comfort',exact:true}).click();
  await page.getByRole('searchbox').fill('SHCOLAT40');
  assert.equal(await page.locator('.cielo-card').count(),1);
  await page.locator('.cielo-card').first().click();
  await page.getByRole('link',{name:'Fiche technique · SHCOLAT40'}).waitFor();
  assert.equal(await page.getByRole('link',{name:'Fiche technique · SHCOLAT40'}).getAttribute('href'),'https://img.ceramicacielo.it/prodotti-pdf/SHCOLAT40.pdf');
  assert.match(await page.getByRole('status').innerText(),/validation du devis reste désactivée/);
  await page.getByRole('button',{name:'LINO · SHCOLAT40 LN',exact:true}).click();
  assert.match(await page.locator('.cielo-prices').innerText(),/SHCOLAT40 · LN · LINO · 725,00/);
  await page.getByRole('searchbox').clear();
  await page.getByRole('button',{name:'Par type de produit',exact:true}).click();
  assert.equal(await page.locator('.cielo-card').count(),18);
  await page.getByRole('button',{name:'Miroirs',exact:false}).count();
  await page.getByRole('button',{name:'Avec rangement',exact:true}).click();
  assert.ok(await page.locator('.cielo-card').count()>0);
  assert.equal(await page.locator('#cielo-configurator').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  await page.close();
 }
 console.log('Cielo : 39 collections, 18 types, 308 pages et lien technique exact, parcours ordinateur et mobile.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

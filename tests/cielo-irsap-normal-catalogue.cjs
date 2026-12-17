'use strict';
const assert=require('node:assert/strict'),zlib=require('node:zlib'),fs=require('node:fs'),path=require('node:path');
const irsap=require('../irsap-catalogue-server');
const rows=Array.from({length:72},(_,n)=>({reference:'QA'+String(n).padStart(3,'0'),kind:n<60?'radiateurs':'seche-serviettes',range:'QA',
 energy:n%2?'eau-chaude':'electrique',designation:'IRSAP témoin',tariffDate:'2027-01-04',finishCode:'01',finishLabel:'Blanc',
 price4:100000,eco4:2000,status:'A',tariffUnitQuantity:1,unit:'EA',powerW:500,powerBasis:n%2?'DT50':'W',photo:'',technicalSheet:'',installation:''}));
const c=irsap.validate(zlib.gzipSync(JSON.stringify({schema:'hydropolis-irsap-v1',studioEffective:'2026-12-14',manufacturerEffective:'2027-01-04',rows})));
const browse=(f={})=>irsap.browseCatalogue(c,{page:0,...f},'2026-12-15');
const first=browse(),second=browse({page:1});assert.equal(first.total,72);assert.equal(first.rows.length,32);assert.notEqual(first.rows[0].reference,second.rows[0].reference);
assert.equal(browse({q:'QA01',exact:'1'}).total,0);assert.equal(browse({q:'qa011',exact:'1'}).total,1);
const exact=browse({q:'QA011'});assert.equal(exact.total,1);assert.equal(exact.rows[0].saleHT,10);assert.equal(exact.rows[0].ecoHT,.2);assert.ok(!('purchasePrice' in exact.rows[0])&&!('price4' in exact.rows[0]));
assert.equal(browse({category:'Radiateurs',productType:'Hydraulique'}).total,30);
assert.equal(browse({category:'Sèche-serviettes'}).total,12);
(async()=>{
 const root=path.resolve(__dirname,'../public');
 const originalFetch=global.fetch;
 try{
  global.fetch=async p=>new Response(fs.readFileSync(path.join(root,p)),{status:200});
  const cielo=require('../public/cielo-configurator');
  const c=await cielo.browseCatalogue({});const ell=await cielo.browseCatalogue({q:'ELLATSF',exact:'1'});
  assert.equal(ell.total,1);
  // The 20 Arcadia bath variants are full configurations, not addable bare shell rows.
  const book=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'cielo-public-prices.json.gz'))));
  const models=[['172','DABAT',4451],['174','FEBAT',4975]];
  const read=name=>JSON.parse(fs.readFileSync(path.join(root,name)));
  const seed=cielo.visualSeed(read('cielo-evidence-seed.json'),read('cielo-cards-by-type.json'),read('cielo-model-codes-extra.json'));
  const products=cielo.joinPrices(seed,book,read('cielo-pdf-model-photos.json')).rows;
  let moved=0;
  for(const [id,ref,whiteTotal] of models){
   assert.equal((await cielo.browseCatalogue({q:ref})).total,0);
   const product=products.find(p=>p.id===id);
   assert.equal(product.tariffs.length,10);
   for(const row of product.tariffs){
    const quote=cielo.bathAssemblySelection(product,book,row.finishCode,{onAdd(){},priceBasis:'HT',verifiedAddRefs:true});
    assert.ok(quote,`${ref} ${row.finishCode} must still be quotable as a complete bath`);
    assert.deepEqual(quote.cieloComponents.map(x=>[x.reference,x.price]),[['SHCOMEC',135]]);
    if(row.finishCode==='BI')assert.equal(quote.price+quote.cieloComponents[0].price,whiteTotal);
    moved++;
   }
  }
  assert.equal(moved,20);assert.equal(c.total+moved,10416+require('../public/cielo-isalone-2026.json').rows.length);assert.equal(c.rows.length,32);
  const teti=await cielo.browseCatalogue({q:'TEBAT BI',exact:'1'});
  assert.equal(teti.total,1);assert.equal(teti.rows[0].pricingStatus,'configuration-required');assert.equal(teti.rows[0].price,4708);
  const structure=await cielo.browseCatalogue({q:'CASTR80 NM',exact:'1'});
  assert.equal(structure.rows[0].price,858);assert.equal(structure.rows[0].pricingStatus,'consultation-only');
  assert.notEqual(c.rows[0].reference,(await cielo.browseCatalogue({page:1})).rows[0].reference);
  const x=await cielo.browseCatalogue({q:'SHCOLAT40 LN'});
  assert.equal((await cielo.browseCatalogue({q:'shcolat40 ln',exact:'1'})).total,1);assert.equal((await cielo.browseCatalogue({q:'SHCOLAT40 L',exact:'1'})).total,0);
  const selected=x.rows.find(r=>r.reference==='SHCOLAT40 LN');assert.equal(selected.price,725);
  assert.equal(selected.technicalSheetUrl,'https://img.ceramicacielo.it/prodotti-pdf/SHCOLAT40.pdf');
  assert.equal(selected.imageFinishMatch,'model-only');
 }finally{global.fetch=originalFetch;}
 console.log('IRSAP et Cielo : pagination des listes normales, recherche par référence, filtres, tarifs HT et absence de champs achat.');
})().catch(err=>{console.error(err);process.exitCode=1;});

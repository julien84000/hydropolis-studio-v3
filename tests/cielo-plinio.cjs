'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const Cielo=require('../public/cielo-configurator');
const json=name=>require('../public/'+name+'.json');
const book=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const api=Cielo.joinPrices(Cielo.visualSeed(json('cielo-evidence-seed'),json('cielo-cards-by-type'),json('cielo-model-codes-extra')),book);
const opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const product=id=>api.rows.find(x=>x.id===id);
const select=(id,bowl,frame,part,o=opts,b=book)=>Cielo.plinioSelection(product(id),b,{bowl,frame,part},o);
const lines=x=>[x,...x.cieloComponents].map(r=>[r.reference,r.price]);
test('n°33 Plinio cabinet keeps exact widths, independently selected finishes and three required lines',()=>{
 const samples=[
  ['184','PNLA85','PNST85 NM','PNPI85L TL',[[ 'PNLA85',950],['PNST85 NM',1059],['PNPI85L TL',313]]],
  ['252','PNLA115SF AV','PNST115E RN','PNC115E RT',[['PNLA115SF AV',1492],['PNST115E RN',1702],['PNC115E RT',1705]]],
  ['251','PNLA FU','PNST CM','PNCL SM',[['PNLA FU',1807],['PNST CM',1297],['PNCL SM',1638]]]
 ];
 for(const [id,b,f,p,expected] of samples){
  const picked=select(id,b,f,p);
  assert.deepEqual(lines(picked),expected);
  assert.equal(picked.cieloComponents.length,2);
  assert.match(picked.technicalSheetUrl,/^https:\/\/img\.ceramicacielo\.it\/prodotti-pdf\/PNLA/);
  assert.equal(Cielo.isVerifiedCieloComponents(picked),true);
  assert.equal(Cielo.isVerifiedCieloComponents({...picked}),false);
 }
 assert.equal(select('184','PNLA85','PNST85 NM','PNPI85L TL').image,'');
 assert.equal(select('184','PNLA85','PNST85 NM','PNC85L TL').imageFinishMatch,'model-only');
});
test('all options attest to the price-book, anomalies and wrong-width/options fail closed',()=>{
 assert.deepEqual(['184','252','251'].map(id=>{const x=Cielo.plinioTariffs(product(id),book);return [x.bowls.length,x.frames.length,x.parts.length];}),[[50,14,42],[50,13,42],[50,14,42]]);
 assert.equal(select('252','PNLA115','PNST115E RS','PNPI115L TL'),null);
 assert.equal(select('184','PNLA85','PNST115 NM','PNPI85L TL'),null);
 assert.equal(select('184','PNLA85','PNST85 NM',''),null);
 assert.equal(select('184','PNLA85','PNST85 NM','PNSC NA'),null);
 assert.equal(select('184','PNLA85','PNST85 NM','PNPI85L TL',{...opts,priceBasis:'TTC'}),null);
 assert.equal(select('184','PNLA85','PNST85 NM','PNPI85L TL',{...opts,verifiedAddRefs:['PNLA85|plinio']}),null);
 const reference=book.rows.find(r=>r.collection==='Plinio'&&r.reference==='PNST85'&&r.finishCode==='NM');
 const malformed={...book,rows:book.rows.map(r=>r===reference?{...r,publicPriceCents:1}:r)};
 assert.equal(select('184','PNLA85','PNST85 NM','PNPI85L TL',opts,malformed),null);
});

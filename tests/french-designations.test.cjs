const test=require('node:test');
const assert=require('node:assert/strict');
const fr=require('../public/french-designations');
test('ITVAK options, amounts, dimensions and source are not mutated',()=>{
  const p={manufacturer:'Ceramica Cielo',reference:'ITVAKN',finish:'NERO LUCIDO',designation:'floor-standing itaca wc rimless',dimensions:[53,37],price:707,quoteDesignationOverride:'Mon choix'};
  const x=fr.forNewProduct(p,'tariff');
  assert.equal(x.designation,'WC à poser sans bride Itaca');
  assert.equal(x.originalDesignation,p.designation);
  for(const field of ['reference','finish','price','dimensions','quoteDesignationOverride'])assert.equal(x[field],p[field]);
});
test('Cielo card 344 separate from components and models',()=>{
  assert.equal(fr.lookup({manufacturer:'Ceramica Cielo',pageId:344,channel:'card'}).designation,'Lavabo ovale sur colonne Itaca');
  assert.equal(fr.lookup({manufacturer:'Ceramica Cielo',pageId:344,channel:'tariff',designation:'itaca floor drain pedestal'}),null);
});
test('no soft-close inference and no case-by-case broad replacement',()=>{
  assert.match(fr.lookup({manufacturer:'Ceramica Cielo',designation:'thermosetting soft close seat-cover'}).designation,/frein de chute/);
  const x={manufacturer:'Ceramica Cielo',designation:'thermosetting seat-cover'};
  assert.equal(fr.forNewProduct(x,'tariff'),x);
  assert.equal(fr.lookup({manufacturer:'Florim',designation:'Fior di Bosco GLO',finish:'Fior di Bosco'}),null);
});

test('Cielo : galerie et nouveau devis, sans modifier montant ni finition',()=>{
  const api=require('../public/cielo-configurator');
  const url='https://www.ceramicacielo.it/en/products/washbasins/freestanding+washbasins';
  const seed=api.visualSeed({types:[{id:11,url}]},{types:[{id:11,cards:[{url:url+'/itaca/344',label:'Itaca pedestal washbasin'}]}]});
  assert.equal(seed.rows[0].label,'Lavabo ovale sur colonne Itaca');
  assert.equal(seed.rows[0].originalLabel,'Itaca pedestal washbasin');
  const row={reference:'ITVAK',finishCode:'N',collection:'Itaca',publicPriceCents:70700,pricingStatus:'public-source',designation:'floor-standing itaca wc rimless',finish:'GLOSS BLACK'};
  const q=api.quoteSelection({tariffs:[row],typeIds:[10],originalLabel:'Itaca rimless back to wall toilet'},row,{onAdd(){},priceBasis:'HT',verifiedAddRefs:true});
  assert.equal(q.designation,'WC à poser sans bride Itaca · GLOSS BLACK');
  assert.equal(q.reference,'ITVAK N');
  assert.equal(q.price,707);
  assert.equal(q.originalDescription,row.designation);
});

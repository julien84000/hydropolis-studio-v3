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

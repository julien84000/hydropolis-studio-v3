const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../public/samo-configurator.js');
const data=require('../public/samo-reference-index.json');
const {rows,effectiveDate}=data;
test('completeness and clear separation of spare parts, accessories, and main products',()=>{
 assert.equal(rows.length,587);
 assert.equal(new Set(rows.map(x=>x.ref)).size,587);
 assert.deepEqual(Object.fromEntries(['product','spare','accessory'].map(r=>[r,rows.filter(x=>x.role===r).length])),{product:394,spare:171,accessory:22});
 assert.equal(rows.filter(x=>x.role==='product'&&x.photos.length).length,154);
 assert.equal(rows.filter(x=>x.role==='product'&&x.notices.length).length,336);
});
test('real shared range endpoints, no extrapolation into the width gap or different height',()=>{
 for(const w of [1570,1610]){
  const choices=api.compatible(rows,'niche','Coulissante',w,2000);
  assert.deepEqual(choices.map(x=>x.ref).sort(),['B2234L96TR','B2234ULUST','B2234ULUTR']);
 }
 for(const [w,h] of [[1569,2000],[1611,2000],[1570,1999]])assert.equal(api.compatible(rows,'niche','Coulissante',w,h).some(x=>x.base==='B2234'),false);
});
test('selects exact euro price and identified variant, without coding a finish suffix',()=>{
 const row=rows.find(x=>x.ref==='B2234ULUTR');
 const r=api.record(row,1570,data);
 assert.equal(r.reference,'B2234ULUTR');assert.equal(r.price,648);assert.match(r.finish,/Chromé Brillant.*Transparent/);
 assert.equal(r.imageFinishMatch,'model-only');
 assert.equal(r.purchaseDiscount,undefined);
 assert.equal(r.showerConfiguration.measuredWidthMm,1570);
});
test('incomplete assemblies cannot be added as complete enclosures',()=>{
 for(const k of ['angle','arrondi','peninsula','component'])assert.deepEqual(api.compatible(rows,k,'Coulissante',870,1900),[]);
});
test('tariff effective date uses France calendar and refuses premature quote',()=>{
 assert.equal(api.live(effectiveDate,new Date('2027-01-31T22:59:59Z')),false);
 assert.equal(api.live(effectiveDate,new Date('2027-01-31T23:00:00Z')),true);
});
test('supplier notice not masquerading as a dimensioned technical drawing',()=>{
 const row=rows.find(x=>x.ref==='B8400L96TR');const r=api.record(row,580,data);
 assert.equal(r.installationGuideUrl,'https://asset-ildam.samo.it/download/17139');
 assert.equal(r.technicalSheetUrl,undefined);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../public/samo-configurator.js');
const data=require('../public/samo-reference-index.json');
const {rows,effectiveDate}=data;
test('completeness and clear separation of spare parts, accessories, and main products',()=>{
 assert.equal(rows.length,587);
 assert.equal(new Set(rows.map(x=>x.ref)).size,587);
 assert.deepEqual(Object.fromEntries(['product','spare','accessory'].map(r=>[r,rows.filter(x=>x.role===r).length])),{product:394,spare:171,accessory:22});
 assert.equal(rows.filter(x=>x.role==='product'&&x.photos.length).length,320);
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
test('Samo 2027 tariff can be quoted from 14 December in France without changing supplier effective date',()=>{
 assert.equal(effectiveDate,'2027-02-01');
 assert.equal(api.live(effectiveDate,new Date('2026-12-13T22:59:59Z')),false);
 assert.equal(api.live(effectiveDate,new Date('2026-12-13T23:00:00Z')),true);
 assert.equal(api.live(effectiveDate,new Date('2026-12-14T12:06:32Z')),true);
 assert.equal(api.live('2027-03-01',new Date('2026-12-14T12:06:32Z')),false);
 const conf=api.record(rows.find(x=>x.ref==='B2234ULUTR'),1570,data).showerConfiguration;
 assert.equal(conf.tariffEffectiveDate,'2027-02-01');
 assert.equal(conf.tariffQuoteStartDate,'2026-12-14');
 assert.equal(api.live(effectiveDate,new Date('2027-01-31T23:00:00Z')),true);
});
test('supplier notice not masquerading as a dimensioned technical drawing',()=>{
 const row=rows.find(x=>x.ref==='B8400L96TR');const r=api.record(row,580,data);
 assert.equal(r.installationGuideUrl,'https://asset-ildam.samo.it/download/17139');
 assert.equal(r.technicalSheetUrl,undefined);
});
test('HEXA carré ou rectangle: chaque côté est mesuré, tarif exact par référence, deux lignes cohérentes',()=>{
 assert.equal(api.hexaSides(rows).length,18);
 const pairs=api.anglePairs(rows,680,880,2000);
 assert.equal(pairs.length,3);
 const chrome=pairs.find(p=>p.key==='B2221ULUTR|B2224ULUTR');
 assert.equal(chrome.cents,59600);
 const recorded=api.angleRecords(chrome,680,880,data);
 assert.deepEqual(recorded.map(r=>[r.reference,r.price,r.showerConfiguration.component]),[['B2221ULUTR',282,1],['B2224ULUTR',314,2]]);
 assert.ok(recorded.every(r=>r.showerConfiguration.measuredDimensionsMm.join(',')==='680,880'&&r.technicalSheetUrl.includes('markeplay')));
 assert.equal(api.anglePairs(rows,680,680,2000).find(p=>p.key==='B2221ULUTR|B2221ULUTR').cents,56400);
 assert.deepEqual(api.anglePairs(rows,700,880,2000),[]);
 assert.deepEqual(api.anglePairs(rows,680,880,1900),[]);
});

test('HEXA péninsule porte coulissante avec deux retours fixes, mêmes finition et profondeur',()=>{
 const sets=api.peninsulaAssemblies(rows,980,780,2000);
 assert.equal(sets.length,3);
 const chrome=sets.find(p=>p.key==='B2231ULUTR|B2292ULUTR|B2292ULUTR');
 assert.equal(chrome.cents,89600);
 assert.deepEqual(api.peninsulaRecords(chrome,980,780,data).map(r=>[r.reference,r.price,r.showerConfiguration.component]),[['B2231ULUTR',394,1],['B2292ULUTR',251,2],['B2292ULUTR',251,3]]);
 assert.deepEqual(api.peninsulaAssemblies(rows,1580,780,2000),[]); // B2234 exists, not confirmed in this brochure
 assert.deepEqual(api.peninsulaAssemblies(rows,980,980,2000),[]); // B2294 exists, not confirmed in this brochure
 assert.deepEqual(api.peninsulaAssemblies(rows,1100,780,2000),[]);
 assert.deepEqual(api.peninsulaAssemblies(rows,980,780,1900),[]);
});

test('HEXA B2255 catalogue correction restores both truncated finishes at 1000 and 1010 mm',()=>{
 const affected=rows.filter(x=>x.base==='B2255');
 assert.equal(affected.length,3);
 for(const x of affected) {
  assert.deepEqual([x.lo,x.hi,x.height,x.cents],[970,1010,2000,50800]);
  assert.match(x.label,/L97-101cm/);
 }
 assert.equal(api.compatible(rows,'niche','Battante',1000,2000).filter(x=>x.base==='B2255').length,3);
 for(const w of [969,1011])assert.equal(api.compatible(rows,'niche','Battante',w,2000).some(x=>x.base==='B2255'),false);
 assert.ok(rows.filter(x=>x.role==='product').every(x=>x.hi>=x.lo));
 assert.deepEqual(api.mergedBands([{lo:970,hi:100},{lo:970,hi:1000},{lo:970,hi:1010},{lo:1070,hi:1100}]),[[970,1010],[1070,1100]]);
});

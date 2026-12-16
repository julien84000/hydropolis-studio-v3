'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const C=require('../public/cielo-configurator'),json=x=>require('../public/'+x+'.json');
const b=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const a=C.joinPrices(C.visualSeed(json('cielo-evidence-seed'),json('cielo-cards-by-type'),json('cielo-model-codes-extra')),b);
const product=id=>a.rows.find(p=>p.id===id),opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const pick=(id,ceramic,frame,options=opts,book=b)=>C.elleSelection(product(id),book,{ceramic,frame},options);
const lines=p=>[p,...p.cieloComponents].map(x=>[x.reference,x.price]);
test('Elle without tap hole or mirror, exact components, separate prices and authorization',()=>{
 const tonda=pick('194','ELLATSF TL','ELSTT NM'),ovale=pick('195','EKLAOSF','ELSTO CM');
 assert.deepEqual(lines(tonda),[['ELLATSF TL',832],['ELP50 TL',247],['ELSTT NM',504]]);
 assert.deepEqual(lines(ovale),[['EKLAOSF',739],['ELP70',281],['ELSTO CM',582]]);
 assert.match(tonda.designation,/mobilier seul, hors fixation murale, raccordement et miroir/);
 assert.match(ovale.technicalSheetUrl,/EKLAO_ELP70_ELSTO_ELSTOSP\.pdf$/);
 assert.equal(ovale.image,'');assert.equal(C.isVerifiedCieloComponents(ovale),true);
 assert.equal(C.isVerifiedCieloComponents({...ovale}),false);
 assert.deepEqual(['194','195'].map(id=>{const x=C.elleTariffs(product(id),b);return [x.choices.size,x.frames.length]}),[[24,11],[25,11]]);
});
test('Elle excludes workbook collision, mirror frames, drilled models, wrong widths and missing prices',()=>{
 assert.equal(pick('194','ELLATSF','ELSTT NM'),null);
 assert.equal(pick('194','ELLATSF TL','ELSTTSP NM'),null);
 assert.equal(pick('195','EKLAO','ELSTO NM'),null);
 assert.equal(pick('195','EKLAOSF','ELSTT NM'),null);
 assert.equal(pick('195','EKLAOSF','ELSTO NM',{...opts,verifiedAddRefs:['EKLAOSF|elle']}),null);
 const book={...b,rows:b.rows.map(r=>r.workbookRow===1242?{...r,publicPriceCents:1}:r)};
 assert.equal(pick('195','EKLAOSF','ELSTO NM',opts,book),null);
});

test('Elle mirror is a fourth priced component, and requires its own correctly paired structure',()=>{
 const p=(id,ceramic,frame,book=b)=>C.elleSelection(product(id),book,{ceramic,frame,mirror:'avec'},opts);
 assert.deepEqual(lines(p('195','EKLAOSF','ELSTOSP NM')),[['EKLAOSF',739],['ELP70',281],['ELSTOSP NM',582],['ELSPO NM',1338]]);
 assert.deepEqual(lines(p('194','ELLATSF TL','ELSTTSP NM')),[['ELLATSF TL',832],['ELP50 TL',247],['ELSTTSP NM',504],['ELSPT NM',621]]);
 assert.deepEqual(lines(p('194','ELLATSF TL','ELSTTSP SM')),[['ELLATSF TL',832],['ELP50 TL',247],['ELSTTSP SM',546],['ELSPT SM',649]]);
 assert.equal(p('195','EKLAOSF','ELSTO CM'),null);
 assert.equal(pick('194','ELLATSF TL','ELSTTSP NM'),null);
 assert.equal(p('195','EKLAOSF','ELSTOSP CM'),null);
 assert.equal(p('195','EKLAOSF','ELSTOSP NM',{...b,rows:b.rows.filter(r=>!(r.reference==='ELSPO'&&r.finishCode==='NM'))}),null);
 for(const id of ['194','195']){const x=C.elleTariffs(product(id),b,'avec');assert.equal(x.frames.length,id==='194'?11:10);assert.equal(x.paired.size,id==='194'?11:10);}
});

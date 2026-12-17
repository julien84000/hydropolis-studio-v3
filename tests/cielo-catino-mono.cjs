'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const C=require('../public/cielo-configurator'),json=x=>require('../public/'+x+'.json');
const b=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const make=(book=b, manifest=json('cielo-official-configurator-catalogue'))=>C.browseModels(C.joinPrices(C.visualSeed(
 json('cielo-evidence-seed'),json('cielo-cards-by-type'),json('cielo-model-codes-extra')),book),manifest);
const browse=make(),model=(id)=>browse.rows.find(p=>p.officialConfigId===id);
const opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true},lines=p=>[p,...p.cieloComponents].map(r=>[r.reference,r.price]);
const pick=(id,bowl,frame,shelf,o=opts,book=b)=>C.catinoSelection(model(id),book,{bowl,frame,shelf},o);
test('Only the distinct official monotrou variants open, with sizes, prices and diagnostics isolated',()=>{
 for(const id of [24,25,26,27,28])assert.equal(browse.rows.filter(p=>p.officialConfigId===id).length,1,id);
 for(const id of [27,28]){
  const p=model(id);assert.equal(p.id,'official-'+id);assert.equal(p.studioProductId,'139');
  assert.match(p.label,/monotrou/);
  const x=C.catinoTariffs(p,b);assert.equal(x.bowls.length,25);assert.equal(x.frames.length,11);assert.equal(x.shelves.length,21);
  assert.ok(x.bowls.every(r=>r.reference==='CALAOF'));
 }
 assert.equal(model(25).id,'139');assert.equal(model(26).id,'official-26');
 assert.ok([25,26].every(id=>C.catinoTariffs(model(id),b).bowls.every(r=>r.reference==='CALAO')));
 assert.equal(C.catinoTariffs({...model(28),officialConfigId:27},b),null);
 assert.equal(C.catinoTariffs({...model(28),officialConfigId:'28'},b),null);
 const altered=make({...b,rows:b.rows.filter(r=>r.reference!=='CALAOF')});
 assert.equal(altered.rows.find(p=>p.officialConfigId===27).catinoOfficialId,undefined);
 assert.equal(altered.rows.find(p=>p.officialConfigId===28).catinoOfficialId,undefined);
 assert.equal(altered.rows.find(p=>p.officialConfigId===26).catinoOfficialId,26);
});
test('Monotrou: price, drilling message and exact manufacturer technical sheet on all three atomic lines',()=>{
 const t=pick(27,'CALAOF','CASTO NM','CAPIO'),d=pick(28,'CALAOF','CASTO NM','CACOL TL');
 assert.deepEqual(lines(t),[['CALAOF',774],['CASTO NM',1103],['CAPIO',244]]);
 assert.deepEqual(lines(d),[['CALAOF',774],['CASTO NM',1103],['CACOL TL',1196]]);
 assert.deepEqual(lines(pick(28,'CALAOF SM','CASTO SM','CACOE EU')),[['CALAOF SM',988],['CASTO SM',1181],['CACOE EU',1621]]);
 for(const o of [t,d]){
  assert.match(o.designation,/monotrou, prédisposé à trois · mobilier seul/);
  assert.equal(o.image,'');assert.equal(C.isVerifiedCieloComponents(o),true);
  assert.equal(C.isVerifiedCieloComponents({...o}),false);
  assert.ok([o,...o.cieloComponents].every(r=>/CASTO-CAPIO-CAPIOM-CALAOF-CACOL-CACOE-CALAO\.pdf$/.test(r.technicalSheetUrl)));
 }
});
test('Monotrou refuses holes, price changes, incompatible furnishings and ambiguous finishes',()=>{
 assert.equal(pick(27,'CALAO','CASTO NM','CAPIO'),null);
 assert.equal(pick(27,'CALAOF','CASTO NM','CACOL TL'),null);
 for(const ref of ['', 'CAPIO','CACOE RO','CACOE RG','CACOL','CAPIOM MB'])assert.equal(pick(28,'CALAOF','CASTO NM',ref),null);
 assert.equal(pick(27,'CALAOF','CASTO NM','CAPIOM MB'),null);
 assert.equal(pick(27,'CALAOF','CASTO NM','CAPIO CN'),null);
 assert.equal(pick(26,'CALAOF','CASTO NM','CACOL TL'),null);
 const row=b.rows.find(r=>r.reference==='CALAOF'&&!r.finishCode);
 assert.equal(pick(28,'CALAOF','CASTO NM','CACOL TL',opts,{...b,rows:[...b.rows,row]}),null);
 assert.equal(pick(28,'CALAOF','CASTO NM','CACOL TL',opts,{...b,rows:b.rows.map(r=>r===row?{...row,publicPriceCents:77500}:r)}),null);
});

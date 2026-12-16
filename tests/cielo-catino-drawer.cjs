'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const C=require('../public/cielo-configurator'),json=x=>require('../public/'+x+'.json');
const b=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const a=C.joinPrices(C.visualSeed(json('cielo-evidence-seed'),json('cielo-cards-by-type'),json('cielo-model-codes-extra')),b);
const manifest=json('cielo-official-configurator-catalogue'),browse=C.browseModels(a,manifest);
const model=id=>browse.rows.find(p=>p.officialConfigId===id),opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const select=(id,bowl,frame,shelf,o=opts,book=b)=>C.catinoSelection(model(id),book,{bowl,frame,shelf},o);
const lines=p=>[p,...p.cieloComponents].map(r=>[r.reference,r.price]);
test('Only official Catino #26 gains a separate drawer assembly; #25 and #28 stay intact',()=>{
 for(const id of [24,25,26,27,28])assert.equal(browse.rows.filter(p=>p.officialConfigId===id).length,1,id);
 assert.equal(model(26).id,'official-26');assert.equal(model(26).studioProductId,'139');
 assert.equal(model(25).id,'139');assert.equal(model(28).catinoOfficialId,undefined);
 assert.equal(browse.officialCount,manifest.collections.flatMap(c=>c[3]).length);
 const d=C.catinoTariffs(model(26),b);
 assert.deepEqual([d.bowls.length,d.frames.length,d.shelves.filter(r=>r.reference==='CACOL').length,d.shelves.filter(r=>r.reference==='CACOE').length],[25,11,17,4]);
 assert.deepEqual(lines(select(25,'CALAO','CASTO NM','CAPIO')),[['CALAO',774],['CASTO NM',1103],['CAPIO',244]]);
});
test('Drawer: only exact variants, price and document, atomic authorization',()=>{
 const t=select(26,'CALAO','CASTO NM','CACOL TL'),e=select(26,'CALAO SM','CASTO SM','CACOE EU');
 assert.deepEqual(lines(t),[['CALAO',774],['CASTO NM',1103],['CACOL TL',1196]]);
 assert.deepEqual(lines(e),[['CALAO SM',988],['CASTO SM',1181],['CACOE EU',1621]]);
 assert.deepEqual(lines(select(26,'CALAO','CASTO NM','CACOE RN')),[['CALAO',774],['CASTO NM',1103],['CACOE RN',1386]]);
 assert.equal(t.cieloComponents[1].category,'Tiroir');assert.equal(t.image,'');
 assert.match(t.technicalSheetUrl,/CASTO-CAPIO-CAPIOM-CALAOF-CACOL-CACOE-CALAO/);
 assert.match(t.designation,/mobilier seul.*siphon compatible tiroir non compris/);
 assert.equal(C.isVerifiedCieloComponents(t),true);
 assert.equal(C.isVerifiedCieloComponents({...t}),false);
});
test('Drawer rejects another variant, mismatched labels, wrong tariffs or incomplete configuration',()=>{
 for(const ref of ['', 'CACOE RG','CACOE RO','CACOL','CAPIO','CAPIT SM','CAPIOM MN','CACDL TL'])assert.equal(select(26,'CALAO','CASTO NM',ref),null,ref);
 assert.equal(select(25,'CALAO','CASTO NM','CACOL TL'),null);
 assert.equal(select(26,'CALAOF','CASTO NM','CACOL TL'),null);
 assert.equal(select(26,'CALAO','CASTO NM','CACOL TL',{...opts,verifiedAddRefs:['CALAO|i catini']}),null);
 assert.equal(C.catinoTariffs({...model(26),officialConfigId:28},b),null);
 const row=b.rows.find(r=>r.reference==='CACOL'&&r.finishCode==='TL');
 for(const patch of [{finish:'NOIR'},{publicPriceCents:100}]){
  const corrupt={...b,rows:b.rows.map(r=>r===row?{...row,...patch}:r)};
  assert.equal(select(26,'CALAO','CASTO NM','CACOL TL',opts,corrupt),null);
 }
 assert.equal(select(26,'CALAO','CASTO NM','CACOL TL',opts,{...b,rows:[...b.rows,row]}),null);
});

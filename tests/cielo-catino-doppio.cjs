'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const C=require('../public/cielo-configurator'),json=x=>require('../public/'+x+'.json');
const b=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const make=(book=b, manifest=json('cielo-official-configurator-catalogue'))=>C.browseModels(C.joinPrices(C.visualSeed(
 json('cielo-evidence-seed'),json('cielo-cards-by-type'),json('cielo-model-codes-extra')),book),manifest);
const browse=make(),model=(id)=>browse.rows.find(p=>p.officialConfigId===id);
const opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true},lines=p=>[p,...p.cieloComponents].map(r=>[r.reference,r.price]);
const pick=(id,bowl,frame,shelf,o=opts,book=b)=>C.catinoSelection(model(id),book,{bowl,frame,shelf},o);
test('Doppio #29 uses only confirmed components and exact collection',()=>{
 const x=C.catinoTariffs(model(29),b);
 assert.equal(browse.rows.filter(p=>p.officialConfigId===29).length,1);
 assert.deepEqual([x.bowls.length,x.frames.length,x.shelves.length],[24,11,19]);
 assert.equal(model(30).catinoOfficialId,undefined);
 const a=pick(29,'CALAD','CASTD NM','CAPIDL TL');
 assert.deepEqual(lines(a),[['CALAD',939],['CASTD NM',1192],['CAPIDL TL',380]]);
 assert.match(a.designation,/deux trous, prédisposé à six/);
 assert.equal(a.image,'');
 assert.equal(C.isVerifiedCieloComponents(a),true);
 assert.equal(C.isVerifiedCieloComponents({...a}),false);
 for(const ref of ['CALAD AG','CALADSF','CALAO'])assert.equal(pick(29,ref,'CASTD NM','CAPIDL TL'),null);
 for(const ref of ['CAPIDM MB','CAPIDE RN','CACDL TL','CAPIO',''])assert.equal(pick(29,'CALAD','CASTD NM',ref),null);
});

'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {test}=require('node:test');
const surface=require('../public/florim-configurator');
const {validated}=require('../marazzi-price-server');
const rows=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/catalog_marazzi.json.gz'))));
const map=new Map(rows.map(x=>[x.reference,x]));
test('Marazzi catalog isolates private pricing, excludes deleted SKU, and preserves units by reference',()=>{
 const counts=rows.reduce((o,r)=>(o[r.pricingUnit]=(o[r.pricingUnit]||0)+1,o),{});
 assert.equal(rows.length,6159);
 assert.equal(rows.length,map.size);
 assert.equal(new Set(rows.map(r=>r.florimCollectionKey)).size,162);
 assert.deepEqual(counts,{sqm:3733,piece:1864,lm:562});
 assert.ok(rows.every(r=>!('price' in r)&&!('purchasePrice' in r)&&!('net' in r)&&!('purchaseDiscount' in r)));
 assert.ok(rows.every(r=>!('florimCrateCapacity' in r)&&surface.preparation(r)===''));
 assert.equal(map.get('MQXL').florimPcsPerPack,28);
 assert.equal(map.get('MQXL').marazziPackStep,.9556);
 assert.equal(map.get('MC4S').marazziPackStep,1.044);
});
test('Marazzi rounds full boxes in square meters, pieces and linear meters only',()=>{
 assert.deepEqual(surface.quote(map.get('MQXL'),1,10000),{requested:1,quantity:1.9112,packs:2,total:191.12});
 assert.deepEqual(surface.quote(map.get('M9GR'),5,10000),{requested:5,quantity:8,packs:2,total:800});
 assert.deepEqual(surface.quote(map.get('M9CS'),13,10000),{requested:13,quantity:25.2,packs:2,total:2520});
 assert.deepEqual(surface.quote(map.get('MQXL'),.9556,10000),{requested:.9556,quantity:.9556,packs:1,total:95.56});
 assert.equal(surface.quote(map.get('M9GR'),.5,10000),null);
});
test('private serialized price table rejects unrecognized, missing or invalid values',()=>{
 const gzip=x=>zlib.gzipSync(JSON.stringify(x)).toString('base64');
 assert.equal(validated(gzip({'Marazzi|MQXL':100}),['Marazzi|MQXL','Marazzi|M9GR']),null);
 assert.equal(validated(gzip({'Marazzi|M9GR':-10}),['Marazzi|M9GR']),null);
 assert.deepEqual(validated(gzip({'Marazzi|M9GR':999}),['Marazzi|M9GR']),{'Marazzi|M9GR':999});
});
test('Marazzi collection visuals and exact variant media keep separate provenance',()=>{
 const a=require('../public/marazzi-collections.json'),g=require('../public/marazzi-slip-grades.json');
 assert.equal(a.collections.length,162);
 assert.equal(a.collections.filter(c=>surface.image(c.image)).length,162);
 assert.equal(Object.keys(a.effects).length,9);
 assert.ok(surface.image(map.get('MQXL').image).includes('terracotto-mqxl/'));
 assert.equal(g['Marazzi|MQXL'],'R9');
 assert.equal(surface.image('https://www.marazzi.fr/collections/terracotto-collecte/'),'');
 assert.equal(surface.image('https://evil.example/app/uploads/terracotto-mqxl.webp'),'');
 assert.match(a.collections.find(c=>c.key==='Marazzi|terracotto').catalogUrl,/id_collection=3219/);
});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const rows=require('../public/catalog_catalano.json');
const index=require('../public/catalano-drawings-index.json');
const members=require('../catalano-drawing-packs/members.json');
const guide=require('../public/catalano-drawings');
const row=sku=>rows.find(r=>r.reference===sku);
test('Every reviewed Catalano plan is a valid cropped asset with an exact configuration',()=>{
 assert.equal(Object.keys(index.references).length,404);
 assert.equal(Object.keys(members).length,106);
 const cache=new Map();
 for(const [id,[part,offset,bytes,sha]] of Object.entries(members)){
  assert.match(id,/^[a-f0-9]{16}$/);
  if(!cache.has(part))cache.set(part,fs.readFileSync(path.join(__dirname,'../catalano-drawing-packs/part-'+String(part).padStart(2,'0')+'.bin')));
  const b=cache.get(part).subarray(offset,offset+bytes);
  assert.equal(b.toString('ascii',8,12),'WEBP');
  assert.equal(crypto.createHash('sha256').update(b).digest('hex'),sha);
 }
 for(const [sku,entry] of Object.entries(index.references)){
  for(const key of [sku,entry.reference]){
   const r=row(key);assert.equal(r.collection,entry.collection);assert.equal(r.base,entry.model);
  }
  assert.equal(sku.slice(0,-4),entry.reference.slice(0,-4));
  assert(members[entry.id]);
 }
 assert.notEqual(index.references['0511750001'].id,index.references['0511700001'].id);
});
test('Catalano Up-Fix uses current official technical plans, keeps explicit document choices, no wrong article fallback',async()=>{
 const fetch=async()=>({ok:true,json:async()=>index});
 assert(await guide.load(fetch));
 for(const sku of ['0511750029','0511700032','0720451001']){
  const p={...row(sku),includeDrawing:false,price:999};
  assert(guide.apply(p));assert.equal(p.includeDrawing,false);assert.equal(p.price,999);
  assert.match(p.drawingUrl,guide.safePath);assert(!guide.apply(p));
 }
 assert(!guide.apply({...row('0511750001'),manufacturer:'Alpi'}));
 assert(!guide.apply({...row('0511750001'),base:'051170'}));
 assert(!guide.apply({...row('0511750001'),reference:'0511754051'}));
 assert(!guide.apply({...row('0511750001'),drawingType:'pdf',drawingUrl:'/existing.pdf'}));
});
test('Plans are available from saved Catalano project items and reuse the optional dossier renderer',()=>{
 const app=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
 const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
 assert.match(app,/hydrateAlpiDocuments\(\);hydrateAlpiProjectPhotos\(\);hydrateCatalanoDrawings\(\);/);
 assert.match(app,/Inclure le plan coté/);
 assert.match(html,/catalano-drawings\.js\?v=__APP_VERSION__/);
});

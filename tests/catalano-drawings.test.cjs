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
 assert.equal(Object.keys(index.references).length,500);
 assert.equal(Object.keys(members).length,137);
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
 for(const sku of ['0511750029','0511700032','0720451001','0111750023','0551250023']){
  const p={...row(sku),includeDrawing:false,price:999};
  assert(guide.apply(p));assert.equal(p.includeDrawing,false);assert.equal(p.price,999);
  assert.match(p.drawingUrl,guide.safePath);assert(!guide.apply(p));
 }
 assert(!guide.apply({...row('0511750001'),manufacturer:'Alpi'}));
 assert(!guide.apply({...row('0511750001'),base:'051170'}));
 assert(!guide.apply({...row('0511750001'),reference:'0511754051'}));
 const existing={...row('0511750001'),drawingType:'pdf',drawingUrl:'/existing.pdf'};
 guide.apply(existing);
 assert.equal(existing.drawingUrl,'/existing.pdf');
});
test('Plans are available from saved Catalano project items and remain accessible from the project',()=>{
 const app=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
 const html=fs.readFileSync(path.join(__dirname,'../public/index.html'),'utf8');
 assert.match(app,/hydrateAlpiDocuments\(\);hydrateAlpiProjectPhotos\(\);hydrateCatalanoDrawings\(\);/);
 assert.match(app,/Plan coté Catalano/);
 assert.match(html,/catalano-drawings\.js\?v=__APP_VERSION__/);
});
test('The saved Cemento WC and seat resolve to separate exact manufacturer sheets',()=>{
 const wc=index.references['0111750023'], seat=index.references['0551250023'];
 assert.equal(wc.reference,'0111750001');assert.equal(seat.reference,'0551250001');
 assert.match(wc.source,/Zero\/WC_sosp_Zero_55x35_01%201175%200001_IT\.pdf$/);
 assert.match(seat.source,/Sedili\/Seat_and_cover_05%205125%200001_IT\.pdf$/);
 assert.notEqual(wc.id,seat.id);
 assert.notEqual(wc.id,index.references['0511750023'].id);
});

test('Only audited direct Catalano product sheets are attached, including the Cemento WC and seat',()=>{
 const rows=require('../public/catalog_catalano.json');
 const matched=rows.map(row=>({...row})).filter(row=>{guide.apply(row);return row.technicalSheetUrl;});
 assert.equal(matched.length,114);
 for(const code of ['0111750023','0551250023']){
  const row=matched.find(r=>r.reference===code);
  assert.match(row.technicalSheetUrl,/\/schede-tecniche\/.*\.pdf$/);
  const own={...row,technicalSheetUrl:'/private.pdf',customTechnicalSheet:true};
  guide.apply(own);
  assert.equal(own.technicalSheetUrl,'/private.pdf');
 }
});

test('New official Catalano sheets load independently and only for exact published data',async()=>{
 const path=require.resolve('../public/catalano-drawings');
 delete require.cache[path];
 const docs=require(path);
 const verified=require('../public/catalano-sheets-index.json');
 await docs.load(async url=>({ok:true,json:async()=>url.includes('sheets-index')?verified:index}));
 for(const [sku,x] of Object.entries(verified.references)){
  const p={...row(sku),price:123,includeDrawing:false};
  assert.equal(docs.lookupTechnicalSheet(p),x.url);
  assert(docs.apply(p));
  assert.equal(p.technicalSheetUrl,x.url);
  assert.equal(p.price,123);
  assert.equal(p.includeDrawing,false);
  assert.equal(docs.lookupTechnicalSheet({...p,collection:'Collection hors index'}),'');
  assert.equal(docs.lookupTechnicalSheet({...p,base:'000000'}),'');
  const custom={...row(sku),technicalSheetUrl:'/private.pdf',customTechnicalSheet:true};
  docs.apply(custom);
  assert.equal(custom.technicalSheetUrl,'/private.pdf');
 }
});

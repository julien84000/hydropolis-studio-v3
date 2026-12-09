'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {test}=require('node:test');
const rows=require('../public/alpi_catalog_2025.json');
const supplemental=require('../public/alpi-gallery-media.json');
const media=require('../public/alpi-product-media.json');
const website=require('../public/alpi_official_products.json');
const sandbox={window:{},URL,fetch:async p=>({ok:true,json:async()=>p.includes('gallery')?supplemental:p.includes('product-media')?media:website})};
vm.runInNewContext(fs.readFileSync(require.resolve('../public/alpi-configurator.js'),'utf8'),sandbox);
const guide=sandbox.window.HydroAlpiConfigurator;

test('all Alpi tariff lines remain distinct; Portofino handles belong to their exact model',()=>{
 const groups=guide.makeGroups(rows);
 const copies=groups.flatMap(g=>g.variants);
 assert.equal(rows.length,3041);
 assert.equal(copies.length,rows.length);
 assert.equal(new Set(copies.map(r=>r.reference)).size,3041);
 const po=groups.find(g=>g.collection==='PORTOFINO'&&g.base==='PO177');
 assert.equal(po.variants.length,15);
 assert.equal(new Set(po.variants.map(r=>r.finishCode)).size,5);
 assert.equal(po.variants.filter(r=>r.finishCode==='CR').length,3);
 assert(!po.variants.some(r=>r.reference.startsWith('PO179')));
});

test('photo scope is strict: new Alpi official assets verified; same model previews never count as exact',async()=>{
 await guide.loadPhotos();
 const get=ref=>rows.find(r=>r.reference===ref);
 assert.equal(guide.exactPhoto(get('AL98179NE')).match,'official-finish-file');
 assert.match(guide.exactPhoto(get('AL98179NE')).image,/AL98179-NE/);
 assert.equal(guide.exactPhoto(get('AC126BR')),null);
 const ac=guide.makeGroups(rows).find(g=>g.variants.some(r=>r.reference==='AC126BR'));
 const fallback=guide.displayPhoto(get('AC126BR'),ac);
 assert.equal(fallback.kind,'model');
 assert.equal(fallback.reference.replace(/\s/g,''),'AC126CR');
 assert.equal(guide.exactPhoto(get('PO177NKMBO')),null);
 assert.equal(guide.exactPhoto(get('PO177NKMTL')).kind,'exact');
 for(const [ref,item] of Object.entries(supplemental.exact)){
  assert.equal(get(ref).finishCode,item.finish);
  assert.match(new URL(item.image).hostname,/^alpirubinetterie\.com$/);
 }
 const groups=guide.makeGroups(rows), withExact=rows.filter(guide.exactPhoto).length;
 const illustrated=groups.filter(g=>g.variants.some(row=>guide.displayPhoto(row,g))).length;
 console.log({withExact,illustrated,modelCount:groups.length});
 assert(withExact>380);
 assert(illustrated>355);
});

test('Alpi London concealed shower: the manufacturer photo survives the different website code, without becoming an exact order photo',async()=>{
 await guide.loadPhotos();
 const group=guide.makeGroups(rows).find(g=>g.base==='LO41L163D');
 const chrome=group.variants.find(row=>row.reference==='LO41L163DCR');
 assert.equal(guide.exactPhoto(chrome),null);
 const preview=guide.displayPhoto(chrome,group);
 assert.equal(preview.kind,'model');
 assert.equal(preview.reference,'LO ELV163D CR');
 assert.match(preview.image,/LO41L163D_F-400x600.jpg$/);
 assert.equal(chrome.price,1315);
 assert.equal(group.variants.length,3);
});

test('coverage is audited across every imported Alpi model without relaxing exact export',async()=>{
 await guide.loadPhotos();
 const groups=guide.makeGroups(rows);
 const counts={};
 for(const group of groups){
  const c=counts[group.collection]??={total:0,illustrated:0};
  c.total++;
  c.illustrated+=Number(group.variants.some(row=>guide.displayPhoto(row,group)));
 }
 const illustrated=Object.values(counts).reduce((sum,c)=>sum+c.illustrated,0);
 console.log({illustrated,exact:rows.filter(guide.exactPhoto).length,counts});
 assert(illustrated>382);
 assert(counts.LONDON.illustrated>20);
 for(const [code,record] of Object.entries(media.exact)){
  const row=rows.find(r=>r.reference===code);
  assert(row);
  assert.equal(record.finish,row.finishCode||'');
  assert.equal(record.reference.replace(/[^A-Z0-9]/g,''),code.replace(/[^A-Z0-9]/g,''));
 }
});

test('alternative finishes keep the shape, length and materials of documented products',()=>{
 assert.match(media.models.FDB001NK150.image,/FDB001-150_F/);
 assert.match(media.models.FDB001NK250.image,/FDB001-250_F/);
 assert.match(media.models.FDP01NKMBO.image,/FDP01.*MBO_F/);
 assert.match(media.models.FDP01NKMNO.image,/FDP01.*MNO_F/);
 assert.match(media.models.LG010OR.image,/LG010/i);
 assert(!media.exact.FDB001NK150);
});

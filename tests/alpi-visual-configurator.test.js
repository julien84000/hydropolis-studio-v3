'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {test}=require('node:test');
const rows=require('../public/alpi_catalog_2025.json');
const supplemental=require('../public/alpi-gallery-media.json');
const website=require('../public/alpi_official_products.json');
const sandbox={window:{},URL,fetch:async p=>({ok:true,json:async()=>p.includes('gallery')?supplemental:website})};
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

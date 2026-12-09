'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {test}=require('node:test');
const rows=require('../public/alpi_catalog_2025.json');
const supplemental=require('../public/alpi-gallery-media.json');
const media=require('../public/alpi-product-media.json');
const website=require('../public/alpi_official_products.json');
const sections=require('../public/alpi-official-sections.json');
const crosswalk=require('../public/alpi-facade-crosswalk.json');
const tables=require('../public/alpi_rough_in_sources.json');
const visualSources={'/alpi-gallery-media.json':supplemental,'/alpi-product-media.json':media,
 '/alpi-official-products.json':website,'/alpi_official_products.json':website,'/alpi-official-sections.json':sections,
 '/alpi-facade-crosswalk.json':crosswalk,'/alpi_rough_in_sources.json':tables};
const sandbox={window:{},URL,fetch:async p=>({ok:p in visualSources,json:async()=>visualSources[p]})};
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

test('official London shower-column section keeps seven distinct photographed variants in Alpi order',async()=>{
 await guide.loadPhotos();
 const family=sections.find(x=>x.collection==='london'&&x.label==='Colonnes de douche');
 const expected=['2251','6151','1151','3250','2250','3150','2150'].map(n=>'LO41RM'+n+'CR');
 assert.deepEqual(family.references,expected);
 assert.equal(family.publishedCards,7);
 assert.equal(new Set(expected.map(code=>guide.exactPhoto(rows.find(r=>r.reference===code)).image)).size,7);
});

test('facade crosswalk uses documented body references without charging older sets twice',async()=>{
 await guide.loadRelations();
 const link=ref=>Array.from(guide.compatibleItems(rows.find(r=>r.reference===ref),rows));
 const london=link('LO41L163DCR')[0];
 assert.equal(london.reference,'INC1L163D');
 assert.equal(london.page,10);
 assert.equal(london.advisory,true);
 assert.equal(london.rows.length,0);
 assert.equal(london.priced,false);
 const londonLavabo=link('LO89876CR')[0];
 assert.equal(londonLavabo.reference,'INC1L876');
 assert.equal(londonLavabo.priced,true);
 assert.equal(londonLavabo.rows.length,0);
 assert.deepEqual(link('LO41L163VDCR'),[]);
 const direct=rows.find(r=>r.base==='VREL876');
 assert(direct);
 assert.equal(link(direct.reference).find(x=>x.reference==='INC1L876').rows[0].reference,'INC1L876');
 assert(link('INC1L876').some(x=>x.reference==='LOEL876'&&x.kind==='face'));
 for(const [ref,item] of Object.entries(crosswalk)){
   assert(rows.some(row=>row.reference===ref));
   assert(tables.tables.some(table=>table.parts.includes(item.part)));
 }
});

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const C=require('../public/coalbrook-2026-model.js');
const rows=JSON.parse(read('public/catalog_coalbrook.json'));
const byRef=new Map(rows.map(x=>[x.reference,x]));
test('Coalbrook August 2026: ALL catalogue prices are EUR HT, no VAT conversion',()=>{
 const audit=C.audit(rows);
 assert.equal(audit.total,1513);
 assert.equal(audit.allHT,true);
 assert.equal(audit.missingPrice.length,0);
 assert.deepEqual([...new Set(rows.map(x=>x.vat))],['HT']);
 assert.equal(byRef.get('DO1000CP').price,225);
 assert.equal(byRef.get('DO1000CP').vat,'HT');
 assert.equal(byRef.get('CO1201').price,127.09);
 assert.equal(C.detail(byRef.get('DO1000CP')).price,225);
 assert.equal(C.detail(byRef.get('DO1000CP')).vat,'HT');
});
test('Coalbrook PDF taxonomy retains Domo, Decca, Bank, Zurich and manufacturer sections',()=>{
 assert.deepEqual(Object.keys(C.menus),['Robinetterie','Douche & bain','WC','Accessoires','Mobilier','Compléments mobilier']);
 for(const [ref,expected] of [
 ['DO1000CP',['Robinetterie','Domo','Lavabo']],
 ['BA1002CP',['Robinetterie','Bank','Lavabo']],
 ['DO3001CP',['Robinetterie','Domo','Douche']],
 ['BY8080MW',['Douche & bain','Bay','Receveurs']],
 ['DV9120BB',['Mobilier','Decimal','Meubles']]
 ]){
  const row=byRef.get(ref);assert.ok(row,ref+' must exist');assert.deepEqual(C.classification(row),expected,ref);
 }
});
test('Finition mobilier is not interpreted as brushed brass and options share one model',()=>{
 assert.equal(C.base(byRef.get('DV9120BB')),'DV9120');
 assert.equal(C.base(byRef.get('DV9120GG')),'DV9120');
 assert.equal(C.finish(byRef.get('DV9120BB')),'Brazed Brown');
 assert.equal(C.finish(byRef.get('DV9120GG')),'Gauge Green');
 assert.equal(C.finish(byRef.get('DO1000BB')),'Laiton brossé');
});
test('Technical page index and mandatory rough in are referenced, not synthesized',()=>{
 const row=byRef.get('DO1007CP');
 assert.ok(row);assert.equal(row.internalReference,'CO1201');
 assert.deepEqual(C.detail(row).specificationPages,[217]);
 assert.deepEqual(C.detail(byRef.get('CO1201')).specificationPages,[217,238]);
 assert.equal(byRef.get('CO1201').price,127.09);
 assert.ok(C.audit(rows).missingMedia>0,'Images still require import');
});
test('Configurator scripts parse and are loaded without replacing any catalogue or server',()=>{
 const html=read('public/index.html');
 for(const name of ['coalbrook-2026-model.js','coalbrook-2026-configurator.js','coalbrook-2026-configurator.css'])assert.ok(html.includes(name+'?v=__APP_VERSION__'),name);
 for(const name of ['public/coalbrook-2026-model.js','public/coalbrook-2026-configurator.js']){
  const r=spawnSync(process.execPath,['--check',path.join(root,name)],{encoding:'utf8'});
  assert.equal(r.status,0,name+': '+r.stderr);
 }
 const js=read('public/coalbrook-2026-configurator.js');
 assert.ok(js.includes('createSelectedProductRecord'));
 assert.ok(js.includes('child.accessoryFor=parent.id'));
 assert.ok(js.includes('commitSelectedRecords'));
 assert.ok(!js.includes('1.2'));
 assert.ok(!js.includes('state.commercial.supplierDiscounts='));
 const manifest=read('public/catalog_manifest.json');
 assert.ok(manifest.includes('catalog_coalbrook.json'));
});

test('Coalbrook official site imagery is exact per SKU and tech PDF links are manufacturer-hosted',()=>{
 const photoRows=rows.filter(p=>p.image);
 const docs=rows.filter(p=>p.technicalSheetUrl);
 assert.ok(photoRows.length>=500,'Need at least 500 verified official photo references');
 assert.ok(docs.length>=590,'Need at least 590 manufacturer-backed technical sheet links');
 for(const p of photoRows){
  const url=new URL(p.image);
  assert.equal(url.hostname,'coalbrook-bathrooms.transforms.svdcdn.com');
  const filename=decodeURIComponent(url.pathname.split('/').pop());
  assert.ok(filename.startsWith(p.reference+'.')||filename.startsWith(p.reference+'-')||filename.startsWith(p.reference+'_'),
   'Finish photo must match exact reference: '+p.reference+' => '+filename);
  assert.equal(p.imageFinishMatch,'exact');
 }
 for(const p of docs){
  const url=new URL(p.technicalSheetUrl);
  assert.equal(url.hostname,'coalbrook-bathrooms.files.svdcdn.com');
  assert.match(url.pathname,/\.pdf$/i);
 }
 assert.equal(byRef.get('DO1000CP').technicalSheetUrl.includes('DO1000'),true);
 assert.equal(byRef.get('DO1000CP').vat,'HT');
});
test('Configured Coalbrook media and PDF links exist as source records, without modifying other brands',()=>{
 const assets=JSON.parse(read('public/coalbrook-official-assets-2026.json'));
 assert.ok(assets.pagesProcessed>=200);
 assert.ok(Object.keys(assets.images).length>=500);
 assert.ok(Object.keys(assets.documents).length>=200);
 const app=read('public/app.js');
 assert.ok(app.includes('p.technicalSheetUrl'));
 const config=read('public/coalbrook-2026-configurator.js');
 assert.match(config,/Ouvrir la fiche technique PDF officielle/);
 assert.match(config,/Notice d’installation PDF/);
});

test('31 verified 2026 price corrections preserve HT and included body costs without double counting',()=>{
 const report=JSON.parse(read('public/coalbrook-2026-price-audit.json'));
 assert.equal(report.vat,'HT');
 assert.equal(report.corrected,31);
 assert.equal(report.verifiedAgainstPDF,593);
 for(const item of report.changes){
  const row=byRef.get(item.reference);
  assert.ok(row,'Reference '+item.reference+' must exist');
  assert.equal(row.price,item.newHT);
  assert.equal(row.vat,'HT');
 }
 const wall=byRef.get('DO1007CP'),body=byRef.get('CO1201');
 assert.equal(wall.price,228.13);
 assert.equal(body.price,127.09);
 assert.equal(wall.totalPrice,355.22);
 assert.equal(Number((wall.price+body.price).toFixed(2)),wall.totalPrice);
 const code=read('public/coalbrook-2026-configurator.js');
 assert.match(code,/totalPrice:Number\(main\.price\),internalPrice:0/);
 assert.match(code,/child\.accessoryFor=parent\.id/);
});

test('Coalbrook reuses verified V11 cached manufacturer media, without mislabelling generic finishes',()=>{
 const source=read('public/coalbrook-2026-configurator.js');
 assert.match(source,/cachedManufacturerImage\(p\)/);
 assert.match(source,/fetchManufacturerImage\(p,false/);
 assert.match(source,/previous\.finishMatch==='exact'/);
 assert.match(source,/Photo enregistrée · finition à vérifier/);
 assert.match(source,/p\.technicalSheetUrl\|\|entry\.technicalSheetUrl\|\|previous\?\.technicalSheetUrl/);
 assert.match(source,/p\.installationGuideUrl\|\|entry\.installationGuideUrl\|\|previous\?\.installationGuideUrl/);
});

test('Coalbrook supplemental photographs preserve the manufacturer reference, gallery source and fallback status',()=>{
 const index=JSON.parse(read('public/coalbrook-catalogue-images.json'));
 assert.ok(index.pagesChecked>=285);
 assert.ok(index.newReferencesVerified>=120);
 assert.equal(Object.keys(index.images).length,index.indexed);
 for(const [ref,{src,page,match}] of Object.entries(index.images)){
  assert.ok(byRef.has(ref),'Unexpected reference '+ref);
  assert.equal(new URL(src).hostname,'coalbrook-bathrooms.transforms.svdcdn.com');
  assert.equal(new URL(page).hostname,'coalbrookuk.co.uk');
  assert.ok(['exact','model-only'].includes(match));
 }
 assert.equal(index.images.ZU3063BN,undefined,'Unverified Zurich diverter image must not be assigned');
 assert.equal(index.images['ZU1004CP/WH'].match,'exact');
 assert.equal(index.images['ZU1001BB/BL'],undefined,'The demonstration model must never replace a different tap');
});

test('All Zurich split-finishes keep the exact article and use the correct standard body reference',()=>{
 const mixed=rows.filter(p=>C.mixedFinish(p));
 assert.equal(mixed.length,380);
 const index=JSON.parse(read('public/coalbrook-catalogue-images.json')).images;
 for(const p of mixed){
  const proposed=C.mixedFinish(p),body=byRef.get(proposed.bodyReference);
  assert.ok(body);
  assert.equal(C.base(p),C.base(body));
  assert.ok(body.imageFinishMatch==='exact'||index[body.reference]?.match==='exact');
 }
 const brass=byRef.get('ZU1001BB/BL');
 assert.equal(C.finish(brass),'Laiton brossé / Céramique noire');
 assert.equal(C.detail(brass).price,475);
});

test('Coalbrook brochure audit adds the thirty actually missing priced references, without inventing codes',()=>{
 const report=JSON.parse(read('public/coalbrook-2026-brochure-audit.json'));
 const refs=Object.entries(report.newCatalogReferences);
 assert.equal(refs.length,30);
 assert.equal(byRef.size,rows.length);
 for(const [ref,{ht,page}] of refs){
  const row=byRef.get(ref);
  assert.equal(row?.price,ht,ref);
  assert.equal(row?.totalPrice,ht,ref);
  assert.equal(row?.vat,'HT',ref);
  assert.equal(row?.priceSourcePage,page,ref);
 }
 assert.equal(byRef.get('DC1004BB').price,320);
 assert.deepEqual(C.classification(byRef.get('DC1004BB')),['Robinetterie','Decca','Lavabo']);
 assert.deepEqual(C.classification(byRef.get('COS065CP')),['Accessoires','Accessoires','Pièces détachées']);
 assert.equal(byRef.get('COS061').price,21);
 assert.equal(byRef.get('COS092').price,30);
 assert.equal(byRef.has('ZUA3062CP'),false);
 assert.equal(byRef.has('CO906TB'),false);
});

test('PDF supplements are valid JPEGs attached to existing SKUs and distinguish model-only illustrations',()=>{
 const report=JSON.parse(read('public/coalbrook-2026-brochure-audit.json'));
 const photos=JSON.parse(read('public/coalbrook-2026-brochure-photos.json'));
 assert.equal(Object.keys(report.images).length,133);
 assert.equal(Object.values(report.images).filter(x=>x.match==='exact').length,42);
 for(const [sku,entry] of Object.entries(report.images)){
  assert.ok(byRef.has(sku),sku);
  assert.ok(entry.page>=127&&entry.page<=206,sku);
  assert.ok(['exact','model-only'].includes(entry.match),sku);
  const bytes=Buffer.from(photos.images[entry.image],'base64');
  assert.equal(bytes.subarray(0,3).toString('hex'),'ffd8ff',sku);
  assert.equal(bytes.subarray(-2).toString('hex'),'ffd9',sku);
 }
 assert.equal(report.images.COS092.match,'exact');
 assert.equal(report.images.CO9063UB.match,'model-only');
 assert.equal(report.images.ZU3063BN,undefined);
});

test('Coalbrook vanity widths, finish and depth return every official top code, without adding incompatible options',()=>{
 const official=JSON.parse(read('tests/fixtures/official/coalbrook-furniture-top-codes.json'));
 const modelRows=rows.filter(row=>C.furnitureTops(row,rows));
 assert.equal(modelRows.length,74);
 for(const p of modelRows){
  const menu=C.furnitureTops(p,rows);
  assert.deepEqual(menu.groups.flatMap(g=>g.variants.map(x=>x.top.reference)).sort(),official[p.reference],p.reference);
 }
 const variants=(code,group)=>C.furnitureTops(byRef.get(code),rows).groups.find(x=>x.id===group).variants;
 const dv=variants('DV9120BB','port');
 assert.deepEqual(dv.map(x=>x.top.reference),['CO9120CW','CO9121CW','CO9123CW']);
 assert.equal(dv[0].totalHT,1623.96);
 assert.equal(variants('DV9120BB','TB')[0].totalHT,1826.66);
 assert.equal(variants('SV9120LO','TW')[0].totalHT,1901.66);
 assert.equal(variants('DV904LBB','port')[0].holes,1);
 assert.equal(C.furnitureTops(byRef.get('DT916LBB'),rows),null);
 const deep=variants('FV912ESO','UM')[0];
 assert.equal(deep.basin.reference,'CO9055CW');
 assert.equal(deep.basinQty,2);
 assert.equal(deep.totalHT,3204.79);
 assert.equal(variants('FV906ESO','UB')[0].totalHT,2104.33);
 assert.deepEqual(C.furnitureTops(byRef.get('FV912ESO'),rows.filter(x=>x.reference!=='CO9055CW')).groups,[]);
});

test('Coalbrook combination images are keyed by both the exact finished unit and the published model of the top',()=>{
 const data=JSON.parse(read('public/coalbrook-furniture-combinations.json'));
 assert.equal(Object.keys(data.pages).length,74);
 assert.equal(Object.keys(data.images).length,289);
 assert.equal(Object.values(data.mappings).reduce((n,x)=>n+Object.keys(x).length,0),491);
 const photos=(ref)=>data.mappings[ref];
 for(const ref of ['FV9120SO','DV9120BB']){
  assert.equal(photos(ref).CO9123CW,'CO9120CW');
  assert.equal(photos(ref).CO9120TM,'CO9120TM');
  assert.match(data.images[ref+'-WITH-CO9120TM'],/coalbrook-bathrooms\.transforms\.svdcdn\.com/);
 }
 assert.equal(photos('DV904LBB').CO9041CW,'CO9040CW');
 assert.equal(photos('FV912ESO').CO9120UB,undefined);
 for(const [ref,tops] of Object.entries(data.mappings)){
  assert.ok(byRef.has(ref));
  for(const [top,imageTop] of Object.entries(tops)){
   assert.ok(byRef.has(top));
   const u=new URL(data.images[ref+'-WITH-'+imageTop]);
   assert.equal(u.protocol,'https:');
   assert.equal(u.hostname,'coalbrook-bathrooms.transforms.svdcdn.com');
   assert.ok(decodeURIComponent(u.pathname).split('/').pop().startsWith(ref+'-WITH-'+imageTop));
   assert.ok(u.searchParams.has('s'));
  }
 }
});

test('Coalbrook finish swatches and top tiles use manufacturer asset URLs and lighting is width-matched',()=>{
 const d=JSON.parse(read('public/coalbrook-furniture-combinations.json'));
 assert.equal(Object.keys(d.finishSwatches).length,74);
 assert.equal(Object.keys(d.topThumbnails).length,74);
 for(const [ref,tops] of Object.entries(d.topThumbnails)){
  const menu=C.furnitureTops(byRef.get(ref),rows);
  const variants=menu.groups.flatMap(g=>g.variants.map(x=>x.top.reference));
  assert.deepEqual(Object.keys(tops).sort(),variants.sort(),ref);
  for(const id of Object.values(tops)){
   const u=new URL(d.thumbnails[id]);
   assert.equal(u.protocol,'https:');
   assert.equal(u.hostname,'coalbrook-bathrooms.transforms.svdcdn.com');
  }
  if(!menu.lightingConflict)assert.equal(menu.lighting?.reference,d.lighting[ref],ref);
 }
 assert.equal(C.furnitureTops(byRef.get('FV9120SO'),rows).lighting.price,195.84);
 assert.deepEqual(C.classification(byRef.get('LK9121')),['Compléments mobilier','Compléments','Options & upgrades']);
 assert.equal(C.furnitureTops(byRef.get('FV906ESO'),rows).lighting,null);
 assert.equal(C.furnitureTops(byRef.get('FV906ESO'),rows).lightingConflict,true);
});

test('Bay tray waste remains selectable and never appears in the Shepherd furniture gallery',()=>{
 const siphon=byRef.get('ST90-70B-WH');
 assert.deepEqual(C.classification(siphon),['Douche & bain','Bay','Siphons et vidages']);
 assert.ok(C.menus['Douche & bain'].Bay.includes('Siphons et vidages'));
 assert.equal(siphon.price,43.75);
 assert.equal(siphon.vat,'HT');
 const shepherd=rows.filter(p=>C.classification(p).slice(0,2).join('/')==='Mobilier/Shepherd');
 assert.ok(shepherd.some(p=>p.reference==='ST916LLO'),'Shepherd tall cabinet must remain available');
 assert.ok(shepherd.every(p=>/^S(?:V90|V91|T916)/.test(p.reference)),'Only Shepherd furniture belongs in this gallery');
});

'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const data=require('../public/alpi-technical-documents.json');
test('technical docs are separately typed, manufacturer-owned and matched by verified references',()=>{
  let drawings=0,sheets=0; const urls=new Set(), previews=new Set();
  for(const [ref,docs] of Object.entries(data.references)) {
    assert.ok(ref);
    for(const [k,d] of Object.entries(docs)) {
      const url=new URL(d.url);
      assert.equal(url.origin,'https://alpirubinetterie.com');
      assert.ok(url.pathname.startsWith('/wp-content/uploads/'));
      assert.ok(['exact','same-model'].includes(d.match));
      assert.ok(d.publishedReference && /^\d+$/.test(d.officialProductId));
      assert.equal(d.autoInclude,undefined);
      assert.equal(d.includeDrawing,undefined);
      if(k==='technicalSheet'){++sheets;assert.equal(d.type,'pdf');assert.match(url.pathname,/\.pdf$/i);}
      else{++drawings;assert.equal(k,'drawing');assert.match(d.type,/^(image|pdf)$/);}
      urls.add(url.href);
      if(d.localPreview){
        assert.match(d.localPreview,/^\/alpi-drawings\/[a-f0-9]{16}\.webp$/);
        const b=fs.readFileSync(require.resolve('../public'+d.localPreview));assert.equal(b.subarray(8,12).toString(),'WEBP');
        previews.add(d.localPreview);
      }
    }
    assert.notEqual(docs.drawing?.url || null,docs.technicalSheet?.url || '');
  }
  assert.deepEqual(data.coverage,{references:Object.keys(data.references).length,drawings,technicalSheets:sheets,verifiedAssets:urls.size,staticPreviews:previews.size});
  assert.equal(previews.size,drawings?urls.size:0);
  assert.ok(drawings>10);
});
test('ALPI façade and complete assemblies are not silently interchanged',()=>{
  const norm=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'');
  for(const [ref,docs] of Object.entries(data.references)){
    for(const doc of Object.values(docs)){
      if(/^AL98861/.test(ref)) assert.doesNotMatch(norm(doc.publishedReference),/^ALE861/);
      if(/^AL98876/.test(ref)) assert.doesNotMatch(norm(doc.publishedReference),/^ALE876/);
    }
  }
});

test('London and Le Grand official drawings are offered to existing projects without auto-selection',()=>{
 for(const sku of ['LO41100POR','LO89163POR','LG14600POI']){
  const d=data.references[sku].drawing;
  assert.equal(d.match,'same-model');
  assert.match(d.url,new RegExp(sku.slice(0,-3)+'_D\\.jpg$'));
  assert.ok(d.localPreview);
  assert.equal(data.references[sku].technicalSheet,undefined);
 }
 const app=fs.readFileSync(require.resolve('../public/app.js'),'utf8');
 assert.match(fs.readFileSync(require.resolve('../public/alpi-project-visual.js'),'utf8'),/alpi-add-technical-pdf/);
 assert.match(app,/Plan coté Alpi/);
});

test('French catalogue fallback exposes only isolated plans for verified SKUs, not tariff pages',async()=>{
 const zlib=require('node:zlib'),vm=require('node:vm');
 const manifests=require('../public/alpi-catalogue-drawings.json');
 const members=require('../alpi-catalogue-packs/members.json');
 const rows=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/catalog_alpi_supplier.json.gz'))));
 const byRef=new Map(rows.map(x=>[x.reference,x]));
 assert.equal(new Set(Object.values(manifests.references).map(d=>d.id)).size,190);
 assert.equal(Object.keys(manifests.references).length,873);
 for(const [ref,d] of Object.entries(manifests.references)){
  const r=byRef.get(ref);assert(r);
  if(r.alpiTariffStatus==='confirmed-2026'){assert(members[d.id]);continue;}
  assert(d.base===r.base&&d.collection===r.collection);
  assert.equal(d.printedPage,r.alpiTariffSource.printedPage);
  assert.equal(d.volume,r.alpiTariffSource.volume);
  assert(members[d.id]);
  assert(!data.references[ref]?.drawing,'Existing manufacturer drawings retain priority');
  assert.deepEqual(Object.keys(d).sort(),['base','collection','id','printedPage','volume']);
 }
 const sandbox={window:{},URL,fetch:async url=>{
  const file=JSON.parse(fs.readFileSync(__dirname+'/../public'+url,'utf8'));
  return {ok:true,json:async()=>file};
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../public/alpi-configurator.js'),'utf8'),sandbox);
 const guide=sandbox.window.HydroAlpiConfigurator;
 await guide.loadDocuments();
 const ref='LO41L863DPOR',chosen=byRef.get(ref);
 assert(chosen);
 const drawing=guide.documentFields(chosen);
 assert.match(drawing.drawingUrl,/^\/alpi-catalogue-drawings\/[a-f0-9]{16}\.webp$/);
 assert.match(drawing.drawingLabel,/catalogue p\. 73$/);
 assert.equal(drawing.drawingType,'image');
 assert.equal(drawing.includeDrawing,undefined);
 assert.equal(drawing.technicalSheetUrl,undefined);
 assert.equal(guide.documentFields({...chosen,base:'another'}).drawingUrl,undefined);
 assert.match(guide.documentFields(byRef.get('LO41100POR')).drawingUrl,/^https:\/\/alpirubinetterie\.com\//);
});

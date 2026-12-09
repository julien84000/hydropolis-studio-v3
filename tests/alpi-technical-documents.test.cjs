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
 assert.match(app,/Inclure le plan coté/);
});

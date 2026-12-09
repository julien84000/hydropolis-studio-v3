'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{test}=require('node:test');
const media=require('../public/alpi-pdf-media');
const catalogue=require('../public/alpi_catalog_2025');
const official=require('../public/alpi-product-media');
const normalize=s=>String(s||'').replace(/[^a-z0-9]/gi,'').toUpperCase();
const officialBases=new Set(Object.keys(official.models));
const bases=new Set(catalogue.map(x=>normalize(x.base)));
test('ALPI PDF photos are only exact-model fallbacks, never finish evidence or replacement of official assets',()=>{
 assert.equal(media.kind,'model-only');
 assert.ok(Object.keys(media.models).length>=20);
 assert.equal(media.exact,undefined);
 for(const [code,row] of Object.entries(media.models)){
  assert.equal(code,normalize(row.reference));
  assert.ok(bases.has(code),code);
  assert.ok(!officialBases.has(code),code);
  assert.equal(row.quality,'model-only');
  assert.match(row.source,/finition illustrative/);
  assert.match(row.pdfSha256,/^[a-f0-9]{64}$/);
  assert.ok(row.pdfPage>0);
  assert.ok(row.imageRect[0]>=0&&row.imageRect[2]<=185&&row.imageRect[1]>=78);
  assert.match(row.image,/^\/alpi-pdf-media\/[a-z\d]+\.webp$/);
  const bytes=fs.readFileSync(path.join(__dirname,'../public',row.image));
  assert.equal(bytes.subarray(8,12).toString(),'WEBP');
 }
});

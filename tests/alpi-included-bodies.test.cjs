'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const evidence=require('../public/alpi-included-bodies.json');
const info=key=>evidence.includedBodies[key]?.[0];

test('complete ALPI assemblies carry affirmative tariff evidence rather than a paid body',()=>{
  assert.equal(evidence.claim,'boîtier d’encastrement fourni');
  assert.equal(Object.keys(evidence.includedBodies).length,113);
  assert.deepEqual(info('AL98861'),{volume:1,pdfPage:83,printedPage:92,printedReference:'AL 98861'});
  assert.equal(info('AL98876').printedPage,84);
  assert.equal(info('UN18861').printedPage,192);
});
test('spout length variants use published included line, not arbitrary truncation',()=>{
  for (const k of ['NA91876/17','NA91876/23','SA73876/17','SA73876/23','SO80876/17','SO80876/23','GN99876','AL98891','LG14876']) assert.ok(info(k),k);
  assert.equal(info('NA91876/19'),undefined);
});
test('paid and facade-only references can never inherit the included status by shared feature digits',()=>{
  for(const k of ['ALE861','ALE876','INC1861','INC1876','GUME861','VREL876']) assert.equal(info(k),undefined,k);
  const local=path.join(__dirname,'../public/alpi_catalog_2025.json');
  if(fs.existsSync(local)) {
    const rows=require(local), catalogueModels=new Set(rows.flatMap(r=>[r.base,
      r.reference.match(/^(PO.+?)(?:PGS|POR|POI|POS|CR|NK|BI|NE|BR)(?:MBO|MNO|MTL)$/)?.[1],
      r.reference.match(/^(FD93L(?:163|863)D)(?:PGS|POR|POI|POS|CR|NK)NE$/)?.[1],
      r.reference.match(/^(GN99876)(?:PGS|POS|BI|NE|CR|NK)\/18$/)?.[1]]));
    for (const r of rows.filter(r=>r.internalReference)) assert.equal(info(r.base),undefined,r.reference);
    for(const k of Object.keys(evidence.includedBodies))assert.ok(catalogueModels.has(k),k);
  }
});

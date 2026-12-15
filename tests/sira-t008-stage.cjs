'use strict';
const assert=require('node:assert/strict');
const stage=require('../staging/sira-t008.json');
const {inventory}=require('../scripts/compare-public-prices.cjs');
const old=inventory().Sira;
assert.equal(stage.effectiveDate,null);
assert.equal(old.length,77);
const skus=new Set();
for(const row of old){
 const id=row.reference+(row.option?'_'+row.option.padStart(3,'0'):'');
 const group=stage.groups[id];
 assert.ok(group.price>0&&group.page>=5&&group.page<=13);
 assert.notEqual(group.price*100,row.publicPriceCents);
 for(const sku of Object.keys(group.variants)){
  assert.ok(!skus.has(sku));skus.add(sku);
 }
}
assert.equal(skus.size,5569);
assert.equal(stage.groups.VL1.price,140);
assert.equal(stage.groups.AR1_060.price,1500);
assert.ok(stage.groups.AR1_060.variants.AR1_060_C_CG_0);
assert.equal(stage.unconfirmed.length,86);
console.log('T008 contrôlé hors production, 77 tarifs, 5569 SKU contrôlés');

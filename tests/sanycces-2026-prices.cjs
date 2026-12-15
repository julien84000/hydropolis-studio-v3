'use strict';
const assert=require('node:assert/strict');
const api=require('../public/sanycces-configurator');
const {models}=require('../public/sanycces-catalogue.json');
const refs=new Map();
for(const m of models){
 const choices=new Set();
 for(const v of m.variants||[]){
  if(!/^(FAUCETS|SHOWER )/.test(v.priceSource.pdf))continue;
  assert.ok(!refs.has(v.ref),v.ref);refs.set(v.ref,m.id);
  const key=JSON.stringify(v.options);
  assert.ok(!choices.has(key),key);choices.add(key);
  const result=api.quoteBundle(models,m.id,v.ref,{shade:'RAL 9010'});
  assert.equal(result[0].price,v.price);
  assert.equal(result[0].finish.startsWith(v.finish),true);
  if(v.body){
   assert.equal(result[1].reference,v.body);
   assert.ok(api.validBundle(models,result));
  }
 }
}
assert.equal(refs.size,4152);
const quote=(ref,options)=>api.quoteBundle(models,refs.get(ref),ref,options);
assert.equal(quote('MNO555CR')[0].price,263);
assert.deepEqual(quote('MEN555R19CR').map(v=>v.price),[225,169]);
assert.deepEqual(quote('MEN006R18SSNB',{reverseHT:true}).map(v=>v.price),[251,206]);
assert.equal(quote('MP905070CR')[0].price,366);
assert.equal(quote('PL306180090PCL')[0].price,1258);
assert.equal(quote('PL306180090PCL',{cutHT:true})[0].price,1348);
assert.equal(quote('PL305100070WM')[0].price,296);
assert.equal(quote('PL305200090WM')[0].price,691);
assert.equal(quote('PL306180090CMA'),null);
assert.equal(quote('MNO555CR',{reverseHT:true}),null);
assert.equal(api.quoteBundle(models,'curve','unconfirmed'),null);
console.log('Sanycces :',refs.size,'références, compléments, refus et prix HT');

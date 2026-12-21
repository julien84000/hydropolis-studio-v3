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
  const selection={shade:'RAL 9010'};
  const requiresSlimReturn=m.id==='slim-sliding-door'&&/^MP152/.test(v.ref);
  if(requiresSlimReturn){
   const profile=v.finish.slice(0,2);
   assert.equal(api.quoteBundle(models,m.id,v.ref,selection),null,v.ref+' requires a return');
   const wrongProfile=profile==='CR'?'BM':'CR';
   assert.equal(api.quoteBundle(models,m.id,v.ref,{...selection,shower:{side:'MP150070L'+wrongProfile}}),null,v.ref+' rejects a mismatched return');
   selection.shower={side:'MP150070L'+profile};
  }
  const result=api.quoteBundle(models,m.id,v.ref,selection);
  assert.ok(result,v.ref+' must have a verified bundle');
  assert.equal(result[0].price,v.price);
  if(requiresSlimReturn){
   assert.equal(result.length,2);
   assert.equal(result[1].reference,selection.shower.side);
   assert.ok(api.validBundle(models,result),v.ref+' plus matching return');
  }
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

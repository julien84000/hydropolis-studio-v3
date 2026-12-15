'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const t=require('../public/sira_tariff_2027.json');
const {variant}=vm.runInNewContext(fs.readFileSync('public/sira-configurator.js','utf8')+'; HydroSiraConfigurator',{esc:String});
let count=0;
for(const product of [...t.products,...Object.keys(t.arctic).map(code=>({code}))]){
 const code=product.code;
 for(const color of Object.keys(t.colors)){
  for(const w of t.arctic[code]?Object.keys(t.arctic[code]):[0]){
   for(const pos of !w?['']:['AR3','AR4'].includes(code)?['0']:['C','L','R']){
    for(const n of t.skus[code+color]?[0]:code==='TU16'?[0,2,4,6]:[0,1,2,3]){
     const v=variant(t,code,color,w,pos,n);
     assert.equal(v.price,w?t.arctic[code][w]:product.price);
     count++;
    }
   }
  }
 }
}
assert.equal(count,5544);
const x=variant(t,'AR1','PW',120,'C',1);
assert.equal(x.ref,'AR1_120_C_PW_1');
assert.equal(x.price+x.supports*t.extras.SP1.price+t.skus.VL1PW[0],2070);
assert.throws(()=>variant(t,'AR1','PW',121,'C',1));
assert.throws(()=>variant(t,'TU16','PW',0,'',3));
console.log('T008 validé',count,'configurations et option bonde + supports');

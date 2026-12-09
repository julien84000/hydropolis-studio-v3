'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),vm=require('node:vm');
const assert=require('node:assert/strict'),{test}=require('node:test');
const {load}=require('../scripts/audit-brand-pricing');
const groups=load('Bette').groups;
const accessories=JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(__dirname,'../public/brand-data/bette-compatible-accessories-01.b64'),'utf8'),'base64')));
const sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/brand-configurators.js'),'utf8'),sandbox);
const helper=sandbox.window.HydroBetteConfigurator;
const bath=groups.find(g=>g.id==='bettelux-oval-couture');
const basin=groups.find(g=>g.id==='bettelux-oval-couture-vasque');
test('Couture: PDF 87/255 exact TX prices, dimensions and permitted surfaces',()=>{
 const rows=[...bath.variants,...basin.variants];
 for(const [ref,price] of [['3466-000TX',2584],['3466-440TX',2780],['3466-038TX',2959],['3466-000TX,AS',2686],['3466-440TX,PLUS',2955],['A220-000TX',861],['A220-440HLW1,TX',989],['A220-038TX',1128],['A220-000HLW1,TX,PW',934]]){
  const row=rows.find(v=>v.reference===ref);assert.equal(row?.price,price,ref);assert.equal(row.tariffSourceYear,2027);assert.equal(helper.betteOrderReference(row),ref);
 }
 assert.equal(rows.length,193);
 assert.ok(bath.variants.every(v=>v.lengthMm===1800&&v.widthMm===800));
 assert.ok(!rows.some(v=>/AS/.test(v.reference)&&!v.reference.includes('-000')));
 assert.ok(!rows.some(v=>/AS.*PLUS|PLUS.*AS/.test(v.reference)));
 assert.ok(rows.every(v=>v.requiredAccessoryCategories.includes('upholstery')&&!v.stockFrance72h));
});
test('Couture: matching upholstery is separately priced and cannot cross bath/basin',()=>{
 for(const [group,ref,cover,price,wrong] of [[bath,'3466-000TX','B804',10376,'B805-850'],[basin,'A220-000HLW1,TX','B805',5404,'B804-850']]){
  const row=group.variants.find(v=>v.reference===ref);
  const empty=helper.betteAccessoryChoices(accessories,group.id,row,{upholstery:wrong});
  assert.equal(empty.selected.upholstery,undefined);
  assert.deepEqual(Array.from(empty.available.upholstery),['850','852','853'].map(c=>cover+'-'+c));
  for(const colour of ['850','852','853']){
   const plan=helper.betteAccessoryChoices(accessories,group.id,row,{upholstery:cover+'-'+colour});
   assert.equal(plan.orderReference,ref);assert.equal(plan.surcharge,0);
   assert.equal(plan.linked.length,1);assert.equal(plan.linked[0].price,price);assert.equal(plan.upcharge,price);
  }
 }
 const plan=helper.betteAccessoryChoices(accessories,bath.id,bath.variants.find(v=>v.reference==='3466-000TX'),{});
 assert.deepEqual(Array.from(plan.available.spillover).sort(),['B601-901','B605-901','B642-000','B643-000']);
});

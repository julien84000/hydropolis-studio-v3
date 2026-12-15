'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{test}=require('node:test');
const api=require('../public/tile-freight');
const index=require('../public/tile-freight-logistics.json');
// Fictional rates only; the negotiated schedule is supplied at runtime.
const rates={weight:[22000,33000,10000,9700,8500],truck:7500,pickup:1800,crates:{'240x320':6600,'160x320':5700,'120x280':4900,'120x120':1700,'80x180':2700}};
const tile=(manufacturer,reference,format,quantity)=>({manufacturer,reference,format,quantity});
test('single departure: translate eight ordered slabs into gross weight and one crate, no double count across rooms',()=>{
 const data=api.calculate([tile('Florim','767065','120x280',13.44),tile('Florim','767065','120x280',13.44)],{index,rates,input:{pickups:1}});
 assert.equal(data.gross,479.216);
 assert.deepEqual(data.crateCounts,{'120x280':1});
 assert.deepEqual([data.base,data.crates,data.pickupCost,data.total],[220,49,18,287]);
 assert.deepEqual(data.groups.map(x=>[x.pk,x.packageFormat]),[[8,'145x292']]);
});
test('inclusive ceilings and €/tonne; do not assume full truck',()=>{
 const p=[tile('Marazzi','MQXL','9,1 × 37,5 cm',1.9112)];
 for(const [w,expected] of [[1500,220],[1500.001,330],[3000,330],[3000.01,300],[8000,800],[10000,970],[22000,1870]]){
  assert.equal(api.calculate(p,{index,rates,input:{grossKg:w,pickups:0}}).total,expected+18);
 }
 assert.equal(api.calculate(p,{index,rates,input:{grossKg:22100,pickups:0}}).total,null);
 assert.equal(api.calculate(p,{index,rates,input:{grossKg:24000,pickups:0,fullTruck:true}}).total,1818);
});
test('non-tariffed boxes, excluded manufacturers, absent weight, automatic pickup and carrier confirmation',()=>{
 const mixed=[tile('Florim','751186','120x240',2.88),tile('Alpi','AC126BR','',10)];
 const v=api.calculate(mixed,{index,rates});
 assert.deepEqual(v.unknownCrates,['Florim|751186']);assert.equal(v.gross,148.702);assert.equal(v.total,null);
 const fixed=api.calculate(mixed,{index,rates,input:{grossKg:160,pickups:1,confirmCrates:true,extraEuro:29}});
 assert.equal(fixed.total,267);assert.equal(fixed.groups.length,1);
 assert.equal(api.calculate([tile('Fioranese','UNKNOWN','60x60',4)],{index,rates,input:{pickups:0}}).estimate,null);
});


test('at least one pickup unless there is no Gazzotti shipment; number of real stops remains configurable',()=>{
 const p=[tile('Florim','775046','60x120',36)];
 const first=api.calculate(p,{index,rates});
 assert.equal(first.pickups,1);assert.equal(first.pickupCost,18);assert.equal(first.total,238);
 assert.equal(api.calculate(p,{index,rates,input:{pickups:0}}).total,238);
 assert.equal(api.calculate(p,{index,rates,input:{pickups:'  '}}).total,238);
 assert.equal(api.calculate(p,{index,rates,input:{pickups:2}}).total,256);
 assert.equal(api.calculate(p,{index,rates,input:{pickups:1.5}}).total,null);
 assert.equal(api.calculate([],{index,rates}).pickupCost,null);
});

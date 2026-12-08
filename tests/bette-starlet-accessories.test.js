'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const publicDir=path.resolve(__dirname,'../public');
const fixtures=require('../public/bette-starlet-accessories.json');
const sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(publicDir,'brand-configurators.js'),'utf8'),sandbox);
const bette=sandbox.window.HydroBetteConfigurator;
const plan=(reference,request)=>bette.betteAccessoryChoices(fixtures,'bettestarlet',{reference},request);
test('BetteStarlet: verified accessory scope and French HT pricing',()=>{
 assert.equal(Object.keys(fixtures.variants).length,12);
 assert.equal(Object.keys(fixtures.items).length,105);
 const row=plan('1450-440PLUS',{handles:'B090-901',frame:'Z13',spillover:'B640-440',mountsupport:['B57-0400','Z0008669','B57-0400']});
 assert.equal(row.orderReference,'1450-440Z13,PLUS,1GR');
 assert.equal(row.surcharge,465);
 assert.equal(row.upcharge,465+195+333+200+44);
 assert.equal(Array.from(row.linked,x=>x.reference).sort().join(','),'B090-901,B57-0400,B640-440,Z0008669');
 assert.equal(plan('1730-008',{spillover:'B641-008'}).upcharge,630);
 assert.equal(plan('1450-440AS',{}),null);
 assert.equal(bette.betteAccessoryChoices(fixtures,'bettestarletovalsilhouette',{reference:'1450-440'},{}),null);
});
test('BetteStarlet: the 1900 × 900 bath is the only one with the 1070 mm drain',()=>{
 assert.ok(fixtures.variants['1830'].categories.spillover.includes('B603-901'));
 assert.ok(fixtures.variants['1830'].categories.spillover.includes('B607-901'));
 assert.ok(!fixtures.variants['1830'].categories.spillover.includes('B602-901'));
 assert.ok(!plan('1830-000').available.spillover.some(x=>x.endsWith('-901')));
 assert.ok(!plan('1830-000').available.frame.length);
 assert.equal(plan('1450-000',{spillover:'B603-901'}).upcharge,0);
});
test('BetteStarlet: whirl includes drain and feet; only compatible accessories persist',()=>{
 const row=plan('1730-008',{whirl:'B350-000',handles:'B120-901',spillover:'B640-008',mountsupport:['B23-1500','Z0008669']});
 assert.equal(row.orderReference,'1730-0081GR,AJETP');
 assert.equal(row.available.spillover.length,0);
 assert.equal(row.upcharge,10376+195+44);
 assert.ok(!row.available.mountsupport.includes('B23-1500'));
 assert.match(bette.betteAccessoryHtml(fixtures,row),/Inclus dans le système balnéo/);
 assert.match(bette.betteAccessoryHtml(fixtures,row),/Pieds inclus/);
});

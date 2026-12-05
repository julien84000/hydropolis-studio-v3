'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {orderReference}=require('../public/vismara-2026-configurator.js');
const f2={type:'Sur mesure',range:'F2 138 … F2 147'};
const dims={widthMm:1450,profile:'21',glass:'04',side:'SX'};
test('Vismara: tarif et référence de produit sont indépendants',()=>{
 assert.equal(orderReference('F2',f2,dims),'F2.145.21.04.SX');
 assert.equal(orderReference('F2',f2,{...dims,profile:'09',glass:'12',side:'DX'}),'F2.145.09.12.DX');
 assert.equal(orderReference('F2',{type:'Standard',range:'F2 138'},{...dims,widthMm:1410}),'F2.138.21.04.SX');
 assert.equal(orderReference('HLF',{type:'Sur mesure',range:'HLF 550 ... HLF 699'},{...dims,widthMm:634}),'HLF.634.21.04.SX');
 assert.equal(orderReference('SK',{type:'Standard',range:'SK 88'},{...dims,widthMm:900,side:'REV'}),'SK.88.21.04');
});
test('Vismara: pas de référence inventée pour un cas ambigu',()=>{
 assert.equal(orderReference('F2',f2,{...dims,widthMm:1455}),'');
 assert.equal(orderReference('F2',f2,{...dims,widthMm:1350}),'');
 assert.equal(orderReference('F2',f2,{...dims,glass:'SECURPLUS_CUSTOM'}),'');
 assert.equal(orderReference('F2',f2,{...dims,side:''}),'');
 assert.equal(orderReference('VR',{type:'Standard',range:'VR'},dims),'');
});
test('Série F : poignée incluse ou optionnelle et code en référence, restrictions par finition',()=>{
 const {handleOffers}=require('../public/vismara-2026-configurator.js');
 const row={type:'Sur mesure',range:'HL 550 ... HL 699'};
 const h={...dims,widthMm:634};
 assert.deepEqual(handleOffers('HL','21'),[['P3Q',0,true],['P3T',0],['P0T',0],['M11F',36]]);
 assert.deepEqual(handleOffers('HL','23').map(o=>o[0]),['P3Q','P3T','P0T']);
 assert.equal(orderReference('HL',row,{...h,handle:'M11F'}),'HL.634.21.04.SX.M11F');
 assert.equal(orderReference('HL',row,{...h,profile:'23',handle:'M11F'}),'');
 assert.equal(orderReference('F2',f2,{...dims,handle:'M11F'}),'');
});
test('SK : plage sous 780 mm, référence SK-M et tarif du porte-serviettes',()=>{
 const {widthBands,towelRate,rigidityOffer,totals}=require('../public/vismara-2026-configurator.js');
 const row={type:'Sur mesure',range:'SK 78 … SK 97'};
 assert.deepEqual(widthBands(null,[row.type,row.range,'+20 mm'],'walkin'),[[500,970]]);
 assert.equal(orderReference('SK',row,{...dims,widthMm:520,mopa:true}),'SK-M.52.21.04.SX');
 assert.equal(orderReference('SK',row,{...dims,widthMm:490,mopa:true}),'');
 assert.equal(towelRate('PSR',60,'21'),179);
 assert.equal(towelRate('PST',80,'61'),306);
 assert.equal(towelRate('PST',60,'35'),null);
 assert.equal(totals([{price:888,orderOptions:[{amount:339},{amount:179},{amount:null}]}]),1406);
 assert.equal(rigidityOffer('SK','Sur mesure','sk-in').included,'barK100');
});

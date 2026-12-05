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

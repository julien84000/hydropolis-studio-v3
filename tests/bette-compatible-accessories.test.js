'use strict';
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const base=path.join(__dirname,'../public');
const index=JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(base,'brand-data/bette-compatible-accessories-01.b64'),'utf8').trim(),'base64')));
const sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(base,'brand-configurators.js'),'utf8'),sandbox);
const api=sandbox.window.HydroBetteConfigurator;
const plan=(group,reference,opts={},other={})=>api.betteAccessoryChoices(index,group,{reference,...other},opts);
test('Bette : choix de Snow strictement assortis et schémas sans substitution',()=>{
 const snow=plan('bettestarlet','1450-440PLUS',{spillover:'B640-000'});
 assert.equal(Array.from(snow.available.spillover).sort().join(','),'B531-901,B602-901,B606-901,B619-901,B620-901,B640-440,B641-440');
 assert.match(api.betteAccessoryHtml(index,snow),/Chromé · 901/);
 assert.equal(snow.selected.spillover,undefined);
 const html=api.betteAccessoryHtml(index,snow);
 assert.match(html,/bette-drains\/B640\.jpg/);assert.match(html,/bette-drains\/B641\.jpg/);
 assert.doesNotMatch(html,/B640-000/);
 const item=plan('bettestarlet','1450-440PLUS',{spillover:'B640-440'});
 assert.equal(item.linked[0].reference,'B640-440');
 assert.equal(item.orderReference,'1450-440PLUS');
 assert.equal(api.betteDrainPhoto('B640-440'),'/bette-drains/B640.jpg');
 assert.equal(api.betteDrainPhoto('B000-440'),'');
});
test('Bette : données par article au-delà de Starlet et respect des codes standards',()=>{
 assert(Object.keys(index.groups).length>=80);
 const p=plan('betteultra','5930-000AS,T1');
 assert(p.available.spillover.includes('B568-000AX'));
 assert(!p.available.spillover.includes('B568-000AY'));
 assert(!p.available.spillover.includes('B568-000'));
 assert.equal(p.orderReference,'5930-000AS,T1');
 const q=plan('betteultra','5930-000AE,T1');
 assert(q.available.spillover.includes('B568-000AY'));
 assert(!q.available.spillover.includes('B568-000AX'));
 assert.equal(plan('betteultra','5930-000T1').orderReference,'5930-000T1');
 assert(plan('bettebalance-vasque-ronde','A249-000'));
 assert.equal(plan('betteair','5930-000AS,T1'),null);
 assert.equal(plan('betteultra','5930-000AS,T1',{}, {lengthMm:100,widthMm:100}),null);
});

test('Bette : Plus 5 et Fontaine exacts; blanc et Snow ne sont pas interchangeables',()=>{
 const white=plan('bettestarlet','1450-000');
 assert.equal(Array.from(white.available.spillover).sort().join(','),'B531-901,B602-000,B602-901,B606-000,B606-901,B619-901,B620-901,B640-000,B641-000');
 assert.equal(plan('bettestarlet','1450-000',{spillover:'B531-901'}).linked[0].price,791);
 assert.equal(plan('bettestarlet','1450-000',{spillover:'B619-901'}).linked[0].price,293);
 assert.equal(plan('bettestarlet','1450-000',{spillover:'B620-901'}).linked[0].price,581);
 assert.match(api.betteAccessoryHtml(index,white),/remplissage par le fond/);
 assert.equal(plan('bettestarlet','1450-440',{spillover:'B602-000'}).selected.spillover,undefined);
 assert(plan('bettestarlet','1830-000').available.spillover.includes('B603-000'));
 assert(!plan('bettestarlet','1830-000').available.spillover.includes('B602-000'));
});

test('Bette variants beyond Starlet show the exact mechanism, price and finish',()=>{
 const silhouette=plan('bettestarlet-oval-silhouette','2680-440CFXXK');
 assert.equal(Array.from(silhouette.available.spillover).sort().join(','),'B533-901,B601-901,B605-901,B625-901,B626-901,B642-440,B643-440');
 assert.match(api.betteAccessoryHtml(index,silhouette),/7 options compatibles/);
 assert.equal(plan('bettestarlet-oval-silhouette','2680-440CFXXK',{spillover:'B531-901'}).selected.spillover,undefined);
 const art=plan('betteart','3480-440',{spillover:'B615-901'});
 assert(art.available.spillover.includes('B614-901'));
 assert.equal(art.linked[0].price,1075);
 const standard=plan('bettearco','6035-401');
 assert(!standard.available.spillover.includes('B643-440'));
});

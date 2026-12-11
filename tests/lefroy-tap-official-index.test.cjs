'use strict';
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const official=require('../public/lefroy-tap-official-index.json'),catalogue=require('../public/catalog_lefroy_brooks.json');
const window={};
vm.runInNewContext(fs.readFileSync(require.resolve('../public/manufacturer-guide.js'),'utf8'),{window});
const api=window.HydroManufacturerGuide, media={collections:{},lefroyTaps:official};
const code=t=>String(t).toUpperCase().replace(/[^A-Z0-9]/g,'');
test('UK & Europe catalogue covers eight faucet ranges and all three Classic shower branches',()=>{
 const rows=Object.values(official.models);
 assert.ok(Object.keys(official.listingPages).length>=40);
 for(const collection of ['Classic','La Chapelle','Ten Ten','Mackintosh','Janey Mac','Fifth','Belle Aire','XO']){
  assert.ok(rows.some(x=>x.collection===collection&&x.image),collection);
 }
 assert.equal(rows.filter(x=>x.sources.includes('classic-bath-shower-mixers')).length,56);
 assert.equal(rows.filter(x=>x.sources.includes('classic-riser-showers')).length,24);
 assert.ok(rows.some(x=>x.collection==='Classic'&&x.subcategory==='Kits de douche'));
 assert.equal(official.models.WMGD8822.subcategory,'Mélangeurs bain-douche muraux');
 assert.equal(official.models.DMGD8822.subcategory,'Mélangeurs bain-douche sur plage');
 assert.ok(official.models.XO5500.productUrl.endsWith('/xo-5500'));
 assert.ok(official.models.XO5502.productUrl.endsWith('/xo-5502'));
});
test('price source stays local and official-only fixtures cannot become priced lines',()=>{
 const snapshot=JSON.stringify(catalogue);
 const rows=api.lefroyGuideRows(catalogue,media);
 assert.equal(JSON.stringify(catalogue),snapshot);
 const pricedCatalogue=new Map(catalogue.map(x=>[x.reference,x]));
 for(const prior of catalogue)assert.ok(rows.some(x=>x.reference===prior.reference&&x.price===prior.price),prior.reference);
 for(const item of rows){
  if(item.officialOnly){assert.equal(item.price,undefined);assert.equal(item.totalPrice,undefined);}
  else assert.equal(item.price,pricedCatalogue.get(item.reference).price,item.reference);
 }
 const w=rows.find(p=>p.base==='WTEBL1144'&&p.category==='Douche');
 assert.ok(w&&w.officialOnly);assert.ok(!w.technicalSheetUrl);
 const l=rows.find(p=>p.reference==='LS1701CP'&&p.category==='Douche');
 assert.equal(l.price,3146);
 assert.ok(rows.some(p=>p.reference==='LS1701CP'&&p.category==='Bain'));
 assert.match(l.technicalSheetUrl,/LS-1701_Technical_Specification_Sheet/);
 assert.equal(api.findModelVisual('Lefroy Brooks',l,l.base,media).match,'exact');
});
test('finish images and dimensional-sheet URLs carry the full reference when attached as exact',()=>{
 for(const r of Object.values(official.models)){
  assert.match(r.productUrl,/^https:\/\/uk\.lefroybrooks\.com\//);
  for(const [finish,url] of Object.entries(r.finishes)){
   assert.match(url,/^https:\/\/images\.squarespace-cdn\.com\/content\/v1\//);
   const name=code(decodeURIComponent(new URL(url).pathname.split('/').pop()).replace(/^Lefroy[-_ ]Brooks[-_ ]*/i,'').replace(/\.[^.]+$/,''));
   assert.ok(name.startsWith(r.base+finish),r.base+' '+name);
  }
  for(const url of Object.values(r.documents).filter(Boolean))assert.match(url,/^https:\/\/uk\.lefroybrooks\.com\/s\/[^?#]+\.pdf$/i);
  if(r.documents.technical)assert.ok(code(decodeURIComponent(r.documents.technical.split('/').pop())).includes(r.base),r.base);
 }
});

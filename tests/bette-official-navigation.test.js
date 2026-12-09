'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),{test}=require('node:test');
const nav=require('../public/bette-official-navigation');
const {load}=require('../scripts/audit-brand-pricing');
const groups=load('Bette').groups;
const dir=path.resolve(__dirname,'../public');
const sandbox={window:{HydroBetteOfficialNavigation:nav}};
vm.runInNewContext(fs.readFileSync(path.join(dir,'brand-configurators.js'),'utf8'),sandbox);
const catalogs=sandbox.window.HydroBrandCatalogs;
const rows=slug=>catalogs.betteListedModels(nav.facets[slug],groups);
test('Bette France freestanding list has exactly the eight official models, including tariff-linked Couture',()=>{
 const list=rows('baignoires-ilot');
 assert.equal(list.length,8);
 assert.deepEqual(Array.from(list,m=>m.name),['BetteArt','BetteLoft Ornament','BetteLux Oval Couture','BetteLux Oval Silhouette',
  'BetteLux Shape','BettePond Silhouette','BetteStarlet Oval Silhouette','BetteSuno Oval']);
 assert.deepEqual(Array.from(list.filter(m=>!m.groups.length),m=>m.name),[]);
 assert.equal(list.find(m=>m.id==='11878').groups[0].id,'bettelux-oval-couture');
 assert.ok(!list.some(m=>m.name==='BetteStarlet'||m.name==='BetteStarlet I Silhouette'));
 assert.match(nav.facets['baignoires-ilot'].image,/Freistehende-Badewanne/);
});
test('Every advertised facet has exact French evidence or an explicit no-list state',()=>{
 for(const category of catalogs.betteTree){
  assert.match(nav.categories[category.id].url,/^https:\/\/www\.my-bette\.com\/fr\/produits\//);
  for(const section of category.sections)for(const [,slug] of section.items){
   assert.ok(nav.facets[slug],slug);
   assert.match(nav.facets[slug].url,/^https:\/\/www\.my-bette\.com\/fr\/produits\//);
  }
 }
 assert.equal(nav.facets['baignoires-avec-tablier'].listVerified,true);
 assert.equal(rows('baignoires-avec-tablier').length,0);
 assert.equal(rows('baignoires-baln%C3%A9o').length,0);
 assert.equal(rows('not-a-facet').length,0);
 assert.equal(rows('receveurs-de-douche-en-quart-de-rond').length,3);
 assert.equal(rows('vasques-sous-plan').length,6);
});
test('Ordered site size ranges stay distinct even where they share one tariff family',()=>{
 const ranges=rows('receveurs-de-douche-rectangulaires').filter(m=>m.name.startsWith('BetteUltra ')&&m.name.endsWith(' mm'));
 assert.equal(ranges.length,4);
 assert.ok(ranges.every(m=>m.groups.length===1&&m.groups[0].id==='betteultra'));
 const small=ranges.find(x=>x.name==='BetteUltra 700-900 mm'),large=ranges.find(x=>x.name==='BetteUltra 1600-2000 mm');
 assert.ok(small.articlesByGroup.betteultra.includes('5930'));
 assert.ok(!large.articlesByGroup.betteultra.includes('5930'));
 assert.ok(!small.articlesByGroup.betteultra.some(ref=>large.articlesByGroup.betteultra.includes(ref)));
 const bath=rows('baignoires-ilot').find(m=>m.name==='BetteLux Shape');
 const basin=rows('vasques-en-ilot').find(m=>m.name==='BetteLux Shape');
 assert.notEqual(bath.id,basin.id);
 assert.notEqual(bath.groups[0].id,basin.groups[0].id);
});


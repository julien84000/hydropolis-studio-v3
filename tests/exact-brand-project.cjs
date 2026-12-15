'use strict';
// Exercise the shared card callbacks and project checks without a storage adapter.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const app=fs.readFileSync('public/app.js','utf8');
const section=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const selected=[],cards=[];
const context={
 document:{createElement:()=>({dataset:{},button:{},querySelector(s){return s==='.add'&&this.innerHTML.includes('primary add')?this.button:null}})},
 cloud:{token:'test',currentProjectId:'test'},roomById:()=>({id:'room'}),
 esc:String,euro:String,toast:msg=>{if(!msg.includes('ajouté'))throw Error(msg)},
 window:{HydroIrsap:require('../public/irsap-configurator')},
 URLSearchParams,createSelectedProductRecord:p=>({...p}),commitSelectedRecords:rows=>{selected.push(...rows);return rows}
};
vm.runInNewContext(section('async function addIrsapToProject','async function openIrsapCatalogue')+
 section('function addCieloToProject','function addSanyccesToProject')+
 section('function appendManufacturerCards','let exactSearchTimer'),context);
const render=(maker,rows)=>context.appendManufacturerCards({append:card=>cards.push(card)},maker,rows,{id:'room'},'test','test');
(async()=>{
 const original=global.fetch;
 try{
  global.fetch=async p=>new Response(fs.readFileSync('public'+p));
  const cielo=require('../public/cielo-configurator');
  const search=q=>cielo.browseCatalogue({q,exact:'1'});
  render('Ceramica Cielo',(await search('SHCOLAT40 LN')).rows);
  await cards.pop().button.onclick();
  assert.equal(selected[0].price,725);
  assert.match(selected[0].technicalSheetUrl,/SHCOLAT40.pdf/);
  render('Ceramica Cielo',(await search('ELLATSF')).rows);
  if(cards.length===1){
   assert.match(cards[0].innerHTML,/646 HT/);
   assert.ok(cards[0].button.onclick);
   cards.pop();
  }else assert.equal(cards.length,2);
  render('Ceramica Cielo',[{reference:'QA-UNPRICED',pricingStatus:'needs-review'}]);
  assert.ok(cards.every(c=>!c.button.onclick&&c.innerHTML.includes('À confirmer')));
  const row={reference:'QA011',status:'price-verified',saleHT:10,ecoHT:.2,powerW:500,powerBasis:'DT50'};
  context.apiFetch=async()=>row;
  render('IRSAP',[row]);
  const card=cards.pop();assert.match(card.innerHTML,/ΔT 50 °C/);
  await card.button.onclick();
  assert.equal(selected[1].price,10);assert.equal(selected[1].irsapEcoHT,.2);
  context.cloud.currentProjectId='other';
  await assert.rejects(card.button.onclick(),/projet/);
  assert.equal(selected.length,2);
  console.log('Cartes, ajout isolé, fiche, éco, prix ambigu et changement de projet OK');
 }finally{global.fetch=original}
})().catch(err=>{console.error(err);process.exitCode=1});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8');
const vismara=require('../public/vismara-2026-configurator');
const tariff=require('../public/vismara_tariff_2027.json');
test('Vismara configuration retains implantation and technical drawings but no price page',()=>{
 const price=new Set(tariff.pages.map(m=>m.pdfPage));
 for(const recipe of tariff.recipes){
  const docs=vismara.configurationDocuments(tariff,recipe.codes,recipe.pdfPage);
  assert(docs.length>0,recipe.id);
  assert(docs.some(d=>d.page===recipe.pdfPage),recipe.id);
  assert.equal(new Set(docs.map(x=>x.page)).size,docs.length);
  for(const d of docs){
   assert(!price.has(d.page),recipe.id);
   assert(d.url.endsWith('#page='+d.page));
   assert(fs.readFileSync(path.join(__dirname,'../public',d.preview)).subarray(0,2).equals(Buffer.from([0xff,0xd8])));
  }
 }
});
test('failed technical preview is not counted as ready after fallback is shown',async()=>{
 const img=Object.assign(new EventTarget(),{complete:true,naturalWidth:0,hidden:true,dataset:{technicalDocument:'Fiche produit · 7200'}});
 const ctx=vm.createContext({document:{querySelectorAll:()=>[img]},setTimeout,clearTimeout});
 vm.runInContext(source.slice(source.indexOf('async function waitForDocumentImages('),source.indexOf('async function refreshVismaraConfigurationDocuments(')),ctx);
 const r=await ctx.waitForDocumentImages();
 assert.equal(r.failed.length,1);
});

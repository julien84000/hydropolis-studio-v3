'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const source=fs.readFileSync(path.resolve(__dirname,'../public/app.js'),'utf8');
const read=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)+1));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const p=await browser.newPage();p.setDefaultTimeout(5000);
  await p.setContent('<div id="brandRail"></div><select id="manufacturerFilter"><option value="">Tous</option></select><input id="searchInput"><select id="collectionFilter"></select><select id="categoryFilter"></select><select id="typeFilter"></select><select id="finishFilter"></select><div id="manufacturerList"></div><div id="manufacturerCount"></div>');
  await p.evaluate(({values,rail,sidebar})=>{
   const CATALOG=[{manufacturer:'Samo',reference:'ABC'}];
   const $=s=>document.querySelector(s), $$=(s,p=document)=>[...p.querySelectorAll(s)],esc=x=>x;
   const updateDependentFilters=()=>{},syncBrandRail=()=>{},renderCatalog=()=>{window.selectedMaker=$('#manufacturerFilter').value};
   new Function('CATALOG','$','$$','esc','updateDependentFilters','syncBrandRail','renderCatalog','const cloud={token:""},irsapCatalogueAvailability={ready:false};const leaveCatalogGuided=()=>{window.guidedClosed=true;};'+values+rail+sidebar+
     "for(const maker of valuesFor('manufacturer')) document.querySelector('#manufacturerFilter').append(new Option(maker,maker)); renderBrandRail();updateCatalogSidebar();")(CATALOG,$,$$,esc,updateDependentFilters,syncBrandRail,renderCatalog);
  },{values:read('function valuesFor(','function catalogueFieldMatches('),rail:read('function renderBrandRail(','function syncBrandRail('),sidebar:read('function updateCatalogSidebar(','function initFilters(')});
  assert.match(await p.locator('#manufacturerList').innerText(),/Sanycces/);
  const c=p.locator('[data-maker="Sanycces"]');await c.click();
  assert.equal(await p.locator('#manufacturerFilter').inputValue(),'Sanycces');
  assert.equal(await p.evaluate(()=>window.selectedMaker),'Sanycces');
  assert.equal(await p.evaluate(()=>window.guidedClosed),true);
  assert.match(await c.innerText(),/Catalogue/);
  console.log('Sanycces Chromium : marque visible même sans référence indexée, clic sélectionne le bon fabricant.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

'use strict';
// Isolated component test. No production service, storage or account.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),assert=require('node:assert/strict');
const app=fs.readFileSync('public/app.js','utf8');
const section=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  page.setDefaultTimeout(5000);
  await page.route('**/*',route=>{
   const p=new URL(route.request().url()).pathname;
   if(p==='/')return route.fulfill({contentType:'text/html',body:'<div id="results"></div>'});
   if(/^\/cielo-[\w-]+\.json(\.gz)?$/.test(p))return route.fulfill({path:'public'+p});
   return route.abort();
  });
  await page.goto('http://localhost/');
  for(const name of ['irsap','cielo'])await page.addScriptTag({path:'public/'+name+'-configurator.js'});
  await page.addScriptTag({content:`
   const cloud={token:'qa',currentProjectId:'test'},project=[],roomById=()=>({id:'test'}),normalizedRoomId=()=>'',esc=String,euro=String;
   const $=s=>document.querySelector(s),fillSelect=()=>{},toast=()=>{},createSelectedProductRecord=p=>({...p}),commitSelectedRecords=rows=>{project.push(...rows);return rows};
   const row={reference:'QA011',status:'price-verified',saleHT:10,ecoHT:0.2,powerW:500,powerBasis:'DT50'};
   const apiFetch=async url=>url.includes('/quote?')?row:{total:1,page:0,limit:32,rows:url.includes('QA011')?[row]:[]};
   ${section('async function addIrsapToProject','async function openIrsapCatalogue')}
   ${section('function addCieloToProject','function addSanyccesToProject')}
   ${section('const manufacturerGridState=','function renderCatalog()')}
  `});
  for(const [maker,q,price] of [['IRSAP','QA011',10],['Ceramica Cielo','SHCOLAT40 LN',725]]){
   for(const scoped of [true,false]){
    await page.evaluate(({maker,q,scoped})=>{
     const root=document.querySelector('#results');root.replaceChildren();
     if(scoped)manufacturerGridPage(maker,q,root,null);
     else searchExactManufacturers(root,null,q,{},0);
    },{maker,q,scoped});
    const card=page.locator('article').filter({hasText:q});
    await card.locator('.add').click();
    const item=await page.evaluate(()=>project.at(-1));
    assert.equal(item.reference,q);assert.equal(item.price,price);
    if(maker==='IRSAP')assert.equal(item.irsapEcoHT,.2);
    else assert.match(item.technicalSheetUrl,/SHCOLAT40.pdf/);
   }
  }
  await page.evaluate(()=>manufacturerGridPage('Ceramica Cielo','ELLATSF',document.querySelector('#results'),null));
  await page.locator('article').first().waitFor();
  const exact=page.locator('article[data-reference="ELLATSF"]');
  if(await exact.count()===1){
   assert.match(await exact.innerText(),/646 HT/);
   assert.equal(await exact.locator('.add').count(),1);
  }else assert.equal(await exact.locator('.add').count(),0);
  console.log(width,'OK');
  await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

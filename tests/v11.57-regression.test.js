'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const zlib=require('zlib');
const {ManufacturerAssetResolver}=require('../official-assets-server');
const siraModels=require('../public/sira_models.json').models;

const appSource=fs.readFileSync(path.join(__dirname,'..','public','app.js'),'utf8');
const indexSource=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
const serverSource=fs.readFileSync(path.join(__dirname,'..','server.js'),'utf8');
const gessiCatalog=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'..','public','catalog_gessi.json.gz'))));

test('Sira uses an official generic model image when the live product page is unavailable',async t=>{
  const resolver=new ManufacturerAssetResolver({
    request:async()=>{const error=new Error('simulated upstream failure');error.response={status:502};throw error;},
    assertPublic:async()=>{}
  });
  t.after(()=>resolver.close());

  const model=siraModels.find(x=>x?.code&&x?.productUrl&&x?.image);
  assert.ok(model,'a Sira model with an official fallback image is required');

  const result=await resolver.sira({modelCode:model.code,color:'OB'});
  assert.equal(result.finishMatch,'generic');
  assert.equal(result.finishCode,'OB');
  assert.match(result.image,/^https:\/\/(?:www\.)?siraconcrete\.com\//i);
  assert.match(result.note,/pigment non garanti/i);
  assert.equal(result.images[0],result.image);
});

test('article dossier visibility is independent from quote inclusion',()=>{
  assert.match(appSource,/!p\.hideFromDossier/,'client dossier selection must honor hideFromDossier');
  assert.match(appSource,/class="dossier-visibility-check"/,'each project article needs a dossier visibility control');
  assert.match(appSource,/p\.hideFromDossier=!ch\.checked/,'the dossier visibility control must persist the item flag');

  const quoteStart=appSource.indexOf('function quoteRows(');
  assert.ok(quoteStart>=0,'quoteRows() must exist');
  const quoteEnd=appSource.indexOf('\nfunction ',quoteStart+20);
  const quoteSource=appSource.slice(quoteStart,quoteEnd>quoteStart?quoteEnd:quoteStart+12000);
  assert.match(quoteSource,/!isRealSelectedProduct\(p\)/,'quoteRows() must keep every real selected product regardless of dossier visibility');
  assert.doesNotMatch(quoteSource,/hideFromDossier/,'quoteRows() must never filter on dossier visibility');
});

test('PDF export waits for decodable visible images and aborts on unresolved failures',()=>{
  assert.match(appSource,/img\.naturalWidth>0/,'image readiness must require decoded image dimensions');
  assert.match(appSource,/const preload=await waitForDocumentImages\(6000\)/,'PDF export must inspect image preload status');
  assert.match(appSource,/preload\.failed\.length/,'PDF export must reject unresolved visible images');
  assert.match(appSource,/printStarted/,'PDF cleanup must distinguish pre-print failures from a started print flow');
});

test('Hotbath preserves the exact official manufacturer asset path',()=>{
  const start=serverSource.indexOf('function normalizeHotbathAssetUrl(');
  assert.ok(start>=0,'Hotbath asset normalizer must exist');
  const end=serverSource.indexOf('\nfunction ',start+20);
  const source=serverSource.slice(start,end>start?end:start+1400);
  assert.doesNotMatch(source,/pathname\s*=.*replace/,'Hotbath official asset paths must not collapse manufacturer double slashes');
  assert.match(source,/return u\.href/,'Hotbath normalizer must return the official absolute URL');
});

test('quote is structured by room then bathroom space without changing article inclusion',()=>{
  assert.match(appSource,/const QUOTE_SPACE_ORDER=\{LAVABO:0,DOUCHE:1,BAIN:2,WC:3,AUTRES:4\}/);
  assert.match(appSource,/quote-room-row/,'printed quote must render room headings');
  assert.match(appSource,/quote-space-row/,'printed quote must render functional-space headings');
  assert.match(appSource,/qe-room-group/,'quote editor must render room headings');
  assert.match(appSource,/qe-space-group/,'quote editor must render functional-space headings');
  const quoteStart=appSource.indexOf('function quoteRows(');
  const quoteEnd=appSource.indexOf('function quotePages(',quoteStart);
  const quoteSource=appSource.slice(quoteStart,quoteEnd);
  assert.doesNotMatch(quoteSource,/roomRows\.sort/,'quote rows must preserve the project article order');
  assert.match(quoteSource,/spaceLabel:room\.subtitle/,'quote headings must use the explicit project sub-space');
  assert.doesNotMatch(quoteSource,/hideFromDossier/,'dossier visibility must never remove an article from the quote');
});

test('Gessi functional hierarchy preserves the 16,211 tariff variants',()=>{
  assert.equal(gessiCatalog.length,16211);
  assert.ok(gessiCatalog.every(p=>p.reference&&p.finish&&p.productType),'every Gessi tariff variant must retain a reference/finish and expose a type');
  const anelloLavabo=gessiCatalog.filter(p=>p.collection==='Anello'&&p.category==='Lavabo');
  assert.ok(anelloLavabo.length>0,'Anello must expose its lavabo family');
  const anello63361=gessiCatalog.filter(p=>String(p.base||'')==='63361');
  assert.ok(anello63361.length>0&&anello63361.every(p=>p.category==='Lavabo'),'Anello 63361 must be classified as Lavabo');
  assert.match(indexSource,/id="typeFilter"/,'catalog UI must expose the Type level');
  assert.match(appSource,/productType:\$\("#typeFilter"\)/,'renderCatalog must filter on productType');
  assert.match(appSource,/filterValues\("productType"/,'dependent filters must derive types from the selected collection/category');
});


test('Excel export remains defined and uses the structured quote rows',()=>{
  assert.match(appSource,/function exportExcel\(\)\{/,'Excel export function must exist');
  assert.match(appSource,/const rows=quoteRows\(\)\.map/,'Excel export must derive from the same quote rows');
  assert.match(appSource,/"Marge brute ligne HT"/,'Excel costing columns must be preserved');
  assert.match(appSource,/function downloadBlob\(/,'Excel download helper must exist');
});


test('Core dashboard/catalogue helpers remain present after V11.57 refactor',()=>{
  for(const name of ['renderBrandRail', 'syncBrandRail', 'renderV11Overview', 'updateNetworkStatus', 'availabilityInfo', 'productFromCompareKey', 'productFromCatalogSources', 'dashboardProductImage', 'findDashboardProduct', 'renderDashboardEcosystem', 'favoriteProductRows', 'renderFavoritesView', 'renderCompareView', 'openDashboardSearch', 'renderCompareDock', 'toggleCompare', 'openCompareModal', 'similarityWords', 'smartAlternativesFor', 'showSuggestionsForKey', 'currentSearchSignature', 'scheduleServerSearch', 'requestServerSearch', 'registerOfflineSupport', 'updateCatalogSidebar']){
    assert.match(appSource,new RegExp('function\\s+'+name+'\\s*\\('),name+' must remain defined');
  }
});

test('Sira retains the selected pigment and official URL after preview failure',async()=>{
  const vm=require('node:vm');
  const tariff=require('../public/sira_tariff_2027.json');
  const product=tariff.products.find(p=>p.collection==='Bench Collection');
  const controls=new Map();
  const element=key=>{
    if(!controls.has(key))controls.set(key,{value:'',checked:false,disabled:false,innerHTML:'',textContent:'',addEventListener(type,fn){this[type]=fn;}});
    return controls.get(key);
  };
  element('.sira-product').value=product.code;
  element('.sira-color').value='OB';
  element('.sira-holes').value='0';
  const overlay={isConnected:true,querySelector:element,querySelectorAll:s=>s==='select,input'?['.sira-product','.sira-color','.sira-holes'].map(element):[],remove(){this.isConnected=false;}};
  let resolvePhoto,records;
  const photo=new Promise(resolve=>{resolvePhoto=resolve;});
  const url='https://siraconcrete.com/wp-content/uploads/2024/09/23-OASIS-OB-1200x1499.jpg';
  const context=vm.createContext({cloud:{currentProjectId:'test'},roomById:id=>id==='room',URLSearchParams,AbortSignal,document:{createElement:()=>overlay,body:{appendChild(){}}},esc:String,euro:String,
    fetch:async url=>({ok:true,json:()=>url.includes('sira_tariff')?tariff:url.includes('sira_models')?{models:siraModels}:photo}),
    HydroOfficialMedia:{VERSION:1,allowed:()=>true},createSelectedProductRecord:p=>({...p}),commitSelectedRecords:r=>{records=r;}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/sira-configurator.js'),'utf8')+'\nglobalThis.configurator=HydroSiraConfigurator;',context);
  await context.configurator.open({manufacturer:'Sira Concrete',collection:product.collection},'room');
  assert.equal(element('.sira-add').disabled,true,'cannot add before the selected image lookup completes');
  element('.sira-add').onclick();assert.equal(records,undefined);
  resolvePhoto({image:url,images:[url],finishMatch:'exact'});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(element('.sira-add').disabled,false);
  element('.sira-preview img').onerror();
  element('.sira-add').onclick();
  assert.equal(records[0].finishCode,'OB');
  assert.equal(records[0].siraConfiguration.color,'OB');
  assert.equal(records[0].remoteImageUrl,url);
  assert.equal(records[0].pdfImage,url);
});

test('adding a configured Sira item keeps its selected photo without a second lookup',()=>{
  const vm=require('node:vm'),queued=[];
  const source=appSource.slice(appSource.indexOf('function commitSelectedRecords('),appSource.indexOf('\nfunction openRecorBathConfigurator('));
  const context=vm.createContext({state:{selected:[]},reconcileProjectRoughIns(){},saveState(){},renderSelection(){},renderRooms(){},renderMarginDashboard(){},showView(){},enqueueSelectedImageSearch:p=>queued.push(p)});
  vm.runInContext(source,context);
  const configured={id:'sira',manufacturer:'Sira Concrete',siraConfiguration:{color:'OB'},image:'https://siraconcrete.com/OB.jpg'};
  const missing={id:'missing',manufacturer:'Sira Concrete',siraConfiguration:{color:'OB'},image:''};
  context.commitSelectedRecords([configured,missing]);
  assert.deepEqual(queued,[missing]);
  assert.equal(context.state.selected[0].image,configured.image);
});

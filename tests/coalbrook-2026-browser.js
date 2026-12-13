'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10043,base='http://127.0.0.1:'+port;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-coalbrook-'));
 const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:data,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
 let logs='',browser;
 server.stderr.on('data',b=>logs+=String(b));
 server.stdout.on('data',b=>logs+=String(b));
 try{
  let ready=false;
  for(let i=0;i<100;i++){try{const r=await fetch(base+'/api/auth/status');if(r.ok){ready=true;break}}catch(_){}await wait(100)}
  assert.ok(ready,'Test server did not start: '+logs.slice(-1200));
  const setup=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Coalbrook Test',username:'coalbrook-test',password:'coalbrook-test-password'})});
  const auth=await setup.json();assert.ok(auth.token,'Auth: '+JSON.stringify(auth));
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage({viewport:{width:1440,height:950},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  const officialFile=JSON.parse(fs.readFileSync(path.join(cwd,'public/coalbrook-catalogue-images.json'),'utf8'));
  // Preserve one fixture with no website photo, so the PDF alternative
  // is tested even when the real supplier CDN responds quickly in CI.
  const testIndex={...officialFile,images:Object.fromEntries(Object.entries(officialFile.images).filter(([k])=>!/^BA3051/.test(k)))};
  await page.route(/coalbrook-catalogue-images[.]json(?:[?].*)?$/,route=>route.fulfill({json:testIndex}));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.HydroCoalbrookConfigurator&&!!window.HydroCoalbrook2026,{timeout:60000});
  const rows=JSON.parse(fs.readFileSync(path.join(cwd,'public/catalog_coalbrook.json'),'utf8'));
  for(const reference of ['DO1000CP','DO1007CP']){
   await page.evaluate(({rows,reference})=>{
    window.__coalbrookAdded=null;
    window.HydroCoalbrookConfigurator.open(rows,'test-room',(main,rough,room)=>{
     window.__coalbrookAdded={main:main.reference,rough:rough?.reference||null,room,mainHT:Number(main.price),roughHT:rough?Number(rough.price):0};
    },{reference});
   },{rows,reference});
   await page.locator('#coalbrookConfig').waitFor();
   assert.equal(await page.locator('.coalbrook-reference').innerText(),reference);
   assert.match(await page.locator('.coalbrook-amount').innerText(),/HT/);
   assert.equal(await page.locator('#coalbrookConfig select[aria-label="05 · Finition"]').inputValue(),reference);
   if(reference==='DO1007CP'){
    await page.locator('.coalbrook-rough').waitFor();
    assert.match(await page.locator('.coalbrook-rough').innerText(),/CO1201/);
    assert.match(await page.locator('.coalbrook-amount').innerText(),/355,22/);
   }
   await page.locator('.coalbrook-add').click();
   const added=await page.evaluate(()=>window.__coalbrookAdded);
   assert.equal(added.main,reference);
   assert.equal(added.room,'test-room');
   if(reference==='DO1007CP'){
    assert.equal(added.rough,'CO1201');
    assert.equal(Number((added.mainHT+added.roughHT).toFixed(2)),355.22);
   }else assert.equal(added.rough,null);
   assert.equal(await page.locator('#coalbrookConfig').count(),0);
  }
  // Official finish-specific images must not be presented as generic substitutions.
  const withPhoto=rows.find(p=>p.image&&p.imageFinishMatch==='exact'&&p.technicalSheetUrl);
  assert.ok(withPhoto,'Missing verified Coalbrook SKU with photo and PDF');
  // Keep the exact-source assertion, but don't depend on reseller CDN timing.
  const officialImageUrl=new URL(withPhoto.image,base).href;
  const fixtureSvg='<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><rect width="12" height="12" fill="green"/></svg>';
  const isOfficialImage=url=>url.href===officialImageUrl;
  await page.route(isOfficialImage,route=>route.fulfill({contentType:'image/svg+xml',body:fixtureSvg}));
  await page.evaluate(({rows,reference})=>{
   window.HydroCoalbrookConfigurator.open(rows,'test-room',()=>{},{reference});
  },{rows,reference:withPhoto.reference});
  assert.equal(await page.locator('.coalbrook-reference').innerText(),withPhoto.reference);
  await page.waitForFunction(()=>document.querySelector('.coalbrook-product-media img')?.naturalWidth>0&&
   /finition exacte/.test(document.querySelector('.coalbrook-media-source')?.textContent||''));
  const src=await page.locator('.coalbrook-product-media img').getAttribute('src');
  assert.equal(src,withPhoto.image,'Exact SKU must use its verified photo');
  assert.match(await page.locator('.coalbrook-media-source').innerText(),/finition/);
  const doc=page.locator('a.coalbrook-doc-link').first();
  assert.equal(await doc.getAttribute('href'),withPhoto.technicalSheetUrl);
  await page.unroute(isOfficialImage);
  // Real application path: selection must become TWO linked quote records.
  await page.waitForFunction(()=>typeof catalogIndex!=='undefined'&&
    catalogIndex.maker('Coalbrook').some(p=>p.reference==='DO1007CP')&&
    !!state.rooms?.[0]?.id,{timeout:60000});
  await page.evaluate(()=>{
    document.querySelector('#manufacturerFilter').value='Coalbrook';
    document.querySelector('#manufacturerFilter').dispatchEvent(new Event('change'));
    document.querySelector('#coalbrookLaunch').click();
  });
  await page.locator('#coalbrookConfig').waitFor();
  await page.locator('select[aria-label="01 · Catégorie"]').selectOption('Robinetterie');
  await page.locator('select[aria-label="02 · Collection"]').selectOption('Domo');
  await page.locator('select[aria-label="03 · Sous-catégorie"]').selectOption('Lavabo');
  await page.locator('select[aria-label="04 · Article"]').selectOption('DO1007');
  await page.locator('select[aria-label="05 · Finition"]').selectOption('DO1007CP');
  const countBefore=await page.evaluate(()=>state.selected.length);
  assert.match(await page.locator('.coalbrook-tap-total').innerText(),/355,22/);
  const chromePhoto=rows.find(p=>p.reference==='DO1007CP').image;
  const brassPhoto=rows.find(p=>p.reference==='DO1007BB').image;
  const finishRoute=url=>[chromePhoto,brassPhoto].includes(url.href);
  await page.route(finishRoute,route=>route.fulfill({contentType:'image/svg+xml',body:fixtureSvg}));
  await page.setViewportSize({width:390,height:844});
  await page.locator('select[aria-label="05 · Finition"]').selectOption('DO1007BB');
  assert.match(await page.locator('.coalbrook-selected-finish').innerText(),/laiton brossé/i);
  assert.match(await page.locator('.coalbrook-tap-total').innerText(),/427,09/);
  assert.equal(await page.getByRole('link',{name:'Plan du corps CO1201 ↗'}).count(),1);
  assert.equal(await page.getByRole('link',{name:'Plan coté / fiche fabricant ↗'}).count(),1);
  await page.waitForFunction(url=>document.querySelector('.coalbrook-product-media img')?.src===url&&document.querySelector('.coalbrook-product-media img')?.naturalWidth>0,brassPhoto);
  assert.equal(await page.locator('.coalbrook-modal-grid').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  await page.setViewportSize({width:1440,height:950});
  await page.locator('select[aria-label="05 · Finition"]').selectOption('DO1007CP');
  assert.match(await page.locator('.coalbrook-tap-total').innerText(),/355,22/);
  await page.locator('.coalbrook-add').click();
  const actual=await page.evaluate(()=>state.selected.slice(-2).map(p=>({
    ref:p.reference,id:p.id,accessoryFor:p.accessoryFor||null,
    price:Number(p.price),totalPrice:Number(p.totalPrice||0),vat:p.vat
  })));
  assert.equal(await page.evaluate(()=>state.selected.length),countBefore+2);
  assert.deepEqual(actual.map(x=>x.ref),['DO1007CP','CO1201']);
  assert.equal(actual[1].accessoryFor,actual[0].id);
  assert.equal(Number((actual[0].price+actual[1].price).toFixed(2)),355.22);
  assert.notEqual(actual[0].id,actual[1].id);
  // Isolated temporary test database: persist the two real project lines, reload and verify no duplicate body.
  const saved=await page.evaluate(async()=>{
    state.project.name='COALBROOK E2E ISOLATED';
    await saveCloudProject();
    return {id:cloud.currentProjectId,number:state.selected.length};
  });
  assert.ok(saved.id,'Project was not persisted');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof cloud!=='undefined'&&typeof openCloudProject==='function'&&!!state.rooms?.length,{timeout:60000});
  await page.evaluate(async id=>{
    if(cloud.currentProjectId!==id){await loadCloudProjects();await openCloudProject(id)}
  },saved.id);
  const persisted=await page.evaluate(()=>({
    id:cloud.currentProjectId,
    rows:state.selected.filter(p=>['DO1007CP','CO1201'].includes(p.reference))
      .map(p=>({ref:p.reference,id:p.id,accessoryFor:p.accessoryFor||null,price:Number(p.price),vat:p.vat}))
  }));
  assert.equal(persisted.id,saved.id,'Project did not reopen');
  assert.equal(persisted.rows.length,2,'Duplicate or missing linked Coalbrook project records');
  const parent=persisted.rows.find(p=>p.ref==='DO1007CP'),child=persisted.rows.find(p=>p.ref==='CO1201');
  assert.equal(child.accessoryFor,parent.id);
  assert.equal(Number((parent.price+child.price).toFixed(2)),355.22);
  assert.equal(parent.vat,'HT');

  // A generic V11 cached image must be shown first but upgraded when an exact SKU becomes available.
  const officialIndex=officialFile.images;
  const missingExact=rows.find(p=>p.manufacturer==='Coalbrook'&&!p.image&&p.designation&&!p.internalReference&&!officialIndex[p.reference]);
  assert.ok(missingExact,'Missing a non-illustrated SKU for the cache upgrade test');
  const upgraded=await page.evaluate(async ({rows,reference})=>{
    const originalCache=window.cachedManufacturerImage,originalFetcher=window.fetchManufacturerImage;
    const originalPdfGet=window.HydroCoalbrookPdfPhotos.get;
    window.HydroCoalbrookPdfPhotos.get=async()=>null;
    const generic='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><rect width="12" height="12" fill="gray"/></svg>');
    const exact='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12"><rect width="12" height="12" fill="green"/></svg>');
    let called=false;
    window.cachedManufacturerImage=()=>({src:generic,finishMatch:'collection-only'});
    window.fetchManufacturerImage=()=>{called=true;return Promise.resolve({src:exact,finishMatch:'exact'})};
    window.HydroCoalbrookConfigurator.open(rows,'test-room',()=>{},{reference});
    for(let i=0;i<100;i++){
      if(document.querySelector('.coalbrook-product-media img')?.src===exact)break;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    const image=document.querySelector('.coalbrook-product-media img');
    const label=document.querySelector('.coalbrook-media-source');
    const result={called,src:image?.src||'',label:label?.textContent||'',exact};
    window.cachedManufacturerImage=originalCache;
    window.fetchManufacturerImage=originalFetcher;
    window.HydroCoalbrookPdfPhotos.get=originalPdfGet;
    return result;
  },{rows,reference:missingExact.reference});
  assert.ok(upgraded.called,'A generic cached photo failed to trigger relookup');
  assert.equal(upgraded.src,upgraded.exact,'Exact image did not replace uncertain cached visual');
  assert.match(upgraded.label,/finition exacte/);


  
  // Regression: real brand rail selection never emits select.change, but the
  // dedicated Coalbrook CTA must become visible after catalogue rendering.
  await page.evaluate(()=>{
    document.querySelector('#coalbrookConfig .coalbrook-close')?.click();
    showView('catalog');
    const mf=document.querySelector('#manufacturerFilter');
    mf.value='';
    mf.dispatchEvent(new Event('change'));
  });
  await page.locator('#brandRail [data-maker="Coalbrook"]').waitFor();
  await page.locator('#brandRail [data-maker="Coalbrook"]').click();
  await page.locator('#coalbrookLaunch').waitFor({state:'visible',timeout:15000});
  assert.equal(await page.locator('#manufacturerFilter').inputValue(),'Coalbrook');
  const explorer=page.locator('#results .coalbrook-explorer-launcher');
  await explorer.waitFor({state:'visible'});
  assert.match(await explorer.locator('h3').innerText(),/Explorer les collections Coalbrook/);
  await explorer.locator('button.coalbrook-explorer-open').click();
  await page.locator('#coalbrookConfig').waitFor();
  assert.match(await page.locator('#coalbrookConfig h2').innerText(),/Coalbrook/);
  // The collection explorer must expose genuine selectable model-photo cards.
  const tiles=page.locator('#coalbrookConfig .coalbrook-model-tile');
  assert.ok(await tiles.count()>0,'Coalbrook model gallery must be present');
  assert.ok(await tiles.first().locator('.coalbrook-model-tile-photo').count()===1);
  await page.locator('#coalbrookConfig select[aria-label="01 · Catégorie"]').selectOption('Robinetterie');
  await page.locator('#coalbrookConfig select[aria-label="02 · Collection"]').selectOption('Domo');
  await page.locator('#coalbrookConfig select[aria-label="03 · Sous-catégorie"]').selectOption('Lavabo');
  const selectedModel=await page.locator('#coalbrookConfig .coalbrook-model-tile').first().getAttribute('data-model');
  await page.locator('#coalbrookConfig .coalbrook-model-tile').first().click();
  assert.equal(await page.locator('#coalbrookConfig select[aria-label="04 · Article"]').inputValue(),selectedModel);
  await page.locator('#coalbrookConfig .coalbrook-close').click();
  // Product cards must route to the modal rather than silently inserting a
  // raw item lacking its required CO1201 rough-in.
  const countBeforeCard=await page.evaluate(()=>state.selected.length);
  await page.evaluate(()=>{
    const item=CATALOG.find(p=>p.manufacturer==='Coalbrook'&&p.reference==='DO1007CP');
    if(!item)throw Error('DO1007CP not loaded');
    addCatalogProduct(item.reference,state.rooms[0].id,productKey(item));
  });
  await page.locator('#coalbrookConfig').waitFor();
  assert.equal(await page.locator('.coalbrook-reference').innerText(),'DO1007CP');
  assert.equal(await page.evaluate(()=>state.selected.length),countBeforeCard,'Card incorrectly bypassed Coalbrook configurator');
  await page.locator('#coalbrookConfig .coalbrook-add').click();
  const cardSelection=await page.evaluate(()=>state.selected.slice(-2).map(p=>({reference:p.reference,id:p.id,accessoryFor:p.accessoryFor||null})));
  assert.deepEqual(cardSelection.map(p=>p.reference),['DO1007CP','CO1201']);
  assert.equal(cardSelection[1].accessoryFor,cardSelection[0].id);

  // The viewport shown in the bug report is equivalent to roughly 1260×730
  // CSS pixels under browser zoom. Test tall galleries there and on a phone.
  const svg=fixtureSvg;
  await page.route(/BA3062-WITH-PLATE-BB[.]png/,route=>route.fulfill({contentType:'image/svg+xml',body:svg}));
  await page.evaluate(({rows,svg})=>{
    window.__coalbrookOriginalSources={fetcher:window.fetchManufacturerImage,pdf:HydroCoalbrookPdfPhotos.get};
    // Simulate: the first available finish entry lacks a PDF image; nickel has one.
    // The remote renderer returns a neighbouring model for BA3063: it must never be shown.
    const demo='data:image/svg+xml,'+encodeURIComponent(svg);
    HydroCoalbrookPdfPhotos.get=async ref=>ref==='BA3051BN'?{src:demo,finishMatch:'exact'}:null;
    window.fetchManufacturerImage=async()=>({src:demo,remoteUrl:'https://coalbrookuk.co.uk/BA3062BB.png',finishMatch:'exact'});
    window.HydroCoalbrookConfigurator.open(rows,'maestro-room',()=>{},{reference:'BA3063BB'});
  },{rows,svg});
  const modal=page.locator('#coalbrookConfig');
  for(const viewport of [{width:1260,height:730},{width:960,height:544},{width:390,height:667}]){
    await page.setViewportSize(viewport);
    const geometry=await modal.evaluate(overlay=>{
      const dialog=overlay.querySelector('.coalbrook-modal');
      const body=dialog.querySelector('.coalbrook-modal-grid'),footer=dialog.querySelector('.coalbrook-modal-foot');
      const b=body.getBoundingClientRect(),f=footer.getBoundingClientRect(),d=dialog.getBoundingClientRect();
      return {scrollable:body.scrollHeight>body.clientHeight,gridBottom:b.bottom,footerTop:f.top,
        footBottom:f.bottom,dialogBottom:d.bottom,dialogRight:d.right,viewport:innerHeight,width:innerWidth};
    });
    assert.ok(geometry.gridBottom<=geometry.footerTop+1,'Footer overlaps selector content');
    assert.ok(geometry.footBottom<=geometry.viewport+1&&geometry.dialogBottom<=geometry.viewport+1);
    assert.ok(geometry.dialogRight<=geometry.width+1);
    assert.ok(geometry.scrollable,'The gallery should fit via internal scrolling at this viewport');
  }
  await page.setViewportSize({width:1260,height:730});
  await modal.locator('.coalbrook-product-media .coalbrook-media-empty').waitFor();
  assert.match(await modal.locator('.coalbrook-product-media .coalbrook-media-empty').innerText(),/Aucun visuel vérifié/);
  const altTile=modal.locator('.coalbrook-model-tile[data-model="BA3051"]');
  await altTile.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>document.querySelector('[data-model="BA3051"] img')?.naturalWidth>0);
  assert.match(await altTile.locator('.coalbrook-model-photo-status').innerText(),/tarif/);
  await modal.locator('select[aria-label="04 · Article"]').selectOption('BA3051');
  await modal.locator('select[aria-label="05 · Finition"]').selectOption('BA3051BB');
  await page.waitForFunction(()=>document.querySelector('.coalbrook-media-source')?.textContent.includes('autre finition'));
  assert.match(await modal.locator('.coalbrook-media-source').innerText(),/Même modèle · Nickel brossé/);
  await modal.locator('select[aria-label="04 · Article"]').selectOption('BA3062');
  await modal.locator('select[aria-label="05 · Finition"]').selectOption('BA3062BB');
  await page.waitForFunction(()=>document.querySelector('.coalbrook-media-source')?.textContent.includes('Photo officielle Coalbrook'));
  const verified=await modal.locator('.coalbrook-product-media img').getAttribute('src');
  assert.match(verified,/BA3062-WITH-PLATE-BB[.]png[?].*&s=[0-9a-f]{32}$/);
  await modal.locator('.coalbrook-close').click();
  await page.evaluate(()=>{
    const {fetcher,pdf}=window.__coalbrookOriginalSources;
    window.fetchManufacturerImage=fetcher;HydroCoalbrookPdfPhotos.get=pdf;
  });
  await page.unroute(/BA3062-WITH-PLATE-BB[.]png/);
  await page.setViewportSize({width:1440,height:950});

  // The official website gallery contains references that the French price
  // list and historic PDF image archive did not cover (e.g. Mainstream Bank).
  const newRef='SP4BACP';
  const siteCover=officialIndex[newRef];
  assert.ok(siteCover&&siteCover.match==='exact','Missing official variant indexed by SKU');
  assert.match(siteCover.src,/SP4BACP/);
  const isSiteCover=url=>url.href===siteCover.src;
  await page.route(isSiteCover,route=>route.fulfill({contentType:'image/svg+xml',body:fixtureSvg}));
  await page.evaluate(({rows,newRef})=>window.HydroCoalbrookConfigurator.open(rows,'maestro-room',()=>{},{reference:newRef}),{rows,newRef});
  await page.waitForFunction(({src,page})=>document.querySelector('.coalbrook-product-media img')?.src===src&&
   document.querySelector('.coalbrook-product-media img')?.naturalWidth>0&&
   document.querySelector('.coalbrook-official-link')?.href===page,siteCover);
  assert.match(await page.locator('.coalbrook-media-source').innerText(),/finition exacte/);
  assert.equal(await page.locator('.coalbrook-official-link').getAttribute('href'),siteCover.page);
  await page.locator('#coalbrookConfig .coalbrook-close').click();
  await page.unroute(isSiteCover);

  // The link supplied by the user has four standard photos. A slash SKU
  // must show the correct body plus an explicitly separate handle colour.
  const mixedRef='ZU1001BB/BL',bodyRef='ZU1001BB';
  const baseMixer=rows.find(p=>p.reference===bodyRef);
  assert.match(baseMixer.manufacturerUrl,/chrome-mono-basin-mixer-swivel-spout$/);
  const isMixerImage=url=>url.href===baseMixer.image;
  await page.route(isMixerImage,route=>route.fulfill({contentType:'image/svg+xml',body:fixtureSvg}));
  await page.evaluate(({rows,mixedRef})=>window.HydroCoalbrookConfigurator.open(rows,'maestro-room',()=>{},{reference:mixedRef}),{rows,mixedRef});
  await page.waitForFunction(()=>/version standard/.test(document.querySelector('.coalbrook-media-source')?.textContent||''));
  assert.equal(await page.locator('#coalbrookConfig select[aria-label="04 · Article"]').inputValue(),'ZU1001');
  assert.equal(await page.locator('#coalbrookConfig select[aria-label="05 · Finition"]').inputValue(),mixedRef);
  assert.equal(await page.locator('.coalbrook-product-media img').getAttribute('src'),baseMixer.image);
  assert.match(await page.locator('.coalbrook-handle-note').innerText(),/Céramique noire/);
  assert.doesNotMatch(await page.locator('.coalbrook-media-source').innerText(),/finition exacte/);
  assert.equal(await page.locator('.coalbrook-official-link').last().getAttribute('href'),baseMixer.manufacturerUrl);
  await page.locator('#coalbrookConfig .coalbrook-close').click();
  await page.unroute(isMixerImage);

  // The one model actually photographed as a combination can show the
  // manufacturer render with no fallback label.
  const exactCombo='ZU1004CP/WH';
  const combo=officialIndex[exactCombo];
  assert.ok(combo&&combo.match==='exact'&&combo.page==='https://coalbrookuk.co.uk/coalescence');
  const isCombo=url=>url.href===combo.src;
  await page.route(isCombo,route=>route.fulfill({contentType:'image/svg+xml',body:fixtureSvg}));
  await page.evaluate(({rows,exactCombo})=>window.HydroCoalbrookConfigurator.open(rows,'maestro-room',()=>{},{reference:exactCombo}),{rows,exactCombo});
  await page.waitForFunction(src=>document.querySelector('.coalbrook-product-media img')?.src===src&&
   (document.querySelector('.coalbrook-media-source')?.textContent||'').includes('finition exacte'),combo.src);
  await page.locator('#coalbrookConfig .coalbrook-close').click();
  await page.unroute(isCombo);

  // The 785 real August 2026 brochure photos are now shipped with the app:
  // no user-supplied ZIP or manual action is necessary.
  const photoCount=await page.evaluate(()=>window.HydroCoalbrookPdfPhotos.ensureBundled());
  assert.equal(photoCount,785,'Deployed PDF photo archive incomplete');
  const maestroPhoto=await page.evaluate(()=>window.HydroCoalbrookPdfPhotos.get('ZU3052BN'));
  assert.ok(maestroPhoto?.src?.startsWith('blob:'),'Missing exact Maestro ZU3052BN PDF photograph');
  assert.equal(maestroPhoto.finishMatch,'exact');

  // The actual catalogue launch receives Decca and spare rows, not just injected test rows.
  for(const [reference, price, label] of [['DC1004BN','320,00',/tarif Coalbrook 2026.*finition exacte/],
    ['COS092','30,00',/p\. 143.*finition exacte/],['CO9063UB','695,04',/configuration ou finition à vérifier/]]){
   await page.evaluate(reference=>window.HydroCoalbrookConfigurator.openProduct({reference},state.rooms[0].id),reference);
   await page.locator('#coalbrookConfig').waitFor();
   assert.equal(await page.locator('.coalbrook-reference').innerText(),reference);
   assert.ok((await page.locator('.coalbrook-amount').innerText()).includes(price));
   await page.waitForFunction(()=>document.querySelector('.coalbrook-preview-frame img')?.src.startsWith('blob:')&&
      document.querySelector('.coalbrook-preview-frame img')?.naturalWidth>0);
   assert.match(await page.locator('.coalbrook-media-source').innerText(),label);
   await page.locator('#coalbrookConfig .coalbrook-close').click();
  }

  // Exact render URLs scraped from Coalbrook's own furniture product variants.
  const furniture=await page.evaluate(async()=>{
    const service=window.HydroCoalbrookFurnitureMedia;
    const count=await service.ready;
    return {count,decimal:service.getSync('DV9120GG'),shepherd:service.getSync('SV9060DO'),
      farnolls:service.getSync('FV906ESO'),tall:service.getSync('FT916RSO'),
      lightOak:service.getSync('SV9060LO'),
      paths:['ST916LDO','FT916RSO','FV906ESO','DV9120GG'].map(reference=>{
        const p={reference,manufacturer:'Coalbrook'};
        return {reference,base:window.HydroCoalbrook2026.base(p),group:window.HydroCoalbrook2026.classification(p)};
      })};
  });
  assert.ok(furniture.count>=80,'Coalbrook official furniture photo shards did not load');
  for(const property of ['decimal','shepherd','farnolls','tall'])
    assert.ok(furniture[property]?.src?.startsWith('https://coalbrook-bathrooms.transforms.svdcdn.com/'),
      'Manufacturer-verified furniture photo unavailable: '+property);
  assert.equal(furniture.decimal.finish,'Gauge Green');
  assert.equal(furniture.shepherd.finish,'Deep Oak');
  assert.equal(furniture.lightOak,null,'Mismatched Light Oak file must not be mislabelled exact');
  assert.deepEqual(furniture.paths.map(p=>p.group[0]),['Mobilier','Mobilier','Mobilier','Mobilier']);
  assert.equal(furniture.paths[0].group[1],'Shepherd');
  assert.equal(furniture.paths[1].group[1],'Farnolls');
  assert.equal(furniture.paths[2].group[2],'Modules extra-profonds');
  assert.equal(furniture.paths[0].base,'ST916L');
  assert.equal(furniture.paths[2].base,'FV906E');
  const maestroExpected=await page.evaluate(()=>{
    const c=window.HydroCoalbrookConfigurator;
    return ['ZU3052BN','DO3050GM','DC3051CP','BA3053BB','DO3061CP','ZU3062BN','CO3065CP','ZU3005BN']
     .map(reference=>({reference,rough:c.mandatoryRoughReference({reference,internalReference:''})}));
  });
  assert.deepEqual(maestroExpected.map(x=>x.rough),['CO3052','CO3050','CO3051','CO3053','CO3061','CO3062','CO3064','']);
  const maestroRows=rows.filter(p=>['ZU3052BN','CO3052'].includes(p.reference));
  assert.equal(maestroRows.length,2,'Maestro trim or required rough-in absent from source catalogue');
  await page.evaluate(rows=>{
    window.__maestroSelection=null;
    window.HydroCoalbrookConfigurator.open(rows,'maestro-room',(main,rough)=>{
      window.__maestroSelection={reference:main.reference,price:Number(main.price),rough:rough?.reference,roughPrice:Number(rough?.price)};
    },{reference:'ZU3052BN'});
  },rows);
  await page.locator('#coalbrookConfig .coalbrook-rough').waitFor();
  assert.match(await page.locator('#coalbrookConfig .coalbrook-rough').innerText(),/CO3052/);
  assert.match(await page.locator('#coalbrookConfig .coalbrook-rough').innerText(),/725,00/);
  await page.waitForFunction(()=>{
    const el=document.querySelector('#coalbrookConfig .coalbrook-product-media .coalbrook-media-source');
    return !!el&&/tarif Coalbrook 2026/.test(el.textContent);
  },{timeout:30000});
  await page.locator('#coalbrookConfig .coalbrook-add').click();
  const maestroAdded=await page.evaluate(()=>window.__maestroSelection);
  assert.deepEqual(maestroAdded,{reference:'ZU3052BN',price:775,rough:'CO3052',roughPrice:950});

  // The actual project selector offers compatible plans and switches the composition image.
  const combinations=JSON.parse(fs.readFileSync(path.join(cwd,'public/coalbrook-furniture-combinations.json')));
  const renderedFloat=combinations.images['FV9120SO-WITH-CO9120MW'];
  const renderedQuartz=combinations.images['FV9120SO-WITH-CO9120TM'];
  await page.route(url=>[renderedFloat,renderedQuartz].includes(url.href),route=>route.fulfill({contentType:'image/svg+xml',body:fixtureSvg}));
  const openFurniture=async reference=>{
   await page.evaluate(reference=>window.HydroCoalbrookConfigurator.openProduct({reference},state.rooms[0].id),reference);
   await page.locator('#coalbrookConfig').waitFor();
   assert.equal(await page.locator('.coalbrook-reference').innerText(),reference);
  };
  const top=page.locator('.coalbrook-plan-tile');
  const chooseTop=id=>page.locator('[data-top-id="'+id+'"]').click();
  const lighting=page.getByRole('combobox',{name:'Éclairage des tiroirs',exact:true});
  const holes=page.getByRole('combobox',{name:'Perçage robinetterie',exact:true});
  const waitImage=src=>page.waitForFunction(src=>{
    const img=document.querySelector('.coalbrook-preview-frame img');
    return img?.src===src&&img.naturalWidth>0;
  },src);
  await openFurniture('FV9120SO');
  assert.equal(await top.count(),5);
  assert.equal(await page.locator('.coalbrook-furniture-swatches button').count(),1);
  assert.equal(await page.locator('[data-top-id=port]').getAttribute('aria-pressed'),'true');
  await chooseTop('float');
  await holes.selectOption('3');
  await waitImage(renderedFloat);
  assert.match(await page.locator('.coalbrook-product-media .coalbrook-media-source').innerText(),/perçage illustratif/);
  assert.match(await page.locator('.coalbrook-top-lines').innerText(),/CO9123MW/);
  await chooseTop('TM');
  await waitImage(renderedQuartz);
  assert.equal(await holes.count(),0);
  assert.match(await page.locator('.coalbrook-top-lines').innerText(),/2.201,66/);
  await lighting.selectOption('LK9121');
  assert.match(await page.locator('.coalbrook-top-lines').innerText(),/2.397,50/);
  assert.match(await page.locator('.coalbrook-footer-total').innerText(),/2.397,50/);
  await page.locator('.coalbrook-add').click();
  await page.locator('#coalbrookConfig').waitFor({state:'detached'});
  const standard=await page.evaluate(()=>state.selected.slice(-3).map(p=>({ref:p.reference,id:p.id,link:p.accessoryFor||'',price:p.price,photo:p.image})));
  assert.deepEqual(standard.map(x=>x.ref),['FV9120SO','CO9120TM','LK9121']);
  assert.equal(standard[1].link,standard[0].id);
  assert.equal(standard[0].photo,renderedQuartz);
  assert.equal(standard[2].link,standard[0].id);
  assert.equal(Number(standard.reduce((total,x)=>total+x.price,0).toFixed(2)),2397.5);

  await openFurniture('DV9120BB');
  await chooseTop('port');
  assert.match(await page.locator('.coalbrook-top-lines').innerText(),/1.623,96/);
  await page.locator('[data-furniture-finish=DV9120GG]').click();
  assert.equal(await page.locator('.coalbrook-reference').innerText(),'DV9120GG');
  await chooseTop('');
  assert.match(await page.locator('.coalbrook-composition-total').innerText(),/1.050,00/);
  await page.locator('#coalbrookConfig .coalbrook-close').click();

  await openFurniture('FV912ESO');
  assert.equal(await page.locator('.coalbrook-add').isDisabled(),true);
  assert.equal(await top.count(),3);
  await chooseTop('UM');
  assert.match(await page.locator('.coalbrook-top-lines').innerText(),/CO9055CW[\s\S]*2 × vasque sous-plan/);
  assert.match(await page.locator('.coalbrook-top-lines').innerText(),/3.204,79/);
  await page.locator('.coalbrook-add').click();
  await page.locator('#coalbrookConfig').waitFor({state:'detached'});
  const deep=await page.evaluate(()=>state.selected.slice(-3).map(p=>({ref:p.reference,id:p.id,link:p.accessoryFor||'',qty:p.quantity||1,mult:p.quantityPerParent||1,price:p.price})));
  assert.deepEqual(deep.map(x=>x.ref),['FV912ESO','CO9120UM','CO9055CW']);
  assert.equal(deep[1].link,deep[0].id);
  assert.equal(deep[2].link,deep[0].id);
  assert.equal(deep[2].qty,2);
  assert.equal(deep[2].mult,2);
  assert.equal(Number(deep.reduce((n,x)=>n+x.qty*x.price,0).toFixed(2)),3204.79);
  await openFurniture('DT916LBB');
  assert.equal(await top.count(),0);
  await page.locator('#coalbrookConfig .coalbrook-close').click();

  // The actual catalogue keeps the white shower tray waste away from Shepherd furniture.
  await openFurniture('SV9120LO');
  assert.equal(await page.locator('.coalbrook-model-tile[data-model="ST90-70B-WH"]').count(),0);
  assert.equal(await page.locator('select[aria-label="02 · Collection"]').inputValue(),'Shepherd');
  await page.locator('select[aria-label="01 · Catégorie"]').selectOption('Douche & bain');
  await page.locator('select[aria-label="02 · Collection"]').selectOption('Bay');
  await page.locator('select[aria-label="03 · Sous-catégorie"]').selectOption('Siphons et vidages');
  assert.equal(await page.locator('.coalbrook-reference').innerText(),'ST90-70B-WH');
  await page.locator('#coalbrookConfig .coalbrook-close').click();

  // Browser-local archive ingestion: one exact manufacturer photo must survive
  // a reload in the isolated test profile (no server or project data changed).
  const rawJpeg=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAAQABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAgEAACAQMDBQAAAAAAAAAAAAABAgMABBEFIRIxQWGR/8QAFQEBAQAAAAAAAAAAAAAAAAAAAwT/xAAaEQACAgMAAAAAAAAAAAAAAAAAAQIDEiEx/9oADAMBAAIRAxEAPwBbQpp6kZZsQCiGz4CqqkebnU5dJbrEwFw4TjmgUJ6r1kyZcMBK5RNDExJgoBgAadQ4P12SDOf0hrVrc7rh93drQRuLjXv//Z','base64');
  const imageName=Buffer.from('photos/DO1007CP.jpg','utf8');
  const header=Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);
  header.writeUInt16LE(0,6);header.writeUInt16LE(0,8);
  header.writeUInt32LE(rawJpeg.length,18);header.writeUInt32LE(rawJpeg.length,22);
  header.writeUInt16LE(imageName.length,26);
  const zip=Buffer.concat([header,imageName,rawJpeg]).toString('base64');
  const imported=await page.evaluate(async base64=>{
    const data=Uint8Array.from(atob(base64),x=>x.charCodeAt(0));
    const count=await window.HydroCoalbrookPdfPhotos.importZip(new File([data],'coalbrook-pdf-photos.zip',{type:'application/zip'}));
    const photo=await window.HydroCoalbrookPdfPhotos.get('DO1007CP');
    return {count,src:photo?.src,finishMatch:photo?.finishMatch};
  },zip);
  assert.equal(imported.count,1);
  assert.ok(imported.src.startsWith('blob:'),'Image ZIP not loaded into browser');
  // A synthetic JPEG lacking the official reference index cannot claim an exact finish.
  assert.equal(imported.finishMatch,'model-only');

  assert.deepEqual(errors.filter(x=>/coalbrook/i.test(x)),[]);
  console.log('Coalbrook Chromium E2E OK: model, finish, HT prices, linked rough-in, exact photo, official PDF');
 }catch(e){console.error(e.stack||e,logs.slice(-1800));process.exitCode=1}
 finally{if(browser)await browser.close().catch(()=>{});server.kill('SIGTERM');await wait(150);fs.rmSync(data,{recursive:true,force:true})}
})();
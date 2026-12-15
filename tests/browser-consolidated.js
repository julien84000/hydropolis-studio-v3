'use strict';
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict'),{spawn}=require('child_process');
const {chromium}=require('playwright');
const root=path.resolve(process.env.TEST_REPO||path.join(__dirname,'..')),port=10019,base=`http://127.0.0.1:${port}`,baseline=!!process.env.TEST_REPO;
const executablePath=process.env.CHROMIUM_PATH;
const report={version:require(path.join(root,'package.json')).version,errors:[],checks:[]};
const check=(name,value)=>{assert(value,name);report.checks.push(name);};
(async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydropolis-browser-'));
  const server=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
  let logs='';server.stderr.on('data',b=>{logs+=b;});
  let browser;
  try{
    await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Server startup: '+logs)),10000);server.stdout.on('data',b=>{if(String(b).includes(' on ')){clearTimeout(timer);resolve();}});server.on('error',reject);});
    const auth=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Validation locale',username:'testlocal',password:'test-local-11561'})}).then(r=>r.json());check('auth locale',!!auth.token);
    browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{})});
    const page=await browser.newPage({viewport:{width:1440,height:1000},serviceWorkers:'block'});
    page.on('pageerror',e=>report.errors.push(e.message));
    await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
    // Deterministic API responses exercise UI logic with snapshots of official data.
    const assets=require('../official-assets-server'),fixture=path.join(__dirname,'fixtures/official');
    const modelData=require('../public/sira_models.json');
    // UI tests use a synthetic image payload; live source availability is tested separately.
    if(!process.env.TEST_IMAGE_DIR)await page.route(/^https:\/\/(?:siraconcrete\.com|alpirubinetterie\.com|gessistorage\.blob\.core\.windows\.net)\//,route=>route.fulfill({body:require('@napi-rs/canvas').createCanvas(8,8).toBuffer('image/png'),contentType:'image/png'}));
    if(process.env.TEST_IMAGE_DIR)await page.route(/^https:\/\/(?:siraconcrete\.com|alpirubinetterie\.com|gessistorage\.blob\.core\.windows\.net)\//,async route=>{
      const url=route.request().url(),file=path.join(process.env.TEST_IMAGE_DIR,require('crypto').createHash('sha256').update(url).digest('hex')+'.img');
      if(fs.existsSync(file))return route.fulfill({body:fs.readFileSync(file),contentType:/\.png(?:$|\?)/.test(url)?'image/png':'image/jpeg'});
      return route.abort();
    });
    await page.route('**/api/manufacturer-image',async route=>{
      const p=route.request().postDataJSON();let result={best:null,images:[]};
      if(p.manufacturer==='Gessi'){const article=p.reference.split('#')[0],f=path.join(fixture,'gessi-'+article+'.json');if(fs.existsSync(f))result=assets.legacyResult(assets.selectGessi(assets.parseGessiArticle(JSON.parse(fs.readFileSync(f)),article),p));}
      if(p.manufacturer==='Alpi'){const item=assets.matchAlpi(p);if(item){const f=path.join(fixture,'alpi-popup-'+item.id+'.html');const data=fs.existsSync(f)?assets.parseAlpiPopup(fs.readFileSync(f,'utf8'),item):{image:item.image,images:[item.image],productUrl:item.productUrl};result=assets.legacyResult({...data,finishMatch:item.finishMatch,imageSource:'Site officiel ALPI',version:require('../package.json').version});}}
      await route.fulfill({json:result});
    });
    await page.route('**/api/sira-assets?*',async route=>{
      const q=Object.fromEntries(new URL(route.request().url()).searchParams),model=modelData.models.find(m=>m.code===q.modelCode);
      const data=assets.parseSiraPage(fs.readFileSync(path.join(fixture,'sira-'+model.code+'.html'),'utf8'),model.productUrl);
      await route.fulfill({json:assets.selectSira(data,q)});
    });
    const started=Date.now();await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof CATALOG!=='undefined'&&CATALOG.filter(x=>x.manufacturer==='Nicolazzi').length===36373,{timeout:60000});
    check('Nicolazzi : références distinctes 2525 et 2625 avec prix publics exacts',await page.evaluate(()=>{
      const a=CATALOG.find(x=>x.reference==='2525CR01'&&x.manufacturer==='Nicolazzi');
      const b=CATALOG.find(x=>x.reference==='2625BZ60'&&x.manufacturer==='Nicolazzi');
      return a?.collection==='Nuova Brenta'&&catalogDisplayPrice(a)===245&&b?.collection==='Mac Kinley'&&catalogDisplayPrice(b)===312.5;
    }));
    const nicolazziVisual=await page.request.get(base+'/api/nicolazzi-pdf-asset?base=2525..01');
    check('Nicolazzi : le visuel officiel du 2525 est livré',nicolazziVisual.ok()&&(await nicolazziVisual.body()).subarray(8,12).toString()==='WEBP');
    await page.waitForFunction(()=>CATALOG.some(x=>x.manufacturer==='Alpi'),{timeout:30000});
    await page.waitForFunction(()=>CATALOG.filter(x=>x.manufacturer==='Zucchetti').length===12053,{timeout:60000});
    await page.evaluate(()=>window.HydroSbordoniDocuments.open());
    check('98 fiches Sbordoni consultables',await page.locator('.sbordoni-document-list a').count()===98);
    await page.locator('.sbordoni-documents input').fill('7200');
    check('recherche de fiches par référence',await page.locator('.sbordoni-document-list a').count()>0);
    const suppliedLink=await page.locator('.sbordoni-document-list a').first().getAttribute('href');
    const suppliedPDF=await page.request.get(base+suppliedLink);
    check('PDF Sbordoni fourni accessible',suppliedPDF.ok()&&(await suppliedPDF.body()).subarray(0,4).toString()==='%PDF');
    await page.keyboard.press('Escape');
    await page.locator('.sbordoni-documents').waitFor({state:'detached'});
    check('fermeture clavier fiches Sbordoni',await page.locator('.sbordoni-documents').count()===0);
    // Real HTTP and image decode regression, not just source-file presence.
    const hdImageResponse=await page.request.get(base+'/sbordoni/compositions/5700-G571.jpg');
    check('Composition Sbordoni HD consultable',hdImageResponse.ok()&&String(hdImageResponse.headers()['content-type']||'').includes('image/jpeg'));
    const hdDimensions=await page.evaluate(()=>new Promise((resolve,reject)=>{
      const img=new Image();img.onload=()=>resolve([img.naturalWidth,img.naturalHeight]);
      img.onerror=()=>reject(new Error('Impossible de charger image 5700-G571'));
      img.src='/sbordoni/compositions/5700-G571.jpg';
    }));
    check('Composition 5700-G571 : dimensions du PDF haute résolution',hdDimensions[0]>=400&&hdDimensions[1]>=390);
    const hdManifestResponse=await page.request.get(base+'/sbordoni/compositions/hd-manifest.json');
    check('Audit HD Sbordoni accessible',hdManifestResponse.ok()&&(await hdManifestResponse.json()).count===99);


    report.loadMs=Date.now()-started;
    report.counts=await page.evaluate(()=>{let counts={};for(const p of CATALOG)counts[p.manufacturer]=(counts[p.manufacturer]||0)+1;return counts;});
    await page.evaluate(()=>{document.querySelector('#manufacturerFilter').value='Gessi';document.querySelector('#manufacturerFilter').dispatchEvent(new Event('change'));});
    if(process.env.PROFILE_ONLY){
      const session=await page.context().newCDPSession(page);await session.send('Profiler.enable');await session.send('Profiler.start');await page.evaluate(()=>renderCatalog());
      const {profile}=await session.send('Profiler.stop');report.profile=profile.nodes.filter(x=>x.hitCount).sort((a,b)=>b.hitCount-a.hitCount).slice(0,20).map(x=>({fn:x.callFrame.functionName,line:x.callFrame.lineNumber+1,url:x.callFrame.url,hits:x.hitCount}));
    }
    report.renderMs=await page.evaluate(()=>[0,1,2].map(()=>{const t=performance.now();renderCatalog();return +(performance.now()-t).toFixed(1)}));
    report.cards=await page.locator('#results .result').count();
    if(baseline||process.env.PROFILE_ONLY){console.log(JSON.stringify(report,null,2));return;}
    check('pagination 48 cartes maximum',report.cards<=48);
    await page.evaluate(()=>{document.querySelector('#searchInput').value='baignoire';document.querySelector('#manufacturerFilter').value='Resigres';document.querySelector('#manufacturerFilter').dispatchEvent(new Event('change'));});
    check('changement fabricant efface le texte',await page.locator('#searchInput').inputValue()==='');
    check('Resigres : résultats visibles',await page.locator('#results .result').count()>0);
    const resigres=await page.evaluate(()=>{const p=CATALOG.find(x=>x.manufacturer==='Resigres'&&/^selene$/i.test(x.resigresModel||''));return p?{reference:p.reference,key:productKey(p)}:null;});
    check('parent plan vasque Resigres',!!resigres);
    await page.evaluate(p=>addCatalogProduct(p.reference,state.rooms[0]?.id,p.key),resigres);
    await page.waitForSelector('#resigresConfigurator .v1149-shape');
    check('Resigres : formes de vasques présentes',await page.locator('#resigresConfigurator .v1149-shape').count()>=6);
    await page.locator('#resigresConfigurator .v1149-shape').first().click();
    const firstOption=async selector=>{const value=await page.locator(selector+' option').evaluateAll(xs=>xs.find(x=>x.value)?.value);assert(value,selector);await page.locator(selector).selectOption(value);};
    const selene49=await page.locator('#rg49SelMat').count()>0;
    const ids=selene49?{mat:'rg49SelMat',color:'rg49SelColor',group:'rg49SelGroup',width:'rg49SelWidth',length:'rg49SelLength',tag:'rg49'}:{mat:'rg50Mat',color:'rg50Color',group:'rg50Group',width:'rg50Width',length:'rg50Length',tag:'rg50'};
    await firstOption('#'+ids.mat);await firstOption('#'+ids.color);await firstOption('#'+ids.group);
    await page.locator('#'+ids.width).fill('50');await page.locator('#'+ids.length).fill('100');
    const quote=()=>page.evaluate(()=>document.querySelector('#resigresConfigurator')._q);
    const baseQuote=await quote();check('Resigres : prix calculé',baseQuote.status==='automatic'&&baseQuote.total>0);
    await page.locator('#resigresConfigurator details').evaluateAll(xs=>xs.forEach(x=>x.open=true));
    await page.locator('[data-'+ids.tag+'-included]').first().check();
    check('Resigres : option comprise sans supplément',(await quote()).total===baseQuote.total);
    await page.locator('[data-'+ids.tag+'-paid-check]').first().check();await page.locator('[data-'+ids.tag+'-paid]').first().fill('1');
    const paidQuote=await quote();check('Resigres : option payante',paidQuote.total>baseQuote.total);
    await page.locator('.'+ids.tag+'-confirm').click();
    const configured=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres').at(-1));
    check('Resigres : configuration et prix conservés au projet',configured.resigresConfiguration?.total===paidQuote.total&&configured.price===paidQuote.total);
    report.resigres={basePrice:baseQuote.total,withPaidOption:paidQuote.total,configuration:configured.resigresConfiguration};
    // Gea CF and SF must price in the actual UI, not only in the isolated pricing engine.
    const openGea=async model=>{
      const product=await page.evaluate(model=>{
        const p=CATALOG.find(x=>x.manufacturer==='Resigres'&&x.resigresModel===model);
        return p?{reference:p.reference,key:productKey(p)}:null;
      },model);
      check('Catalogue Resigres : '+model+' présent',!!product);
      await page.evaluate(p=>addCatalogProduct(p.reference,state.rooms[0]?.id,p.key),product);
      await page.waitForSelector('#resigresConfigurator #rg50Height');
      await page.locator('#resigresConfigurator .v1149-shape').first().click();
      await page.locator('#rg50Mat').selectOption('wood');
      await page.locator('#rg50Color').selectOption('Nogal US');
      await page.locator('#rg50Group').selectOption('slab');
      await page.locator('#rg50Length').fill('140');
      await page.locator('#rg50Width').fill('45');
      await page.locator('#rg50Height').fill(model==='Gea CF'?'5':'1.5');
      await page.waitForFunction(()=>document.querySelector('#resigresConfigurator')?._q?.status==='automatic');
    };
    await openGea('Gea CF');
    const geaCfPrice=await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q);
    check('Gea CF : Nogal US 140 × 45 × 5 cm = 986 € HT, palier 141',geaCfPrice.total===986&&geaCfPrice.pricedLength===141);
    check('Gea CF : aucune saisie manuelle de prix',await page.locator('#rg50ManualWrap').evaluate(x=>x.classList.contains('hidden')));
    await page.locator('#rg50Length').fill('142');
    check('Gea CF : palier 161 cm = 1094 € HT',(await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q)).total===1094);
    await page.locator('#rg50Length').fill('140');
    await page.locator('#rg50Height').fill('4');
    check('Gea CF : épaisseur hors tarif refusée',(await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q)).status==='pending');
    await page.locator('#rg50Height').fill('5');
    await page.locator('.rg50-confirm').click();
    const geaSaved=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Gea CF').at(-1));
    check('Gea CF : 986 € conservés dans la sélection projet',geaSaved?.price===986&&geaSaved.resigresConfiguration?.total===986);

    await openGea('Gea SF');
    const geaSfPrice=await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q);
    check('Gea SF : Nogal US 140 × 45 × 1,5 cm = 627 € HT',geaSfPrice.total===627&&geaSfPrice.pricedLength===141);
    await page.locator('.rg50-confirm').click();
    const geaSfSaved=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Gea SF').at(-1));
    check('Gea SF : 627 € conservés dans la sélection projet',geaSfSaved?.price===627&&geaSfSaved.resigresConfiguration?.total===627);
    report.gea={cf:geaCfPrice.total,sf:geaSfPrice.total};


    // Screenshot regression V11.62.9: Atenea must never ask for a manual price for an official priced cell.
    const atenea=await page.evaluate(()=>{
      const p=CATALOG.find(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Atenea');
      return p?{reference:p.reference,key:productKey(p)}:null;
    });
    check('Atenea visible dans le catalogue',!!atenea);
    await page.evaluate(p=>addCatalogProduct(p.reference,state.rooms[0]?.id,p.key),atenea);
    await page.waitForSelector('#resigresConfigurator .rg50-shape');
    await page.locator('#resigresConfigurator .rg50-shape').first().click();
    await page.locator('#rg50Mat').selectOption('solid-surface');
    await page.locator('#rg50Color').selectOption('S-Blanco');
    await page.locator('#rg50Group').selectOption('one');
    await page.locator('#rg50Length').fill('140');
    await page.locator('#rg50Width').fill('51');
    await page.waitForFunction(()=>document.querySelector('#resigresConfigurator')?._q?.total===1098);
    const ateneaQuote=await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q);
    check('Atenea 140 × 51 Standard S-Blanco = 1098 EUR HT / palier 141',ateneaQuote.total===1098&&ateneaQuote.pricedLength===141);
    check('Atenea : prix HT 1098 visible sans saisie manuelle',
      (await page.locator('#rg50Price').innerText()).replace(/\D/g,'').startsWith('1098')&&
      await page.locator('#rg50ManualWrap').evaluate(el=>el.classList.contains('hidden')));
    await page.locator('#rg50Length').fill('142');
    check('Atenea : palier 161 => 1228 EUR HT',(await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q)).total===1228);
    await page.locator('#rg50Length').fill('140');
    await page.locator('.rg50-confirm').click();
    const ateneaSaved=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Atenea').at(-1));
    check('Atenea : prix 1098 HT sauvegardé dans le projet',ateneaSaved?.price===1098&&ateneaSaved.resigresConfiguration?.total===1098);

    // Exact-source fixed variants across basins and accessories, exercised in the actual dependent configurator.
    const fixedChecks=[
      {name:'Ares',kind:'basin',size:'se',material:'resin',color:'Ártico',expected:299},
      {name:'Crono',kind:'basin',size:'mini',material:'resin',color:'Ártico',expected:199,extra:66},
      {name:'Kos / Neo',kind:'basin',size:'kos',material:'resin',color:'Ártico',expected:295},
      {name:'Gesto / Frame',kind:'basin',size:'gesto-recto',material:'resin',color:'Ártico',expected:376},
      {name:'Urban',kind:'basin',size:'urban',material:'resin',color:'Ártico',expected:395},
      {name:'Porte-serviettes',kind:'accessory',size:'frame',material:'wood',color:'Roble',expected:790},
      {name:'Panneaux / étagères',kind:'accessory',size:'shelf-40',material:'resin',color:'Ártico',expected:140}
    ];
    for(const row of fixedChecks){
      const p=await page.evaluate(item=>{
        const x=CATALOG.find(x=>x.manufacturer==='Resigres'&&x.resigresModel===item.name&&x.resigresKind===item.kind);
        return x?{reference:x.reference,key:productKey(x)}:null;
      },row);
      check('Catalogue variante Resigres '+row.name,!!p);
      await page.evaluate(p=>addCatalogProduct(p.reference,state.rooms[0]?.id,p.key),p);
      await page.waitForSelector('#resigresConfigurator #rg48Size');
      await page.locator('#rg48Size').selectOption(row.size);
      await page.locator('#rg48Material').selectOption(row.material);
      await page.locator('#rg48Color').selectOption(row.color);
      await page.waitForFunction(expected=>document.querySelector('#resigresConfigurator')?._rg48Quote?.total===expected,row.expected);
      check('Prix fournisseur automatique '+row.name,(await page.evaluate(()=>document.querySelector('#resigresConfigurator')._rg48Quote)).total===row.expected);
      if(row.extra){
        await page.locator('[data-rg48-extra="colored-waste"]').check();
        check('Supplément bonde '+row.name,(await page.evaluate(()=>document.querySelector('#resigresConfigurator')._rg48Quote)).total===row.expected+row.extra);
      }
      await page.locator('.rg-confirm').click();
      const saved=await page.evaluate(item=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel===item.name&&x.resigresKind===item.kind).at(-1),row);
      check('Ajout au projet et prix conservé '+row.name,saved?.price===row.expected+(row.extra||0));
    }

    // V11.62.10: browser regression across newly priced families (not just isolated calculator).
    const resProduct=async (model,kind)=>{
      const p=await page.evaluate(({model,kind})=>{
        const item=CATALOG.find(x=>x.manufacturer==='Resigres'&&x.resigresModel===model&&x.resigresKind===kind);
        return item?{reference:item.reference,key:productKey(item)}:null;
      },{model,kind});
      check('Resigres catalogue '+model+' '+kind,!!p);
      await page.evaluate(x=>addCatalogProduct(x.reference,state.rooms[0]?.id,x.key),p);
      await page.waitForSelector('#resigresConfigurator');
    };

    await resProduct('Axis','basin');
    await page.locator('#rg48Size').selectOption('axis-free');
    await page.locator('#rg48Material').selectOption('lisa');
    await page.locator('#rg48Color').selectOption('Ártico');
    await page.waitForFunction(()=>document.querySelector('#resigresConfigurator')?._rg48Quote?.total===390);
    check('Axis : vasque seule Lisa standard 390 EUR HT',await page.locator('#rg48Price').innerText()!=='—');
    await page.locator('.rg-confirm').click();
    const axisSaved=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Axis').at(-1));
    check('Axis : tarif enregistré dans le projet',axisSaved?.price===390);

    await resProduct('Panneaux / étagères','accessory');
    await page.locator('#rg48Size').selectOption('panel-area');
    check('Panneau : dimensions spécifiques affichées',await page.locator('#rg48AreaWidth').isVisible()&&await page.locator('#rg48AreaLength').isVisible());
    await page.locator('#rg48Material').selectOption('resin');
    await page.locator('#rg48Color').selectOption('Ártico');
    await page.locator('#rg48AreaWidth').fill('120');
    await page.locator('#rg48AreaLength').fill('200');
    await page.waitForFunction(()=>document.querySelector('#resigresConfigurator')?._rg48Quote?.total===696);
    await page.locator('#rg48AreaWidth').fill('130');
    check('Panneau : dimension hors gamme refusée',(await page.evaluate(()=>document.querySelector('#resigresConfigurator')._rg48Quote)).status==='pending');
    await page.locator('#rg48AreaWidth').fill('120');
    await page.locator('.rg-confirm').click();
    const panelSaved=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Panneaux / étagères').at(-1));
    check('Panneau : tarif 696 EUR HT enregistré dans le projet',panelSaved?.price===696);

    await resProduct('Frame','furniture');
    await page.locator('#rg50FType').selectOption('h45-1d-1b');
    await page.locator('#rg50FMat').selectOption('lacquer');
    await page.locator('#rg50FColor').selectOption('Arena');
    await page.locator('#rg50FWidth').fill('48');
    await page.locator('#rg50FLength').fill('100');
    await page.locator('#rg50FHeight').fill('45');
    await page.locator('#rg50FDepth').fill('48');
    check('Frame : finition plan obligatoire, pas de saisie prix manuel',await page.locator('#rg50FManualWrap').evaluate(e=>e.classList.contains('hidden')));
    await page.locator('#rg50FTop').selectOption('lisa');
    await page.locator('#rg50FTopColor').selectOption('Ártico');
    await page.waitForFunction(()=>document.querySelector('#resigresConfigurator')?._q?.total===2380);
    await page.locator('#rg50FWidth').fill('60');
    check('Frame : 60 cm profondeur refusé',(await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q)).status==='pending');
    await page.locator('#rg50FWidth').fill('48');
    await page.locator('.rg50-confirm').click();
    const frameSaved=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Frame').at(-1));
    check('Frame H45 : plan + meuble total 2380 EUR HT dans le projet',frameSaved?.price===2380);

    await resProduct('Gesto','furniture');
    await page.locator('#rg50FType').selectOption('h30');
    await page.locator('#rg50FMat').selectOption('lacquer');
    await page.locator('#rg50FColor').selectOption('Arena');
    await page.locator('#rg50FWidth').fill('50');
    await page.locator('#rg50FLength').fill('80');
    await page.locator('#rg50FHeight').fill('30');
    await page.locator('#rg50FDepth').fill('50');
    await page.waitForFunction(()=>document.querySelector('#resigresConfigurator')?._q?.total===1198);
    await page.locator('.rg50-confirm').click();
    const gestoSaved=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Gesto').at(-1));
    check('Gesto H30 : meuble total 1198 EUR HT dans le projet',gestoSaved?.price===1198);


    // V11.62.11 : parcours pictographique réel de la gamme Tiroirs sur mesure.
    await resProduct('Tiroirs sur mesure','furniture');
    await page.waitForSelector('#rgdrawHeights');
    check('Tiroirs sur mesure : trois hauteurs proposées',(await page.locator('[data-rgdraw-height]').count())===3);
    await page.locator('[data-rgdraw-height="50"]').click();
    check('Tiroirs H50 : 4 configurations graphiques',(await page.locator('[data-rgdraw-variant]').count())===4);
    check('Tiroirs : pictogrammes exacts du catalogue présents',
      (await page.locator('[data-rgdraw-variant="h50-inner-double"] .rgdraw-picto').getAttribute('style')).includes('data:image/png;base64,'));
    await page.locator('[data-rgdraw-variant="h50-inner-double"]').click();
    await page.locator('#rgdrawLength').fill('150');
    await page.locator('#rgdrawDepth').fill('49');
    await page.locator('[data-rgdraw-material="wood-other"]').click();
    await page.locator('#rgdrawColor').selectOption('Nogal US');
    await page.locator('[data-rgdraw-top="separate"]').click();
    await page.locator('#rgdrawTopMaterial').selectOption('wood');
    await page.locator('#rgdrawClassifier').fill('2');
    await page.waitForFunction(()=>document.querySelector('#resigresConfigurator')?._q?.total===3749);
    const drawersQuote=await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q);
    check('Tiroirs H50 double intérieur : caisson 2910 + top 641 + classeurs 198',
      drawersQuote.status==='automatic'&&drawersQuote.basePrice===2910&&drawersQuote.topPrice===641&&drawersQuote.total===3749);
    await page.locator('#rgdrawDepth').fill('52');
    check('Tiroirs : profondeur au-delà de 51 cm refusée',
      (await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q)).status==='pending');
    await page.locator('#rgdrawDepth').fill('49');
    await page.locator('.rg50-confirm').click();
    const drawerSaved=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Tiroirs sur mesure').at(-1));
    check('Tiroirs avec top : prix total exact enregistré dans le projet',
      drawerSaved?.price===3749&&drawerSaved.resigresConfiguration?.topType==='separate');

    await resProduct('Tiroirs sur mesure','furniture');
    await page.locator('[data-rgdraw-height="30"]').click();
    await page.locator('[data-rgdraw-variant="h30-single"]').click();
    await page.locator('#rgdrawLength').fill('100');
    await page.locator('#rgdrawDepth').fill('50');
    await page.locator('[data-rgdraw-material="lacquer"]').click();
    await page.locator('#rgdrawColor').selectOption('Arena');
    await page.locator('[data-rgdraw-top="integrated"]').click();
    await page.locator('#rgdrawTopMaterial').selectOption('lacquer');
    await page.waitForFunction(()=>document.querySelector('#resigresConfigurator')?._q?.total===848);
    check('Tiroirs H30 simple : caisson 718 + top intégré 130',
      (await page.evaluate(()=>document.querySelector('#resigresConfigurator')._q)).topPrice===130);
    await page.locator('.rg50-confirm').click();
    report.resigresDrawers={doubleTotal:drawersQuote.total,singleTotal:848};

    const recor=await page.evaluate(()=>{const p=CATALOG.find(x=>isRecorBathRequiringFeet(x)&&recorCompatibleFeet(x).length);return {reference:p.reference,key:productKey(p)};});
    await page.evaluate(p=>addCatalogProduct(p.reference,state.rooms[0]?.id,p.key),recor);
    await page.waitForSelector('#recorGuidedConfigurator [data-recor-select="feet"]');
    check('Recor : configurateur guidé ouvert depuis un article catalogue',
      (await page.locator('#recorGuidedConfigurator .recor-cat').count())===4);
    await page.locator('#recorGuidedConfigurator [data-recor-select="feet"]').selectOption({index:1});
    await page.locator('#recorGuidedConfigurator .recor-add-btn').click();
    await page.waitForFunction(ref=>state.selected.some(x=>x.manufacturer==='Recor'&&x.reference===ref),recor.reference);
    const bath=await page.evaluate(ref=>{
      const p=state.selected.find(x=>x.manufacturer==='Recor'&&x.reference===ref);
      const support=state.selected.filter(x=>x.accessoryFor===p?.id&&['Pieds Recor','Socles Recor'].includes(x.collection));
      return {exists:!!p,support:support.length,configured:!!p?.recorConfiguration,photo:!!p?.pdfImage};
    },recor.reference);
    check('Recor : baignoire, support et image dans le dossier client',
      bath.exists&&bath.support===1&&bath.configured&&bath.photo);
    const families=await page.evaluate(()=>CATALOG.filter(x=>x.manufacturer==='Sira Concrete').map(x=>({reference:x.reference,key:productKey(x),collection:x.collection})));
    report.sira=[];
    for(const family of families){
      await page.evaluate(p=>addCatalogProduct(p.reference,state.rooms[0]?.id,p.key),family);
      await page.waitForSelector('#siraTariffModal .sira-model');
      const n=await page.locator('#siraTariffModal .sira-model').count();const expected=modelData.models.filter(m=>m.collection===family.collection).length;check('miniatures Sira '+family.collection,n===expected&&n>0);
      await page.waitForFunction(()=>document.querySelector('#siraTariffModal .sira-preview img'));
      const before=await page.locator('#siraTariffModal .sira-preview img').getAttribute('src');
      await page.locator('#siraTariffModal .sira-color').selectOption('OB');
      await page.waitForFunction(previous=>document.querySelector('#siraTariffModal .sira-preview img')?.getAttribute('src')!==previous,before);
      const after=await page.locator('#siraTariffModal .sira-preview img').getAttribute('src');check('pigment Sira '+family.collection,before!==after&&after.includes('siraconcrete.com/'));
      report.sira.push({family:family.collection,models:n,before,after});
      await page.locator('#siraTariffModal .sira-add').click();
      const selected=await page.evaluate(()=>state.selected.filter(x=>x.manufacturer==='Sira Concrete'&&!x.accessoryFor).at(-1));check('Sira conserve finition au projet '+family.collection,selected.finishCode==='OB'&&selected.remoteImageUrl===after);
    }
    const roughIn=await page.evaluate(()=>{
      // Test both the current tariff (a code alone does not price the body) and
      // existing, explicitly priced records whose exact body still matches.
      const p=CATALOG.find(p=>p.manufacturer==='Alpi'&&p.internalReference&&Number(p.internalPrice||0)===0&&Number(catalogIndex.get('Alpi|'+p.internalReference)?.price)>0);
      if(!p)throw Error('Missing current Alpi fixture with body code but no assembly price');
      const room=state.rooms[0]?.id,body=catalogIndex.get('Alpi|'+p.internalReference);
      const unpriced=createSelectedProductRecord(p,room);
      commitSelectedRecords([unpriced]);
      const unpricedDoesNotAddBody=!state.selected.some(x=>x.accessoryFor===unpriced.id);
      removeProduct(unpriced.id);
      const rec=createSelectedProductRecord({...p,internalPrice:Number(body.price),totalPrice:Number(p.price)+Number(body.price)},room);
      commitSelectedRecords([rec]);setProductQuantity(rec.id,3);
      const children=state.selected.filter(x=>x.accessoryFor===rec.id);
      const total=children.reduce((sum,x)=>sum+Number(x.price),Number(rec.price));
      const before=state.selected.length;reconcileProjectRoughIns();
      const idempotent=state.selected.length===before;
      removeProduct(rec.id);
      return {unpricedDoesNotAddBody,children:children.length,quantity:children[0]?.quantity,total,
        expected:Number(p.price)+Number(body.price),idempotent,removed:!state.selected.some(x=>x.id===rec.id||x.accessoryFor===rec.id)};
    });
    report.roughIn=roughIn;check('corps ALPI sans tarif : pas de ligne chiffrée inventée',roughIn.unpricedDoesNotAddBody);
    check('corps ALPI à prix confirmé : quantité, tarif et suppression',roughIn.children===1&&roughIn.quantity===3&&Math.abs(roughIn.total-roughIn.expected)<0.001&&roughIn.idempotent&&roughIn.removed);

    // V11.62.3: exercise actual browser route, beyond static unit checks.
    const guideDocs=await page.evaluate(()=>{
      const synthetic={manufacturer:'Hotbath',reference:'TEST-DOCUMENTS',base:'TEST-DOCUMENTS',
        designation:'Test conservation fichiers fabricant',category:'Lavabo',price:555,totalPrice:555,
        technicalSheetUrl:'https://hotbath.it/tests/specs.pdf',installationGuideUrl:'https://hotbath.it/tests/installation.pdf',
        drawingUrl:'https://hotbath.it/tests/drawing.pdf'};
      const rec=createSelectedProductRecord(synthetic,state.rooms[0]?.id||'');
      return {sheet:rec.technicalSheetUrl,installation:rec.installationGuideUrl,drawing:rec.drawingUrl};
    });
    check('PDF fabricant conservé à ajout',guideDocs.sheet.endsWith('/specs.pdf')&&guideDocs.installation.endsWith('/installation.pdf')&&guideDocs.drawing.endsWith('/drawing.pdf'));
    await page.waitForFunction(()=>CATALOG.some(p=>p.manufacturer==='Hotbath'&&p.collection==='Archie'),{timeout:20000});
    await page.evaluate(()=>{
      showView('catalog');
      const select=document.querySelector('#manufacturerFilter');
      select.value='Hotbath';select.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await page.waitForSelector('.manufacturer-guide-open');
    await page.locator('.manufacturer-guide-open').click();
    await page.waitForSelector('#manufacturerGuidedSelector.hotbath-galassia-modal');
    await page.waitForSelector('#manufacturerGuidedSelector .hotbath-collections [data-collection="Cobber"]');
    check('Hotbath : 12 collections dans la colonne Galassia',
      await page.locator('#manufacturerGuidedSelector .hotbath-collections [data-collection]').count()===12);
    await page.locator('#manufacturerGuidedSelector [data-collection="Cobber"]').click();
    try {
      await page.waitForSelector('#manufacturerGuidedSelector .hotbath-categories [data-category="3593"]');
    } catch (e) {
      // Diagnose real modal state without replacing or skipping the category assertion.
      const diagnostic=await page.evaluate(()=>{
        const modal=document.querySelector('#manufacturerGuidedSelector');
        return {
          modal:!!modal,activeCollection:modal?.querySelector('.hotbath-collections .active')?.getAttribute('data-collection'),
          collections:[...modal?.querySelectorAll('.hotbath-collections [data-collection]')||[]].map(x=>x.getAttribute('data-collection')),
          categories:[...modal?.querySelectorAll('.hotbath-categories [data-category]')||[]].map(x=>({id:x.getAttribute('data-category'),label:x.textContent?.trim()})),
          categoryHtml:modal?.querySelector('.hotbath-categories')?.innerHTML?.slice(0,500),
          modelCount:modal?.querySelectorAll('.hotbath-models [data-model]').length||0
        };
      });
      console.error('Hotbath Cobber category timeout diagnostic:',JSON.stringify(diagnostic));
      throw e;
    }
    check('Cobber : catégories tarifaires conservées',
      await page.locator('#manufacturerGuidedSelector .hotbath-categories [data-category]').count()>=6);
    await page.locator('#manufacturerGuidedSelector [data-category="3593"]').click();
    await page.waitForSelector('#manufacturerGuidedSelector .hotbath-models [data-model="CB003C"]');
    for(const code of ['CB003C','CB003S','CB003MC','CB003MS']){
      check('Hotbath Cobber : modèle '+code,
        await page.locator('#manufacturerGuidedSelector .hotbath-models [data-model="'+code+'"]').count()===1);
    }
    const photoSources=await page.locator('#manufacturerGuidedSelector .hotbath-models [data-model="CB003C"] img').count();
    check('Hotbath Cobber : source fabricant dédiée visible',photoSources===1);
    await page.locator('#manufacturerGuidedSelector .hotbath-models [data-model="CB003C"]').click();
    await page.waitForSelector('#manufacturerGuidedSelector .hotbath-selection .hotbath-variant');
    check('Hotbath : détail Galassia avec prix et variantes',
      await page.locator('#manufacturerGuidedSelector .hotbath-selection .galassia-summary').count()===1);
    // Visual regression on the exact complaint: CB009EXT.BCP must show its
    // compatible tariffed body HB009 and negotiated 55% supplier discount.
    await page.locator('#manufacturerGuidedSelector [data-category="3635"]').click();
    await page.locator('#manufacturerGuidedSelector .hotbath-models [data-model="CB009"]').click();
    await page.locator('#manufacturerGuidedSelector .hotbath-variant').selectOption('CB009EXT.BCP');
    const cb009Panel=await page.locator('#manufacturerGuidedSelector .hotbath-selection').innerText();
    const cb009Number=cb009Panel.replace(/[\s\u00a0\u202f]/g,'');
    check('Hotbath Cobber CB009 : corps HB009 et prix 540 € HT visibles',
      cb009Panel.includes('HB009')&&cb009Number.includes('540,00'));
    check('Hotbath Cobber CB009 : remise 55 % au lieu de 50 %',
      cb009Panel.includes('55 %')&&!cb009Panel.includes('Remise d’achat fournisseur\n50 %'));
    check('Hotbath CB009 : 676 + 540 = 1 216 € public et 547,20 € achat',
      cb009Number.includes('1216,00')&&cb009Number.includes('547,20'));
    check('Hotbath CB009 : configuration complète ajoutable',
      await page.locator('#manufacturerGuidedSelector .hotbath-add').isEnabled());
    await page.locator('#manufacturerGuidedSelector .hotbath-add').click();
    await page.locator('#manufacturerGuidedSelector.hotbath-galassia-modal').waitFor({state:'detached'});
    const cb009Quote=await page.evaluate(()=>{
      const p=state.selected.find(x=>x.manufacturer==='Hotbath'&&x.reference==='CB009EXT.BCP');
      const c=p?state.selected.find(x=>x.accessoryFor===p.id&&x.reference==='HB009'):null;
      return {parent:!!p,body:!!c,public:(Number(p?.price)||0)+(Number(c?.price)||0),
        purchase:(p?purchaseCostFor(p):0)+(c?purchaseCostFor(c):0),
        discount:p?.purchaseDiscount,bodyDiscount:c?.purchaseDiscount};
    });
    check('Hotbath CB009 : deux lignes de devis, remises effectives et coût net '+JSON.stringify(cb009Quote),
      cb009Quote.parent&&cb009Quote.body&&cb009Quote.public===1216&&
      Math.abs(cb009Quote.purchase-547.2)<.02&&
      cb009Quote.discount===55&&cb009Quote.bodyDiscount===55);
    await page.evaluate(()=>{
      const p=state.selected.find(x=>x.reference==='CB009EXT.BCP'&&x.manufacturer==='Hotbath');
      if(p)removeProduct(p.id);
    });
    await page.locator('.manufacturer-guide-open').click();
    await page.waitForSelector('#manufacturerGuidedSelector .hotbath-categories [data-category]');
    await page.locator('#manufacturerGuidedSelector [data-collection="Archie"]').click();
    await page.locator('#manufacturerGuidedSelector [data-category="3521"]').click();
    await page.waitForSelector('#manufacturerGuidedSelector .hotbath-models [data-model="AR033"]');
    const modelImg=page.locator('#manufacturerGuidedSelector .hotbath-models [data-model="AR033"] img');
    const url=await modelImg.getAttribute('src');
    check('Hotbath Italie : image AR033 associée au modèle exact',
      (url?.includes('hotbath.it/documents/')&&url.includes('/AR033_'))||url?.includes('hotbath.com/images/compano/AR033/'));
    const priced=page.locator('#manufacturerGuidedSelector .hotbath-models [data-model="AR003"]');
    await priced.click();
    await page.waitForSelector('#manufacturerGuidedSelector .hotbath-variant');
    const chosenRef=await page.locator('#manufacturerGuidedSelector .hotbath-variant').inputValue();
    const selectionText=await page.locator('#manufacturerGuidedSelector .hotbath-selection').innerText();
    check('Hotbath Italie : tarif réel et référence tarif conservés',Boolean(chosenRef)&&selectionText.includes(chosenRef));
    await page.locator('#manufacturerGuidedSelector .galassia-close').click();

    // Naxani 2026 manufacturer PDF: exact reference, compatibility, linked quote items.
    await page.evaluate(()=>{
      HydroManufacturerGuide.open('Naxani',catalogIndex.maker('Naxani'),state.rooms[0]?.id,
        p=>addNaxaniConfigured(p,state.rooms[0]?.id));
    });
    await page.waitForSelector('.nax-modal [data-collection="Aalto"]');
    check('Naxani : sous-catégories visuelles bois, laqué, compléments et plans',
      await page.locator('.nax-modal [data-family]').count()===7);
    await page.locator('.nax-modal [data-collection="Aalto"]').click();
    await page.locator('.nax-modal [data-input="width"]').selectOption('80');
    await page.locator('.nax-modal [data-input="reference"]').selectOption('504086');
    const excludedAlma=await page.locator('.nax-modal [data-input="plan"] option').evaluateAll(xs=>xs.some(x=>x.textContent.includes('Alma')));
    check('Naxani : Aalto exclut plan Alma du PDF',!excludedAlma);
    await page.locator('.nax-modal [data-input="plan"]').selectOption('572329');
    await page.locator('.nax-modal [data-input="drain"]').selectOption('579861');
    const naText=await page.locator('.nax-modal .nax-totals').innerText();
    check('Naxani : composition Aalto + Aran + bonde tarifée',naText.includes('2 524')||naText.includes('2 524'));
    await page.locator('.nax-modal .nax-add').click();
    await page.waitForSelector('.nax-modal',{state:'detached'});
    const firstNaxani=await page.evaluate(()=>{
      const p=state.selected.find(x=>x.manufacturer==='Naxani'&&x.reference==='504086');
      const linked=state.selected.filter(x=>x.accessoryFor===p?.id);
      return {main:!!p,linked:linked.map(x=>x.reference).sort(),total:(Number(p?.price)||0)+linked.reduce((n,x)=>n+Number(x.price),0)};
    });
    check('Naxani : 3 lignes liées en projet, prix 2026 exact',
      firstNaxani.main&&firstNaxani.linked.join(',')==='572329,579861'&&firstNaxani.total===2524);
    await page.evaluate(()=>{
      const p=state.selected.find(x=>x.manufacturer==='Naxani'&&x.reference==='504086');
      if(p)removeProduct(p.id);
    });
    await page.evaluate(()=>{
      HydroManufacturerGuide.open('Naxani',catalogIndex.maker('Naxani'),state.rooms[0]?.id,
        p=>addNaxaniConfigured(p,state.rooms[0]?.id));
    });
    await page.waitForSelector('.nax-modal [data-collection="Aalto"]');
    await page.locator('.nax-modal [data-collection="Aalto"]').click();
    await page.locator('.nax-modal [data-input="reference"]').selectOption('504086');
    await page.locator('.nax-modal [data-mode="separate"]').click();
    // The modular Naxani UI selects the plan collection pictogram before the exact tariff SKU.
    await page.locator('.nax-modal [data-plan-collection="Solid Surface"]').click();
    await page.locator('.nax-modal [data-input="plan"]').selectOption('515037');
    await page.locator('.nax-modal [data-input="basin"]').selectOption('570011');
    await page.locator('.nax-modal .nax-add').click();
    await page.waitForSelector('.nax-modal',{state:'detached'});
    const secondNaxani=await page.evaluate(()=>{
      const p=state.selected.find(x=>x.manufacturer==='Naxani'&&x.reference==='504086');
      const linked=state.selected.filter(x=>x.accessoryFor===p?.id);
      return {main:!!p,refs:linked.map(x=>x.reference).sort(),total:(Number(p?.price)||0)+linked.reduce((n,x)=>n+Number(x.price),0)};
    });
    check('Naxani : plan 80 cm + vasque à poser sur lignes de devis séparées',
      secondNaxani.main&&secondNaxani.refs.join(',')==='515037,570011'&&secondNaxani.total===2925);
    await page.evaluate(()=>{
      const p=state.selected.find(x=>x.manufacturer==='Naxani'&&x.reference==='504086');
      if(p)removeProduct(p.id);
      // The Naxani quote intentionally opens Project; restore the catalogue for
      // the existing Hidrobox manufacturer-launcher browser checks.
      showView('catalog');
    });

    // Naxani 2026: verify the actual stand-alone Daro double-top workflow,
    // its model picture/diagram and the stored linked customer record.
    await page.evaluate(()=>{
      HydroManufacturerGuide.open('Naxani',catalogIndex.maker('Naxani'),state.rooms[0]?.id,
        p=>addNaxaniConfigured(p,state.rooms[0]?.id));
    });
    await page.locator('.nax-modal [data-family="plan-integre"]').click();
    await page.locator('.nax-modal [data-collection="Daro"]').click();
    await page.locator('.nax-modal [data-input="standaloneSinkCount"]').selectOption('2');
    check('Naxani : Daro propose les 4 références double vasque officielles',
      await page.locator('.nax-modal [data-standalone-plan-ref]').count()===4);
    await page.locator('.nax-modal [data-standalone-plan-ref="574996"]').click();
    check('Naxani : Daro 140 cm double vasque référence 574996 sélectionnable',
      (await page.locator('.nax-modal [data-input="reference"]').inputValue())==='574996' &&
      await page.locator('.nax-modal .nax-add').isEnabled());
    const mediaDaro=await page.locator('.nax-modal .nax-standalone-top').evaluate(el=>({
      photo:el.querySelector('img')?.getAttribute('src')||'',
      paired:!!el.querySelector('[data-naxani-paired-model="Daro"]'),
      diagram:!!el.querySelector('.nax-plan-technical')
    }));
    check('Naxani : photo du modèle Daro et dessin technique liés',
      mediaDaro.paired&&mediaDaro.diagram&&/\/daro-02-scaled\.jpg/.test(mediaDaro.photo));
    const drw=await page.request.get(base+'/api/naxani-plan-drawing?model=Daro');
    check('Naxani : dessin technique découpé Daro accessible en PNG',
      drw.status()===200&&/image\/png/i.test(drw.headers()['content-type']||''));
    await page.locator('.nax-modal .nax-add').click();
    await page.waitForSelector('.nax-modal',{state:'detached'});
    const savedDaro=await page.evaluate(()=>{
      const p=state.selected.find(x=>x.manufacturer==='Naxani'&&x.reference==='574996');
      return p&&{count:p.naSinkCount,width:p.naWidth,price:p.price,
        drawing:p.drawingUrl,photo:p.image,media:p.naxaniPlanMedia};
    });
    check('Naxani : double vasque Daro sauvegardée avec photo et plan dans le projet',
      savedDaro?.count===2&&savedDaro?.width===140&&savedDaro?.price===1304&&
      savedDaro?.drawing?.includes('model=Daro')&&savedDaro?.photo?.includes('daro-02-scaled.jpg'));
    await page.evaluate(()=>{
      const p=state.selected.find(x=>x.manufacturer==='Naxani'&&x.reference==='574996');
      if(p)removeProduct(p.id);
      showView('catalog');
    });
    // A double plan must also remain available in a 140 cm furniture assembly.
    await page.evaluate(()=>{
      HydroManufacturerGuide.open('Naxani',catalogIndex.maker('Naxani'),state.rooms[0]?.id,
        p=>addNaxaniConfigured(p,state.rooms[0]?.id));
    });
    await page.locator('.nax-modal [data-collection="Aalto"]').click();
    await page.locator('.nax-modal [data-input="width"]').selectOption('140');
    await page.locator('.nax-modal [data-input="basinCount"]').selectOption('2');
    await page.locator('.nax-modal [data-plan-collection="Daro"]').click();
    check('Naxani : Daro 140 cm double vasque disponible avec meuble Aalto 140',
      await page.locator('.nax-modal [data-plan-ref="574996"]').count()===1);
    await page.locator('.nax-modal [data-plan-ref="574996"]').click();
    check('Naxani : association meuble 140 + Daro double vasque chiffrée',
      await page.locator('.nax-modal .nax-add').isEnabled() &&
      (await page.locator('.nax-modal .nax-selected-plan').innerText()).includes('140'));
    await page.locator('.nax-modal .nax-close').click();

    // V11.64 — Gessi-inspired guide validation in a REAL Chromium DOM on desktop/mobile.
    // Synthetic tariff rows are used so the exact selected object and price can be asserted
    // without mutating a user project. Official finish imagery is resolved by existing assets.
    for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
      await page.setViewportSize(viewport);
      for(const spec of [
        {brand:'Lefroy Brooks',collection:'Collection test variantes',base:'TEST9751',first:'TEST9751-CP',second:'TEST9751-NK',finish1:'CP',finish2:'NK'},
        {brand:'Zucchetti',collection:'Octo',base:'ZOC564',first:'ZOC564.C40',second:'ZOC564.C50',finish1:'C40',finish2:'C50'}
      ]){
        await page.evaluate(spec=>{
          const rows=[
            {manufacturer:spec.brand,collection:spec.collection,base:spec.base,reference:spec.first,finishCode:spec.finish1,finish:'Finition 1',designation:'Mitigeur d’essai',category:'Lavabo',price:411,totalPrice:411},
            {manufacturer:spec.brand,collection:spec.collection,base:spec.base,reference:spec.second,finishCode:spec.finish2,finish:'Finition 2',designation:'Mitigeur d’essai',category:'Lavabo',price:522,totalPrice:522}
          ];
          window.__visualGuideRows=rows;window.__visualGuideAdded=null;
          HydroManufacturerGuide.open(spec.brand,rows,'browser-test',p=>{
            window.__visualGuideAdded={same:rows.includes(p),reference:p.reference,price:p.price};
          });
        },spec);
        // Select the isolated fixture, not the first live indexed manufacturer model.
        await page.locator('#manufacturerGuidedSelector [data-go="collection"][data-value="'+spec.collection+'"]').click();
        await page.locator('#manufacturerGuidedSelector [data-go="category"]').first().click();
        await page.locator('#manufacturerGuidedSelector [data-go="model"][data-value="'+spec.base+'"]').click();
        const tiles=page.locator('#manufacturerGuidedSelector [data-mg-finish]');
        await tiles.first().waitFor();
        check('V11.64 deux variantes visuelles '+spec.brand+' '+viewport.width,await tiles.count()===2);
        const first=page.locator('#manufacturerGuidedSelector [data-mg-finish]').first();
        const second=page.locator('#manufacturerGuidedSelector [data-mg-finish]').last();
        check('V11.64 sélection initiale '+spec.brand,await first.getAttribute('aria-pressed')==='true');
        await second.click();
        check('V11.64 finition/référence mise à jour '+spec.brand,
          await second.getAttribute('aria-pressed')==='true'&&
          (await page.locator('#manufacturerGuidedSelector .mg-finalref').innerText()).includes(spec.second));
        check('V11.64 prix original '+spec.brand,(await page.locator('#manufacturerGuidedSelector .mg-price').innerText()).includes('522'));
        check('V11.64 une photographie principale maximum '+spec.brand,
          await page.locator('#manufacturerGuidedSelector .mg-photo img').count()<=1);
        const layout=await page.locator('#manufacturerGuidedSelector').evaluate(x=>({
          overflow:x.querySelector('.mg-dialog').scrollWidth>x.querySelector('.mg-dialog').clientWidth,
          background:getComputedStyle(x.querySelector('.mg-header')).backgroundColor,
          grid:getComputedStyle(x.querySelector('.mg-visual-finishes')).display
        }));
        check('V11.64 présentation harmonisée sans débordement '+spec.brand+' '+viewport.width,
          !layout.overflow&&layout.background==='rgb(33, 36, 32)'&&layout.grid==='grid');
        await page.locator('#manufacturerGuidedSelector #mgAdd').click();
        const added=await page.evaluate(()=>window.__visualGuideAdded);
        check('V11.64 ajout conserve objet et prix '+spec.brand,
          added?.same&&added.reference===spec.second&&added.price===522);
      }
    }
    await page.setViewportSize({width:1440,height:1000});


    // V11.64.8 — entrypoint visible in the catalogue, before choosing a priced SKU.
    await page.evaluate(()=>{
      const selector=document.querySelector('#manufacturerFilter');
      selector.value='Hidrobox';
      selector.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await page.waitForSelector('.hidrobox-catalog-launcher .hidrobox-category-open',{timeout:20000});
    check('Hidrobox visible catalogue launcher: nine clickable product types',
      await page.locator('.hidrobox-catalog-categories .hidrobox-category-open').count()===9);
    await page.locator('.hidrobox-catalog-categories [data-hidrobox-category="vasques-a-poser"]').click();
    await page.waitForSelector('#hidroboxGuided [data-kind="collection"][data-choice="spot"]',{timeout:20000});
    check('Hidrobox direct category opens the official Spot washbasin collection',
      await page.locator('#hidroboxGuided [data-kind="collection"]').count()===1);
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="bains-encastres"]').click();
    check('Hidrobox navigation changes from washbasins to two built-in bathtub collections',
      JSON.stringify(await page.locator('#hidroboxGuided [data-kind="collection"]').evaluateAll(xs=>xs.map(x=>x.dataset.choice)))===
      JSON.stringify(['beta-fusion','beta-evoque']));
    await page.locator('#hidroboxGuided .hidrobox-close').click();
    await page.evaluate(()=>{
      const selector=document.querySelector('#manufacturerFilter');
      selector.value='';
      selector.dispatchEvent(new Event('change',{bubbles:true}));
    });

    // V11.63.3 — real Chromium navigation to the official manufacturer CAD links.
    await page.evaluate(()=>HydroHidroboxConfigurator.open({manufacturer:'Hidrobox'},state.rooms[0]?.id||''));
    await page.waitForSelector('#hidroboxGuided [data-kind="family"][data-choice="receveurs"]',{timeout:20000});
    check('Hidrobox official : nine product classes, in website order',
      JSON.stringify(await page.locator('#hidroboxGuided [data-kind="family"]').evaluateAll(xs=>xs.map(x=>x.dataset.choice)))===
      JSON.stringify(['receveurs','panneaux','accessoires','vasques-suspendues','vasques-a-poser','vasques-sur-pied','plans','bains-ilot','bains-encastres']));
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="receveurs"]').click();
    check('Hidrobox official : 11 shower collections and real site order',
      JSON.stringify(await page.locator('#hidroboxGuided [data-kind="collection"]').evaluateAll(xs=>xs.map(x=>x.dataset.choice)))===
      JSON.stringify(['neo-plus','line','twins','one','pure','quadro','arq','unique','iconik','loovers','falcon']));
    // V11.64.7 — each photograph belongs to one verified official collection, never all SKUs.
    check('Hidrobox 30 photos officielles vérifiées, Falcon en repli neutre',
      await page.evaluate(()=>Object.keys(HydroManufacturerMediaIndex.files.Hidrobox).length)===30&&
      await page.locator('#hidroboxGuided [data-kind="collection"] img').count()===10&&
      await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="falcon"] img').count()===0);
    check('Hidrobox Neo Plus et Line : deux photos constructeur distinctes',
      (await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="neo-plus"] img').getAttribute('src'))?.includes('Neo-Plus_Thumbnail')&&
      (await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="line"] img').getAttribute('src'))?.includes('Line_Thumbnail')&&
      await page.locator('#hidroboxGuided .hidrobox-photo-scope').count()===10);
    await page.locator('#hidroboxGuided [data-kind="collection"]').filter({hasText:'Neo Plus'}).first().click();
    await page.waitForSelector('#hidroboxGuided a[href$="BIMobject-Shower-tray-Neo-Plus.zip"]');
    check('Hidrobox Neo Plus : lien BIM officiel visible',
      await page.locator('#hidroboxGuided a[href$="BIMobject-Shower-tray-Neo-Plus.zip"]').getAttribute('target')==='_blank');
    check('Hidrobox Neo Plus : exemple 3D de la bonne taille identifié',
      await page.locator('#hidroboxGuided a[href$="Neo-Plus-80x140x3-1.zip"]').innerText().then(s=>s.includes('80 × 140 × 3 cm')));
    check('Hidrobox Neo Plus : photo de collection et non catégorie',
      (await page.locator('#hidroboxGuided .hidrobox-neo-hero img').getAttribute('src'))?.includes('Neo-Plus_Thumbnail')&&
      (await page.locator('#hidroboxGuided .hidrobox-neo-hero small').innerText()).includes('non contractuelles'));
    // V11.64.4 visual choice controls: real DOM and existing Neo Plus tariff engine.
    const neoMaterial=page.locator('#hidroboxGuided [data-hidrobox-target="hnMaterial"]');
    check('Hidrobox Neo Plus : matière par cartes visuelles',await neoMaterial.count()===2);
    const neoScene=page.locator('#hidroboxGuided [data-hidrobox-target="hnMaterial"][data-hidrobox-value="Scene"]');
    await neoScene.click();
    check('Hidrobox Neo Plus : carte met à jour le select tarifaire et le groupe de couleur',
      (await page.locator('#hidroboxGuided #hnMaterial').inputValue())==='Scene'&&
      (await page.locator('#hidroboxGuided #hnGroup').inputValue())==='BLA'&&
      (await page.locator('#hidroboxGuided [data-hidrobox-target="hnMaterial"][aria-pressed="true"]').count())===1);
    await page.locator('#hidroboxGuided [data-hidrobox-target="hnMaterial"][data-hidrobox-value="Kromat"]').click();
    check('Hidrobox Neo Plus : retour à Kromat rétablit sa matrice de couleurs',
      (await page.locator('#hidroboxGuided #hnMaterial').inputValue())==='Kromat'&&
      (await page.locator('#hidroboxGuided #hnGroup').inputValue())==='BAS');
    await page.locator('[data-hidrobox-target="hnForm"][data-hidrobox-value="angularL"]').click();
    check('Neo Plus Angular L only offers the published Ardoise texture and exact reference',
      await page.locator('#hnTexture').inputValue()==='Ardoise'&&
      await page.locator('#hnTexture option').count()===1&&
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('SNEC0181')&&
      await page.locator('#hnAdd').isEnabled());
    check('Neo Plus : option découpe spéciale +10 % source OPSH0018 visible',
      await page.locator('#hidroboxGuided #hnSpecialCut').count()===1);
    const neoPriceBefore=await page.locator('#hidroboxGuided .hidrobox-result b').innerText();
    await page.locator('#hidroboxGuided #hnSpecialCut').check();
    const neoPriceAfter=await page.locator('#hidroboxGuided .hidrobox-result b').innerText();
    const toNeoPrice=v=>Number(v.replace(/[^0-9,.]/g,'').replace(/\./g,'').replace(',','.'));
    check('Neo Plus : 10 % recalculé depuis tarif fournisseur et exigence plan technique visible',
      toNeoPrice(neoPriceAfter)>toNeoPrice(neoPriceBefore)&&
      (await page.locator('#hidroboxGuided .hidrobox-result small').innerText()).includes('découpe')&&
      await page.locator('#hidroboxGuided #hnAdd').isEnabled());
    await page.locator('#hidroboxGuided #hnGrille').selectOption('Point Trend');
    await page.locator('#hidroboxGuided [data-hidrobox-target="hnBonde"][data-hidrobox-value="Verticale"]').click();
    const neoOptionsPrice=toNeoPrice(await page.locator('#hidroboxGuided .hidrobox-result b').innerText());
    check('Neo Plus : grille Point Trend +25 € et bonde verticale +51 €, une seule majoration de 4 %',
      Math.abs(neoOptionsPrice-toNeoPrice(neoPriceAfter)-79.04)<0.011&&
      (await page.locator('#hidroboxGuided .hidrobox-result small').innerText()).includes('Grille/bonde/découpe'));
    await page.locator('#hidroboxGuided .hidrobox-back').click();
    await page.locator('#hidroboxGuided [data-kind="collection"]').filter({hasText:'Line'}).first().click();
    await page.waitForSelector('#hidroboxGuided a[href$="STL-Line-Hidrobox.zip"]');
    check('Hidrobox Line : BIM et modèle 3D de famille affichés',
      await page.locator('#hidroboxGuided a[href$="BIMobject-Shower-tray-Line-X-Scene-Smooth.zip"]').count()===1 &&
      await page.locator('#hidroboxGuided a[href$="STL-Line-Hidrobox.zip"]').count()===1);
    check('Hidrobox Line : options de dimensions et de matière conservées',
      await page.locator('#hidroboxGuided [data-facet]').count()>0&&
      await page.locator('#hidroboxGuided .hidrobox-neo-hero img').count()<=1);
    // The manufacturer percentage surcharge must be offered and actually reprice the selected LINE SKU.
    check('Hidrobox Line : découpes spéciales 10 % disponibles avec référence constructeur OPSH0018',
      await page.locator('#hidroboxGuided [data-hb-tray-option="cut"] option[value="special"]').count()===1&&
      (await page.locator('#hidroboxGuided [data-hb-tray-option="cut"] option[value="special"]').innerText()).includes('10 %'));
    const linePriceBefore=(await page.locator('#hidroboxGuided .hidrobox-result b').innerText())
      .replace(/[\s\u202f\u00a0]/g,'').replace(/[^0-9,.-]/g,'').replace(/\./g,'').replace(',','.');
    await page.locator('#hidroboxGuided [data-hb-tray-option="cut"]').selectOption('special');
    const linePriceAfter=(await page.locator('#hidroboxGuided .hidrobox-result b').innerText())
      .replace(/[\s\u202f\u00a0]/g,'').replace(/[^0-9,.-]/g,'').replace(/\./g,'').replace(',','.');
    check('Hidrobox Line : le supplément 10 % modifie effectivement le prix et le récapitulatif',
      Number(linePriceAfter)>Number(linePriceBefore)&&
      (await page.locator('#hidroboxGuided .hidrobox-result small').innerText()).includes('Options fabricant'));
    // Hidrobox 2026: supplier special pieces are not synthetic category refs.
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="accessoires"]').click();
    await page.waitForSelector('#hidroboxGuided [data-kind="unmapped"]',{timeout:20000});
    await page.locator('#hidroboxGuided [data-kind="unmapped"]').first().click();
    check('Hidrobox special pieces: all 1360 source SKU prices are registered',
      await page.evaluate(()=>window.HydroHidroboxSpecialParts2026?.rows?.length===1360));
    check('Hidrobox special pieces: real SKU and source price appear in the configurator',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('SCOC0001')&&
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('247,52'));
    check('Hidrobox special pieces: real centimeter fields, reference, price and project-add enabled',
      await page.locator('#hidroboxGuided #huExactwidth').inputValue()==='20'&&
      await page.locator('#hidroboxGuided #huExactlength').inputValue()==='70'&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('#hidroboxGuided .hidrobox-back').click();
    // Product tree must branch into actual supplier collections, not a flat tariff list.
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="vasques-suspendues"]').click();
    check('Hidrobox official : 9 wall-mounted washbasin collections',
      await page.locator('#hidroboxGuided [data-kind="collection"]').count()===9);
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="program"]').click();
    await page.waitForSelector('#hidroboxGuided [data-hp-number="length"]',{timeout:25000}).catch(async e=>{
      const panel=(await page.locator('#hidroboxGuided').innerText().catch(()=>''));
      const loaded=await page.evaluate(()=>({program:!!window.HydroProgram2026,data:!!window.HydroProgramData,pictures:!!window.HydroTariffPictures}));
      throw new Error('Hidrobox Program readiness: '+JSON.stringify(loaded)+' · panel='+panel.slice(0,900)+' · '+e.message);
    });
    check('Hidrobox Program : dedicated dimension-based tariff and options',
      await page.locator('#hidroboxGuided [data-hp-number]').count()>0&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled()&&
      (await page.locator('#hidroboxGuided .hidrobox-tree-path').innerText()).includes('Program'));
    check('Program uses a plan reference, never a standalone option as the complete product',
      (await page.locator('#hidroboxGuided .hp-breakdown').innerText()).includes('WPRC0043'));
    await page.locator('[data-hp-number="length"]').fill('140');
    await page.locator('[data-hp-number="length"]').press('Tab');
    await page.locator('[data-hp-select="additional"]').selectOption('S25');
    await page.locator('[data-hp="curve"][data-value="LR"]').click();
    await page.locator('[data-hp-select="tap"]').selectOption('OPWB0007');
    check('Program additive pricing and single uplift are visible',
      (await page.locator('#hidroboxGuided .hidrobox-result b').innerText()).replace(/[\s\u202f\u00a0]/g,'').includes('1526,72'));
    await page.locator('[data-hp-number="depth"]').fill('60');
    await page.locator('[data-hp-number="depth"]').press('Tab');
    check('Curve rejects an incompatible depth',await page.locator('#huAdd').isDisabled());
    await page.locator('[data-hp-number="depth"]').fill('50');
    await page.locator('[data-hp-number="depth"]').press('Tab');
    check('Hidrobox Program : photo liée à la collection, sans fausse finition exacte',
      (await page.locator('#hidroboxGuided .hidrobox-neo-hero img').getAttribute('src'))?.includes('Washbasin_Program_Thumbnail')&&
      (await page.locator('#hidroboxGuided .hidrobox-neo-hero small').innerText()).includes('non contractuelles'));
    await page.locator('#hidroboxGuided #huAdd').click();
    const programSaved=await page.evaluate(()=>{
      const p=state.selected.findLast(p=>p.hidroboxConfiguration?.type==='program-2026');
      return JSON.parse(JSON.stringify(p));
    });
    check('Program composition preserves dimensions, source components, reference and total',
      programSaved.reference==='WPRC0044'&&programSaved.price===1526.72&&
      programSaved.hidroboxConfiguration.length===140&&programSaved.hidroboxConfiguration.depth===50&&
      programSaved.hidroboxConfiguration.additional==='S25'&&programSaved.hidroboxConfiguration.curve==='LR'&&
      programSaved.hidroboxConfiguration.components.some(c=>c.reference==='OPWB0001'&&c.rawPrice===215));
    await page.evaluate(p=>HydroHidroboxConfigurator.open(p,p.roomId),programSaved);
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="program"]').click();
    check('Saved Program configuration reopens without resetting dimensions or options',
      await page.locator('[data-hp-number="length"]').inputValue()==='140'&&
      await page.locator('[data-hp-select="additional"]').inputValue()==='S25'&&
      await page.locator('[data-hp="curve"][data-value="LR"]').getAttribute('aria-pressed')==='true');
    await page.locator('#hidroboxGuided .hidrobox-back').click();
    // Artop and Lom source-correct sizing: dimensions, material and texture verified
    // against the imported official FR 2026 tariff (never OCR's sparse columns).
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="lom"]').click();
    await page.waitForSelector('#hidroboxGuided #huExactheight');
    check('Lom 2026: manufacturer 45.5 × 71 × 1.2cm SKU is priceable',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('WLOS0001')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('#hidroboxGuided #huExactwidth').selectOption('50.5');
    await page.locator('#hidroboxGuided #huExactlength').selectOption('141');
    await page.locator('#hidroboxGuided #huExactheight').selectOption('15');
    check('Lom 2026: second depth and height are mapped to the precise WLOS0020 tariff',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('WLOS0020')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('#hidroboxGuided .hidrobox-back').click();
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="plans"]').click();
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="artop"]').click();
    await page.waitForSelector('#hidroboxGuided #huPlanMaterial');
    check('Artop 2026: exact Kromat Lisse 45 × 100 × 1.2 supplier variant',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('CARC0922')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('#hidroboxGuided #huPlanFinish').selectOption('Microtex');
    check('Artop 2026: Microtex selects distinct tariff SKU not Lisse',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('CARC0506')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('#hidroboxGuided #huPlanMaterial').selectOption('Scene');
    check('Artop 2026: Scene white excludes the Microtex references',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('CARC0842')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('#hidroboxGuided #huExactheight').fill('2');
    await page.locator('#hidroboxGuided #huExactheight').press('Tab');
    check('Artop 2026: invalid 2cm height blocks supplier quote',
      await page.locator('#hidroboxGuided #huAdd').isDisabled());
    await page.locator('#hidroboxGuided #huExactheight').fill('3');
    await page.locator('#hidroboxGuided #huExactheight').press('Tab');
    check('Artop 2026: Scene 3cm restores correct supplier SKU',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('CARC0862')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('#hidroboxGuided .hidrobox-back').click();
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="vasques-suspendues"]').click();
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="intim"]').click();
    check('Hidrobox Intim : private site collection has no fictitious quote item',
      await page.locator('#hidroboxGuided .hidrobox-unpriced-collection').count()===1&&
      await page.locator('#hidroboxGuided #huAdd').count()===0);
    check('Hidrobox Intim : photo officielle conservée malgré tarif non importé',
      (await page.locator('#hidroboxGuided .hidrobox-unpriced-photo img').getAttribute('src'))?.includes('Washbasin_Intim_Thumbnail')&&
      await page.locator('#hidroboxGuided #huAdd').count()===0);
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="bains-ilot"]').click();
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="space"]').click();
    try{
      await page.waitForSelector('#hidroboxGuided .hidrobox-space [data-hs="sizeId"]',{timeout:20000});
    }catch(err){
      const diagnostic=await page.locator('#hidroboxGuided').innerText().catch(()=>'(overlay absent)');
      throw new Error('Hidrobox Space navigation: '+String(err.message||err)+' | UI='+diagnostic.slice(0,1100));
    }
    check('Hidrobox Space : only three catalogue dimensions (not 40 × 50)',
      JSON.stringify(await page.locator('#hidroboxGuided [data-hs="sizeId"]').evaluateAll(xs=>xs.map(x=>x.dataset.value)))===
      JSON.stringify(['155','170','180'])&&
      await page.locator('#hidroboxGuided [data-hs="sizeId"]').count()===3);
    check('Hidrobox Space : exact white 155 × 78 × 50, no overflow reference',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('BSPC0001')&&
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).replace(/[\s\u202f\u00a0]/g,'').includes('3616,08'));
    await page.locator('[data-hs="sizeId"][data-value="170"]').click();
    await page.locator('[data-hs="colour"][data-value="BAS"]').click();
    await page.locator('[data-hs="overflow"][data-value="true"]').click();
    check('Hidrobox Space : 170 Plus Colour Basics with overflow price and ref',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('BSPC0010')&&
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).replace(/[\s\u202f\u00a0]/g,'').includes('5784,48'));
    check('Hidrobox Space : no additional exterior colour on Plus Colour',
      await page.locator('#hidroboxGuided [data-hs-select="exterior"]').count()===0);
    await page.locator('#hidroboxGuided #huAdd').click();
    const savedSpace=await page.evaluate(()=>JSON.parse(JSON.stringify(state.selected.findLast(p=>p.hidroboxConfiguration?.type==='space-2026'))));
    check('Hidrobox Space : saves correct reference, dimensions and public tariff',
      savedSpace.reference==='BSPC0010'&&savedSpace.rawTariffPrice===5562&&
      savedSpace.price===5784.48&&savedSpace.hidroboxConfiguration.dimensions.length===170&&
      savedSpace.hidroboxConfiguration.dimensions.width===80&&
      savedSpace.hidroboxConfiguration.overflow===true);
    await page.evaluate(p=>HydroHidroboxConfigurator.open(p,p.roomId),savedSpace);
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="space"]').click();
    await page.waitForSelector('#hidroboxGuided [data-hs="sizeId"][data-value="170"]');
    check('Hidrobox Space : saved composition reopens unchanged',
      await page.locator('[data-hs="sizeId"][data-value="170"]').getAttribute('aria-pressed')==='true'&&
      await page.locator('[data-hs="colour"][data-value="BAS"]').getAttribute('aria-pressed')==='true'&&
      await page.locator('[data-hs="overflow"][data-value="true"]').getAttribute('aria-pressed')==='true');
    await page.locator('#hidroboxGuided .hidrobox-back').click();
    // Previously checked: Beta Evoque in freestanding category.

    check('Hidrobox official : Beta Evoque appears in the freestanding bath branch',
      await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="beta-evoque"]').count()===1);
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="beta-evoque"]').click();
    await page.waitForSelector('#hidroboxGuided .hidrobox-beta-evoque [data-hbev="position"]',{timeout:20000});
    check('Hidrobox Beta Evoque : three visual positions, six published base refs',
      await page.locator('#hidroboxGuided [data-hbev="position"]').count()===3&&
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('BBEC0104')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('[data-hbev="position"][data-value="C"]').click();
    await page.locator('[data-hbev="overflow"][data-value="true"]').click();
    await page.locator('#hidroboxGuided [data-hbev-select="exterior"]').selectOption('OPBT0008');
    check('Hidrobox Beta Evoque : contradictory 650/666 source price blocks quoting',
      await page.locator('#hidroboxGuided #huAdd').isDisabled()&&
      (await page.locator('#hidroboxGuided .hp-errors').innerText()).includes('650')&&
      (await page.locator('#hidroboxGuided .hp-errors').innerText()).includes('666'));
    await page.locator('#hidroboxGuided [data-hbev-select="exterior"]').selectOption('OPBT0009');
    await page.locator('#hidroboxGuided [data-hbev-select="headrest"]').selectOption('OPBT0016');
    check('Hidrobox Beta Evoque : C with overflow plus Special colour and graphite headrest',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('BBEC0108')&&
      (await page.locator('#hidroboxGuided .hidrobox-result b').innerText()).replace(/[\s\u202f\u00a0]/g,'').includes('5870,80')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    await page.locator('#hidroboxGuided #huAdd').click();
    const evoqueSaved=await page.evaluate(()=>JSON.parse(JSON.stringify(state.selected.findLast(p=>p.hidroboxConfiguration?.type==='beta-evoque-2026'))));
    check('Hidrobox Beta Evoque : exact source reference, sum and options survive project save',
      evoqueSaved.reference==='BBEC0108'&&evoqueSaved.price===5870.8&&
      evoqueSaved.hidroboxConfiguration.position==='C'&&evoqueSaved.hidroboxConfiguration.overflow===true&&
      evoqueSaved.hidroboxConfiguration.components.some(c=>c.reference==='OPBT0009'&&c.rawPrice===984));
    await page.evaluate(p=>HydroHidroboxConfigurator.open(p,p.roomId),evoqueSaved);
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="beta-evoque"]').click();
    await page.waitForSelector('#hidroboxGuided .hidrobox-beta-evoque');
    check('Hidrobox Beta Evoque : saved C/overflow/Special colour restores correctly',
      await page.locator('[data-hbev="position"][data-value="C"]').getAttribute('aria-pressed')==='true'&&
      await page.locator('[data-hbev="overflow"][data-value="true"]').getAttribute('aria-pressed')==='true'&&
      await page.locator('[data-hbev-select="exterior"]').inputValue()==='OPBT0009');

    // V11.64.12 — Beta Essential 96 verified variants, shape and dimensional selection.
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="bains-ilot"]').click();
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="beta-essential"]').click();
    await page.waitForSelector('#hidroboxGuided .hidrobox-beta-essential [data-hbess="form"]',{timeout:20000});
    check('Hidrobox Beta Essential : eight official shapes and default oval V1 exact price',
      await page.locator('#hidroboxGuided [data-hbess="form"]').count()===8&&
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('BBEC0001'));
    await page.locator('[data-hbess="form"][data-value="circle-v3"]').click();
    check('Beta Essential : circular V3 has only two supplier-published dimensions',
      JSON.stringify(await page.locator('#hidroboxGuided [data-hbess="sizeId"]').evaluateAll(xs=>xs.map(x=>x.dataset.value)))===
      JSON.stringify(['127x140','140x150']));
    await page.locator('[data-hbess="sizeId"][data-value="140x150"]').click();
    await page.locator('[data-hbess="colour"][data-value="BAS"]').click();
    await page.locator('[data-hbess="overflow"][data-value="true"]').click();
    await page.locator('#hidroboxGuided [data-hbess-select="headrest"]').selectOption('OPBT0016');
    check('Beta Essential : exact circular V3 140x150 Basics with overflow and graphite headrest',
      (await page.locator('#hidroboxGuided .hidrobox-result').innerText()).includes('BBEC0047')&&
      (await page.locator('#hidroboxGuided .hidrobox-result b').innerText()).replace(/[\s\u202f\u00a0]/g,'').includes('7631,52')&&
      await page.locator('#hidroboxGuided #huAdd').isEnabled());
    check('Beta Essential : Plus Colour already includes its colour',
      await page.locator('#hidroboxGuided [data-hbess-select="exterior"]').count()===0);
    await page.locator('#hidroboxGuided #huAdd').click();
    const essentialSaved=await page.evaluate(()=>JSON.parse(JSON.stringify(state.selected.findLast(p=>p.hidroboxConfiguration?.type==='beta-essential-2026'))));
    check('Beta Essential : precise price and dimension saved with one supplier reference',
      essentialSaved.reference==='BBEC0047'&&essentialSaved.price===7631.52&&
      essentialSaved.hidroboxConfiguration.sizeId==='140x150'&&essentialSaved.hidroboxConfiguration.form==='circle-v3'&&
      essentialSaved.hidroboxConfiguration.components.some(c=>c.reference==='OPBT0016'&&c.rawPrice===123));
    await page.evaluate(p=>HydroHidroboxConfigurator.open(p,p.roomId),essentialSaved);
    await page.locator('#hidroboxGuided [data-kind="collection"][data-choice="beta-essential"]').click();
    await page.waitForSelector('#hidroboxGuided .hidrobox-beta-essential');
    check('Beta Essential : form, dimensions, Basics finish, overflow and headrest are restored',
      await page.locator('[data-hbess="form"][data-value="circle-v3"]').getAttribute('aria-pressed')==='true'&&
      await page.locator('[data-hbess="sizeId"][data-value="140x150"]').getAttribute('aria-pressed')==='true'&&
      await page.locator('[data-hbess="colour"][data-value="BAS"]').getAttribute('aria-pressed')==='true'&&
      await page.locator('[data-hbess="overflow"][data-value="true"]').getAttribute('aria-pressed')==='true'&&
      await page.locator('#hidroboxGuided [data-hbess-select="headrest"]').inputValue()==='OPBT0016');
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.locator('#hidroboxGuided [data-kind="family"][data-choice="bains-encastres"]').click();
    check('Hidrobox official : Beta Evoque also appears in built-in baths',
      JSON.stringify(await page.locator('#hidroboxGuided [data-kind="collection"]').evaluateAll(xs=>xs.map(x=>x.dataset.choice)))===
      JSON.stringify(['beta-fusion','beta-evoque']));
    await page.locator('#hidroboxGuided [data-hidrobox-home]').click();
    await page.setViewportSize({width:390,height:844});
    const mobile=await page.locator('#hidroboxGuided .hidrobox-guide').evaluate(x=>({
      clientWidth:x.clientWidth,scrollWidth:x.scrollWidth,
      offenders:[...x.querySelectorAll('*')].filter(el=>el.getBoundingClientRect().right>x.getBoundingClientRect().right+2).slice(0,5).map(el=>({tag:el.tagName,cls:el.className,right:Math.round(el.getBoundingClientRect().right)}))
    }));
    if(mobile.scrollWidth>mobile.clientWidth)console.error('HIDROBOX_MOBILE_OVERFLOW',JSON.stringify(mobile));
    check('Hidrobox official tree : no horizontal overflow on mobile 390',mobile.scrollWidth<=mobile.clientWidth);
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('#hidroboxGuided .hidrobox-close').click();

    // V11.64.4 — Sbordoni photographic collection selection without touching composition prices.
    await page.waitForFunction(()=>CATALOG.some(p=>p.manufacturer==='Sbordoni'&&p.reference==='9065/1'),{timeout:20000});
    await page.evaluate(()=>{
      const p=CATALOG.find(p=>p.manufacturer==='Sbordoni'&&p.reference==='9065/1');
      HydroSbordoniConfigurator.open(p,state.rooms[0]?.id||'');
    });
    await page.locator('#sbordoniConfigurator [data-sbordoni-collection="Palladio"]').waitFor();
    check('Sbordoni : 4 collections photographiques',await page.locator('#sbordoniConfigurator .sbordoni-collection-card').count()===4);
    check('Sbordoni : une seule photo du résultat',await page.locator('#sbordoniConfigurator .sbordoni-result-photo img').count()<=1);
    await page.locator('#sbordoniConfigurator [data-sbordoni-collection="Palladio"]').click();
    check('Sbordoni : clic collection actualise la configuration',
      (await page.locator('#sbordoniConfigurator .sbordoni-collection-select').inputValue())==='Palladio'&&
      (await page.locator('#sbordoniConfigurator [data-sbordoni-collection="Palladio"]').getAttribute('aria-pressed'))==='true'&&
      await page.locator('#sbordoniConfigurator .sbordoni-config-summary').count()===0);
    await page.locator('#sbordoniConfigurator .sbordoni-config-close').click();

    const mobileTreeOverflow=async()=>{
      const d=await page.locator('#brandConfigurator .recor-configurator').evaluate(x=>({
        ok:x.scrollWidth<=x.clientWidth,client:x.clientWidth,scroll:x.scrollWidth,
        offenders:[...x.querySelectorAll('*')].filter(n=>n.getBoundingClientRect().right>x.getBoundingClientRect().right+2).slice(0,6).map(n=>({tag:n.tagName,cls:String(n.className).slice(0,55),right:Math.round(n.getBoundingClientRect().right)}))
      }));
      if(!d.ok)console.error('BRAND_TREE_MOBILE_OVERFLOW',JSON.stringify(d));
      return d.ok;
    };
    // V11.64.6 — Bette official taxonomy before the existing 62,264-variant selector.
    await page.evaluate(()=>HydroBetteConfigurator.open({manufacturer:'Bette'},state.rooms[0]?.id||''));
    await page.waitForSelector('#brandConfigurator [data-bette-family="showers"]');
    check('Bette : 6 rubriques fabricant',await page.locator('#brandConfigurator [data-bette-family]').count()===6);
    await page.setViewportSize({width:390,height:844});
    check('Bette : arborescence sans débordement mobile 390',
      await mobileTreeOverflow());
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('#brandConfigurator [data-bette-family="baths"]').click();
    check('Bette : filtres officiels Type, Forme et Fonction disponibles',
      await page.locator('#brandConfigurator .brand-official-facets h3').allTextContents().then(a=>['Type','Forme','Fonction'].every(x=>a.includes(x))));
    check('Bette : chaque carte configurable appartient à un modèle de la liste France',
      await page.evaluate(()=>{
        const nav=window.HydroBetteOfficialNavigation;
        const listed=new Set(nav.categories.baths.models);
        const cards=[...document.querySelectorAll('#brandConfigurator .brand-category-grid [data-bette-group]')];
        return cards.length>0&&cards.every(card=>{
          const id=card.dataset.betteOfficialModel;
          return listed.has(id)&&nav.models[id]?.hits.includes(card.dataset.betteGroup);
        })&&!!document.querySelector('#brandConfigurator [data-bette-unclassified]');
      }));
    await page.locator('#brandConfigurator [data-bette-facet="baignoires-ilot"]').click();
    check('Bette : vraie navigation interne catégorie puis type',
      await page.locator('#brandConfigurator [data-bette-back="sections"]').count()===1&&
      await page.locator('#brandConfigurator .brand-category-grid [data-bette-group]').count()>0);
    const betteFreestanding=await page.locator('#brandConfigurator .brand-category-grid .bette-family-card').evaluateAll(cards=>
      cards.map(card=>({name:card.querySelector('b')?.textContent,group:card.dataset.betteGroup||'',
        unpriced:card.hasAttribute('data-bette-unpriced'),tag:card.tagName,href:card.getAttribute('href')||''})));
    check('Bette : le filtre îlot affiche uniquement les huit modèles attendus',
      JSON.stringify(betteFreestanding.map(card=>card.name))===JSON.stringify([
        'BetteArt','BetteLoft Ornament','BetteLux Oval Couture','BetteLux Oval Silhouette',
        'BetteLux Shape','BettePond Silhouette','BetteStarlet Oval Silhouette','BetteSuno Oval']));
    check('Bette : les huit modèles îlot sont configurables, Couture compris',
      betteFreestanding.every(card=>!card.unpriced&&!!card.group&&card.tag==='BUTTON'));
    await page.locator('#brandConfigurator [data-bette-group="bettelux-oval-couture"]').click();
    check('Bette Couture : habillage requis avant ajout',await page.locator('#brandConfigurator .brand-config-confirm').isDisabled());
    await page.locator('#brandConfigurator [data-bette-accessory="upholstery"]').selectOption('B804-852');
    check('Bette Couture : tissu compatible sélectionné permet ajout',!(await page.locator('#brandConfigurator .brand-config-confirm').isDisabled()));
    check('Bette Couture : trois tissus tarifés',await page.locator('#brandConfigurator [data-bette-accessory="upholstery"] option').count()===4);
    await page.locator('#brandConfigurator .bette-back-to-families').click();
    await page.locator('#brandConfigurator [data-bette-back="sections"]').click();
    await page.locator('#brandConfigurator [data-bette-back="families"]').click();
    await page.locator('#brandConfigurator [data-bette-family="design"]').click();
    check('Bette : six gammes design officielles',await page.locator('#brandConfigurator [data-bette-facet-group="Gammes officielles"]').count()===6);
    await page.locator('#brandConfigurator [data-bette-facet="bettelux"]').click();
    check('Bette : BetteLux donne accès aux vraies familles tarifées de la gamme',
      await page.locator('#brandConfigurator [data-bette-group]').count()>0);
    await page.locator('#brandConfigurator [data-bette-back="sections"]').click();
    await page.locator('#brandConfigurator [data-bette-back="families"]').click();
    await page.locator('#brandConfigurator [data-bette-family="showers"]').click();
    const betteFamilyPhotos=await page.locator('#brandConfigurator .bette-family-card [data-bette-group-image]').evaluateAll(els=>els.map(img=>({
      src:img.getAttribute('src'),width:Math.round(img.getBoundingClientRect().width),
      height:Math.round(img.getBoundingClientRect().height),
      label:img.closest('.bette-family-card')?.querySelector('b')?.textContent||''
    })));
    check('Bette : une vignette est intégrée à chaque carte de la grille familles',
      betteFamilyPhotos.length>=8&&betteFamilyPhotos.every(x=>x.src&&x.width>=100&&x.height>=90));
    check('Bette : les images officielles sont distinctes entre BetteAir, BetteFloor et BetteCorner',
      ['BetteAir','BetteFloor','BetteCorner'].every(prefix=>betteFamilyPhotos.some(x=>x.label.startsWith(prefix)&&x.src.includes('my-bette.com')))&&
      new Set(['BetteAir','BetteFloor','BetteCorner'].map(prefix=>betteFamilyPhotos.find(x=>x.label.startsWith(prefix))?.src)).size===3);
    await page.setViewportSize({width:390,height:844});
    check('Bette : cartes photo familles sans débordement mobile',
      await mobileTreeOverflow());
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('#brandConfigurator [data-bette-unclassified]').click();
    check('Bette : les familles sans classement restent accessibles',await page.locator('#brandConfigurator [data-bette-back="sections"]').count()===1);
    await page.locator('#brandConfigurator .brand-config-close').click();

    // V11.63.4 — Carrodrain: choose real LOW/PRO variants and check
    // manufacturer-page PDF mapping without substituting neighbouring versions.
    await page.evaluate(()=>HydroCarrodrainConfigurator.open({manufacturer:'Carrodrain'},state.rooms[0]?.id||''));
    await page.waitForSelector('#brandConfigurator [data-carrodrain-family="Essentials"]',{timeout:20000});
    check('Carrodrain : Essentials, Invisibles, Liquids et accessoires distincts',await page.locator('#brandConfigurator [data-carrodrain-family]').count()===4);
    await page.setViewportSize({width:390,height:844});
    check('Carrodrain : familles sans débordement mobile 390',
      await mobileTreeOverflow());
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('#brandConfigurator [data-carrodrain-family="Essentials"]').click();
    await page.waitForSelector('#brandConfigurator [data-carrodrain-group="quattro-100"]');
    await page.locator('#brandConfigurator [data-carrodrain-group="quattro-100"]').click();
    await page.waitForSelector('#brandConfigurator #ccVersion');
    check('Carrodrain : versions LOW et PRO présentées en cartes',await page.locator('#brandConfigurator [data-brand-choice="ccVersion"]').count()===2);
    await page.locator('#brandConfigurator #ccVersion').selectOption('LOW');
    await page.waitForSelector('#brandConfigurator a[href*="Quattro_100_LOW_Technical_Specifications_2025.pdf"]');
    check('Carrodrain Quattro LOW : bonne fiche technique',
      await page.locator('#brandConfigurator a[href*="Quattro_100_LOW_Technical_Specifications_2025.pdf"]').count()===1);
    await page.locator('#brandConfigurator #ccVersion').selectOption('PRO');
    await page.waitForSelector('#brandConfigurator a[href*="Quattro_100_PRO_Technical_Specifications_2025.pdf"]');
    check('Carrodrain Quattro PRO : pas de fiche LOW substituée',
      await page.locator('#brandConfigurator a[href*="Quattro_100_PRO_Technical_Specifications_2025.pdf"]').count()===1 &&
      await page.locator('#brandConfigurator a[href*="Quattro_100_LOW_Technical_Specifications_2025.pdf"]').count()===0);
    await page.locator('#brandConfigurator .brand-config-close').click();

    // V11.62.6 — browser regression on actual Resigres Selene: verify
    // price on the visible product configuration and invalid dimension protection.
    await page.waitForFunction(()=>CATALOG.some(p=>p.manufacturer==='Resigres'&&p.resigresModel==='Selene'),{timeout:25000});
    await page.evaluate(()=>{
      showView('catalog');
      const p=CATALOG.find(x=>x.manufacturer==='Resigres'&&x.resigresModel==='Selene');
      addCatalogProduct(p.reference,state.rooms[0]?.id,productKey(p));
    });
    await page.waitForSelector('#resigresConfigurator .rg50-shape[data-shape="standard"]',{timeout:15000});
    await page.locator('#resigresConfigurator .rg50-shape[data-shape="standard"]').click();
    await page.locator('#rg50Mat').selectOption('solid-surface');
    await page.locator('#rg50Color').selectOption('S-Blanco');
    await page.locator('#rg50Group').selectOption('one');
    const orientation=await page.locator('#resigresConfigurator .v1146-field-grid').innerText();
    check('Selene : longueur puis profondeur correctement libellées',orientation.includes('Longueur du plan')&&orientation.includes('Profondeur du plan')&&orientation.indexOf('Longueur du plan')<orientation.indexOf('Profondeur du plan'));
    await page.locator('#rg50Length').fill('51');
    await page.locator('#rg50Width').fill('150');
    check('Selene : dimensions inversées ne sont pas tarifées',await page.locator('#rg50Price').innerText()==='—');
    check('Selene : saisie de prix manuel cachée sur dimension hors limite',await page.locator('#rg50ManualWrap').evaluate(x=>x.classList.contains('hidden')));
    check('Selene : bouton de récupération visible pour les dimensions inversées',await page.locator('#rg50SwapButton').isVisible());
    await page.locator('#rg50SwapButton').click();
    check('Selene : inversion rétablit bien longueur 150 / profondeur 51',
      await page.locator('#rg50Length').inputValue()==='150'&&await page.locator('#rg50Width').inputValue()==='51');
    const validPrice=await page.locator('#rg50Price').innerText();
    check('Selene : prix automatique 907 € HT en 51 × 150 cm',validPrice.includes('907'));
    check('Selene : aucun prix manuel demandé sur matrice certifiée',await page.locator('#rg50ManualWrap').evaluate(x=>x.classList.contains('hidden')));
    check('Selene : bouton de permutation masqué après correction',!(await page.locator('#rg50SwapButton').isVisible()));
    await page.locator('#resigresConfigurator .rg50-close').click();

    // Galassia: guide 11.64.18, exact reference/pricing and client-project isolation.
    await page.waitForFunction(()=>CATALOG.some(p=>p.manufacturer==='Galassia'&&p.reference==='7701MT'),{timeout:30000});
    const galassiaSnapshot=await page.evaluate(()=>JSON.stringify(state));
    await page.evaluate(()=>{
      state.rooms=[{id:'galassia-test-room',title:'Galassia test',manual:[]}];
      state.selected=[];
      showView('catalog');
      document.querySelector('#manufacturerFilter').value='Galassia';
      updateDependentFilters(true,true,true);
      renderCatalog();
    });
    check('Galassia : lancement du configurateur dans le catalogue',await page.locator('.galassia-open').count()===1);
    await page.locator('.galassia-open').click();
    await page.waitForSelector('.galassia-modal .galassia-family',{timeout:20000});
    check('Galassia : collections photographiques disponibles',await page.locator('.galassia-modal .galassia-family').count()>8);
    await page.locator('.galassia-family[data-family="R70"]').click();
    check('Galassia : famille R70 affichée',await page.locator('.galassia-modal').count()===1&&await page.locator('.galassia-family[data-family="R70"].active').count()===1);

    check('Galassia : ordre original Lavabi / Mobili / Accessori',await page.locator('.galassia-section strong').allTextContents().then(x=>x.slice(0,3).join('|')==='LAVABI|Mobili|ACCESSORI'));
    await page.locator('.galassia-section[data-section-index="1"]').click();
    check('Galassia : les structures R70 sont classées dans Mobili',await page.locator('.galassia-model[data-model="7720"]').count()===1);
    check('Galassia : ne mélange pas les vasques avec le mobilier',await page.locator('.galassia-model[data-model="7701"]').count()===0);
    await page.locator('.galassia-section[data-section-index="0"]').click();
    await page.locator('.galassia-family[data-family="Core Freestanding"]').click();
    check('Galassia : Core Freestanding possède sa propre collection',await page.locator('.galassia-family[data-family="Core Freestanding"].active').count()===1);
    await page.locator('.galassia-family[data-family="R70"]').click();


    // Core furniture: manufacturer's exact collection family must be selectable with exact model photos.
    await page.locator('.galassia-family[data-family="Core"]').click();
    await page.locator('.galassia-section').filter({hasText:'Mobili e strutture'}).click();
    check('Galassia Core : meubles visibles dans la collection',await page.locator('.galassia-model[data-model="2062"]').count()===1 && await page.locator('.galassia-model[data-model="2063"]').count()===1 && await page.locator('.galassia-model[data-model="2064"]').count()===1);
    const coreImage=await page.locator('.galassia-model[data-model="2062"] img').getAttribute('src');
    check('Galassia Core : photo réelle du meuble 2062',coreImage==='https://www.ceramicagalassia.it/public/_resized/2062_650X550_90_C.jpg');
    await page.locator('.galassia-model[data-model="2062"]').click();
    check('Galassia Core : photo dans fiche article',await page.locator('.galassia-selection .galassia-photo img').getAttribute('src')===coreImage);
    await page.locator('.galassia-family[data-family="Tabulae"]').click();
    await page.locator('.galassia-section').filter({hasText:/^Top/}).click();
    await page.locator('.galassia-model[data-model="2051"]').click();
    const topImg=await page.locator('.galassia-selection .galassia-photo img').getAttribute('src');
    check('Galassia : plateau 2051 classé Tabulae et illustré',topImg?.includes('/colori/2051/_resized/2051_')===true);
    await page.locator('.galassia-family[data-family="R70"]').click();

    await page.locator('.galassia-search').fill('7701');
    await page.locator('.galassia-model[data-model="7701"]').click();
    await page.locator('.galassia-variant').selectOption('7701MT');
    check('Galassia : tarif public exact pour 7701MT',await page.locator('.galassia-summary').innerText().then(s=>s.includes('585')&&s.includes('50 %')));
    await page.locator('.galassia-add').click();
    await page.waitForFunction(()=>state.selected.some(p=>p.manufacturer==='Galassia'&&p.reference==='7701MT'),{timeout:20000});
    check('Galassia : référence et achat 50 % indépendants du devis',await page.evaluate(()=>{
      const p=state.selected.find(p=>p.manufacturer==='Galassia');
      return p?.reference==='7701MT'&&p.price===585&&supplierDiscountRate('Galassia')===50&&Math.abs(purchaseCostFor(p)-292.5)<.01;
    }));

    // V11.64.21: exact parent WC finish must offer one matching colored seat and link it to its quote line.
    await page.evaluate(()=>{showView('catalog');renderCatalog();});
    await page.locator('.galassia-open').click();
    await page.locator('.galassia-family[data-family="Core"]').click();
    await page.locator('.galassia-section').filter({hasText:'Sanitari sospesi'}).click();
    await page.locator('.galassia-model[data-model="7353"]').click();
    await page.locator('.galassia-variant').selectOption('7353NEMT');
    check('Galassia WC : abattant de même finition proposée',await page.locator('.galassia-option-select[data-option-group="seat"] option[value="7330NEMT"]').count()===1);
    await page.locator('.galassia-option-select[data-option-group="seat"]').selectOption('7330NEMT');
    await page.locator('.galassia-add').click();
    await page.waitForFunction(()=>state.selected.some(p=>p.reference==='7330NEMT'),{timeout:20000});
    check('Galassia WC : abattant facturé séparément mais lié au WC',await page.evaluate(()=>{
      const wc=state.selected.find(p=>p.reference==='7353NEMT');
      const seat=state.selected.find(p=>p.reference==='7330NEMT');
      return !!wc&&!!seat&&seat.accessoryFor===wc.id&&seat.price===278&&supplierDiscountRate('Galassia')===50;
    }));
    await page.evaluate(()=>{showView('catalog');renderCatalog();});
    await page.locator('.galassia-open').click();
    await page.locator('.galassia-family[data-family="Core"]').click();
    await page.locator('.galassia-section').filter({hasText:'Sanitari sospesi'}).click();
    await page.locator('.galassia-model[data-model="7354"]').click();
    await page.locator('.galassia-variant').selectOption('7354NEMT');
    check('Galassia bidet : bonde assortie et fixation proposées',await page.locator('.galassia-option-select[data-option-group="drain"] option[value="9916NEMT"]').count()===1
      &&await page.locator('.galassia-option-select[data-option-group="bracket"] option[value="9051"]').count()===1);
    await page.locator('.galassia-option-select[data-option-group="drain"]').selectOption('9916NEMT');
    await page.locator('.galassia-add').click();
    await page.waitForFunction(()=>state.selected.some(p=>p.reference==='9916NEMT'),{timeout:20000});
    check('Galassia bidet : bonde assortie liée et aucun kit non choisi ajouté',await page.evaluate(()=>{
      const bidet=state.selected.find(p=>p.reference==='7354NEMT');
      const drain=state.selected.find(p=>p.reference==='9916NEMT');
      return !!bidet&&!!drain&&drain.accessoryFor===bidet.id&&drain.price===91&&!state.selected.some(p=>p.reference==='9051');
    }));

    await page.evaluate(snapshot=>{applyProjectState(JSON.parse(snapshot));buildDocument();},galassiaSnapshot);

    // Dossier pagination: real UI, persisted placement, geometry, print and project isolation.
    const dossierSnapshot=await page.evaluate(()=>JSON.stringify(state));
    await page.evaluate(()=>{
      state.rooms=[{id:'page-test',title:'Salle de bains',manualItems:[]}];
      state.selected=Array.from({length:8},(_,i)=>({id:'page-item-'+i,roomId:'page-test',manufacturer:'Test',designation:'Lavabo '+i,reference:'TEST-'+i,category:'Lavabo',price:100,quantity:1,image:'',dossierImage:''}));
      state.presentationLayout={blocks:{}};showView('preview');buildDocument();
    });
    check('Dossier : ancienne répartition 5 + 3 conservée',await page.locator('#document .visual-board').evaluateAll(nodes=>JSON.stringify(nodes.map(n=>n.querySelectorAll('.board-item').length)))==='[5,3]');
    await page.locator('#layoutEditBtn').click();
    await page.evaluate(()=>{
      const key='page-test:PROJECT:1|item:page-item-5';
      state.presentationLayout.blocks[key]={x:12,y:12,w:25,h:35};buildDocument();
    });
    await page.locator('[data-dossier-item="page-item-5"] .layout-page-move').selectOption('page-test:PROJECT:0');
    check('Dossier : transfert vers une page à six vignettes',await page.locator('#document .visual-board').evaluateAll(nodes=>JSON.stringify(nodes.map(n=>n.querySelectorAll('.board-item').length)))==='[6,2]');
    check('Dossier : taille personnelle conservée lors du transfert',await page.evaluate(()=>state.presentationLayout.blocks['page-test:PROJECT:0|item:page-item-5'].w===25));
    check('Dossier : destination pleine désactivée',await page.locator('[data-dossier-item="page-item-6"] .layout-page-move option[value="page-test:PROJECT:0"]').isDisabled());
    await page.locator('[data-dossier-item="page-item-0"] .layout-page-move').selectOption('new');
    check('Dossier : création de page sans perte',await page.locator('#document .visual-board').count()===3&&await page.locator('#document .board-item').count()===8);
    await page.evaluate(()=>{applyProjectState(JSON.parse(JSON.stringify(state)));buildDocument();});
    check('Dossier : pages restaurées après sauvegarde',await page.locator('[data-layout-page="page-test:PROJECT:2"] [data-dossier-item="page-item-0"]').count()===1);

    // V11.64.16 — delete a real page without losing any project or dossier products.
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('[data-layout-page="page-test:PROJECT:2"] .layout-delete-page').click();
    check('Dossier : supprimer la page redistribue toutes les vignettes',await page.locator('#document .visual-board-page').count()===2&&await page.locator('#document .board-item').count()===8);
    check('Dossier : aucune donnée source supprimée',await page.evaluate(()=>state.selected.length===8&&state.selected.every((p,i)=>p.id==='page-item-'+i)));
    await page.locator('[data-layout-page="page-test:PROJECT:0"] .board-head .layout-text-edit').click();
    await page.locator('.dossier-text-panel textarea[name="title"]').fill('Espace lavabo personnalisé');
    await page.locator('.dossier-text-panel button[type="submit"]').click();
    check('Dossier : titre de page édité dans l’aperçu',await page.locator('[data-layout-page="page-test:PROJECT:0"] .board-head h2').innerText()==='Espace lavabo personnalisé');
    await page.locator('[data-layout-page="page-test:PROJECT:0"] .board-intro .layout-text-edit').click();
    await page.locator('.dossier-text-panel textarea[name="intro"]').fill('Sélection soignée pour le client.');
    await page.locator('.dossier-text-panel button[type="submit"]').click();
    check('Dossier : introduction personnalisée',(await page.locator('[data-layout-page="page-test:PROJECT:0"] .board-intro').innerText()).startsWith('Sélection soignée pour le client.'));
    await page.locator('[data-dossier-item="page-item-1"] .layout-text-edit').click();
    await page.locator('.dossier-text-panel textarea[name="designation"]').fill('Vasque sur mesure pour le dossier');
    await page.locator('.dossier-text-panel button[type="submit"]').click();
    check('Dossier : nom du produit personnalisé sans toucher au devis',await page.evaluate(()=>{
      const p=state.selected.find(x=>x.id==='page-item-1');
      return p.designation==='Lavabo 1'&&quoteRows().find(x=>x.sourceId==='page-item-1')?.designation==='Lavabo 1'&&state.presentationLayout.itemTexts['page-item-1'].designation==='Vasque sur mesure pour le dossier';
    }));
    await page.evaluate(()=>{applyProjectState(JSON.parse(JSON.stringify(compactStateForCloud())));showView('preview');buildDocument();});
    check('Dossier : modifications sauvegardées et restaurées',await page.locator('[data-layout-page="page-test:PROJECT:0"] .board-head h2').innerText()==='Espace lavabo personnalisé'&&await page.locator('[data-dossier-item="page-item-1"] .board-copy h3').innerText()==='Vasque sur mesure pour le dossier');

    check('Dossier : ordre et pièces du devis inchangés',await page.evaluate(()=>state.selected.every((p,i)=>p.id==='page-item-'+i&&p.roomId==='page-test')));
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#dossierPageSize').selectOption('6');
    check('Dossier : six vignettes puis deux',await page.locator('#document .visual-board').evaluateAll(nodes=>JSON.stringify(nodes.map(n=>n.querySelectorAll('.board-item').length)))==='[6,2]');
    const boxes=await page.locator('#document .visual-board.count-6 .board-item').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
    check('Dossier : grille six sans chevauchement',boxes.length===6&&boxes.every((a,i)=>boxes.every((b,j)=>i===j||a.x+a.w<=b.x+1||b.x+b.w<=a.x+1||a.y+a.h<=b.y+1||b.y+b.h<=a.y+1)));
    await page.emulateMedia({media:'print'});
    check('Dossier PDF : contrôles de mise en page masqués',!(await page.locator('.layout-page-move').first().isVisible()));
    await page.emulateMedia({media:'screen'});
    await page.setViewportSize({width:390,height:844});
    check('Dossier mobile : choix de destination présent',await page.locator('.layout-page-move').count()===8);
    await page.setViewportSize({width:1440,height:1000});
    const originalSalesProfile=await page.evaluate(()=>JSON.stringify(salespersonProfile()));
    await page.locator('#dossierDesignerEditBtn').click();
    await page.locator('#dossierDesignerName').fill('Concepteur du projet');
    await page.locator('#dossierDesignerTitle').fill('Agence Architecture');
    await page.locator('#dossierDesignerPhone').fill('06 12 34 56 78');
    await page.locator('#dossierDesignerEmail').fill('concepteur@example.test');
    await page.locator('#dossierDesignerAddress').fill('12 rue du Projet\n84000 Avignon');
    await page.evaluate(()=>{applyProjectState(JSON.parse(JSON.stringify(compactStateForCloud())));showView('preview');buildDocument();});
    check('Concepteur : coordonnées sauvegardées dans le dossier',await page.locator('.contact-name').innerText()==='Concepteur du projet'&&(await page.locator('.contact-person').innerText()).includes('concepteur@example.test')&&(await page.locator('.contact-address').innerText()).includes('84000 Avignon'));
    check('Concepteur : profil du commercial inchangé',await page.evaluate(()=>JSON.stringify(salespersonProfile()))===originalSalesProfile);
    // Reopening a saved presentation returns to read-only preview.
    if(!(await page.locator('#dossierDesignerEditBtn').isVisible()))await page.locator('#layoutEditBtn').click();
    await page.locator('#dossierDesignerEditBtn').click();
    await page.locator('#dossierDesignerReset').click();
    check('Concepteur : retour au profil possible',await page.evaluate(()=>!state.project.dossierDesigner));
    await page.evaluate(snapshot=>{presentationLayoutEditing=false;applyProjectState(JSON.parse(snapshot));buildDocument();},dossierSnapshot);
    const quoteSnapshot=await page.evaluate(()=>JSON.stringify(state));
    await page.evaluate(()=>{
      state.rooms=[{id:'quote-test',title:'Salle de bains',subtitle:'Ma sélection',manual:[]}];
      state.selected=Array.from({length:17},(_,i)=>({id:'quote-'+i,roomId:'quote-test',manufacturer:'Test',designation:(i<8?'Lavabo ':i<14?'Douche ':'WC ')+('Description longue avec dimensions et options fabricant. '.repeat(6))+i,reference:'Q-'+i,price:100,totalPrice:100,quantity:1,quoteDiscountOverride:20}));
      showView('preview');buildDocument();
    });
    const quoteAudit=await page.locator('#document .quote-page').evaluateAll(pages=>({
      rows:pages.reduce((n,p)=>n+p.querySelectorAll('.quote-product-row').length,0),
      totals:pages.reduce((n,p)=>n+p.querySelectorAll('.quote-totals').length,0),
      headers:pages.every(p=>[...p.querySelectorAll('tbody')].every(b=>b.querySelectorAll('.quote-space-row').length===1&&b.querySelectorAll('.quote-room-row').length===1)),
      fits:pages.every(p=>[p.querySelector('.quote-table'),p.querySelector('.quote-totals')].filter(Boolean).every(el=>el.getBoundingClientRect().bottom<p.querySelector('.quote-bottom').getBoundingClientRect().top-5))
    }));
    check('Devis : 17 lignes longues conservées, un seul total et aucun pied de page recouvert',quoteAudit.rows===17&&quoteAudit.totals===1&&quoteAudit.headers&&quoteAudit.fits);

    check('Devis : sous-total HT dans le bandeau noir du dernier fragment uniquement',await page.evaluate(()=>{
      const labels=[...document.querySelectorAll('#document .quote-page .quote-room-row .quote-room-amount')];
      const visible=labels.filter(el=>!el.hidden);
      const expected=euro(quoteRows().reduce((sum,row)=>sum+row.netUnit*row.qty,0));
      return visible.length===1&&visible[0].textContent.includes(expected)&&labels.length>=1;
    }));

    await page.emulateMedia({media:'print'});
    check('Devis impression : lignes au-dessus du pied de page',await page.locator('#document .quote-page').evaluateAll(pages=>pages.every(p=>[p.querySelector('.quote-table'),p.querySelector('.quote-totals')].filter(Boolean).every(el=>el.getBoundingClientRect().bottom<p.querySelector('.quote-bottom').getBoundingClientRect().top))));
    await page.emulateMedia({media:'screen'});
    await page.evaluate(()=>{state.rooms[0].subtitle='Espace lavabo';state.rooms.push({id:'quote-test-2',title:'Salle de bains',subtitle:'Espace douche',manual:[]});state.selected=[...state.selected.slice(0,2),...state.selected.slice(8,10)].map((p,i)=>({...p,roomId:i<2?'quote-test':'quote-test-2',designation:i<2?'Lavabo '+i:'Douche '+i}));buildDocument();});
    check('Devis : deux petits espaces restent sur la même page',await page.locator('#document .quote-page').evaluateAll(pages=>pages.filter(p=>p.querySelector('.quote-product-row')).length===1&&pages[0].querySelectorAll('.quote-space-row').length===2));
    await page.evaluate(snapshot=>{applyProjectState(JSON.parse(snapshot));buildDocument();},quoteSnapshot);
    const sbPhotoSnapshot=await page.evaluate(()=>JSON.stringify(state));
    await page.evaluate(()=>{
      state.rooms=[{id:'sb-photo',title:'Salle de bains',manual:[]}];
      state.selected=[{id:'sb-photo-1',roomId:'sb-photo',manufacturer:'Sbordoni',reference:'5700/3',designation:'Console Neoclassica 5700 et pieds G571',price:100,quantity:1,image:'/sbordoni/compositions/5700-G571.jpg'}];
      state.presentationLayout={blocks:{}};presentationLayoutEditing=true;showView('preview');buildDocument();
    });
    await page.locator('.layout-photo-official').click();
    await page.waitForSelector('.sbordoni-dossier-choices img');
    check('Sbordoni dossier : seule la bonne composition est proposée',await page.locator('.sbordoni-dossier-choices img').count()===1&&(await page.locator('.sbordoni-dossier-choices p').innerText()).includes('5700+G571'));
    await page.setViewportSize({width:390,height:844});
    check('Sbordoni dossier : choix de photo accessible sur mobile',await page.locator('.sbordoni-dossier-dialog').evaluate(x=>x.getBoundingClientRect().width<=window.innerWidth));
    await page.locator('.sbordoni-dossier-choices .btn').click();
    await page.waitForSelector('.sbordoni-dossier-dialog',{state:'detached'});
    await page.setViewportSize({width:1440,height:1000});
    check('Sbordoni dossier : image native, visuel du projet et prix inchangés',await page.evaluate(()=>state.selected[0].dossierImage==='/sbordoni/dossier/5700-G571.jpg'&&state.selected[0].image==='/sbordoni/compositions/5700-G571.jpg'&&state.selected[0].price===100));
    await page.evaluate(()=>{applyProjectState(JSON.parse(JSON.stringify(compactStateForCloud())));buildDocument();});
    check('Sbordoni dossier : photographie conservée après sauvegarde',await page.locator('[data-dossier-item="sb-photo-1"] .board-visual img').evaluate(async img=>{await img.decode();return img.naturalWidth>=900&&img.naturalHeight>=1000&&img.getAttribute('src')==='/sbordoni/dossier/5700-G571.jpg';}));
    await page.emulateMedia({media:'print'});
    check('Sbordoni dossier PDF : photo visible et commandes masquées',await page.locator('[data-dossier-item="sb-photo-1"] .board-visual img').isVisible()&&!(await page.locator('.layout-photo-official').isVisible()));
    await page.emulateMedia({media:'screen'});
    await page.locator('.layout-photo-reset').click();
    check('Sbordoni dossier : retour au visuel de composition',await page.evaluate(()=>!state.selected[0].dossierImage&&!state.selected[0].dossierPhotoSource));
    await page.evaluate(snapshot=>{presentationLayoutEditing=false;applyProjectState(JSON.parse(snapshot));buildDocument();},sbPhotoSnapshot);
    check('aucune erreur JavaScript',report.errors.length===0);
    await page.evaluate(()=>{document.querySelector('#manufacturerFilter').value='Sira Concrete';document.querySelector('#manufacturerFilter').dispatchEvent(new Event('change'));});
    await page.evaluate(()=>{const p=CATALOG.find(x=>x.manufacturer==='Sira Concrete'&&x.collection==='Wall Collection');addCatalogProduct(p.reference,state.rooms[0]?.id,productKey(p));});
    await page.waitForSelector('#siraTariffModal .sira-model');await page.screenshot({path:path.join(root,'docs/sira-configurator.png'),fullPage:false});
    console.log(JSON.stringify(report,null,2));
  }catch(e){report.failure=e.stack;console.error(JSON.stringify(report,null,2));process.exitCode=1;}
  finally{fs.writeFileSync(path.join(root,baseline?'../audit/browser-baseline-11560.json':process.env.PROFILE_ONLY?'../audit/profile-validation.json':'docs/browser-validation.json'),JSON.stringify(report,null,2)+'\n');await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})();


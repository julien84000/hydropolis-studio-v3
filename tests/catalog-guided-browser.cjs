const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-guided-')),origin='http://127.0.0.1:10311';
const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10311',HYDRO_DATA_DIR:data,DATABASE_URL:'',GROQ_API_KEY:'',HYDRO_CATALOG_GROQ:'0'},stdio:'ignore'});
let browser;
(async()=>{
 let ready=false;
 for(let i=0;i<200;i++){try{if((await fetch(origin+'/api/auth/status')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready,'serveur local prêt');
 const {token}=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Concepteur témoin',username:'guide-demo',password:'isolated-guided-test'})})).json();
 assert.ok(token);
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),token);
  await p.route(url=>url.origin!==origin,route=>route.abort());
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.HydroCatalogGuided&&typeof catalogReady!=='undefined'&&catalogReady,{},{timeout:90000});
  await p.evaluate(()=>showView('catalog'));
  const input=p.locator('#catalogGuidedInput');
  assert.ok(await input.isVisible());
  await input.fill('Un mitigeur mural rétro, doré mais pas brillant');
  await input.press('Enter');
  await p.locator('#results .v11-product-card').first().waitFor();
  assert.match(await p.locator('#resultCount').innerText(),/^[1-9]/);
  assert.equal(await p.locator('#catalogGuidedStyle').inputValue(),'Rétro');
  assert.equal(await p.locator('#catalogGuidedTone').inputValue(),'Doré');
  assert.equal(await p.locator('#catalogGuidedSurface').inputValue(),'__combined__');
  assert.ok(await p.locator('button[data-guided-clear="installation"]').isVisible());
  assert.doesNotMatch((await p.locator('#results article .meta').allTextContents()).join(' '),/poli|brillant/i);
  await p.locator('#catalogGuidedSurface').selectOption('Brossé');
  assert.equal(await p.locator('#catalogGuidedSurface').inputValue(),'Brossé');
  await p.route('**/api/catalog/interpret',route=>{
   assert.deepEqual(route.request().postDataJSON(),{query:'Un robinet lavabo avec le style des années 30'});
   return route.fulfill({json:{source:'groq',status:'ok',filters:{style:['Rétro']}}});
  });
  await p.locator('#catalogGuidedAi').check();
  await input.fill('Un robinet lavabo avec le style des années 30');
  await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('#catalogGuidedStatus').textContent.includes('Groq'));
  assert.equal(await p.locator('#catalogGuidedStyle').inputValue(),'Rétro');
  assert.match(await p.locator('button[data-guided-clear="usage"]').innerText(),/Lavabo/);
  await p.unroute('**/api/catalog/interpret');
  let fallback=0;
  await p.route('**/api/catalog/interpret',route=>{
   fallback++;
   assert.deepEqual(route.request().postDataJSON(),{query:'mitigeur mural 3 trous en laiton brossé'});
   return route.fulfill({status:429,json:{error:'quota'}});
  });
  await input.fill('mitigeur mural 3 trous en laiton brossé');await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('#catalogGuidedStatus').textContent.includes('Recherche locale'));
  assert.match(await p.locator('button[data-guided-clear="holes"]').innerText(),/3 trous/);
  assert.match(await p.locator('button[data-guided-clear="finishLabel"]').innerText(),/Laiton brossé/);
  assert.equal(fallback,1);
  await p.unroute('**/api/catalog/interpret');
  await p.route('**/api/catalog/interpret',route=>{
   assert.deepEqual(route.request().postDataJSON(),{query:'je veux un mélangeur style industriel 3 trous en laiton'});
   return route.fulfill({json:{source:'groq',status:'ok',filters:{style:['Industriel'],holes:['3 trous'],tone:['Doré'],type:['Mélangeur']}}});
  });
  await input.fill('je veux un mélangeur style industriel 3 trous en laiton');await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('#catalogGuidedStatus').textContent.includes('Groq')&&['TH1233PB','TL1233PB'].every(ref=>guidedLastRows?.some(row=>row.reference===ref)));
  await p.unroute('**/api/catalog/interpret');
  await p.locator('#catalogGuidedAi').uncheck();
  await input.fill('robinetterie industrielle');await input.press('Enter');
  await p.waitForFunction(()=>['TH1233PB','TL1233PB'].every(ref=>guidedLastRows?.some(row=>row.reference===ref)));
  assert.match(await p.locator('#catalogGuidedStatus').innerText(),/Recherche locale/);
  await p.locator('#catalogGuidedAi').check();
  let leakedNegation=0;
  await p.route('**/api/catalog/interpret',route=>{leakedNegation++;return route.abort();});
  for(const term of ['robinet pas rétro','robinet sans croisillon']){
   await input.fill(term);await input.press('Enter');
   assert.match(await p.locator('#resultCount').innerText(),/préciser/i);
   assert.equal(await p.locator('#results .v11-product-card').count(),0);
  }
  assert.equal(leakedNegation,0);
  await p.unroute('**/api/catalog/interpret');
  await input.fill('carrelage azul');await input.press('Enter');
  await p.waitForFunction(()=>['M5716R','MDTT'].every(ref=>guidedLastRows?.some(row=>row.reference===ref)));
  assert.match(await p.locator('[data-guided-clear=tileTone]').innerText(),/Bleu/);
  await input.fill('carrelage bleu');await input.press('Enter');
  const trimRefs=['781378','781370','770295','770291','770262','770258','781394','781386','770270','770266','754552','757930','754536'];
  await p.waitForFunction(()=>guidedLastRows?.some(row=>row.reference==='781634'));
  assert.ok(!(await p.evaluate(refs=>guidedLastRows.some(row=>refs.includes(row.reference)),trimRefs)));
  assert.equal(await p.evaluate(()=>guidedLastRows.some(row=>!['Carrelage','Carrelages','Carrelages et revêtements'].includes(row.category)&&!['Carrelage','Carrelages','Carrelages et revêtements'].includes(row.family))),false);
  for(const [query,maker,ref] of [
   ['carrelage bleu Marazzi','Marazzi','MDTT'],
   ['carrelage bleu Fioranese','Fioranese','M5716R'],
   ['carrelage vert WOW Design','WOW Design','132905'],
   ['carreaux bleus 41zero42','41zero42','4100535']
  ]){
   await input.fill(query);await input.press('Enter');
   await p.waitForFunction(([expected,sku])=>document.querySelector('[data-guided-clear=tileMaker]')?.textContent.includes(expected)&&guidedLastRows?.some(row=>row.manufacturer===expected&&row.reference===sku),[maker,ref]);
   assert.equal(await p.evaluate(expected=>guidedLastRows.every(row=>row.manufacturer===expected),maker),true,query);
  }
  await input.fill('plinthe bleue Florim 4,6 × 120 cm');await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('[data-guided-clear=tilePart]')?.textContent.includes('Plinthe')&&guidedLastRows?.some(row=>row.reference==='781378'));
  assert.equal(await p.evaluate(()=>guidedLastRows.some(row=>['781634','770295'].includes(row.reference))),false);
  await input.fill('marche bleue');await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('[data-guided-clear=tilePart]')?.textContent.includes('Marche')&&guidedLastRows?.some(row=>row.reference==='781394'));
  assert.equal(await p.evaluate(()=>guidedLastRows.some(row=>['781634','781378'].includes(row.reference))),false);
  await p.selectOption('#manufacturerFilter','Marazzi');
  await input.fill('carrelage marbre bleu 120 cm');await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('[data-guided-clear=tileSide]')?.textContent.includes('120 cm')&&guidedLastRows?.some(row=>row.reference==='MEN3'));
  assert.equal(await p.locator('#manufacturerFilter').inputValue(),'');
  assert.equal(await p.locator('[data-guided-clear=tileFormat]').count(),0);
  assert.ok(await p.evaluate(()=>['M9M8','MEN3','MAH4'].every(reference=>guidedLastRows.some(row=>row.reference===reference))&&guidedLastRows.every(row=>window.HydroCatalogGuidedTiles.matches(row,{family:['Carrelage'],tileSide:['120 cm'],tileTone:['Bleu'],tileEffect:['marbre']},guidedTiles))));
  await input.fill('je veux un carrelage 120x120 cm effet marbre vert R9');await input.press('Enter');
  await p.locator('[data-guided-clear=tileTone]').waitFor();
  assert.match(await p.locator('[data-guided-clear=tileTone]').innerText(),/Vert/);
  assert.equal(await p.evaluate(()=>['MANE','MAF0'].every(ref=>guidedLastRows.some(row=>row.reference===ref))),true);
  assert.equal(await p.evaluate(()=>guidedLastRows.some(row=>['MQ2D','MQ2C','MQ27','MQ2A'].includes(row.reference))),false);
  await input.fill('marbre très veiné vert 120 × 120 cm R10');await input.press('Enter');
  await p.locator('button[data-guided-clear="tileR"]').waitFor();
  assert.match(await p.locator('button[data-guided-clear="tileFormat"]').innerText(),/120 × 120/);
  assert.equal(await p.evaluate(()=>guidedLastRows.every(x=>guidedTiles.grades[x.manufacturer+'|'+x.reference]==='R10'&&/^120\s*[x×]\s*120(?:\s|$)/i.test(x.format))),true);
  assert.match(await p.locator('[data-guided-clear=tileTone]').innerText(),/Vert/);
  assert.ok(await p.evaluate(()=>guidedLastRows.some(x=>x.manufacturer==='Florim'&&x.reference==='793695')));
  assert.equal(await p.evaluate(()=>guidedLastRows.every(x=>window.HydroCatalogGuidedTiles.matches(x,{tileTone:['Vert'],tileEffect:['marbre']},guidedTiles))),true);
  console.log(width+"px : "+await p.evaluate(()=>guidedLastRows.length)+" résultat(s) exacts marbre 120×120 R10.");
  await input.fill('carrelage mat 3,7 × 11,6 cm R10');await input.press('Enter');
  await p.waitForFunction(()=>document.querySelector('[data-guided-clear=tileFormat]')?.textContent.includes('11.6'));
  assert.equal(await p.evaluate(()=>guidedLastRows.some(x=>x.reference==='133013')),true);
  assert.equal(await p.evaluate(()=>guidedLastRows.some(x=>['133004','133031','138134'].includes(x.reference))),false);
  assert.equal(fallback,1);
  await input.fill('meuble lavabo en noyer');await input.press('Enter');
  await p.waitForFunction(()=>guidedLastRows?.some(row=>row.manufacturer==='Naxani'&&row.reference==='505304'));
  assert.match(await p.locator('[data-guided-clear=bathMaterial]').innerText(),/Noyer/);
  assert.equal(await p.evaluate(()=>guidedLastRows.some(row=>row.manufacturer==='Naxani'&&row.reference==='505373')),false);
  await input.fill('vasque bleue');await input.press('Enter');
  await p.waitForFunction(()=>guidedLastRows?.some(row=>row.guidedScopedMaker==='Ceramica Cielo'&&/^SHCOLAR60\b/.test(row.reference)&&/oltremare/i.test(row.finish)));
  assert.match(await p.locator('[data-guided-clear=bathColor]').innerText(),/Bleu/);
  const bathAudit=await p.evaluate(()=>{
   const api=window.HydroCatalogGuidedBath, q=api.parse('vasque bleue').filters;
   const bad=[
    {reference:'4808STCBLUA1',category:'Lavabo',designation:'Batteria lavabo bocca SMALL Wash basin mixer without waste SMALL',finish:'Blue'},
    {reference:'4807EXTBLUA1',category:'Lavabo',designation:'Parte esterna batteria lavabo a parete senza scarico',finish:'Blue'},
    {reference:'4801/5BLU',category:'Lavabo',designation:'Piastra per batteria lavabo / bidet flush plate',finish:'Blue'},
    {reference:'4803/2TCBLU',category:'Lavabo',designation:'Bocca lavabo Large Washbasin spout Large',finish:'Blue'},
    {reference:'5568BBLU',category:'Lavabo',designation:'Sifone colonna per lavabo 1” 1/4 senza piletta 1” 1/4 column-trap without pillar',finish:'Blue'}
   ];
   return {bad:bad.filter(r=>api.matches({...r,manufacturer:'Nicolazzi'},q)),badRows:guidedLastRows.filter(row=>row.manufacturer==='Nicolazzi'||/\b(?:mixer|mitigeur|batteria|flush plate)\b/i.test(row.designation))};
  });
  assert.deepEqual(bathAudit,{bad:[],badRows:[]});
  const blueCard=p.locator('#results [data-reference^="SHCOLAR60"]').filter({hasText:/Oltremare/i}).first();
  const shown=await blueCard.count();
  if(shown){
   assert.equal(await blueCard.locator('.catalog-thumb img').count(),0);
   assert.match(await blueCard.locator('.photo-missing').innerText(),/finition non vérifiée/);
  }
  await input.fill('WC blanc');await input.press('Enter');
  await p.waitForFunction(()=>guidedLastRows?.some(row=>row.manufacturer==='Catalano'&&row.reference==='0111460001'));
  assert.ok(!(await p.evaluate(()=>guidedLastRows.some(row=>row.reference==='0118501001'))));
  for(const [query,maker,ref,avoid] of [
   ['WC blanc mat','Galassia','7813MT',['7813','83/E','0118501001']],
   ['receveur blanc mat','Ceramica Cielo','PDR10070',['PDCA106']],
   ['vasque blanche brillante','Ceramica Cielo','TILA',['ITPILFREENM']]
  ]){
   await input.fill(query);await input.press('Enter');
   await p.waitForFunction(([expected,sku])=>document.querySelector('[data-guided-clear=bathSurface]')&&guidedLastRows?.some(row=>row.manufacturer===expected&&row.reference===sku),[maker,ref]);
   assert.equal(await p.evaluate(bad=>guidedLastRows.some(row=>bad.includes(row.reference)),avoid),false,query);
  }
  for(const q of ['WC blanc pas mat','WC blanc mat ou brillant']){
   await input.fill(q);await input.press('Enter');
   assert.match(await p.locator('#resultCount').innerText(),/préciser/i);
  }
  await input.fill('Mitigeur de Jean Dupont 15 rue du Moulin');await input.press('Enter');
  assert.match(await p.locator('#resultCount').innerText(),/préciser/);
  assert.equal(fallback,1);
  await p.locator('#brandRail [data-maker="Coalbrook"]').click();
  assert.equal(await p.locator('#catalogGuidedFilters').isVisible(),false);
  assert.equal(await p.locator('#manufacturerFilter').inputValue(),'Coalbrook');
  await p.locator('.coalbrook-explorer-open').first().waitFor();
  assert.deepEqual(errors,[]);
  await p.close();
 }
 console.log('Recherche guidée et parcours par marque vérifiés sur bureau et mobile.');
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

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
  const p=await browser.newPage({viewport:{width,height:950},isMobile:width===390,hasTouch:width===390,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const {project}=await (await fetch(origin+'/api/projects',{method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({name:'Projet recherche '+width,data:{project:{name:'Projet recherche '+width},rooms:[{id:'r-qa',title:'Salle de bains QA',manual:[]}],selected:[]}})
  })).json();
  assert.ok(project?.id);
  await p.addInitScript(({token,id})=>{localStorage.setItem('hydropolis-auth-token',token);localStorage.setItem('hydropolis-last-project',id);},{token,id:project.id});
  await p.route(url=>url.origin!==origin,route=>route.abort());
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.HydroCatalogGuided&&typeof catalogReady!=='undefined'&&catalogReady,{},{timeout:90000});
  await p.waitForFunction(id=>cloud.currentProjectId===id&&!cloud.loadingProject,project.id,{timeout:30000});
  await p.evaluate(()=>showView('catalog'));
  const input=p.locator('#catalogGuidedInput');
  assert.ok(await input.isVisible());
  await p.route('**/api/catalogue-prices/marazzi',r=>r.fulfill({json:{period:'2027',prices:{'Marazzi|MEN3':4999}}}));
  const photo='https://www.irsap.com/resources/demo-qa.png';
  await p.route(photo,r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100"/></svg>'}));
  const irsapBase={photo,photoMatch:'model-only',ecoHT:1.75,kind:'seche-serviettes',category:'Sèche-serviettes',range:'QA',collection:'QA',designation:'Sèche-serviettes QA',energy:'electrique',powerW:500,powerBasis:'W',status:'price-verified',finish:{label:'Noir mat'}};
  const irsapRows=[
    {...irsapBase,reference:'QA-IRSAP-MAT-450',saleHT:450},
    {...irsapBase,reference:'QA-IRSAP-MAT-600',saleHT:600},
    {...irsapBase,reference:'QA-IRSAP-BRILLANT',saleHT:450,finish:{label:'Noir brillant'}},
    {...irsapBase,reference:'QA-IRSAP-BLEU-1000',saleHT:1499,powerW:1000,productType:'Électrique',finish:{label:'Bleu colombe'}},
    {...irsapBase,reference:'QA-IRSAP-BLEU-950',saleHT:1000,powerW:950,productType:'Électrique',finish:{label:'Bleu colombe'}},
    {...irsapBase,reference:'QA-IRSAP-BLEU-1500',saleHT:1500,powerW:1000,productType:'Électrique',finish:{label:'Bleu colombe'}},
    {...irsapBase,reference:'QA-IRSAP-HYDRO-1000',saleHT:1000,powerW:1000,energy:'eau-chaude',productType:'Hydraulique',finish:{label:'Bleu colombe'}}
  ];
  await p.route('**/api/irsap-catalogue/browse?*',r=>{
    const params=new URL(r.request().url()).searchParams;
    if(params.get('category')!=='Sèche-serviettes')return r.continue();
    const scope=irsapRows.filter(row=>(!params.get('powerW')||row.powerW===Number(params.get('powerW')))&&(!params.get('productType')||row.productType===params.get('productType')));
    if(params.get('powerW'))assert.equal(params.get('productType'),'Électrique');
    const rows=scope.filter(row=>!params.get('finish')||row.finish.label===params.get('finish'));
    const page=Number(params.get('page'));
    return r.fulfill({json:{total:rows.length,page,limit:1,rows:rows.slice(page,page+1),facets:{finish:[...new Set(scope.map(x=>x.finish.label))]}}});
  });
  let quoteCalls=0;
  await p.route('**/api/irsap-catalogue/quote?*',r=>{
    const ref=new URL(r.request().url()).searchParams.get('reference');
    quoteCalls++;
    assert.equal(ref,'QA-IRSAP-MAT-450');
    return r.fulfill({json:irsapRows[0]});
  });
  let calls=0;
  await p.route('**/api/catalog/interpret',route=>{calls++;return route.fulfill({status:503,json:{error:'test'}})});
  for(const ai of [false,true]){
   await p.locator('#catalogGuidedAi').setChecked(ai);
   for(const [q,min,max,sqm] of [
    ['mitigeur noir mat moins de 500 €',1,49999],
    ['baignoire îlot blanche jusqu’à 1 500 €',1,150000],
    ['bidet suspendu blanc 400 € max',1,40000],
    ['sèche-serviettes noir mat 500 € max',1,50000],
    ['seche serviette electrique 1000 watts bleu a moins de 1500 euros',1,149999],
    ['carrelage bleu à moins de 60 €/m²',1,5999,true],
    ['carreau effet pierre gris r10 à 50 euros /m2',1,5000,true],
    ['mitigeur entre 800 et 1 200 €',80000,120000],
    ['bidet suspendu blanc 0 € max',1,0],
    ['carrelage marbre bleu 120 cm']
   ]){
    await input.fill(q);
    await p.evaluate(()=>document.querySelector('#catalogGuidedStatus').textContent='');
    await input.press('Enter');
    await p.waitForFunction(()=>!guidedRequest&&/Recherche locale/.test(document.querySelector('#catalogGuidedStatus').textContent),null,{timeout:90000});
    const rows=await p.evaluate(()=>guidedLastRows.map(r=>[r.guidedScopedMaker?r.price:r.manufacturer==='Treemme'&&r.internalReference?Number(r.price)+Number(r.internalPrice):catalogDisplayPrice(r),r.pricingUnit]));
    console.log(width,ai,q,rows.length);
    if(sqm&&q.startsWith('carrelage bleu')){
      const shown=await p.locator('#results article .price').allTextContents();
      assert.ok(shown.some(x=>/49[,.]99/.test(x)),JSON.stringify(shown));
      assert.ok(shown.every(x=>x.includes('HT')&&x.includes('/m²')));
    }
    if(!min){assert.equal(rows.length,13);continue}
    assert.ok(await p.locator('[data-guided-clear=budget]').isVisible());
    if(!max)assert.equal(rows.length,0);
    if(q.startsWith('sèche-serviettes')){
     const card=p.locator('[data-reference=QA-IRSAP-MAT-450]');
     assert.equal(await card.count(),1);
     assert.match(await card.locator('.photo-status').textContent(),/finition illustrative/);
     await card.locator('img').scrollIntoViewIfNeeded();
     await p.waitForFunction(()=>document.querySelector('[data-reference=QA-IRSAP-MAT-450] img')?.naturalWidth>0);
     if(!ai){
      await card.getByRole('button',{name:'Ajouter au projet'}).click();
      await p.waitForFunction(()=>state.selected.some(x=>x.reference==='QA-IRSAP-MAT-450'));
      assert.equal(quoteCalls,1);
      const records=await p.evaluate(()=>state.selected.map(x=>[x.reference,x.roomId,x.price,x.irsapEcoHT,x.imageFinishMatch]));
      assert.deepEqual(records,[['QA-IRSAP-MAT-450','r-qa',450,1.75,'model-only']]);
      await p.evaluate(()=>showView('catalog'));
     }
     assert.equal(await p.locator('[data-reference=QA-IRSAP-MAT-600], [data-reference=QA-IRSAP-BRILLANT]').count(),0);
    }
    if(q.includes('1000 watts')){
     assert.equal(await p.locator('[data-reference=QA-IRSAP-BLEU-1000]').count(),1);
     assert.equal(await p.locator('[data-reference=QA-IRSAP-BLEU-950], [data-reference=QA-IRSAP-BLEU-1500], [data-reference=QA-IRSAP-HYDRO-1000]').count(),0);
     assert.equal(rows.length,1);
     assert.match(await p.locator('[data-guided-clear=bathPower]').textContent(),/1000 W/);
    }
    if(q.startsWith('mitigeur noir'))assert.ok(rows.length);
    for(const [price,unit] of rows){
     assert.ok(Number.isFinite(price)&&Math.round(price*100)>=min&&Math.round(price*100)<=max);
     if(sqm)assert.equal(unit,'sqm');
    }
    await p.locator('[data-guided-clear=budget]').click();
    assert.equal(await p.locator('[data-guided-clear=budget]').count(),0);
   }
   assert.equal(calls>0,ai);
  }
  assert.deepEqual(errors,[]);
  await p.close();
 }
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

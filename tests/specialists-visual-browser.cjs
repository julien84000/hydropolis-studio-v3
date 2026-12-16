/* Specialist configurator appearance: public repository data, network images mocked. */
const { chromium }=require('playwright');
const fs=require('node:fs');const path=require('node:path');
const publicFixture=path.join(__dirname,'..','public');
const local=x=>publicFixture+'/'+x;
const blank=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
const recor=JSON.parse(fs.readFileSync(local('catalog_recor.json'),'utf8'));
const cases={
 'Naxani catalogue':{scripts:[local('naxani-2026-catalog.js'),local('naxani-configurator.js')],shell:'.nax-shell',primary:'.nax-card'},
 'Naxani modulaire':{scripts:[local('naxani-2026-catalog.js'),local('naxani-configurator.js'),local('naxani-2026-enhancements.js'),local('naxani-modular-configurator.js')],shell:'.nax-shell',primary:'.nax-card'},
 Recor:{scripts:[local('recor-guided-model.js'),local('recor-media-curated.js'),local('recor-configurator.js')],shell:'#recorGuidedConfigurator .recor-guided-dialog',primary:'.recor-model'},
 Sira:{scripts:[local('sira-configurator.js')],shell:'#siraTariffModal .v1153-modal',primary:'.sira-model'},
 Amphora:{scripts:[local('amphora-rough-in.js'),local('amphora-configurator.js')],shell:'.amphora-shell',primary:'.amphora-tile'},
};
const css=[local('styles.css'),local('naxani-configurator.css'),...['','-views','-fields','-mobile'].map(x=>local('recor-configurator'+x+'.css'))];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 for(const width of [390,1200]) for(const [name,opts] of Object.entries(cases)) {
  const page=await browser.newPage({viewport:{width,height:900}});
  page.on('pageerror', e=>console.error(name,'browser:',e.message));
  await page.route('https://studio.example/**',async route=>{
   if(route.request().resourceType()==='image')return route.fulfill({contentType:'image/gif',body:blank});
   const url=new URL(route.request().url()),f=url.pathname.slice(1);
   if(f==='api/sira-assets'){const img='https://studio.example/demo/'+url.searchParams.get('modelCode')+'-'+url.searchParams.get('color')+'.png';return route.fulfill({contentType:'application/json',body:JSON.stringify({image:img,finishMatch:'exact'})});}
   if(f==='api/amphora-finish-media'){const reference=url.searchParams.get('reference');return route.fulfill({contentType:'application/json',body:JSON.stringify({exactFinish:true,reference,image:'https://studio.example/demo/'+reference+'.png'})});}
   if(/^[a-z0-9][a-z0-9/_-]*\.json$/.test(f)&&fs.existsSync(local(f)))return route.fulfill({path:local(f),contentType:'application/json'});
   if(route.request().resourceType()==='document')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><h1>Hydropolis Studio</h1>'});
   return route.fulfill({status:404,contentType:'application/json',body:'{}'});
  });
  await page.route(url=>url.hostname!=='studio.example'&&!['data:','about:'].includes(url.protocol),route=>route.request().resourceType()==='image'?route.fulfill({contentType:'image/gif',body:blank}):route.abort());
  await page.goto('https://studio.example/');
  for(const p of css) await page.addStyleTag({path:p});
  for(const p of [local('configurator-visual-pilot.css'),...Array.from({length:4},(_,n)=>local('configurator-visual-rollout-'+(n+1)+'.css'))]) await page.addStyleTag({path:p});
  await page.evaluate(()=>{
    window.esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
    window.euro=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(Number(n));
    window.cloud={currentProjectId:'demo'};
    window.HydroOfficialMedia={allowed:()=>true};
  });
  for(const script of opts.scripts) await page.addScriptTag({path:script});
  await page.evaluate(async({name,recor})=>{
   const rows=[{manufacturer:'Amphora',category:'Lavabo',collection:'REEL',base:'DEMO',reference:'DEMO.BB',finishCode:'BB',finish:'Brossé',price:100,designation:'Exemple de robinet'},{manufacturer:'Amphora',category:'Lavabo',collection:'REEL',base:'DEMO',reference:'DEMO.BC',finishCode:'BC',finish:'Brillant',price:120,designation:'Exemple de robinet'}];
   const naxRows=window.HydroNaxani2026?.rows;
   switch(name){
    case 'Naxani catalogue': await HydroNaxaniConfigurator.open(naxRows,null,()=>{});return;
    case 'Naxani modulaire': if(!window.HydroNaxaniModular)throw Error('Modular entry unavailable');await HydroNaxaniConfigurator.open(naxRows,null,()=>{});return;
    case 'Recor': HydroRecorConfigurator.open({rows:recor});return;
    case 'Sira': { const models=await HydroSiraConfigurator.models();const creek=models.find(x=>x.code==='CR2')??models.find(x=>x.collection!=='Arctic');await HydroSiraConfigurator.open({collection:creek.collection},null);return;}
    case 'Amphora': await HydroAmphoraConfigurator.open(rows,null,()=>{},rows[0]);return;
   }
  },{name,recor});
  await page.locator(opts.shell).waitFor();
  await page.locator(opts.primary).first().waitFor({timeout:8000});
  if(name==='Sira'){
   const sel=page.locator('.sira-color');
   const alt=await sel.evaluate(t=>[...t.options].find(o=>o.value!==t.value)?.value);
   await sel.selectOption(alt);
   await page.waitForFunction(()=>document.querySelector('.sira-preview img')?.complete&&!document.querySelector('.sira-add')?.disabled);
  }
  if(name==='Amphora'){
   await page.locator('.amphora-finish:not(.active)').first().click();
   await page.locator('.amphora-finish.active').waitFor();
   await page.waitForFunction(()=>{const e=document.querySelector('.amphora-photo'),active=document.querySelector('.amphora-finish.active');return e?.complete&&e.getAttribute('src').endsWith(active.dataset.ref+'.png')});
  }
  const mark=async()=>await page.evaluate(sel=>{
   const d=document.querySelector(sel);
   return {visiblePrice:[...d.querySelectorAll('.recor-price-total,.sira-price,.amphora-detail,.nax-grand')].map(e=>e.textContent.trim()),markup:[...d.querySelectorAll('button,input,select,a')].map(e=>[e.tagName,e.textContent.trim(),e.getAttribute('aria-label'),e.disabled??null,e.value??null,e.checked??null,e.getAttribute('aria-pressed')]),pics:[...d.querySelectorAll('img,svg,canvas')].map(e=>[e.getAttribute('src'),e.getAttribute('viewBox'),getComputedStyle(e).objectFit])};
  },opts.shell);
  const a=await mark();
  await page.addStyleTag({path:local('configurator-visual-specialists.css')});
  const b=await mark();
  const observed=await page.locator(opts.shell).evaluate(n=>({color:getComputedStyle(n).backgroundColor,width:n.getBoundingClientRect().width}));
  if(JSON.stringify(a)!==JSON.stringify(b)||observed.color!=='rgb(248, 248, 246)'||observed.width>width)throw new Error(JSON.stringify({name,width,observed,controls:[a.markup.length,b.markup.length],media:[a.pics.length,b.pics.length]}));
  console.log('PASS',name,width,a.markup.length,'controls',a.pics.length,'media/pictograms preserved');
  await page.close();
 }
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1)});

'use strict';
// The real module entry points; no live app, account, project, or vendor network.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const publicDir=path.join(__dirname,'../public');
const fixture=f=>path.join(publicDir,f);
const pixel=Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
const catalog=JSON.parse(fs.readFileSync(fixture('catalog_coalbrook.json'),'utf8'));
const coal=catalog.filter(p=>/^(DO1007|CO1201)/.test(p.reference));
const dorn=[
 {reference:'20705809-00',finish:'Chrome',price:100},
 {reference:'20705809-46',finish:'Champagne brossé',price:125},
].map(p=>({...p,manufacturer:'Dornbracht',collection:'VAIA',category:'Lavabo',designation:'Mitigeur visuel de test',base:'20705809',manufacturerUrl:'https://www.dornbracht.com/fr-fr/produits/'+p.reference}));
const scenarios=[
 {name:'Dornbracht',root:'.dornbracht-modal',shell:'.dornbracht-shell',header:'.galassia-top',close:'.galassia-close',add:'.dornbracht-add',price:'.galassia-summary',style:'dornbracht-configurator.css',modules:['dornbracht-configurator.js']},
 {name:'Coalbrook',root:'#coalbrookConfig',shell:'.coalbrook-modal',header:'.coalbrook-modal-head',close:'.coalbrook-close',add:'.coalbrook-add',price:'.coalbrook-amount,.coalbrook-rough',style:'coalbrook-2026-configurator.css',modules:['coalbrook-2026-model.js','coalbrook-2026-configurator.js']},
];
async function snapshot(page,scenario) {
 return page.locator(scenario.root).evaluate((root,{price,add})=>({
  controls:[...root.querySelectorAll('input,select,button,a')].map(el=>[
   el.tagName,el.textContent.trim(),el.value??null,el.disabled??null,el.hidden,el.getAttribute('aria-pressed'),
   el.getAttribute('aria-label'),el.getAttribute('href'),
  ]),
  media:[...root.querySelectorAll('img,svg')].map(el=>[el.getAttribute('src'),el.getAttribute('viewBox'),getComputedStyle(el).objectFit]),
  prices:[...root.querySelectorAll(price)].map(el=>el.textContent.trim()),
  actions:[...root.querySelectorAll(add)].map(el=>el.textContent.trim()),
 }),scenario);
}
(async()=>{
 const executablePath=process.env.HYDRO_CHROMIUM_PATH;
 const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{})});
 try{
  for(const width of [390,1200]) for(const scenario of scenarios){
   const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
   const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
   await page.route('**/*',route=>{
    const {pathname,hostname}=new URL(route.request().url());
    const kind=route.request().resourceType();
    if(kind==='image')return route.fulfill({contentType:'image/gif',body:pixel});
    if(hostname!=='studio.example')return route.abort();
    if(kind==='document')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Studio visuel</title>'});
    if(pathname.startsWith('/api/'))return route.fulfill({status:404,json:{}});
    return route.fulfill({json:{}});
   });
   await page.goto('https://studio.example/');
   for(const style of ['styles.css','galassia-configurator.css',scenario.style,'gessi-area-pro.css','v12-theme.css','v12-apple.css','v12-dossier.css','v12-workspace.css','configurator-visual-pilot.css',...Array.from({length:4},(_,i)=>'configurator-visual-rollout-'+(i+1)+'.css'),'configurator-visual-specialists.css'])await page.addStyleTag({path:fixture(style)});
   await page.evaluate(()=>{
    window.HydroDornbrachtPreparedPhotos={get:reference=>({ok:true,photoOnly:true,reference,image:'/demo/dorn-'+reference+'.gif'})};
    window.HydroOfficialMedia={allowed:()=>true};
   });
   for(const script of scenario.modules)await page.addScriptTag({path:fixture(script)});
   await page.evaluate(({name,dorn,coal})=>{
    if(name==='Dornbracht')window.HydroDornbrachtConfigurator.open(dorn,'fixture',()=>{},dorn[0]);
    else window.HydroCoalbrookConfigurator.open(coal,'fixture',()=>{},{reference:'DO1007CP'});
   },{name:scenario.name,dorn,coal});
   await page.locator(scenario.root).waitFor();
   if(scenario.name==='Dornbracht'){
    await page.locator('[data-dornbracht-finish="20705809-46"]').click();
    await page.waitForFunction(()=>document.querySelector('.dornbracht-selection .galassia-photo img')?.getAttribute('src')==='/demo/dorn-20705809-46.gif');
   }else{
    await page.locator('.coalbrook-rough').waitFor();
    assert.match(await page.locator('.coalbrook-rough').innerText(),/CO1201/);
   }
   const before=await snapshot(page,scenario);
   assert(before.controls.length>=6&&before.prices.some(Boolean),'Expected a populated, priced configurator');
   await page.addStyleTag({path:fixture('configurator-visual-atelier.css')});
   const after=await snapshot(page,scenario);
   assert.deepEqual(after,before,scenario.name+' DOM states, options, prices, and media must not change');
   assert.equal(await page.locator(scenario.header).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(33, 36, 32)');
   const bounds=await page.locator(scenario.shell).boundingBox();
   assert(bounds&&bounds.width<=width,'Dialog is wider than viewport');
   await page.keyboard.press('Tab');
   await page.locator(scenario.close).focus();
   assert.equal(await page.locator(scenario.close).evaluate(el=>getComputedStyle(el).outlineWidth),'3px');
   await page.keyboard.press('Escape');
   assert.equal(await page.locator(scenario.root).count(),0,'Original keyboard close should still work');
   assert.deepEqual(pageErrors,[]);
   console.log('PASS',scenario.name,width,before.controls.length,'contrôles ;',before.media.length,'médias observés');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

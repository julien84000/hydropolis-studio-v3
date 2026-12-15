const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const source=require.resolve('../public/samo-configurator.js');
const fs=require('node:fs');
const atlas=require.resolve('../public/vismara-2027-pictograms.js');
const stylesheet=require.resolve('../public/samo-configurator.css');
const data=require('../public/samo-reference-index.json');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const viewport of [{width:1440,height:950},{width:390,height:844}]){
   const page=await browser.newPage({viewport});page.setDefaultTimeout(5000);
   await page.clock.setFixedTime(new Date('2026-12-14T13:00:00Z'));
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/samo-reference-index.json')return route.fulfill({json:data});
    if(url.pathname.startsWith('/samo-collection-media/')||url.pathname==='/vismara-2027-media/official-pictograms.webp')return route.fulfill({contentType:'image/webp',body:fs.readFileSync(require.resolve('../public'+url.pathname))});
    if(url.origin==='https://studio.test')return route.fulfill({contentType:'text/html',body:'<button id="samo">Configurer Samo</button>'});
    return route.abort();
   });
   await page.goto('https://studio.test/');
   await page.addStyleTag({path:stylesheet});await page.addScriptTag({path:atlas});await page.addScriptTag({path:source});
   await page.evaluate(()=>document.querySelector('#samo').onclick=()=>HydroSamo.open(x=>{window.saved=x;}));
   await page.getByRole('button',{name:'Configurer Samo'}).click();
   await page.getByRole('button',{name:'Entre deux murs',exact:true}).click();
   assert.equal(await page.locator('[data-choice="layout"][data-value="niche"] .samo-vismara-pictogram').count(),1);
   await page.getByRole('button',{name:'Saloon',exact:true}).click();
   await page.locator('[data-key=width]').fill('800');
   const pop=page.locator('[data-choice=collection][data-value="POLARIS POP"] img');
   assert.equal(await pop.getAttribute('src'),'/samo-collection-media/catalogue-36.webp');
   await pop.scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>document.querySelector('[data-value="POLARIS POP"] img')?.naturalWidth>0);
   await page.getByRole('button',{name:'Battante',exact:true}).click();
   await page.locator('[data-key=width]').fill('');
   assert.equal(await page.locator('[data-key=height]').inputValue(),'2000');
   const width=page.locator('[data-key=width]');
   await width.pressSequentially('1000');
   assert.equal(await width.inputValue(),'1000');
   assert.equal(await width.evaluate(e=>document.activeElement===e),true);
   assert.doesNotMatch(await page.getByText('Largeurs autorisées',{exact:false}).innerText(),/970–100(?:\D|$)/);
   await page.getByRole('button',{name:'HEXA',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'HEXA',exact:true}).getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('[data-key=model]').inputValue(),'NICCHIA_1A_BAT');
   for(const sku of ['B2255L96TR','B2255ULUST','B2255ULUTR'])assert.equal(await page.locator('[data-key=ref] option[value='+sku+']').count(),1);
   await page.locator('[data-key=ref]').selectOption('B2255L96TR');
   await page.getByRole('button',{name:'Ajouter au devis'}).click();
   const item=await page.evaluate(()=>window.saved);
   assert.equal(item.reference,'B2255L96TR');
   assert.equal(item.price,508);
   assert.deepEqual(item.showerConfiguration.installationRangeMm,[970,1010]);
   await page.close();
  }
  console.log('Samo Chromium : niche battante 1 000 × 2 000, trois finitions et ajout exact, ordinateur et mobile');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});

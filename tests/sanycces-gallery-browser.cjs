'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=require('../public/sanycces-catalogue.json');
const js=require.resolve('../public/sanycces-configurator.js');
const css=require.resolve('../public/sanycces-configurator.css');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  for(const viewport of [{width:1440,height:950},{width:390,height:844}]){
   const page=await browser.newPage({viewport});page.setDefaultTimeout(5000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/sanycces-catalogue.json')return route.fulfill({json:data});
    if(url.pathname==='/sanycces-options/duna-basin-options.json')return route.fulfill({json:require('../public/sanycces-options/duna-basin-options.json')});
    if(url.origin==='https://studio.test')return route.fulfill({contentType:'text/html',body:'<button id="sany">Configurer Sanycces</button>'});
    if(url.origin==='https://sanycces.es')return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420"><rect width="100%" height="100%" fill="#ccbca8"/></svg>'});
    return route.abort();
   });
   await page.goto('https://studio.test/');
   await page.addStyleTag({path:css});await page.addScriptTag({path:require.resolve('../public/sanycces-options.js')});await page.addScriptTag({path:js});
   await page.evaluate(()=>document.querySelector('#sany').onclick=()=>SanyccesConfigurator.open('',{roomName:'Test',onAdd:x=>{window.saved=x;return true;}}));
   await page.getByRole('button',{name:'Configurer Sanycces'}).click();
   await page.locator('.sanycces-family').first().waitFor();
   assert.equal(await page.locator('.sanycces-family img').count(),9);
   assert.equal(await page.locator('.sanycces-product').count(),24);
   await page.getByRole('button',{name:'Voir plus de modèles',exact:true}).click();
   assert.equal(await page.locator('.sanycces-product').count(),48);
   await page.getByRole('button',{name:'Vasques',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'Vasques',exact:true}).getAttribute('aria-pressed'),'true');
   await page.getByRole('searchbox').fill('duna');
   await page.locator('.sanycces-product').filter({has:page.getByText('Duna · vasque',{exact:true})}).click();
   await page.locator('.sanycces-main-photo img').waitFor();
   const first=await page.locator('.sanycces-main-photo img').getAttribute('src');
   assert.ok(first.includes('12gQ_XoNXGRfq_0j4eMNnsJb-wco5SOBh'));
   await page.getByRole('button',{name:'Afficher la vue 2',exact:true}).click();
   assert.notEqual(await page.locator('.sanycces-main-photo img').getAttribute('src'),first);
   assert.equal(await page.getByRole('button',{name:'Afficher la vue 2',exact:true}).getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('.sanycces-config').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
   await page.getByRole('button',{name:/Retour aux modèles/}).click();
   assert.equal(await page.getByRole('searchbox').inputValue(),'duna');
   await page.locator('.sanycces-product').filter({has:page.getByText('Duna · vasque',{exact:true})}).click();
   await page.getByRole('radio',{name:'Blanc mat LV301D43WM',exact:true}).check();
   await page.getByRole('button',{name:'Ajouter la configuration au devis',exact:true}).click();
   const saved=await page.evaluate(()=>window.saved[0]);
   assert.deepEqual([saved.reference,saved.price,saved.finish],['LV301D43WM',435,'Blanc mat']);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Sanycces Chromium : 9 familles illustrées, galerie progressive, 2e vue de Duna, filtres conservés et référence HT exacte, desktop/mobile.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

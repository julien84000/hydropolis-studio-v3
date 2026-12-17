'use strict';
// Real standalone Hidrobox module and app dispatcher; no client or supplier tariff fixtures.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../public');
const file=name=>path.join(root,name);
const app=fs.readFileSync(file('app.js'),'utf8');
const launcher=app.split('\n').find(line=>line.includes('HydroHidroboxConfigurator.open(p,targetRoomId)'));
assert(launcher,'Hidrobox production dispatch');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>route.abort());
   await page.setContent('<!doctype html><html lang="fr"><body><button id="open">Ouvrir Hidrobox</button></body></html>');
   await page.addStyleTag({path:file('styles.css')});
   await page.addStyleTag({path:file('configurator-visual-hidrobox.css')});
   await page.evaluate(()=>{
    window.HydroHidroboxConfigurator={eligible:p=>p.brand==='Hidrobox',groups:async()=>[{id:'test-only',collection:'Synthetic unrelated collection'}]};
    window.HydroNeoPlus2026={};
   });
   await page.addScriptTag({path:file('hidrobox-guided.js')});
   await page.addScriptTag({content:'document.querySelector("#open").onclick=function(){const p={brand:"Hidrobox"},targetRoomId="test-only";'+launcher+'};'});
   await page.locator('#open').click();
   const shell=page.getByRole('dialog',{name:'Hidrobox'});
   assert.equal(await shell.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(248, 248, 246)');
   assert(await shell.evaluate(el=>el.getBoundingClientRect().width<=innerWidth),'shell fits viewport');
   const family=shell.locator('[data-kind=family][data-choice=panneaux]');
   assert.match(await family.locator('img').getAttribute('src'),/02_Paneles_de_ducha_Hidrobox|02_Paneles_Hidrobox/);
   await family.click();
   const back=shell.locator('.hidrobox-back');
   assert.match(await back.innerText(),/Catégories/);
   assert.equal(await back.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
   assert(await back.evaluate(el=>el.getBoundingClientRect().height>=44));
   await shell.locator('[data-kind=collection]').first().click();
   assert.match(await back.innerText(),/Collections/);
   assert.equal(await shell.getByRole('button',{name:'Ajouter',exact:false}).count(),0,'unpriced collection cannot be added');
   await back.click();
   assert(await shell.locator('[data-kind=collection]').first().isVisible());
   await back.click();
   assert(await family.isVisible(),'existing real return stays in the dialog');
   assert.equal(errors.length,0,errors.join('; '));
   await shell.getByRole('button',{name:'Fermer'}).click();
   assert.equal(await shell.count(),0);
   await page.close();
   console.log('Hidrobox '+width+'px PASS (visual layer, real category/collection return, source photo, unpriced stop)');
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

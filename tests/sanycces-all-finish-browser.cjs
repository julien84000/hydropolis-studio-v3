'use strict';
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const catalogue=require('../public/sanycces-catalogue.json');
const media=require('../public/sanycces-finish-media.json');
const groups=require('../public/sanycces-tap-groups.json');
const api=require('../public/sanycces-configurator');
api.applyFinishMedia(catalogue.models,media);
const groupsById=new Map(catalogue.models.map(m=>[m.id,m]));
const byRef=(model,finish,ref)=>groupsById.get(model).finishMedia?.[finish]?.byReference?.[ref];
assert.equal(new Set(media.map(r=>r.modelId)).size,media.length);
for (const row of media){
 const model=groupsById.get(row.modelId); assert.ok(model,row.modelId);
 for(const [label,m] of Object.entries(row.photos))for(const [ref,image] of Object.entries(m.byReference||{})){
  assert.ok(model.variants.some(v=>v.ref===ref&&v.finish===label),ref);
  assert.equal(new URL(image).origin,'https://sanycces.es');
 }
}
const loop='loop-mixer-shower-column',loopFinish='BM Noir mat';
assert.match(byRef(loop,loopFinish,'COMO001BM'),/LOOP_COMO001BM\.png$/i);
assert.match(byRef(loop,loopFinish,'COMO011BMBM'),/LOOP-K_COMO011BM-1\.png$/i);
assert.match(byRef('dedal-high-basin-mixer','BM Noir mat','MOA005BM'),/MOA005BM\.png$/i);
const franc='franc-wall-hung-bidet';
assert.match(groupsById.get(franc).finishMedia['Noir mat'].image,/FRANC-BT-BM\.png$/i);
const strato=groupsById.get('strato').finishMedia;
assert.ok(strato['Black RAL7021'].swatch);
assert.ok(!strato['Black RAL7021'].image,"une pastille ne doit pas devenir une photo de produit");

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(7500);
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/sanycces-catalogue.json')return r.fulfill({json:catalogue});
   if(u.pathname==='/sanycces-finish-media.json')return r.fulfill({json:media});
   if(u.pathname==='/sanycces-tap-groups.json')return r.fulfill({json:groups});
   if(u.pathname.endsWith('.json'))return r.fulfill({json:[]});
   if(u.origin==='https://studio.test')return r.fulfill({contentType:'text/html; charset=utf-8',body:'<meta charset="utf-8">'});
   return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'});
  });
  await page.goto('https://studio.test/');
  await page.addStyleTag({path:require.resolve('../public/sanycces-configurator.css')});
  await page.addScriptTag({path:require.resolve('../public/sanycces-configurator.js')});
  const open=id=>page.evaluate(id=>SanyccesConfigurator.open('',{modelId:id,onAdd:r=>{window.saved=r;return true;}}),id);
  await open(loop);
  const scope=page.locator('.sanycces-info');
  const mainPhoto=page.locator('.sanycces-main-photo img');
  const choose=(axis,value)=>scope.getByLabel(axis,{exact:true}).selectOption(value);
  for(const [version,ref,pattern] of [['COMO001','COMO001BM',/LOOP_COMO001BM\.png$/i],['COMO011','COMO011BMBM',/LOOP-K_COMO011BM-1\.png$/i]]){
   await choose('Version / dimension',version);
   await page.getByRole('button',{name:'Choisir BM Noir mat',exact:true}).click();
   assert.match(await mainPhoto.getAttribute('src'),pattern);
   const v=groupsById.get(loop).variants.find(v=>v.ref===ref);
   await page.getByRole('button',{name:'Ajouter au devis',exact:true}).click();
   const added=await page.evaluate(()=>Array.isArray(saved)?saved[0]:saved);
   assert.equal(added.reference,ref);assert.equal(added.price,v.price);
   assert.equal(added.imageFinishMatch,'exact');assert.match(added.image,pattern);
   if(version==='COMO001')await open(loop);
  }
  await open(franc);
  const black=page.getByRole('button',{name:'Choisir Noir mat',exact:true});
  await black.click();
  assert.match(await mainPhoto.getAttribute('src'),/FRANC-BT-BM\.png$/i);
  await page.close();
 }}finally{await browser.close();}
 console.log('Sanycces : Loop et Loop K distincts sur la même finition, image du bidet Franc et tarifs inchangés.');
})().catch(err=>{console.error(err);process.exitCode=1;});

const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const catalog=require('../public/sanycces-catalogue.json');
const options=require('../public/sanycces-options/oasis-semitotem-options.json');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const u=new URL(route.request().url());
  if(u.pathname==='/sanycces-catalogue.json')return route.fulfill({json:catalog});
  if(u.pathname==='/sanycces-options/oasis-semitotem-options.json')return route.fulfill({json:options});
  if(u.pathname==='/sanycces-options/calma-options.json')return route.fulfill({json:require('../public/sanycces-options/calma-options.json')});
  if(u.pathname==='/sanycces-options/oasis-totem-options.json')return route.fulfill({json:require('../public/sanycces-options/oasis-totem-options.json')});
  if(u.pathname==='/sanycces-options/duna-bath-options.json')return route.fulfill({json:require('../public/sanycces-options/duna-bath-options.json')});
  if(u.pathname==='/sanycces-options/duna-ofuro-options.json')return route.fulfill({json:require('../public/sanycces-options/duna-ofuro-options.json')});
  if(u.pathname==='/sanycces-options/tempo-basin-options.json')return route.fulfill({json:require('../public/sanycces-options/tempo-basin-options.json')});
  if(u.origin==='https://studio.test')return route.fulfill({contentType:'text/html',body:'<button id="sany">Configurer Sanycces</button>'});
  return route.abort();
 });
 await page.goto('https://studio.test/');
 await page.addStyleTag({path:require.resolve('../public/sanycces-configurator.css')});
 await page.addScriptTag({path:require.resolve('../public/sanycces-options.js')});
 await page.addScriptTag({path:require.resolve('../public/sanycces-configurator.js')});
 await page.evaluate(()=>document.querySelector('#sany').onclick=()=>SanyccesConfigurator.open('',{roomName:'Test',onAdd:x=>{window.saved=x;return true;}}));
 await page.locator('#sany').click();
 await page.getByRole('searchbox').fill('oasis free-standing semi-pedestal');
 await page.locator('.sanycces-product').filter({hasText:'Oasis free-standing semi-pedestal'}).click();
 const form=page.locator('.sanycces-option-box'), hole=form.locator('input[value=SOLIDMEC]');
 assert.equal(await hole.isDisabled(),true);
 for(const ref of ['LV302434335WM','SPILVWM','SOLIDMEC','LV302ACC01']){
  const input=form.locator('input[value='+ref+']');
  await input.check();
  const tile=input.locator('..');
  assert.equal(await tile.getAttribute('data-chosen'),'true');
  await tile.locator('img').scrollIntoViewIfNeeded();
  await tile.locator('img').evaluate(el=>el.decode());
 }
 assert.match(await form.locator('.sanycces-option-total').innerText(),/1\s943,00/);
 assert.equal(await page.locator('.sanycces-config').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
 await form.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
 const rows=await page.evaluate(()=>window.saved);
 assert.deepEqual(rows.map(x=>[x.reference,x.price]),[['LV302434335WM',770],['SPILVWM',1045],['SOLIDMEC',73],['LV302ACC01',55]]);
 assert.ok(rows.every(x=>x.image.startsWith('data:image/webp;base64,')));
 await page.locator('#sany').click();
 await page.getByRole('searchbox').fill('calma');
 await page.locator('.sanycces-product').filter({has:page.getByText('Calma · baignoire',{exact:true})}).click();
 await form.locator('input[value=BN154170080WG]').check();
 assert.equal(await form.getByRole('button',{name:'Ajouter la configuration au devis'}).isDisabled(),true);
 assert.equal(await form.locator('input[value=BNACC154]').isDisabled(),true);
 await form.locator('input[value=ZOBN154170080WG]').check();
 assert.equal(await form.locator('input[value=BNACC154]').isDisabled(),true);
 assert.match(await form.locator('#sanycces-option-hint-BNACC154').innerText(),/pieds en métal noir mat/);
 await form.getByRole('button',{name:/Choisir les pieds noirs/}).click();
 assert.equal(await form.locator('input[value=PIBN154170080BM]').isChecked(),true);
 assert.equal(await form.locator('input[value=ZOBN154170080WG]').isChecked(),false);
 const cta=form.getByRole('button',{name:'Ajouter la configuration au devis'});
 assert.equal(await cta.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(41, 76, 57)');
 assert.equal(await cta.evaluate(e=>getComputedStyle(e).color),'rgb(255, 255, 255)');
 assert.equal(await form.locator('.sanycces-option-footer').evaluate(e=>getComputedStyle(e).position),'sticky');
 await form.locator('input[value=BNACC154]').check();
 const selectedFoot=form.locator('input[value=PIBN154170080BM]').locator('..');
 assert.equal(await selectedFoot.getAttribute('data-chosen'),'true');
 await selectedFoot.locator('img').scrollIntoViewIfNeeded();
 await selectedFoot.locator('img').evaluate(el=>el.decode());
 assert.match(await form.locator('.sanycces-option-total').innerText(),/3\s768,00/);
 await form.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
 const saved2=await page.evaluate(()=>window.saved);
 assert.deepEqual(saved2.map(x=>[x.reference,x.price]),[['BN154170080WG',2888],['PIBN154170080BM',715],['BNACC154',165]]);
 await page.locator('#sany').click();
 await page.getByRole('searchbox').fill('oasis free-standing pedestal for basin');
 await page.locator('.sanycces-product').filter({hasText:'Oasis free-standing pedestal for basin'}).click();
 assert.equal(await form.locator('input[value=SPILVWM]').count(),0);
 assert.equal(await form.locator('input[value=SOLIDMEC]').count(),0);
 for(const ref of ['LV302434313WM','PILV4000','LV302ACC01']){
  const input=form.locator('input[value='+ref+']');
  await input.check();
  const tile=input.locator('..');
  assert.equal(await tile.getAttribute('data-chosen'),'true');
  await tile.locator('img').scrollIntoViewIfNeeded();
  await tile.locator('img').evaluate(el=>el.decode());
 }
 assert.match(await form.locator('.sanycces-option-total').innerText(),/2\s167,00/);
 await form.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
 const saved3=await page.evaluate(()=>window.saved);
 assert.deepEqual(saved3.map(x=>[x.reference,x.price]),[['LV302434313WM',462],['PILV4000',1650],['LV302ACC01',55]]);
 for(const [title,refs,total] of [
  ['Duna · baignoire',['BN301160075WM','PIBN301RB','BA002BN301MA'],/4\s467,00/],
  ['Duna Ofuro · baignoire',['BN301130075WM','ACCBN301','BNACC208'],/3\s938,00/]
 ]){
  await page.locator('#sany').click();
  await page.getByRole('searchbox').fill('duna');
  await page.locator('.sanycces-product').filter({has:page.getByText(title,{exact:true})}).click();
  if(title.includes('Ofuro'))assert.equal(await form.locator('input[name=sanycces-option-pedestal]').count(),0);
  for(const ref of refs){
   const input=form.locator('input[value='+ref+']');
   await input.check();
   const tile=input.locator('..');
   assert.equal(await tile.getAttribute('data-chosen'),'true');
   await tile.locator('img').scrollIntoViewIfNeeded();
   await tile.locator('img').evaluate(el=>el.decode());
  }
  assert.match(await form.locator('.sanycces-option-total').innerText(),total);
  await form.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
  assert.deepEqual(await page.evaluate(()=>window.saved.map(x=>x.reference)),refs);
 }
 await page.locator('#sany').click();
 await page.getByRole('searchbox').fill('tempo');
 await page.locator('.sanycces-product').filter({has:page.getByText('Tempo · vasque',{exact:true})}).click();
 for(const ref of ['LV352D4090WM','CULA00702BM','ACCLV010WM']){
  const input=form.locator('input[value='+ref+']');
  await input.check();
  const tile=input.locator('..');
  assert.equal(await tile.getAttribute('data-chosen'),'true');
  await tile.locator('img').scrollIntoViewIfNeeded();
  await tile.locator('img').evaluate(el=>el.decode());
 }
 assert.equal(await form.locator('input[value=CULA00701CR]').isDisabled(),true);
 assert.match(await form.locator('.sanycces-option-total').innerText(),/1\s771,00/);
 await form.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
 const saved4=await page.evaluate(()=>window.saved);
 assert.deepEqual(saved4.map(x=>[x.reference,x.price]),[['LV352D4090WM',1540],['CULA00702BM',165],['ACCLV010WM',66]]);
 assert.deepEqual(errors,[]);
 await page.close();
 }
 console.log('Six modèles Sanycces : miniatures, règles de compatibilité et totaux vérifiés sur ordinateur et mobile.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

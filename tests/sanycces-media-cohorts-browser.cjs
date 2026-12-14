const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=require('../public/sanycces-catalogue.json');
const media=require('../public/sanycces-finish-media.json');
const cohorts=require('../public/sanycces-media-cohorts.json');
const meta=require('../public/sanycces-tap-groups.json');
const api=require('../public/sanycces-configurator');
const rows=data.models.filter(x=>x.family==='Robinetterie');
assert.equal(rows.length,119);
assert.equal(new Set(meta.groups.flatMap(x=>x.modelIds)).size,104);
assert.equal(meta.groups.length,6);
assert.ok(meta.groups.every(g=>g.modelIds.every(id=>rows.some(r=>r.id===id))));
const wc='vortex-wall-mounted-toilet';
for(const [ref,price,img] of [['WCM50454BM',639,'BM'],['WCM50454WM',639,'WM'],['WCM50454WG',455,'WG']]){
 const record=api.quoteRecord(data.models,wc,ref);
 assert.equal(record.price,price);
 assert.equal(record.imageFinishMatch,'exact');
 assert.ok(record.image.endsWith('FRANC-WC-'+img+'.png'));
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/sanycces-catalogue.json')return r.fulfill({json:data});
   if(u.pathname==='/sanycces-finish-media.json')return r.fulfill({json:media});
   if(u.pathname==='/sanycces-media-cohorts.json')return r.fulfill({json:cohorts});
   if(u.pathname==='/sanycces-tap-groups.json')return r.fulfill({json:meta});
   if(u.origin==='https://studio.test')return r.fulfill({contentType:'text/html',body:'<button id="sany">Sanycces</button>'});
   return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ddd"/></svg>'});
  });
  await page.goto('https://studio.test/');
  await page.addStyleTag({path:require.resolve('../public/sanycces-configurator.css')});
  await page.addScriptTag({path:require.resolve('../public/sanycces-configurator.js')});
  await page.evaluate(()=>document.querySelector('#sany').onclick=()=>SanyccesConfigurator.open('',{roomName:'Test',onAdd:r=>{window.saved=r;return true;}}));
  await page.locator('#sany').click();
  await page.getByRole('button',{name:'Robinetteries',exact:true}).click();
  const g=page.getByRole('group',{name:'Groupes de robinetterie'});
  assert.equal(await g.locator('img').count(),6);
  assert.match(await page.locator('.sanycces-count').innerText(),/119 modèles/);
  await g.getByRole('button',{name:'Pour la douche',exact:true}).click();
  assert.match(await page.locator('.sanycces-count').innerText(),/66 modèles/);
  await g.getByRole('button',{name:'Pour les toilettes',exact:true}).click();
  assert.match(await page.locator('.sanycces-count').innerText(),/^1 modèle$/);
  await page.locator('.sanycces-product').filter({hasText:'wall-mounted bidet-WC mixer'}).click();
  await page.getByRole('button',{name:'Choisir BM Noir mat',exact:true}).click();
  assert.ok((await page.locator('.sanycces-main-photo img').getAttribute('src')).endsWith('WCSH001BM.png'));
  await page.getByRole('button',{name:'Choisir NB Nickel brossé',exact:true}).click();
  assert.ok((await page.locator('.sanycces-main-photo img').getAttribute('src')).endsWith('WCSH001NB.png'));
  assert.equal(await page.getByRole('button',{name:'Ajouter au devis',exact:true}).count(),0);
  await page.getByRole('button',{name:'Choisir RM Métal brut',exact:true}).click();
  assert.match(await page.locator('.sanycces-detail-photos').innerText(),/finition non vérifiée/);
  assert.ok(!(await page.locator('.sanycces-main-photo img').getAttribute('src')).endsWith('WCSH001NB.png'));
  await page.getByRole('button',{name:'← Retour aux modèles',exact:true}).click();
  await page.getByRole('button',{name:/Toutes les familles/}).click();
  await page.getByRole('button',{name:'Robinetteries',exact:true}).click();
  await page.getByRole('searchbox').fill('thermostatic');
  await page.locator('.sanycces-product[data-model-id="loop-exposed-shower-thermostatic-mixer"]').click();
  await page.getByRole('combobox',{name:'Variante du produit'}).selectOption({label:'Loop K · TDU011'});
  await page.getByRole('button',{name:'Choisir BM Noir mat',exact:true}).click();
  assert.ok((await page.locator('.sanycces-main-photo img').getAttribute('src')).endsWith('TDU011BM.png'));
  await page.getByRole('combobox',{name:'Variante du produit'}).selectOption({label:'Loop · TDU01'});
  assert.ok((await page.locator('.sanycces-main-photo img').getAttribute('src')).endsWith('TDU01BM.png'));
  await page.getByRole('button',{name:'← Retour aux modèles',exact:true}).click();
  await page.getByRole('searchbox').clear();
  await page.getByRole('button',{name:/Toutes les familles/}).click();
  await page.getByRole('button',{name:'Sanitaires',exact:true}).click();
  await page.getByRole('searchbox').fill('franc');
  await page.locator('.sanycces-product').filter({has:page.getByText('Franc · WC suspendu',{exact:true})}).click();
  await page.getByRole('button',{name:'Choisir Noir mat',exact:true}).click();
  assert.ok((await page.locator('.sanycces-main-photo img').getAttribute('src')).endsWith('FRANC-WC-BM.png'));
  assert.match(await page.locator('.sanycces-info').innerText(),/639,00.*HT/);
  await page.getByRole('button',{name:'Choisir Blanc brillant',exact:true}).click();
  assert.ok((await page.locator('.sanycces-main-photo img').getAttribute('src')).endsWith('FRANC-WC-WG.png'));
  assert.match(await page.locator('.sanycces-info').innerText(),/455,00.*HT/);
  assert.equal(await page.locator('.sanycces-config').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  await page.getByRole('button',{name:'Ajouter au devis',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>[window.saved.reference,window.saved.price]),['WCM50454WG',455]);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('Sanycces : six groupes fabricant et trois finitions Franc, bonne photo et bon tarif, ordinateur et mobile.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=require('../public/sanycces-catalogue.json'),meta=require('../public/sanycces-tap-groups.json'),media=require('../public/sanycces-finish-media.json'),oasis=require('../public/sanycces-options/oasis-bath-170-options.json');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(7500);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()), d={'/sanycces-catalogue.json':data,'/sanycces-tap-groups.json':meta,'/sanycces-finish-media.json':media,'/sanycces-options/oasis-bath-170-options.json':oasis}[u.pathname];
  if(d)return r.fulfill({json:d});
  if(u.origin==='https://studio.test')return r.fulfill({contentType:'text/html',body:'<button id="sany">Sanycces</button>'});
  return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ddd"/></svg>'});
 });
 await page.goto('https://studio.test/');
 await page.addStyleTag({path:require.resolve('../public/sanycces-configurator.css')});
 await page.addScriptTag({path:require.resolve('../public/sanycces-options.js')});
 await page.addScriptTag({path:require.resolve('../public/sanycces-configurator.js')});
 await page.evaluate(()=>document.querySelector('#sany').onclick=()=>SanyccesConfigurator.open('',{roomName:'Test',onAdd:r=>{window.saved=r;return true;}}));
 await page.locator('#sany').click();
 await page.getByRole('button',{name:'Baignoires',exact:true}).click();
 await page.getByRole('searchbox').fill('oasis');
 await page.locator('.sanycces-product').filter({hasText:'Oasis · baignoire'}).filter({hasText:'170'}).first().click();
 await page.getByRole('radio',{name:'Blanc mat BN302170080WM',exact:true}).check();
 await page.getByRole('radio',{name:'Chêne plissé ZOBNA3000',exact:true}).check();
 await page.getByRole('checkbox',{name:'Plateau Gregal Ø 30 cm BA002BN302MA',exact:true}).check();
 assert.match(await page.locator('#sanycces-option-total').innerText(),/4\s?857,00.*HT/);
 await page.getByRole('radio',{name:'ColorMateria intégral bicolore BN302170080CMB',exact:true}).check();
 assert.ok(await page.getByRole('radio',{name:'Chêne plissé ZOBNA3000',exact:true}).isDisabled());
 await page.getByLabel(/RAL \/ NCS · ColorMateria intégral bicolore/).fill('RAL 9016');
 assert.ok(await page.getByRole('button',{name:'Ajouter la configuration au devis'}).isDisabled());
 await page.getByLabel(/RAL \/ NCS du socle inclus · ColorMateria intégral bicolore/).fill('NCS S 0500-N');
 assert.match(await page.locator('#sanycces-option-total').innerText(),/6\s?642,00.*HT/);
 assert.equal(await page.locator('.sanycces-config').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
 await page.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
 const saved=await page.evaluate(()=>window.saved);
 assert.deepEqual(saved.map(r=>r.reference),['BN302170080CMB','BA002BN302MA']);
 assert.match(saved[0].designation,/Baignoire RAL 9016 · socle NCS S 0500-N/);
 assert.deepEqual(errors,[]);
 await page.close();
 }
 console.log('Oasis 170 : parcours bicolore, socle non refacturé et accessoires sur desktop/mobile.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

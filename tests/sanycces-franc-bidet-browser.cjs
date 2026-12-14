const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=require('../public/sanycces-catalogue.json'),meta=require('../public/sanycces-tap-groups.json'),media=require('../public/sanycces-finish-media.json'),oasis=require('../public/sanycces-options/franc-bidet-options.json');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(7500);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()), d={'/sanycces-catalogue.json':data,'/sanycces-tap-groups.json':meta,'/sanycces-finish-media.json':media,'/sanycces-options/franc-bidet-options.json':oasis}[u.pathname];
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
 await page.getByRole('button',{name:'Sanitaires',exact:true}).click();
 await page.getByRole('searchbox').fill('franc');
 await page.locator('.sanycces-product[data-model-id="franc-wall-hung-bidet"]').click();
 await page.getByRole('radio',{name:'Blanc brillant BDM50454WG',exact:true}).check();
 assert.ok((await page.locator('.sanycces-main-photo img').getAttribute('src')).endsWith('FRANC-BT-WG.png'));
 await page.getByRole('checkbox',{name:'Bonde click-clack · Blanc brillant ACCLV007WG',exact:true}).check();
 assert.match(await page.locator('#sanycces-option-total').innerText(),/398,00.*HT/);
 assert.ok(await page.getByRole('checkbox',{name:'Bonde click-clack · Noir mat ACCLV007BM',exact:true}).isDisabled());
 await page.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
 const saved=await page.evaluate(()=>window.saved);
 assert.deepEqual(saved.map(r=>r.reference),['BDM50454WG','ACCLV007WG']);
 assert.equal(saved[0].technicalSheetUrl,'/sanycces-technical/franc-bdm50454.pdf');
 assert.equal(saved[0].imageFinishMatch,'exact');
 assert.equal(saved[1].imageFinishMatch,'model-only');
 assert.deepEqual(errors,[]);
 await page.close();
 }
 console.log('Franc : photo de finition, bonde distincte et PDF exact, ordinateur/mobile.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

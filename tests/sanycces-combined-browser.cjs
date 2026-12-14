const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const cube=require('../public/sanycces-options/cube-bath-options.json');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<section id="host"></section>');
 await page.route('https://sanycces.es/**',r=>r.abort());
 await page.addScriptTag({path:require.resolve('../public/sanycces-options.js')});
 await page.evaluate(table=>{
  SanyccesOptions.mount(document.querySelector('#host'),{id:'cube',title:'Cube',collection:'Cube'},table,{canAdd:()=>true,onAdd:r=>(window.saved=r,true),baseFor:()=>null,onError:e=>{window.failure=String(e)}});
 },cube);
 const dimensions=page.getByRole('combobox',{name:'Dimensions de la baignoire'});
 const exact=cube.rows.find(r=>r.reference==='BN121190120').primaryFamily;
 const small=cube.rows.find(r=>r.reference==='BN12117070').primaryFamily;
 await dimensions.selectOption(small);
 await page.getByRole('radio',{name:/BN12117070$/}).check();
 assert.equal(await page.getByRole('checkbox',{name:/FAL121190120/}).isDisabled(),true);
 await dimensions.selectOption(exact);
 await page.getByRole('radio',{name:/BN121190120$/}).check();
 await page.getByRole('checkbox',{name:/FAL121190120/}).check();
 await page.getByRole('checkbox',{name:/SGBN001/}).check();
 assert.match((await page.locator('#sanycces-option-total').innerText()).replace(/\s/g,''),/2546,00/);
 await page.getByRole('button',{name:'Ajouter la configuration au devis'}).click();
 const saved=await page.evaluate(()=>window.saved);
 assert.deepEqual(saved.map(r=>r.reference),['BN121190120','FAL121190120','SGBN001']);
 assert.deepEqual(errors,[]);
 await page.close();
 }
 }finally{await browser.close()}
 console.log('Cube : dimensions, compatibilité tablier et devis à 2 546 € HT, bureau et mobile.');
})().catch(err=>{console.error(err);process.exit(1)});

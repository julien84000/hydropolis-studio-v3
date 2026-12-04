'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10057,base='http://127.0.0.1:'+port;
(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-vismara-'));
 const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:temp,DATABASE_URL:''},stdio:['ignore','ignore','pipe']});
 let browser;
 try{
  for(let i=0;i<100;i++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch(_){}await new Promise(r=>setTimeout(r,140))}
  const setup=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Vismara Test',username:'vismara-test',password:'vismara-test-password-2027'})});
  const auth=await setup.json();
  assert.ok(auth.token);
  browser=await chromium.launch();
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1400,height:950}});
  const failures=[];page.on('pageerror',e=>failures.push(e.message));
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.HydroVismara2026&&state.rooms?.length&&catalogIndex.maker('Vismaravetro').length===18,{timeout:60000});
  await page.evaluate(()=>addCatalogProduct('VIS-SUPERSINTESI',state.rooms[0].id));
  const modal=page.getByRole('dialog',{name:'Configurateur Vismaravetro 2027'});
  const inst=modal.getByRole('combobox',{name:'Type d’installation',exact:true});
  await inst.selectOption('angle');
  await modal.getByRole('combobox',{name:'Collection',exact:true}).selectOption('supersintesi');
  await modal.getByRole('combobox',{name:'Assemblage Vismaravetro'}).selectOption('angle:supersintesi:XA+XF');
  assert.equal(await modal.locator('.vismara-component').count(),2);
  assert.match(await modal.locator('.vismara-total').innerText(),/2.110,00/);
  const n=await page.evaluate(()=>state.selected.length);
  await modal.getByRole('button',{name:'Ajouter l’installation au projet'}).click();
  await modal.waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>state.selected.length),n+1);
  const line=await page.evaluate(()=>state.selected.at(-1));
  assert.equal(line.price,2110);
  assert.equal(line.vat,'HT');
  assert.equal(line.showerConfiguration.year,2027);
  assert.deepEqual(line.showerConfiguration.components.map(x=>x.reference),['XA 68','XF 68']);
  await page.evaluate(()=>addCatalogProduct('VIS-SMACK-MK',state.rooms[0].id));
  await inst.selectOption('walkin');
  await modal.getByRole('combobox',{name:'Collection',exact:true}).selectOption('smack mk');
  assert.match(await modal.locator('.vismara-total').innerText(),/754,00/);
  await inst.selectOption('special');
  assert.ok(await modal.getByRole('button',{name:'Ajouter l’installation au projet'}).isDisabled());
  assert.deepEqual(failures.filter(x=>/vismara/i.test(x)),[]);
  console.log('Vismaravetro 2027 OK: angle, ajout au projet, walk-in et sur devis');
 }finally{if(browser)await browser.close();server.kill('SIGTERM');await new Promise(r=>setTimeout(r,180));fs.rmSync(temp,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exitCode=1});

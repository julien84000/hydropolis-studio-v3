'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10143,base='http://127.0.0.1:'+port;
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-z42-'));
const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:data,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
let browser,logs='';
server.stderr.on('data',d=>logs+=d);server.stdout.on('data',d=>logs+=d);
(async()=>{
 for(let i=0;i<100;i++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,150));}
 const acct=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Z42',username:'zero42-test',password:'zero42-test-strong-password'})})).json();
 assert.ok(acct.token,logs.slice(-1000));
 let browserArgs={headless:true};if(process.env.CHROMIUM_BIN)browserArgs={...browserArgs,executablePath:process.env.CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage']};
 browser=await chromium.launch(browserArgs);
 const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:'block'});
 await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),acct.token);
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.locator('#manufacturerFilter option[value="Carrodrain"]').waitFor({state:'attached',timeout:60000});
 await page.evaluate(()=>{showView('catalog');document.querySelector('#manufacturerFilter').value='Carrodrain';document.querySelector('#manufacturerFilter').dispatchEvent(new Event('change'));});
 await page.locator('.carrodrain-open').click();
 const modal=page.locator('#brandConfigurator');
 await modal.locator('[data-carrodrain-family="Invisibles"]').click();
 await modal.locator('[data-carrodrain-group="invisible-disco-125"]').click();
 await modal.locator('#ccVersion').selectOption('LOW');
 assert.equal(await modal.locator('#ccRef').inputValue(),'405803');
 await modal.locator('a[href*="Invisible_Disco_125_Technical"]').waitFor();
 assert.match(await modal.locator('.recor-config-summary').innerText(),/corps d’avaloir et siphon LOW inclus/);
 await modal.locator('#ccVersion').selectOption('PRO');
 assert.equal(await modal.locator('#ccRef').inputValue(),'405805');
 await modal.locator('a[href*="Invisible_Disco_125_PRO"]').waitFor();
 await modal.locator('.brand-config-confirm').click();
 assert.deepEqual(await page.evaluate(()=>state.selected.filter(p=>p.manufacturer==='Carrodrain').map(p=>[p.reference,p.price,!!p.accessoryFor])),[['405805',379,false]]);
 console.log('Carrodrain Chromium : accès catalogue, Disco LOW/PRO, docs exactes, 1 seul kit à 379 € HT');

})().catch(e=>{console.error(e,logs.slice(-1700));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();server.kill();});

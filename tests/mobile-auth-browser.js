'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium,webkit,devices}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10069,base='http://127.0.0.1:'+port,tokenKey='hydropolis-auth-token';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-mobile-auth-'));
 const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:temp,DATABASE_URL:''},stdio:['ignore','ignore','pipe']});
 let browser;
 try{
  for(let i=0;i<100;i++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch(_){}await wait(140)}
  const password='mobile-auth-ci-password-1725';
  const setup=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Mobile Test',username:'mobile.auth.test',password})});
  const account=await setup.json();
  assert.ok(account.token);
  const created=await fetch(base+'/api/projects',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+account.token},body:JSON.stringify({name:'Projet témoin mobile',data:{}})});
  assert.equal(created.ok,true);
  browser=await (process.env.HYDRO_WEBKIT_TEST==='1'?webkit:chromium).launch();
  const {defaultBrowserType,...mobile}=devices['iPhone 13'];
  for(const mode of ['normal','quota','temporary']){
   const p=await browser.newPage({...mobile,serviceWorkers:'block'});
   await p.setViewportSize({width:390,height:345});
   if(mode!=='normal')await p.addInitScript(({key,denyTab})=>{
    const realWrite=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
     if(this===localStorage&&(/^hydropolis-(auth-token|offline-user|last-project)$/.test(k)||k.startsWith('hydropolis-project-list:')))throw new DOMException('Quota dépassé','QuotaExceededError');
     if(denyTab&&this===sessionStorage&&k===key)throw new DOMException('Stockage interdit','SecurityError');
     return realWrite.call(this,k,v);
    };
   },{key:tokenKey,denyTab:mode==='temporary'});
   let count=0;
   await p.route('**/api/auth/login',async route=>{
    count++;await wait(275);await route.continue();
   });
   await p.goto(base,{waitUntil:'domcontentloaded'});
   const form=p.locator('#loginForm'), btn=form.getByRole('button',{name:'Se connecter'});
   await form.waitFor({state:'visible',timeout:30000});
   assert.equal(await p.locator('#loginUsername').getAttribute('autocapitalize'),'none');
   await p.locator('#loginUsername').fill('Mobile.Auth.Test');
   await p.locator('#loginPassword').fill(mode==='normal'?'incorrect-password':password);
   await btn.scrollIntoViewIfNeeded();
   if(mode==='normal'){
    await btn.click();
    await p.locator('#authError').getByText('Identifiant ou mot de passe incorrect').waitFor();
    assert.equal(await btn.isEnabled(),true);
    await p.locator('#loginPassword').fill(password);
    count=0;
   }
   await form.evaluate(el=>{el.requestSubmit();el.requestSubmit();el.requestSubmit()});
   await p.locator('#authOverlay').waitFor({state:'hidden',timeout:12000});
   assert.equal(count,1,'One request even if the mobile form is submitted repeatedly');
   await p.waitForFunction(()=>cloud.currentProjectId&&cloud.projects.some(x=>x.name==='Projet témoin mobile'),{timeout:15000});
   const saved=await p.evaluate(key=>({permanent:!!localStorage.getItem(key),tab:!!sessionStorage.getItem(key)}),tokenKey);
   assert.deepEqual(saved,{permanent:mode==='normal',tab:mode==='quota'});
   if(mode==='quota'){
    await p.reload({waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>cloud.user?.username==='mobile.auth.test'&&!!cloud.currentProjectId,{timeout:25000});
    assert.equal(await p.locator('#authOverlay').isVisible(),false);
   }
   await p.close();
  }
  console.log('Mobile login: normal, full storage, tab-only, in-memory, wrong password and duplicate taps verified.');
 }finally{if(browser)await browser.close();server.kill('SIGTERM');await wait(120);fs.rmSync(temp,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exitCode=1});

const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright'),{createHash}=require('node:crypto');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lefroy-admin-ui-')),port=18592,base='http://127.0.0.1:'+port;
const upload=path.join(dir,'upload');fs.mkdirSync(path.join(upload,'pdf'),{recursive:true});
const bytes=Buffer.from('%PDF-1.4\nSynthetic only\n%%EOF\n');
const sha=createHash('sha256').update(bytes).digest('hex');
fs.writeFileSync(path.join(upload,'pdf','one.pdf'),bytes);
const manifest={references:{DEMO1:[sha]},orderReferences:{DEMO1:'EDEMO1'},files:{[sha]:'pdf/one.pdf'}};
fs.writeFileSync(path.join(upload,'manifest.json'),JSON.stringify(manifest));
let browser,log='',revision=null,canRestore=false,transfers=0,activations=0,restores=0;
const server=spawn(process.execPath,['server.js'],{env:{PATH:process.env.PATH,HOME:process.env.HOME,PORT:String(port),HYDRO_DATA_DIR:dir,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
server.stderr.on('data',d=>log+=d);server.stdout.on('data',d=>log+=d);
(async()=>{
 for(let i=0;i<140;i++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch{}await new Promise(r=>setTimeout(r,120));}
 const c=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Lefroy',username:'testlefroyadmin',password:'temporary-local-test-password'})})).json();
 assert.ok(c.token);
 const post=(endpoint,payload,token)=>fetch(base+endpoint,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(payload)});
 const staff={name:'Fixture Staff',username:'lefroyfixturestaff',password:'isolated-staff-test-password'};
 assert.ok((await post('/api/users',staff,c.token)).ok);
 const staffAuth=await (await post('/api/auth/login',staff)).json();assert.equal(staffAuth.user.role,'user');
 const blocked=await fetch(base+'/api/lefroy-specs/restore',{method:'PUT',headers:{Authorization:'Bearer '+staffAuth.token,'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:'a'.repeat(64)})});
 assert.equal(blocked.status,403);
 browser=await chromium.launch({...(process.env.LEFROY_BROWSER_BINARY?{executablePath:process.env.LEFROY_BROWSER_BINARY}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const staffPage=await browser.newPage({serviceWorkers:'block'});
 await staffPage.route(/.*/,route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 await staffPage.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),staffAuth.token);
 await staffPage.goto(base,{waitUntil:'domcontentloaded'});
 await staffPage.getByText('Fixture Staff',{exact:true}).first().waitFor();
 assert.equal(await staffPage.locator('#lefroyEuroAdminOpen:visible').count(),0);
 await staffPage.close();
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
  await p.route(/.*/,async route=>{
   const q=route.request(),u=new URL(q.url());
   if(u.origin!==base)return route.abort();
   if(!u.pathname.startsWith('/api/lefroy-specs/'))return route.continue();
   assert.equal(q.headers().authorization,'Bearer '+c.token);
   if(u.pathname.endsWith('/admin'))return route.fulfill({json:{revision,canRestore,references:canRestore?manifest.references:{},orderReferences:canRestore?manifest.orderReferences:{}}});
   if(u.pathname.endsWith('/staging/'+sha)){assert.equal(q.method(),'PUT');assert.deepEqual(q.postDataBuffer(),bytes);transfers++;return route.fulfill({status:201,json:{sha}});}
   if(u.pathname.endsWith('/manifest')&&q.method()==='PUT'){const m=q.postDataJSON();assert.equal(m.expectedRevision,revision);assert.deepEqual(m.references,manifest.references);activations++;revision=createHash('sha256').update('activation:'+activations).digest('hex');canRestore=true;return route.fulfill({json:{revision, pdfs:1,references:1}});}
   if(u.pathname.endsWith('/restore')){assert.equal(q.postDataJSON().expectedRevision,revision);restores++;revision=createHash('sha256').update('restore:'+restores).digest('hex');canRestore=false;return route.fulfill({json:{revision}});}
   if(u.pathname.endsWith('/manifest'))return route.fulfill({json:{revision, references:{},orderReferences:{}}});
   return route.abort();
  });
  p.on('dialog',x=>x.accept());await p.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),c.token);
  await p.goto(base,{waitUntil:'domcontentloaded'});
  if(width<800)await p.locator('.v12-menu-toggle').click();
  const account = await p.locator('#userBox').evaluate(e=>{ const a=e.querySelector('.user-box-main').getBoundingClientRect();return [...e.querySelectorAll('button')].map(b=>({separate:b.getBoundingClientRect().top>=a.bottom,within:b.getBoundingClientRect().right<=e.getBoundingClientRect().right}));});
  assert.ok(account.length>=2&&account.every(x=>x.separate&&x.within),'Account buttons must sit below the profile and stay inside the sidebar');
  await p.locator('#lefroyEuroAdminOpen').first().click({timeout:30000});
  const d=p.locator('#lefroyEuroAdmin'),s=d.getByRole('status');
  const b=name=>d.getByRole('button',{name,exact:true});
  if(width===1440){
   await d.getByLabel('Inventaire et PDF Lefroy Brooks à importer').setInputFiles([
    {name:'manifest.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...manifest,files:{[sha]:'one.pdf'}}))},
    {name:'one.pdf',mimeType:'application/pdf',buffer:bytes}
   ]);
  }else await d.getByLabel('Dossier Lefroy Brooks à importer').setInputFiles(upload);
  const tc=transfers,ac=activations,rc=restores;
  await b('Vérifier le dossier').click();
  await s.getByText(/Vérifié/).waitFor();assert.equal(transfers,tc);assert.equal(activations,ac);
  assert.equal(await b('Activer les fiches').isDisabled(),true);
  await d.getByText(/1 PDF vérifiés · 1 références/).waitFor();await d.getByText(/Références contrôlées/).click();await d.getByText(/DEMO1 → EDEMO1/).waitFor();
  await b('Transférer sans activer').click();await s.getByText(/Transfert vérifié/).waitFor();assert.equal(transfers,tc+1);assert.equal(activations,ac);
  await b('Activer les fiches').click();await s.getByText(/1 fiches actives/).waitFor();assert.equal(activations,ac+1);
  await b('Rétablir l’inventaire précédent').click();await s.getByText(/État initial rétabli/).waitFor();assert.equal(restores,rc+1);
  await b('Fermer').click();await d.waitFor({state:'detached'});await p.close();
  console.log('Chromium '+width+' : sélection locale, validation sans envoi, staging, clic distinct, rétablissement initial et fermeture vérifiés.');
 }
})().catch(e=>{console.error(e.stack,log.slice(-900));process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});});

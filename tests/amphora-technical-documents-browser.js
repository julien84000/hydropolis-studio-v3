'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:10273';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'amphora-test-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10273',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','ignore','pipe']});
 let browser,logs='';
 server.stderr.on('data',c=>logs+=c);
 try{
  let ready=false;
  for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/auth/status')).ok;if(ready)break}catch{}await wait(100);}
  assert(ready,'Local server not ready: '+logs);
  const auth=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Amphora',username:'amphora-test',password:'isolated-amphora-test-password'})})).json();
  assert.ok(auth.token);
  const payload={project:{name:'Projet Amphora test'},rooms:[{id:'room',title:'Salle de bains de test',manual:[]}],selected:[
   {id:'re044',roomId:'room',manufacturer:'Amphora',reference:'RE044.BS',designation:'Siphon pour lavabo',collection:'REEL',finish:'Acier brossé',price:100,qty:1,includeDrawing:true,drawingType:'image',drawingUrl:'https://www.amphoradesign.it/prodotto/re044/#content'}
  ]};
  const created=await (await fetch(base+'/api/projects',{method:'POST',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify({name:'Projet Amphora test',data:payload})})).json();
  assert.ok(created.project?.id);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof state!=='undefined'&&typeof renderRooms==='function'&&window.HydroAmphoraTechnicalDocs);
  await page.evaluate(id=>openCloudProject(id),created.project.id);
  const draw=page.locator('.drawing-check[data-id="re044"]');
  assert(await draw.isChecked());
  await page.locator('.install-check[data-id="re044"]').check();
  await page.evaluate(()=>{showView('preview');buildDocument();});
  const drawImage=page.locator('.drawing-visual img[src*="re044-plan-1.webp"]');
  const guideImages=page.locator('.drawing-visual img[src*="re044-guide-"]');
  assert.equal(await drawImage.count(),1);
  assert.equal(await guideImages.count(),2);
  assert.match(await guideImages.nth(1).getAttribute('src'),/guide-2\.webp/);
  await page.waitForFunction(()=>[...document.querySelectorAll('.drawing-visual img')].filter(img=>/re044-(plan|guide)/i.test(img.src)&&!img.hidden&&img.naturalWidth>300).length===3);
  const pdfPath=path.join(dir,'presentation.pdf');
  await page.pdf({path:pdfPath,preferCSSPageSize:true,printBackground:true});
  const output=execFileSync('pdfimages',['-list',pdfPath],{encoding:'utf8'});
  assert(output.split('\n').filter(l=>/\bimage\b/.test(l)&&!/^page/.test(l)).length>=3);
  const txt=execFileSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'});
  assert.match(txt,/Notice d’installation · 2\/2/);
  assert.doesNotMatch(txt,/Ouvrir le drawing officiel/);
  console.log('RE044.BS réouvert : vrai dessin et notice de deux pages dans l’aperçu et le PDF.');
 }finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

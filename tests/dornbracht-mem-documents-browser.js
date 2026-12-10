'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const base='http://127.0.0.1:10295';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dorn-mem-test-'));
 const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'10295',DATABASE_URL:'',HYDRO_DATA_DIR:dir},stdio:['ignore','ignore','pipe']});
 let browser,logs='';
 server.stderr.on('data',c=>logs+=c);
 try{
  let ready=false;
  for(let i=0;i<100;i++){try{ready=(await fetch(base+'/api/auth/status')).ok;if(ready)break}catch{}await wait(100);}
  assert(ready,'Local server not ready: '+logs);
  const auth=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Dornbracht',username:'dorn-mem-test',password:'isolated-dorn-mem-test-password'})})).json();
  assert.ok(auth.token);
  const docs=require('../public/dornbracht-technical-documents').get({manufacturer:'Dornbracht',reference:'20705782-00'});
  const product={id:'mem',roomId:'room',manufacturer:'Dornbracht',reference:'20705782-00',designation:'Mélangeur lavabo à 3 trous',collection:'MEM',finish:'Chrome',price:1000,qty:1,
   drawingUrl:'',includeDrawing:false,technicalSheetUrl:docs.technicalSheet.url+'&saved=1',technicalSheetType:'pdf',installationGuideUrl:docs.installationGuide.url};
  const payload={project:{name:'Projet Dornbracht test'},rooms:[{id:'room',title:'Salle de bains de test',manual:[]}],selected:[product]};
  const created=await (await fetch(base+'/api/projects',{method:'POST',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify({name:'Projet Dornbracht test',data:payload})})).json();
  assert.ok(created.project?.id);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block'});
  const slow=[];
  await page.route(/.*/,r=>{
   const url=r.request().url();
   if(!url.startsWith(base))return r.abort();
   if(/\/api\/(?:dornbracht-product-media|pdf-page|image-proxy|manufacturer-image)/.test(url))slow.push(url);
   return r.continue();
  });
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof state!=='undefined'&&typeof renderRooms==='function'&&window.HydroDornbrachtTechnicalDocs);
  await page.evaluate(id=>openCloudProject(id),created.project.id);
  await page.evaluate(()=>showView('project'));
  await page.locator('a[href*="DOC-36184"]').first().waitFor();
  const stateFields=await page.evaluate(()=>{const p=state.selected.find(x=>x.id==='mem');return [p.image,p.technicalSheetUrl,p.installationGuideUrl];});
  assert.deepEqual(stateFields,['/dornbracht-verified/20705782-00.webp',product.technicalSheetUrl,product.installationGuideUrl]);
  await page.route('**/api/technical-export-pdf?*',route=>route.abort());
  const event=page.waitForEvent('download');
  await page.locator('#projectTechnicalPdfBtn').click();
  const pdfPath=path.join(dir,'technique.pdf');
  await (await event).saveAs(pdfPath);
  const txt=execFileSync('pdftotext',['-layout',pdfPath,'-'],{encoding:'utf8'});
  assert.match(txt,/20705782-00/);
  assert.match(txt,/Fiche technique.*p\. 3 à 6/);
  assert.match(txt,/Notice de pose.*p\. 7/);
  await page.evaluate(()=>{showView('preview');buildDocument();});
  assert.equal(await page.locator('.drawing-page').count(),0);
  assert.deepEqual(slow,[]);
  console.log('MEM : six pages documentaires locales, sans conversion serveur ni annexe client.');
 }finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

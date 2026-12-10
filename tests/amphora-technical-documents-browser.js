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
   {id:'re044',roomId:'room',manufacturer:'Amphora',reference:'RE044.BS',designation:'Siphon pour lavabo',collection:'REEL',finish:'Acier brossé',price:100,qty:1,includeDrawing:true,drawingType:'image',drawingUrl:'https://www.amphoradesign.it/prodotto/re044/#content',installationGuideUrl:'https://www.amphoradesign.it/prodotto/re044/#content'},
   {id:'re002l',roomId:'room',manufacturer:'Amphora',reference:'RE002L.EXT.BS',designation:'Mitigeur mural bec long',collection:'REEL',finish:'Acier brossé',price:100,qty:1,installationGuideUrl:'https://www.amphoradesign.it/prodotto/re002l/#content'}
  ]};
  const created=await (await fetch(base+'/api/projects',{method:'POST',headers:{Authorization:'Bearer '+auth.token,'Content-Type':'application/json'},body:JSON.stringify({name:'Projet Amphora test',data:payload})})).json();
  assert.ok(created.project?.id);
  browser=await chromium.launch({headless:true,...(process.env.HYDRO_CHROMIUM_PATH?{executablePath:process.env.HYDRO_CHROMIUM_PATH}:{})});
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof state!=='undefined'&&typeof renderRooms==='function'&&window.HydroAmphoraTechnicalDocs);
  await page.evaluate(id=>openCloudProject(id),created.project.id);
  await page.evaluate(()=>showView('project'));
  await page.locator('a[href*="RE044TD.pdf"]').waitFor();
  await page.route(/https:\/\/www\.amphoradesign\.it\//,route=>route.abort());
  const attemptedNoticeRequests=[];
  await page.route('**/api/technical-export-pdf?*',route=>{
   if(decodeURIComponent(route.request().url()).includes('ISTRUZIONI'))attemptedNoticeRequests.push(route.request().url());
   return route.abort();
  });
  const event=page.waitForEvent('download');
  await page.locator('#projectTechnicalPdfBtn').click();
  const pdfPath=path.join(dir,'technique.pdf');
  await (await event).saveAs(pdfPath);
  const txt=execFileSync('pdftotext',['-layout',pdfPath,'-'],{encoding:'utf8'});
  assert.match(txt,/RE044\.BS/);
  assert.match(txt,/Notice de pose.*p\. 3 à 4/);
  assert.match(txt,/Plan coté.*Non intégré/);
  assert.match(txt,/Notice de pose.*p\. 5 à 12/);
  assert.match(txt,/concerne uniquement le document indiqué/);
  assert.deepEqual(attemptedNoticeRequests,[]);
  assert.match(execFileSync('pdfinfo',[pdfPath],{encoding:'utf8'}),/^Pages:\s+12$/m);
  await page.evaluate(()=>{showView('preview');buildDocument();});
  assert.equal(await page.locator('.drawing-page').count(),0);
  console.log('Amphora : deux notices complètes hors réseau, et libellé précis si le plan manque.');
 }finally{await browser?.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

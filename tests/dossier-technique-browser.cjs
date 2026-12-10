'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const {PDFDocument}=require('pdf-lib');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-technical-')), port=process.env.HYDRO_TECH_TEST_PORT||'10149';
 const base='http://127.0.0.1:'+port,root=path.join(__dirname,'..');
 const server=spawn(process.execPath,['server.js'],{cwd:root,env:{...process.env,PORT:port,HYDRO_DATA_DIR:data,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
 let browser, logs='';server.stdout.on('data',b=>logs+=b);server.stderr.on('data',b=>logs+=b);
 try{
  for(let i=0;i<130;i++){try{if((await fetch(base+'/api/auth/status')).ok)break}catch{}await wait(140);}
  const {token}=await (await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test technique',username:'test-technique',password:'isolated-test-password-125'})})).json();
  assert.ok(token);
  const headers={'Content-Type':'application/json',Authorization:'Bearer '+token};
  const u=base+'/api/technical-export-pdf?url='+encodeURIComponent('https://www.amphoradesign.it/wp-content/uploads/2025/06/ISTRUZIONI-RE044-R1.pdf');
  assert.equal((await fetch(u)).status,401);
  const bytes=process.env.HYDRO_TECH_VENDOR_SAMPLE?fs.readFileSync(process.env.HYDRO_TECH_VENDOR_SAMPLE):await (async()=>{
    const fixture=await PDFDocument.create();fixture.addPage();fixture.addPage();return fixture.save();
  })();
  assert.equal((await PDFDocument.load(bytes)).getPageCount(),2);
  assert.equal((await fetch(base+'/vendor/pdf-lib-1.17.1.min.js')).status,200);
  const {project}=await (await fetch(base+'/api/projects',{method:'POST',headers,body:JSON.stringify({name:'Villa Démo'})})).json();
  const doc=await PDFDocument.create();for(const t of ['PRIVATE FIXTURE PAGE A','PRIVATE FIXTURE PAGE B'])doc.addPage().drawText(t,{x:40,y:730});
  const file=await (await fetch(base+'/api/projects/'+project.id+'/assets/vasque/technical-sheet',{method:'POST',headers,
    body:JSON.stringify({fileName:'tech-selected.pdf',mime:'application/pdf',dataBase64:Buffer.from(await doc.save()).toString('base64')})})).json();
  assert.ok(file.asset?.file);
  const args=process.env.HYDRO_CHROMIUM_BINARY?['--no-sandbox','--disable-dev-shm-usage']:[];
  browser=await chromium.launch({executablePath:process.env.HYDRO_CHROMIUM_BINARY,headless:true,args});
  const p=await browser.newPage({viewport:{width:1440,height:950},serviceWorkers:'block',acceptDownloads:true});
  if(process.env.HYDRO_TECH_TRACE)p.on('console',m=>console.log('HANDOFF',m.text()));
  await p.route('**/api/technical-export-pdf?*',async route=>{
    assert.equal(route.request().headers().authorization,'Bearer '+token);
    const url=new URL(route.request().url()).searchParams.get('url');
    if(url.endsWith('/RE044TD.pdf')){
      const drawing=await PDFDocument.create();drawing.addPage().drawText('AMPHORA PLAN', {x:40,y:730});
      return route.fulfill({contentType:'application/pdf',body:Buffer.from(await drawing.save())});
    }
    if(/^https:\/\/www\.ceramicacatalano\.it\/download-cms\/schede-tecniche\//.test(url)){
      const match=url.includes('/Zero/')?'HYDRO_CATALANO_WC':'HYDRO_CATALANO_SEAT';
      if(process.env[match])return route.fulfill({contentType:'application/pdf',body:fs.readFileSync(process.env[match])});
      const sheet=await PDFDocument.create();sheet.addPage().drawText('CATALANO SHEET', {x:40,y:730});
      return route.fulfill({contentType:'application/pdf',body:Buffer.from(await sheet.save())});
    }
    assert.equal(url,new URL(u).searchParams.get('url'));
    await route.fulfill({contentType:'application/pdf',body:Buffer.from(bytes)});
  });
  await p.addInitScript(t=>{localStorage.setItem('hydropolis-auth-token',t);window.print=()=>{throw Error('No printing was expected');};},token);
  await p.goto(base,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof state!=='undefined'&&typeof window.HydroDossierTechnique==='object');
  const rows=require('../public/catalog_catalano.json');
  await p.evaluate(async ({id,rows,asset})=>{
    await openCloudProject(id,{ignoreLocalDraft:true});
    state.project.name='Villa Démo';
    const a=state.rooms[0];a.title='Suite principale';a.subtitle='Salle de bains';
    state.selected=[
     {...rows[0],id:'wc',roomId:a.id,price:999999,includeDrawing:true,hideFromDossier:true},
     {...rows[1],id:'seat',roomId:a.id,includeDrawing:false},
     {id:'siphon',roomId:a.id,manufacturer:'Amphora',reference:'RE044.BS',designation:'Siphon',includeInstallationGuide:false,
      installationGuideUrl:'https://www.amphoradesign.it/wp-content/uploads/2025/06/ISTRUZIONI-RE044-R1.pdf'},
     {id:'vasque',roomId:a.id,designation:'Vasque spéciale',reference:'CLIENT-01',includeTechnicalSheet:false,technicalSheetAsset:asset,customTechnicalSheet:true},
     {id:'sans',roomId:a.id,designation:'Accessoire sans fiche',reference:'PAS-DE-FICHE'}
    ];
    showView('project');
  },{id:project.id,rows:['0111750023','0551250023'].map(k=>rows.find(r=>r.reference===k)),asset:file.asset});
  await p.getByRole('link',{name:/Plan coté Catalano/}).first().waitFor();
  assert.equal(await p.locator('.drawing-check,.techsheet-check,.install-check').count(),0);
  await p.evaluate(()=>{showView('preview');buildDocument();});
  assert.equal(await p.locator('.page.drawing-page').count(),0);
  await p.evaluate(()=>showView('project'));
  const evt=p.waitForEvent('download',{timeout:55000});
  await p.locator('#projectTechnicalPdfBtn').click();
  const download=await evt;assert.match(download.suggestedFilename(),/^Dossier technique - Villa Démo\.pdf$/);
  const output=process.env.HYDRO_TECH_SAMPLE||path.join(data,'sample.pdf');await download.saveAs(output);
  const composed=await PDFDocument.load(fs.readFileSync(output));
  for(const pg of composed.getPages()){
    assert.deepEqual(pg.getSize(),{width:595.28,height:841.89});
    assert.equal(pg.getRotation().angle,0);
  }
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const outputPdf=await getDocument({data:new Uint8Array(fs.readFileSync(output)),useSystemFonts:true}).promise;
  assert.equal(outputPdf.numPages,10);
  let all='';
  for(let i=1;i<=outputPdf.numPages;i++)all+=(await (await outputPdf.getPage(i)).getTextContent()).items.map(x=>x.str).join(' ')+'\n';
  assert.match(all,/Suite principale.*Salle de bains.*0111750023.*p\. 2.*p\. 3.*0551250023.*p\. 4.*p\. 5.*RE044\.BS.*p\. 6.*p\. 7 à 8.*CLIENT-01.*p\. 9 à 10.*PAS-DE-FICHE.*Aucun document technique disponible/);
  assert.match(all,/PRIVATE FIXTURE PAGE B/);
  if(process.env.HYDRO_CATALANO_WC)assert.match(all.split('\n')[2],/Fiche technique.*0111750023/);
  if(process.env.HYDRO_CATALANO_SEAT)assert.match(all.split('\n')[4],/Fiche technique.*0551250023/);
  assert.doesNotMatch(all,/999999|Indisponible/);
  await outputPdf.destroy();
  await p.evaluate(()=>{state.selected=state.selected.filter(p=>p.id==='sans');showView('exports');});
  const summary=await Promise.all([p.waitForEvent('download'),p.locator('#exportsTechnicalPdfBtn').click()]);
  assert.match(summary[0].suggestedFilename(),/Dossier technique/);
  await p.evaluate(()=>{state.selected=[];showView('exports');});
  await p.setViewportSize({width:390,height:844});
  await p.locator('#exportsTechnicalPdfBtn').click();
  assert.match(await p.locator('#exportsTechnicalStatus').innerText(),/Aucun article/);
  assert.equal(await p.locator('#exportsPdfBtn').count(),1);
  assert.equal(await p.locator('#exportsHydropolisDevisBtn').count(),1);
  console.log('Chromium: one click downloads a complete ten-page PDF; both Catalano plans and datasheets, Amphora plan and original notice, private PDF and missing-document article; client presentation has no technical annex.');
 }catch(e){console.error(logs.slice(-3000));throw e;}
 finally{if(browser)await browser.close();server.kill();fs.rmSync(data,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

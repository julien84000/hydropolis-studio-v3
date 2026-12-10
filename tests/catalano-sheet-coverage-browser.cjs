'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const index=require('../public/catalano-sheets-index.json');
const catalog=require('../public/catalog_catalano.json');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalano-sheet-browser-')),port='10164',origin='http://127.0.0.1:'+port;
 const server=spawn(process.execPath,['server.js'],{cwd:path.join(__dirname,'..'),env:{...process.env,DATABASE_URL:'',HYDRO_DATA_DIR:dir,PORT:port},stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<100;i++){try{if((await fetch(origin+'/api/auth/status')).ok)break;}catch{}await new Promise(r=>setTimeout(r,140));}
  const {token}=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test Catalano',username:'catalogue-catalano-test',password:'isolated-test-password-127'})})).json();
  assert.ok(token);
  const sku=process.env.CATALANO_TEST_SKU||'0120781001',source=index.references[sku].url;
  const fixture=fs.readFileSync(process.env.CATALANO_TEST_PDF);
  browser=await chromium.launch({executablePath:process.env.HYDRO_CHROMIUM_BINARY,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({serviceWorkers:'block',acceptDownloads:true});
  await page.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),token);
  let fetched=false;
  await page.route('**/api/technical-export-pdf?*',async(route)=>{
   const url=new URL(route.request().url()).searchParams.get('url');
   if(url===source){
    assert.equal(route.request().headers().authorization,'Bearer '+token);
    fetched=true;
    return route.fulfill({contentType:'application/pdf',body:fixture});
   }
   await route.abort();
  });
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof state!=='undefined'&&window.HydroDossierTechnique);
  await page.evaluate(row=>{
    state.project.name='Vasque Zero';
    const room=state.rooms[0];
    state.selected=[{...row,id:'catalano-sheet',roomId:room.id,includeTechnicalSheet:false}];
    showView('project');
  },catalog.find(p=>p.reference===sku));
  assert.equal(await page.getByRole('link',{name:'Fiche technique ↗',exact:true}).getAttribute('href'),source);
  await page.evaluate(()=>showView('exports'));
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#exportsTechnicalPdfBtn').click()]);
  const output=path.join(dir,'dossier.pdf');await download.saveAs(output);
  const text=execFileSync('pdftotext',['-layout',output,'-'],{encoding:'utf8'});
  assert.match(text,new RegExp(sku));assert.match(text,/Fiche technique.*p\. \d/);assert.doesNotMatch(text,/Fiche technique.*Indisponible/);
  assert(fetched);
  console.log('Official Catalano sheet opens from the project and is included without selection in the technical PDF:',sku);
 }finally{if(browser)await browser.close();server.kill();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

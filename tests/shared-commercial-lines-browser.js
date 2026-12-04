'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require('playwright');
const cwd=path.resolve(__dirname,'..'),port=10079,base='http://127.0.0.1:'+port;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-shared-lines-'));
 const server=spawn(process.execPath,['server.js'],{
  cwd,env:{...process.env,PORT:String(port),DATABASE_URL:'',HYDRO_DATA_DIR:dir},
  stdio:['ignore','pipe','pipe']
 });
 let logs='',browser;
 server.stdout.on('data',v=>logs+=String(v));
 server.stderr.on('data',v=>logs+=String(v));
 try{
  let ready=false;
  for(let i=0;i<140;i++){
   try{if((await fetch(base+'/api/auth/status')).ok){ready=true;break}}catch{}
   await pause(100);
  }
  assert(ready,'Server not ready: '+logs.slice(-1000));
  const setup=await fetch(base+'/api/auth/setup',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({name:'Article Duplicate Test',username:'duplicate-articles',password:'test-articles-long-password'})
  });
  const auth=await setup.json();assert(auth.token,'No authorization token');
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  const page=await browser.newPage({viewport:{width:1450,height:900},serviceWorkers:'block'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
  await page.goto(base,{waitUntil:'domcontentloaded'});
  // Catalogue hydration rebuilds the project and quote DOM. Wait for it before
  // seeding the fixture, otherwise it can replace an input between fill and blur.
  await page.waitForFunction(()=>typeof state!=='undefined'&&typeof catalogReady!=='undefined'&&catalogReady&&!!window.HydroRoomArticleDuplicate&&
   typeof window.HydroRoomArticleDuplicate.open==='function'&&
   typeof showView==='function'&&!!document.querySelector('#view-margin'),null,{timeout:60000});

  const change=async(locator,value)=>{
    await locator.fill(value);
    await locator.blur();
  };
  await page.evaluate(()=>{
    state.project.name='Vérification du devis et dossier';
    state.rooms=[{id:'main',title:'SDB principale',subtitle:'Lavabo',manual:[]}];
    state.selected=[
      {id:'tap',roomId:'main',designation:'Mitigeur de test',manufacturer:'Test',reference:'SKU-FAB',
       totalPrice:928,quantity:1,clientDiscountOverride:10,quoteUnitOverride:928,
       purchasePrice:423,leadTime:'2 semaines',finish:'Nickel',images:[]},
      {id:'cabinet',roomId:'main',designation:'Meuble de test',manufacturer:'Menuisier',reference:'LIB-01',
       totalPrice:150,price:150,quantity:1,isFreeArticle:true,images:[]}
    ];
    state.commercial={...state.commercial,clientDiscount:0,vatRate:20,shippingFee:0,supplierShippingFee:0};
    state.presentationLayout={blocks:{},orders:{},assignments:{}};
    state.showClientPrices=true;state.showSupplierReferences=true;
    saveState();showView('margin');
  });
  const quote=(className,index=0)=>page.locator('.'+className+'[data-index="'+index+'"]');
  await change(quote('qe-discount'),'20');
  await change(quote('qe-designation'),'Mitigeur partagé');
  await change(quote('qe-ref'),'CLIENT-01');
  await change(quote('qe-lead'),'4 semaines');
  await change(quote('qe-discount',1),'50');
  await page.evaluate(()=>showView('preview'));
  const board=id=>page.locator('.board-item[data-dossier-item="'+id+'"]');
  const normal=t=>t.replace(/\s/g,' ');
  assert.match(normal(await board('tap').locator('.commercial-price strong').innerText()),/742,40/);
  assert.match(await board('tap').innerText(),/Mitigeur partagé[\s\S]*4 semaines[\s\S]*CLIENT-01/);
  assert.match(await board('cabinet').locator('.commercial-price strong').innerText(),/75\s*€/);
  assert.equal(await page.evaluate(()=>Math.round(projectFinancials().net*100)/100),817.4);

  await page.evaluate(()=>showView('project'));
  const project=page.locator('.room-product[data-product-id="tap"]');
  assert.equal(await project.locator('.article-discount-input').inputValue(),'20');
  await change(project.locator('.article-discount-input'),'25');
  await change(project.locator('.article-leadtime-input'),'5 semaines');
  await project.locator('.article-editor').evaluate(el=>{el.open=true;});
  await project.locator('.edit-price').fill('960');
  await project.locator('.save-article-edit').click();
  await page.evaluate(()=>showView('margin'));
  assert.equal(await quote('qe-discount').inputValue(),'25.0');
  assert.equal(await quote('qe-unit').inputValue(),'960.00');
  assert.equal(await quote('qe-lead').inputValue(),'5 semaines');

  await page.evaluate(()=>{showView('preview');if(!presentationLayoutEditing)document.querySelector('#layoutEditBtn').click();});
  assert.equal(await board('tap').locator('.layout-article-edit').count(),1);
  // Programmatic click lets the test exercise the real button regardless of the viewport/layout scale.
  await board('tap').locator('.layout-article-edit').evaluate(el=>el.click());
  const dialog=page.getByRole('dialog',{name:'Modifier l’article partagé'});
  await dialog.locator('[name=discount]').fill('0');
  await dialog.locator('[name=quantity]').fill('2');
  await dialog.locator('[name=unit]').fill('450');
  await dialog.locator('[name=designation]').fill('Produit partagé final');
  await dialog.getByRole('button',{name:'Enregistrer'}).click();
  await dialog.waitFor({state:'detached'});
  assert.match(await board('tap').innerText(),/Produit partagé final[\s\S]*Quantité : 2/);
  assert.match(normal(await board('tap').locator('.commercial-price').innerText()),/450\s*€.*900\s*€/s);
  await page.evaluate(()=>showView('margin'));
  assert.equal(await quote('qe-discount').inputValue(),'0.0');
  assert.equal(await quote('qe-unit').inputValue(),'450.00');
  assert.equal(await quote('qe-qty').inputValue(),'2');
  assert.equal(await page.evaluate(()=>state.selected[0].reference),'SKU-FAB');
  assert.equal(await page.evaluate(()=>state.selected[0].purchasePrice),423);
  assert.deepEqual(await page.evaluate(()=>{const f=projectFinancials();return [f.net,f.ttc]}),[975,1170]);
  const projectId=await page.evaluate(async()=>{
    await saveCloudProject();
    saveState();
    return cloud.currentProjectId;
  });
  assert(projectId);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof cloud!=='undefined'&&!!cloud.user,null,{timeout:60000});
  await page.evaluate(async id=>{await openCloudProject(id,{ignoreLocalDraft:true});},projectId);
  await page.evaluate(()=>showView('preview'));
  assert.match(await board('tap').innerText(),/Produit partagé final/);
  assert.match(normal(await board('tap').locator('.commercial-price').innerText()),/900\s*€/);
  await page.evaluate(()=>{if(presentationLayoutEditing)document.querySelector('#layoutEditBtn').click();});
  const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
  assert.equal(pdf.subarray(0,4).toString(),'%PDF');
  assert(pdf.length>4000);
  const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const rendered=await getDocument({data:new Uint8Array(pdf),useSystemFonts:true}).promise;
  const printed=[];
  for(let n=1;n<=rendered.numPages;n++){
    const sheet=await rendered.getPage(n);
    printed.push(normal((await sheet.getTextContent()).items.map(x=>x.str).join(' ')));
  }
  assert(printed.some(t=>t.includes('Produit partagé final') && /900\s*€/.test(t)));
  assert(printed.some(t=>/1\s*170\s*€/.test(t)));
  await rendered.destroy();
  assert(!errors.length,errors.join('\n'));
  console.log('Shared lines: project ↔ quote ↔ dossier, PDF, legacy override, explicit zero and persistence OK');
 }finally{
  await browser?.close();
  server.kill();
 }
})().catch(err=>{console.error(err);process.exitCode=1;});

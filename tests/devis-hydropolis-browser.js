'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-devis-'));
  const port=Number(process.env.HYDRO_TEST_PORT)||10082, base='http://127.0.0.1:'+port;
  const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:data,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
  let browser,logs='';
  server.stdout.on('data',b=>logs+=b);
  server.stderr.on('data',b=>logs+=b);
  try{
    let ready=false;
    for(let i=0;i<150;i++){try{if((await fetch(base+'/api/auth/status')).ok){ready=true;break;}}catch{}await wait(100);}
    assert.ok(ready,logs.slice(-2000));
    const auth=await(await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Concepteur Démo',username:'devis-demo',password:'devis-test-password'})})).json();
    assert.ok(auth.token);
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
    const page=await browser.newPage({viewport:{width:1440,height:950},serviceWorkers:'block'});
    await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>typeof state!=='undefined'&&window.HydroDevis&&typeof catalogReady!=='undefined'&&catalogReady,null,{timeout:60000});
    await page.evaluate(()=>{
      state.project.name='Maison témoin';
      state.project.client='Client Exemple';
      state.project.location='84000 AVIGNON';
      state.project.date='2027-01-05';
      state.showSupplierReferences=true;
      state.commercial={...state.commercial,clientDiscount:0,vatRate:20,shippingFee:30,supplierShippingFee:5};
      state.rooms=[{id:'one',title:'Salle de bains 1',subtitle:'Espace lavabo',manual:[{label:'Forfait de pose',price:100,quantity:1}]},{id:'two',title:'Salle de bains 2',subtitle:'Espace douche',manual:[]}];
      state.selected=Array.from({length:25},(_,i)=>({id:'demo-'+i,roomId:i<12?'one':'two',manufacturer:'Fabricant démo',designation:'Article exemple '+i,reference:'FAB-'+i,quoteReferenceOverride:'HYD-'+i,quoteDesignationOverride:'Article chiffré '+i,quoteUnitOverride:120,clientDiscountOverride:10,totalPrice:120,price:120,quantity:2,finish:'Laiton brossé',leadTime:'3 semaines',images:[]}));
      saveState();showView('margin');
      const open=window.open.bind(window);
      window.open=(...args)=>{const w=open(...args);if(w)w.print=()=>{window.devisPrintCalled=true};return w;};
    });
    await page.locator('#hydropolisDevisDetailsBtn').click();
    await page.locator('[name=offerNumber]').fill('0000012345');
    await page.locator('[name=billingAddress]').fill('1 rue de l’Exemple\n84000 AVIGNON');
    await page.locator('[name=terms]').fill('Devis valable un mois.\nVersement à la commande selon les conditions convenues.');
    await page.locator('#hydropolisDevisForm button[type=submit]').click();
    assert.equal(await page.evaluate(()=>compactStateForCloud().project.hydropolisDevis.offerNumber),'0000012345');
    const capture=async (button,write)=>{
      const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator(button).click()]);
      await popup.waitForSelector('.sheet');
      await popup.locator('#devisPrint').waitFor();
      await page.waitForFunction(()=>window.devisPrintCalled===true);
      const n=await popup.locator('.sheet').count();
      assert.ok(n>=3);
      assert.equal(await popup.locator('.signature').count(),1);
      const actual=await popup.locator('.sheet').allTextContents();
      assert.ok(actual[0].includes('0000012345')&&actual[0].includes('HYD-0'));
      assert.ok(actual.some(x=>x.includes('FORFAIT DE POSE')));
      assert.ok(actual.at(-1).includes('6636,00 EUR'),'Client total = (25 × 2 × 108 + 100 + 30) × 1.20, excluding supplier freight: '+actual.at(-1));
      assert.ok(actual.at(-1).includes('LIVRAISON CLIENT HT'));
      assert.doesNotMatch(actual.at(-1),/PORT FOURNISSEUR/i);
      const finance=await page.evaluate(()=>projectFinancials());
      assert.equal(finance.supplierShipping,5);
      assert.equal(finance.net,5530);
      assert.ok(actual.some(x=>x.includes('Devis valable un mois.')));
      const layout=await popup.evaluate(()=>[...document.querySelectorAll('.sheet')].map(p=>({
        width:p.offsetWidth,logo:p.querySelector('.brand img')?.naturalWidth,
        clipped:[...p.querySelectorAll('.items td')].filter(cell=>cell.scrollWidth>cell.clientWidth+1).map(cell=>cell.textContent)
      })));
      for(const p of layout){assert.ok(p.logo>0);assert.ok(Math.abs(p.width-210*96/25.4)<2);assert.deepEqual(p.clipped,[]);}
      const bytes=await popup.pdf({preferCSSPageSize:true,printBackground:true});
      const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
      const pdf=await getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
      assert.equal(pdf.numPages,n,'Each layout page prints as exactly one PDF page');
      for(let i=1;i<=pdf.numPages;i++){
        const sheet=await pdf.getPage(i),size=sheet.getViewport({scale:1});
        assert.ok(Math.abs(size.width-210*72/25.4)<2);
        assert.ok(Math.abs(size.height-297*72/25.4)<2);
        const t=(await sheet.getTextContent()).items.map(x=>x.str).join(' ');
        assert.ok(t.replace(/\s+/g,"").includes("PAGE:"+i));
        assert.doesNotMatch(t,/Enregistrer en PDF|Dossier client/);
      }
      if(write&&process.env.HYDRO_DEVIS_SAMPLE)fs.writeFileSync(process.env.HYDRO_DEVIS_SAMPLE,bytes);
      await pdf.destroy();await popup.close();
    };
    await capture('#hydropolisDevisExportBtn',true);
    await page.evaluate(()=>{window.devisPrintCalled=false;showView('exports');});
    await capture('#exportsHydropolisDevisBtn',false);
    assert.ok(await page.locator('#exportsPdfBtn').isVisible());
    console.log('Devis Hydropolis : les deux accès, aperçu, impression A4 portrait, reports, données et totaux vérifiés.');
  }catch(error){console.error(error.stack,logs.slice(-2500));process.exitCode=1;}
  finally{if(browser)await browser.close();server.kill();await wait(120);fs.rmSync(data,{recursive:true,force:true});}
})();

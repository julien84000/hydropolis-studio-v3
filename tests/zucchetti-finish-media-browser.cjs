'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const cwd=path.resolve(__dirname,'..'),port=10083,base='http://127.0.0.1:'+port;
const seed=require('../public/zucchetti-finish-media.json');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-zucchetti-'));
 const server=spawn(process.execPath,['server.js'],{cwd,env:{...process.env,PORT:String(port),HYDRO_DATA_DIR:data,DATABASE_URL:''},stdio:['ignore','pipe','pipe']});
 let logs='',browser;
 server.stderr.on('data',b=>logs+=b);server.stdout.on('data',b=>logs+=b);
 try{
  let ready=false;
  for(let i=0;i<130;i++){try{const r=await fetch(base+'/api/auth/status');if(r.ok){ready=true;break;}}catch{}await wait(100);}
  assert.ok(ready,logs.slice(-1800));
  const setup=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Test catalogue',username:'zucchetti-e2e',password:'zucchetti-e2e-test-password'})});
  const auth=await setup.json();
  assert.ok(auth.token,JSON.stringify(auth));
  const invalid=await fetch(base+'/api/zucchetti-finish-media?base=UNKNOWNZZ01',{headers:{Authorization:'Bearer '+auth.token}});
  assert.equal(invalid.status,404);
  const missingAuth=await fetch(base+'/api/zucchetti-finish-media?base=ZPA418');
  assert.equal(missingAuth.status,401);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
  const paper='<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ddd"/></svg>';
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:950},serviceWorkers:'block'});
   const errors=[];page.on('pageerror',err=>errors.push(err.message));
   await page.addInitScript(token=>localStorage.setItem('hydropolis-auth-token',token),auth.token);
   await page.route('https://assets.zucchettidesign.it/**',r=>r.fulfill({contentType:'image/svg+xml',body:paper}));
   await page.route('**/api/image-proxy?**',r=>r.fulfill({contentType:'image/svg+xml',body:paper}));
   await page.route('**/api/zucchetti-finish-media?**',r=>r.fulfill({json:{variants:{}}}));
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.HydroManufacturerGuide&&typeof catalogIndex!=='undefined'&&catalogIndex.maker('Zucchetti').length>11000&&!!state.rooms?.[0]?.id,{timeout:90000});
   // Open the same guide and canonical product-add path used by the app's
   // catalogue launcher, without depending on desktop rail/filter visibility.
   await page.evaluate(()=>{
    const room=state.rooms[0].id;
    HydroManufacturerGuide.open('Zucchetti',catalogIndex.maker('Zucchetti'),room,
      (p,finishChoice)=>{
        const photo=finishChoice?.zucchettiExactPhoto;
        if(!photo)throw Error('Le guide doit transmettre la photo fabricant de la finition choisie.');
        window.__zucchettiOriginalRow=catalogIndex.maker('Zucchetti').includes(p);
        return addProduct(p.reference,room,'',productKey(p),'',{...p,zucchettiExactPhoto:photo});
      });
   });
   const dialog=page.locator('#manufacturerGuidedSelector');
   await dialog.locator('[data-go="collection"][data-value="Pan S"]').click();
   await dialog.locator('[data-go="category"][data-value="Lavabo"]').click();
   const all=dialog.locator('[data-go="subcategory"][data-value=""]');
   if(await all.count())await all.click();
   await dialog.locator('#mgSearch').fill('ZPA418');
   await dialog.locator('[data-go="model"][data-value="ZPA418"]').click();
   const gold=seed.models.ZPA418.variants['ZPA418.P31'].image;
   await dialog.locator('[data-mg-finish="ZPA418.P31"] img').waitFor();
   for(const [ref,name] of [['ZPA418.P31',/British Gold/],['ZPA418.N6',/\S/],['ZPA418.V7',/Salvia/i]]){
    const tile=dialog.locator('[data-mg-finish="'+ref+'"]');
    assert.match(await tile.locator('.mg-finish-name').innerText(),name);
    await tile.scrollIntoViewIfNeeded();
    assert.ok(await tile.evaluate(card=>{
     const image=card.querySelector('img'),label=card.querySelector('.mg-finish-name'),ref=card.querySelector('small');
     const c=card.getBoundingClientRect(), l=label.getBoundingClientRect(), i=image.getBoundingClientRect(), r=ref.getBoundingClientRect();
     const hit=document.elementFromPoint(l.x+l.width/2,l.y+l.height/2);
     return l.height>0&&l.top>=i.bottom-1&&l.bottom<=r.top+1&&r.bottom<=c.bottom&&card.contains(hit);
    }),ref+" : libellé et référence lisibles sous le visuel, sans chevauchement ("+width+" px)");
   }

   await dialog.locator('[data-mg-finish="ZPA418.P31"]').click();
   assert.equal(await dialog.locator('.mg-detail .mg-photo img').getAttribute('src'),gold);
   assert.match(await dialog.locator('.mg-price').innerText(),/620,00.*HT/);
   assert.equal(await dialog.locator('.mg-finalref b').innerText(),'ZPA418.P31');
   await dialog.locator('[data-mg-finish="ZPA418.N6"]').click();
   assert.equal(await dialog.locator('.mg-detail .mg-photo img').getAttribute('src'),seed.models.ZPA418.variants['ZPA418.N6'].image);
   await dialog.locator('[data-mg-finish="ZPA418.P31"]').click();
   const salvia=seed.models.ZPA418.variants['ZPA418.V7'].image;
   await dialog.locator('[data-mg-finish="ZPA418.V7"]').click();
   assert.equal(await dialog.locator('.mg-detail .mg-photo img').getAttribute('src'),salvia);
   await dialog.locator('[data-mg-finish="ZPA418.P31"]').click();
   const before=await page.evaluate(()=>state.selected.length);
   await dialog.locator('#mgAdd').click();
   await page.waitForFunction(n=>state.selected.length===n+1,before);
   const item=await page.evaluate(()=>state.selected.at(-1));
   assert.equal(await page.evaluate(()=>window.__zucchettiOriginalRow),true);
   assert.equal(item.reference,'ZPA418.P31');
   assert.equal(item.price,620);
   assert.equal(item.remoteImageUrl,gold);
   assert.equal(item.imageFinishMatch,'exact');
   assert.equal(item.zucchettiOfficialFinishImage,true);
   // Reproduce the dense Veloce grid from the reported screenshot. Use its
   // real catalogue labels, with a stub image to check layout rather than CDN.
   const veloce=await page.evaluate(photo=>{
    const rows=catalogIndex.maker('Zucchetti').filter(p=>p.base==='ZVE523');
    const variants=Object.fromEntries(rows.map(p=>[p.reference,{image:photo}]));
    const grid=HydroManufacturerGuide.finishTiles('Zucchetti',rows,'ZVE523.P30G4','ZVE523',{zucchettiLive:{ZVE523:{variants}}});
    const host=document.createElement('div');
    host.className='mg-overlay';
    host.style.cssText='display:block;width:min(94vw,630px);padding:0;background:white;z-index:99999';
    host.innerHTML=grid;document.body.append(host);
    return rows.length;
   },gold);
   assert.ok(veloce>=20);
   const vTile=page.locator('.mg-overlay [data-mg-finish="ZVE523.P30G4"]');
   await vTile.scrollIntoViewIfNeeded();
   assert.match(await vTile.locator('.mg-finish-name').innerText(),/British Gold PVD.*Decor/);
   assert.equal(await vTile.locator('small').innerText(),'ZVE523.P30G4');
   assert.ok(await vTile.evaluate(card=>{
    const el=card.querySelector('.mg-finish-name'), r=el.getBoundingClientRect();
    const cardBox=card.getBoundingClientRect(), image=card.querySelector('img')?.getBoundingClientRect();
    return r.height>0&&image&&r.top>=image.bottom&&r.bottom<cardBox.bottom&&
      card.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   }),'Veloce : le nom reste visible dans la carte pendant le défilement');
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('Zucchetti : rendu exact Pan S P31 et N6, prix 620 € HT, image conservée dans la ligne ajoutée sur mobile et ordinateur.');
 }finally{if(browser)await browser.close();server.kill();fs.rmSync(data,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exitCode=1;});

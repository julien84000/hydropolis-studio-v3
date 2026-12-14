'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),pub=process.env.VISMARA_FIXTURE_PUBLIC||path.join(root,'public');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||process.env.HYDRO_CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const page=await browser.newPage({viewport:{width,height:900}});
 await page.route('https://studio.test/**',r=>new URL(r.request().url()).pathname==='/'?r.fulfill({contentType:'text/html',body:'<button id="open">Configurer</button>'}):r.abort());
 await page.goto('https://studio.test/');
 await page.addScriptTag({path:path.join(pub,'vismara-2027-diagrams.js')});
 await page.addScriptTag({path:path.join(root,'public','vismara-2026-configurator.js')});
 await page.evaluate(()=>document.querySelector('#open').onclick=()=>HydroVismara2026.open({},'test-room',()=>true));
 await page.locator('#open').click();
 const icons=page.locator('.vismara-plan [data-vismara-visual]');
 assert.equal(await icons.count(),10);
 const values=await icons.evaluateAll(async xs=>Promise.all(xs.map(async x=>{
  const style=getComputedStyle(x),u=style.backgroundImage.match(/^url\("(.*)"\)$/)?.[1];
  if(!u||!u.startsWith('data:image/webp;base64,'))return null;
  const im=new Image();im.src=u;await im.decode();
  return {w:im.naturalWidth,h:im.naturalHeight,key:x.dataset.vismaraVisual+'|'+x.style.backgroundPosition+'|'+u.slice(-75)};
 })));
 assert.ok(values.every(x=>x&&x.w>100&&x.h>100));
 assert.equal(new Set(values.map(x=>x.key)).size,10);
 await page.locator('[data-typology="trois"]').click();
 const open=page.locator('.vismara-opening-card [data-vismara-visual=wizard]');
 assert.equal(await open.count(),4);
 assert.ok(await open.evaluateAll(xs=>xs.every(x=>getComputedStyle(x).backgroundImage.startsWith('url("data:image/webp'))));
 await page.close();
 }
 console.log('Vismara : 10 implantations et 4 ouvertures restent visibles même lorsque les fichiers média sont indisponibles.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

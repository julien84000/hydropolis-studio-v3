const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path'),a=require('node:assert/strict');
const repo=process.argv[2]||process.cwd(),pub=path.join(repo,'public');
const source=process.argv[3]||path.join(pub,'manufacturer-guide.js');
const manifest=JSON.parse(fs.readFileSync(path.join(pub,'nicolazzi_pdf_index.json')));
const catalogue=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(pub,'catalog_nicolazzi.json.gz'))));
const data=catalogue.filter(r=>r.base==='4808STC..A1');
const origin='https://studio-fixture.test';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900}});
  await p.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
   if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<button class="manufacturer-guide-open">Ouvrir le configurateur</button>'});
   if(u.pathname.endsWith('.json'))return r.fulfill({json:u.pathname==='/nicolazzi_pdf_index.json'?manifest:{collections:{},models:{}}});
   if(u.pathname==='/api/nicolazzi-pdf-asset')return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'});
   return r.abort();
  });
  await p.goto(origin);
  await p.addScriptTag({path:source});
  await p.evaluate(rows=>{
   document.querySelector('.manufacturer-guide-open').onclick=()=>HydroManufacturerGuide.open('Nicolazzi',rows,'essai',row=>{window.testSelection=row;});
  },data);
  await p.getByRole('button',{name:'Ouvrir le configurateur'}).click();
  const d=p.getByRole('dialog',{name:'Configurateur Nicolazzi'});
  await d.locator('[data-go="collection"][data-value="Star"] img').waitFor();
  await d.locator('[data-go="collection"][data-value="Star"]').click();
  await d.locator('[data-go="category"][data-value="Lavabo"]').click();
  await d.locator('[data-go="model"][data-value="4808STC..A1"]').click();
  await d.locator('[data-mg-finish="4808STCNLA1"]').click();
  a.match(await d.locator('.mg-price').innerText(),/550,00.*HT/);
  a.match(await d.locator('.mg-photo img').getAttribute('src'),/nicolazzi-pdf-asset/);
  await d.getByRole('button',{name:'Ajouter au projet'}).click();
  a.deepEqual(await p.evaluate(()=>[window.testSelection.reference,window.testSelection.price]),['4808STCNLA1',550]);
  await d.waitFor({state:'detached'});
  console.log('Nicolazzi '+width+' : entrée, collection, famille, modèle, nickel poli, prix HT et ajout local.');
  await p.close();
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

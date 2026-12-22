const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn}=require('node:child_process'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const data=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-guided-')),origin='http://127.0.0.1:10311';
const server=spawn(process.execPath,['server.js'],{cwd:path.resolve(__dirname,'..'),env:{PATH:process.env.PATH,PORT:'10311',HYDRO_DATA_DIR:data,DATABASE_URL:'',GROQ_API_KEY:'',HYDRO_CATALOG_GROQ:'0'},stdio:'ignore'});
const queries=require('./astra-search.cjs');
let browser;const failures=[];
(async()=>{
 let ready=false;
 for(let i=0;i<200;i++){try{if((await fetch(origin+'/api/auth/status')).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready,'serveur local prêt');
 const {token}=await (await fetch(origin+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Concepteur témoin',username:'guide-demo',password:'isolated-guided-test'})})).json();
 assert.ok(token);
 browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 for(const width of [1440,390]){
  for(const [i,q] of [...queries,'Un robinet lavabo avec le style des années 30'].entries()){
  const p=await browser.newPage({viewport:{width,height:950},isMobile:width===390,hasTouch:width===390,serviceWorkers:'block'});
  try{
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(t=>localStorage.setItem('hydropolis-auth-token',t),token);
  await p.route(url=>url.origin!==origin,route=>route.abort());
  await p.goto(origin,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.HydroCatalogGuided&&typeof catalogReady!=='undefined'&&catalogReady,{},{timeout:90000});
  await p.evaluate(()=>showView('catalog'));
  const input=p.locator('#catalogGuidedInput');
  assert.ok(await input.isVisible());
  let calls=0;
  await p.route('**/api/catalog/interpret',r=>{
   calls++;
   return r.fulfill({json:{source:'groq',status:'ok',filters:{style:['Rétro']}}});
  });
  const ai=p.locator('#catalogGuidedAi');
  await ai.setChecked(i===12);
  if(i===0)await p.selectOption('#manufacturerFilter','Florim');
  await input.fill(q);
  await input.press('Enter');
  if(i===12)await p.waitForFunction(()=>document.querySelector('#catalogGuidedStatus').textContent.includes('Groq'));
  const cards=await p.locator('#results article').count();
  const count=await p.locator('#resultCount').innerText();
  const rows=await p.evaluate(index=>(guidedLastRows||[]).map(r=>({
   ref:r.reference,maker:r.guidedScopedMaker||r.manufacturer,
   name:[r.category,r.designation].join(' '),collection:r.collection,
   color:[r.finish,r.color,r.colour,r.variantName].join(' '),
   wood:[r.material,r.naWood,r.finish].join(' '),format:r.format,
   grade:guidedTiles?.grades?.[r.manufacturer+'|'+r.reference],
   marble:index<2&&window.HydroCatalogGuidedTiles.matches(r,{
    family:['Carrelage'],tileEffect:['marbre'],tileTone:[index?'Vert':'Bleu']
   },guidedTiles)
  })),i);
  console.log(width,q,count,cards,rows.slice(0,8).map(r=>r.ref));
  assert.equal(calls,i===12?1:0);
  assert.deepEqual(errors,[]);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'débordement horizontal');
  if(i===12){assert.equal(await p.locator('#catalogGuidedStyle').inputValue(),'Rétro');continue}
  if(i>=10){
   assert.doesNotMatch(count,/préciser/i);
   assert.equal(cards,0);assert.equal(rows.length,0);continue;
  }
  assert.ok(cards&&rows.length,'aucune carte ou aucune ligne guidée');
  if(i===0)assert.equal(await p.locator('#manufacturerFilter').inputValue(),'');
  for(const r of rows){
   const id=r.maker+' '+r.ref;
   if(i<2){
    const dims=String(r.format).replaceAll(',','.').match(/^\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)(?![\d.])/i)?.slice(1).map(Number);
    assert.ok(r.marble&&dims?.includes(120),id);
    if(i===1)assert.ok(dims.every(n=>n===120)&&r.grade==='R10',id);
   }
   if(i===2){
    assert.doesNotMatch(r.name,/mitigeur|robinet|siphon|mixer|faucet/i,id);
    assert.match(r.color,/bleu|blue|\bblu\b|oltremare|azul|azzurr/i,id+' teinte à vérifier');
    assert.doesNotMatch(r.color,/blanc|white|bianco/i,id);
   }
   if(i===3&&r.maker==='Lefroy Brooks')assert.match(r.collection+' '+r.name,/ten\s*ten/i,id);
   if(i===4){
    assert.match(r.name,/meuble|vanity|mueble|mobile|cabinet/i,id);
    assert.doesNotMatch(r.wood,/effet|imitation|décor|effect/i,id);
    assert.match(r.wood,/noyer|walnut|nogal|noce/i,id);
   }
   if(i>=5&&i<=9){
    assert.match(r.name,[/\bwc\b|vaso|toilet/i,/receveur|piatto|shower tray/i,/baignoire|bathtub|vasca/i,/bidet/i,/serviette|towel|scaldasalviette/i][i-5],id);
    assert.match(r.color,i===9?/noir|black|nero/i:/blanc|white|bianc/i,id);
    if([5,6,9].includes(i))assert.match(r.color,/mat|opaco/i,id);
    if(i===7)assert.match(r.name,/îlot|ilot|free.?standing/i,id);
    if(i===8)assert.match(r.name,/suspend|sospes|wall.?hung/i,id);
   }
  }
  for(const ref of [['M9M8','MEN3','MAH4'],['793695'],['SHCOLAR60'],['TH1233PB','TL1233PB'],['505304'],['7813MT'],['PDR10070']][i]||[])
   assert.ok(rows.some(r=>i===2?/^SHCOLAR60\b/.test(r.ref)&&/oltremare/i.test(r.color):r.ref===ref),ref);
  }catch(e){failures.push([width,q,e.message.slice(0,240)])}
  finally{await p.close()}
  }
 }
 assert.deepEqual(failures,[]);
})().catch(err=>{console.error(err);process.exitCode=1;}).finally(async()=>{await browser?.close();server.kill();fs.rmSync(data,{recursive:true,force:true});});

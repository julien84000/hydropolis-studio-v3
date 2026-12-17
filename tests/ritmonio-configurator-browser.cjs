const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=path.resolve(__dirname,'../public');
const rows=JSON.parse(z.gunzipSync(fs.readFileSync(dir+'/catalog_ritmonio.json.gz'))).filter(p=>['PR50AL201','PR50JB201','PM0000B','PM00404','PM00405'].includes(p.base));
const app=fs.readFileSync(dir+'/app.js','utf8').match(/function launchRitmonioConfigurator\(seed,roomId\)\{[\s\S]+?(?=\nfunction launchTreemmeConfigurator)/)[0];
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900}});
  await p.route('**/*',r=>r.abort());
  await p.setContent('<!doctype html><title>Recette Ritmonio</title>');
  await p.addScriptTag({path:dir+'/ritmonio-configurator.js'});
  await p.evaluate(rows=>Object.assign(window,{catalogIndex:{maker:()=>rows},transactions:[],calls:0,toast:()=>{},createSelectedProductRecord:(p,room,parent)=>({...p,room,parent,id:'item-'+(++window.calls)}),commitSelectedRecords:records=>window.transactions.push(records)}),rows);
  await p.addScriptTag({content:app+';launchRitmonioConfigurator(null,"fixture-room");'});
  await p.locator('[data-collection="DOT316"]').click();
  await p.locator('[data-family="Lavabo"]').click();
  await p.locator('[data-model="PR50AL201"]').click();
  await p.locator('[data-finish="PR50AL201INOX"]').click();
  const preview=await p.locator('dialog section').innerText();
  assert.match(preview,/Corps obligatoire : PM0000B · 283,50\s*€ HT/);
  const price=rows.find(r=>r.reference==='PR50AL201INOX').price;
  assert.ok(preview.includes('Total : '+(price+283.5).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})));
  assert.equal(await p.evaluate(()=>transactions.length),0);
  await p.locator('dialog[open] [data-add]').click();
  const tx=await p.evaluate(()=>transactions);
  assert.equal(tx.length,1);
  assert.deepEqual(tx[0].map(x=>x.reference),['PR50AL201INOX','PM0000B']);
  assert.equal(tx[0][1].accessoryFor,tx[0][0].id);
  const opts=rows.find(r=>r.base==='PR50JB201');
  await p.evaluate(seed=>launchRitmonioConfigurator(seed,'fixture-room'),opts);
  assert.ok(await p.locator('dialog[open] [data-add]').isDisabled());
  assert.equal(await p.evaluate(()=>transactions.length),1);
  await p.locator('[data-body]').selectOption('PM00404');
  assert.ok(await p.locator('dialog[open] [data-add]').isEnabled());
  await p.locator('dialog[open] [data-add]').click();
  assert.deepEqual(await p.evaluate(()=>transactions[1].map(x=>x.reference)),[opts.reference,'PM00404']);
  await p.close();console.log(width+'px : sélection, tarif et ajout atomique vérifiés');
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

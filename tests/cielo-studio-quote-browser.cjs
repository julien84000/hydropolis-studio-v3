const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const appPath=process.env.CIELO_STUDIO_APP||path.join(root,'public/app.js');
const app=fs.readFileSync(appPath,'utf8');
const add=app.slice(app.indexOf('function addCieloToProject('),app.indexOf('function addSanyccesToProject('));
const create=app.slice(app.indexOf('function createSelectedProductRecord('),app.indexOf('function commitSelectedRecords('));
assert.ok(add.includes('const row=createSelectedProductRecord(p,roomId)'));
const pub=path.resolve(__dirname,'../public');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [1440,390]){
 const officialIndex=JSON.parse(fs.readFileSync(path.join(pub,'cielo-official-configurator-catalogue.json'),'utf8'));
 const modelIds=new Set(officialIndex.collections.flatMap(g=>g[3].map(p=>p[0])));
 const familyIds=new Set(officialIndex.types.flatMap(f=>f[3]));
 assert.equal(modelIds.size,752);assert.deepEqual([...familyIds].sort(),[...modelIds].sort());
 const page=await browser.newPage({viewport:{width,height:900}});page.setDefaultTimeout(7500);
 await page.route('**/*',r=>{
  const u=new URL(r.request().url()), name=u.pathname.split('/').pop();
  if(u.host==='studio.test'&&name.startsWith('cielo-')&&fs.existsSync(path.join(pub,name))){
   return r.fulfill({contentType:name.endsWith('.gz')?'application/gzip':'application/json',body:fs.readFileSync(path.join(pub,name))});
  }
  if(u.host==='configuratore.ceramicacielo.it')return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset="utf-8"><h1>Cielo test preview</h1>'});
  if(u.host==='studio.test')return r.fulfill({contentType:'text/html',body:'<button id="open">Cielo</button>'});
  return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100" fill="#ddd"/></svg>'});
 });
 await page.goto('https://studio.test/');
 await page.addStyleTag({path:path.join(pub,'cielo-configurator.css')});
 const pilot=path.join(pub,'configurator-visual-pilot.css');
 if(fs.existsSync(pilot))await page.addStyleTag({path:pilot});
 await page.addScriptTag({path:path.join(pub,'cielo-configurator.js')});
 await page.addScriptTag({content:`
 const cloud={loadingProject:false,currentProjectId:'test'};
 const roomById=id=>id==='demo'?{id,title:'Salle de bains test'}:null;
 const normalizedRoomId=x=>x;
 const cachedManufacturerImage=()=>null,recorEmbeddedVisual=()=>'';
 const state={selected:[]};
 const commitSelectedRecords=rs=>{window.lastCommitSize=rs.length;state.selected.push(...rs);localStorage.setItem('test-project',JSON.stringify(state));return rs.map(r=>r.id);};
 const toast=()=>{};
 ${create.replace('function createSelectedProductRecord(p,roomId,parentId=""){','function createSelectedProductRecord(p,roomId,parentId=""){if(window.rejectSeat&&p.productType==="Abattant WC")return null;')}
 ${add}
 document.querySelector('#open').onclick=()=>HydroCieloConfigurator.openStudio({onAdd:async item=>addCieloToProject(item,'demo','test')});
 `});
 await page.locator('#open').click();
 const map=await page.evaluate(()=>{
  const fn=HydroCieloConfigurator.manufacturerPreviewUrl;
  return [
   fn('https://www.ceramicacielo.it/en/products/otis/360'),
   fn('https://www.ceramicacielo.it/en/products/shui/59'),
   fn('https://www.ceramicacielo.it/en/products/unknown/999999'),
   fn('https://example.com/en/products/otis/360'),
   fn('https://www.ceramicacielo.it/en/collections/360')
  ];
 });
 assert.deepEqual(map,['https://configuratore.ceramicacielo.it/fr/prodotto/configuratore/889','https://configuratore.ceramicacielo.it/fr/prodotto/configuratore/104','','','']);
 const dialog=page.locator('#cielo-configurator');
 const query=page.getByRole('searchbox',{name:'Rechercher chez Cielo',exact:true});
 await query.waitFor();
 assert.equal(await dialog.getByRole('searchbox').count(),1);
 assert.equal(await dialog.locator('iframe').count(),0);
 assert.equal(await dialog.getByText('752 modèles fabricant · catalogue Studio intégré',{exact:true}).count(),1);
 assert.equal(await dialog.locator('.cielo-official-gallery,.cielo-manufacturer-preview').count(),0);
 await page.getByRole('button',{name:'Par type de produit',exact:true}).click();
 await page.getByRole('button',{name:'Sur pied',exact:true}).click();
 await query.fill('Itaca pedestal washbasin');
 await page.getByRole('button',{name:'Lavabo ovale sur colonne Itaca',exact:true}).click();
 assert.equal(await dialog.getByRole('heading',{name:'Lavabo ovale sur colonne Itaca',exact:true}).count(),1);
 assert.equal(await dialog.getByRole('searchbox').count(),0);
 assert.equal(await dialog.getByRole('button',{name:'Par collection',exact:true}).count(),0);
 assert.equal(await dialog.getByRole('combobox').count(),2);
 const pedestalDrain=dialog.getByRole('combobox',{name:'Sortie d’évacuation',exact:true});
 const pedestalOverflow=dialog.getByRole('combobox',{name:'Trop-plein',exact:true});
 assert.equal(await pedestalDrain.count(),1);
 assert.equal(await pedestalOverflow.count(),1);
 assert.equal(await dialog.locator('.cielo-add').count(),0);
 assert.equal(await dialog.getByRole('link',{name:/Voir chez Cielo/}).count(),1);
 assert.equal(await dialog.getByText('Prix HT à confirmer.',{exact:true}).count(),0);
 await pedestalDrain.selectOption('mur');
 await pedestalOverflow.selectOption('non');
 assert.equal(await dialog.locator('.cielo-finish').count(),26);
 assert.equal(await dialog.locator('.cielo-add').count(),0);
 await dialog.getByRole('button',{name:'GLOSS WHITE',exact:true}).click();
 assert.match(await dialog.locator('.cielo-selected-price').innerText(),/1.?042,00.*HT/);
 assert.deepEqual((await dialog.locator('.cielo-pedestal li').allTextContents()).map(s=>s.split(' · ')[0]),['ITLAO','ITCOLP','PROTIB','ITFI']);
 assert.equal(await dialog.getByRole('button',{name:'Ajouter la configuration au devis',exact:true}).count(),1);
 await dialog.getByText('Détails techniques',{exact:true}).click();
 assert.equal(await dialog.getByRole('link',{name:/ITLAO-ITCOLC-ITCOLP/}).count(),1);
 assert.ok(await dialog.locator('.cielo-gallery img').count());
 assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
 await dialog.getByRole('button',{name:'Retour',exact:true}).click();
 assert.equal(await query.inputValue(),'Itaca pedestal washbasin');
 assert.equal(await dialog.getByRole('button',{name:'Par type de produit',exact:true}).getAttribute('aria-pressed'),'true');
 assert.equal(await dialog.getByRole('heading',{name:'Sur pied',exact:true}).count(),1);
 await dialog.getByRole('button',{name:'Retour',exact:true}).click();
 await query.fill('');
 await dialog.getByRole('button',{name:'Par collection',exact:true}).click();
 const choosePublic=async (id, label)=>{
  await query.fill(String(id));
  await dialog.locator('.cielo-card').filter({hasText:label}).click();
  assert.equal(await dialog.getByRole('link',{name:/Voir chez Cielo/}).getAttribute('href'),
   'https://configuratore.ceramicacielo.it/fr/prodotto/configuratore/'+id);
 };
 for(const [id, label] of [[867,'à droite'],[995,'en acier, à droite'],[996,'à gauche']]){
  await choosePublic(id,label);
  assert.equal(await dialog.locator('.cielo-add').count(),0);
  assert.equal(await dialog.getByText('Prix de la composition acier à confirmer.',{exact:true}).count(),1);
  await dialog.getByRole('button',{name:'Retour',exact:true}).click();
 }
 await choosePublic(1046,'avec trop-plein');
 assert.equal(await page.locator('.cielo-finish').count(),25);
 assert.equal(await page.getByRole('button',{name:'GLOSS WHITE · ITLAO',exact:true}).count(),0);
 await page.getByRole('button',{name:'GLOSS WHITE · ITLAOTR',exact:true}).click();
 assert.match(await page.locator('.cielo-selected-price').innerText(),/ITLAOTR · GLOSS WHITE · 595,00.*HT/);
 await page.getByRole('button',{name:'Fermer',exact:true}).click();
 await page.locator('#open').click();
 await page.getByRole('button',{name:'Shui Comfort',exact:true}).click();
 await page.getByRole('searchbox',{name:'Rechercher chez Cielo',exact:true}).fill('SHCOLAT40');
 await page.locator('.cielo-card').first().click();
 await page.getByRole('button',{name:'LINO · SHCOLAT40 LN',exact:true}).click();
 await page.getByRole('button',{name:'Ajouter SHCOLAT40 LN au devis',exact:true}).click();
 await page.locator('#cielo-configurator').waitFor({state:'detached'});
 const p=await page.evaluate(()=>JSON.parse(localStorage.getItem('test-project')).selected[0]);
 assert.equal(p.reference,'SHCOLAT40 LN');assert.equal(p.finish,'LINO');assert.equal(p.price,725);
 assert.equal(p.catalogTotalPrice,725);assert.equal(p.roomId,'demo');
 assert.match(p.image,/^https:\/\/img\.ceramicacielo\.it\/prodotti\//);
 assert.equal(p.imageFinishMatch,'model-only');
 assert.equal(p.technicalSheetUrl,'https://img.ceramicacielo.it/prodotti-pdf/SHCOLAT40.pdf');
 await page.locator('#open').click();
 await page.getByRole('searchbox',{name:'Rechercher chez Cielo',exact:true}).fill('THLAT');
 await page.locator('.cielo-card').first().click();
 assert.equal(await page.locator('.cielo-add').count(),0);
 await page.getByRole('group',{name:'Mat',exact:true}).getByRole('button',{name:'AGAVE · THLAT AG',exact:true}).click();
 assert.match(await page.locator('.cielo-selected-price').innerText(),/738,00.*HT/);
 await page.getByRole('group',{name:'Brillant',exact:true}).getByRole('button',{name:'GLOSS WHITE · THLAT',exact:true}).click();
 assert.match(await page.locator('.cielo-selected-price').innerText(),/467,00.*HT/);
 assert.equal(await page.locator('.cielo-add').count(),1);
 assert.ok(await page.locator('.cielo-add').evaluate(e=>{
  const style=getComputedStyle(e),lum=color=>color.match(/[\d.]+/g).slice(0,3).map(Number)
   .map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
   .reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);
  const a=lum(style.color),b=lum(style.backgroundColor);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5;
 }));
 assert.equal(await page.locator('#cielo-configurator').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
 await page.getByRole('button',{name:'Ajouter THLAT au devis',exact:true}).click();
 await page.locator('#cielo-configurator').waitFor({state:'detached'});
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('test-project')).selected.map(x=>[x.reference,x.price])),[['SHCOLAT40 LN',725],['THLAT',467]]);
 await page.locator('#open').click();
 await page.getByRole('button',{name:'Par type de produit',exact:true}).click();
 await page.getByRole('button',{name:'Suspendus',exact:true}).click();
 await page.locator('.cielo-card').filter({hasText:'Wc Itaca suspendu - sans bride'}).click();
 await page.getByRole('group',{name:'Brillant'}).getByRole('button',{name:'GLOSS BLACK · ITVSKN',exact:true}).click();
 assert.match(await page.locator('.cielo-selected-price').innerText(),/ITVSKN · GLOSS BLACK · 707,00.*HT/);
 await page.getByRole('button',{name:'Ajouter ITVSKN au devis',exact:true}).click();
 await page.locator('#cielo-configurator').waitFor({state:'detached'});
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('test-project')).selected.at(-1).reference),'ITVSKN');
 await page.locator('#open').click();
 await page.getByRole('searchbox',{name:'Rechercher chez Cielo',exact:true}).fill('LGVA');
 await page.locator('.cielo-card').first().click();
 assert.match(await page.locator('.cielo-selected-price').innerText(),/LGVA · GLOSS WHITE · 501,00.*HT/);
 assert.equal(await page.locator('.cielo-finish').count(),1);
 assert.equal(await page.locator('#cielo-configurator').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
 await page.getByRole('button',{name:'Fermer',exact:true}).click();
 await page.locator('#open').click();
 await choosePublic(1041,'Wc au sol Itaca sans bride');
 await page.getByRole('button',{name:'AVENA · ITVAK AV',exact:true}).click();
 assert.match(await page.locator('.cielo-wc-options').innerText(),/CSB27 inclus.*silicone/);
 assert.equal(await page.getByRole('option',{name:/CPVITT AV/}).count(),0);
 await page.getByRole('combobox',{name:'Abattant assorti'}).selectOption('0');
 assert.match(await page.locator('.cielo-wc-options .cielo-wc-total').innerText(),/1.?123,00.*HT/);
 await page.getByRole('button',{name:'AGAVE · ITVAK AG',exact:true}).click();
 assert.equal(await page.getByRole('combobox',{name:'Abattant assorti'}).inputValue(),'');
 assert.equal(await page.getByRole('option',{name:/CPVITTF AG/}).count(),1);
 await page.getByRole('button',{name:'AVENA · ITVAK AV',exact:true}).click();
 await page.getByRole('combobox',{name:'Abattant assorti'}).selectOption('0');
 const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('test-project')).selected.length);
 await page.evaluate(()=>{window.rejectSeat=true;});
 await page.getByRole('button',{name:'Ajouter cuvette et abattant au devis',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Aucun article ajouté'}).waitFor();
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('test-project')).selected.length),before);
 await page.evaluate(()=>{window.rejectSeat=false;});
 await page.getByRole('button',{name:'Ajouter cuvette et abattant au devis',exact:true}).click();
 await page.locator('#cielo-configurator').waitFor({state:'detached'});
 const [bowl,seat]=await page.evaluate(()=>JSON.parse(localStorage.getItem('test-project')).selected.slice(-2));
 assert.deepEqual([[bowl.reference,bowl.price],[seat.reference,seat.price]],[['ITVAK AV',797],['CPVITTF AV',326]]);
 assert.equal(seat.accessoryFor,bowl.id);
 assert.equal(seat.image,'');
 assert.equal(await page.evaluate(()=>window.lastCommitSize),2);
 assert.ok(await page.evaluate(()=>!JSON.parse(localStorage.getItem('test-project')).selected.some(x=>x.reference==='508')));
 await page.locator('#open').click();
 await choosePublic(899,'sortie au sol');
 assert.equal(await page.getByRole('combobox',{name:'Sortie d’évacuation'}).count(),0);
 assert.equal(await page.locator('.cielo-finish').count(),26);
 const floorLabels=await page.locator('.cielo-finish').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')));
 assert.ok(floorLabels.every(label=>/ · ITFREECN?(?: |$)/.test(label)),floorLabels.join('\n'));
 await page.getByRole('button',{name:'OLTREMARE · ITFREEC OL',exact:true}).click();
 assert.match(await page.locator('.cielo-selected-price').innerText(),/ITFREEC · OL · OLTREMARE · 5.?162,00.*HT/);
 await page.getByRole('button',{name:'Fermer',exact:true}).click();
 await page.locator('#open').click();
 await page.getByRole('searchbox',{name:'Rechercher chez Cielo',exact:true}).fill('ITFREEP');
 await page.locator('.cielo-card').filter({hasText:'Lavabo rond sur pied Itaca'}).click();
 const exit=page.getByRole('combobox',{name:'Sortie d’évacuation'});
 assert.equal(await page.locator('.cielo-finish').count(),0);
 await exit.selectOption('mur');assert.equal(await page.locator('.cielo-finish').count(),26);
 await page.getByRole('button',{name:'GLOSS WHITE · ITFREEP',exact:true}).click();
 assert.match(await page.locator('.cielo-selected-price').innerText(),/3.?703,00.*HT/);
 await exit.selectOption('sol');assert.equal(await page.locator('.cielo-finish').count(),26);
 await page.getByRole('button',{name:'OLTREMARE · ITFREEC OL',exact:true}).click();
 assert.match(await page.locator('.cielo-selected-price').innerText(),/5.?162,00.*HT/);
 await page.getByRole('button',{name:'Ajouter ITFREEC OL au devis',exact:true}).click();
 await page.locator('#cielo-configurator').waitFor({state:'detached'});
 assert.match(await page.evaluate(()=>JSON.parse(localStorage.getItem('test-project')).selected.at(-1).designation),/sortie sol/);
 await page.close();
 }
 console.log('Cielo : tarif compressé, ajout 725 € HT, finition LN, image modèle et fiche conservés sur projet test.');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

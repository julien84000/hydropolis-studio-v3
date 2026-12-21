'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const a=require('node:assert/strict'),{test}=require('node:test');
const media=require('../public/treemme-media'),cfg=require('../public/treemme-configurator');
const dir=path.join(__dirname,'../public');
const jsonGz=n=>JSON.parse(z.gunzipSync(fs.readFileSync(path.join(dir,n))));
const model=jsonGz('catalog_treemme.json.gz');
const payload=jsonGz('treemme-product-media.json.gz');
const covers=require('../public/treemme-collection-media.json').collections;
test('All 49 actual collection groups have their own supported photograph or a labelled catalogue representative',()=>{
 const cards=cfg.collectionCards(model,covers);
 a.equal(cards.length,49);a.equal(Object.keys(covers).length,49);
 for(const card of cards){
  a.ok(card.image,card.name);a.ok(['collection','representative','catalogue'].includes(card.kind));
  if(card.kind==='catalogue'){
   const f=path.join(dir,card.image);
   a.match(card.image,/^\/treemme\/media\//);
   a.equal(fs.readFileSync(f).subarray(8,12).toString(),'WEBP');
  }
 }
 a.equal(cfg.collectionCards([{collection:'Fausse',image:'https://example.net/fake.jpg'}],{})[0].image,'');
});
test('Authoritative assets promote only exact reference; fallback preserves geometry and selected handle',()=>{
 const rows=structuredClone(model);
 const coverage=media.hydrate(rows,payload);
 a.equal(coverage.total,14306);
 a.ok(coverage.exact>=1300,JSON.stringify(coverage));
 a.ok(coverage.illustrated>8500,JSON.stringify(coverage));
 const row=rows.find(x=>x.reference==='IT2514015FZZ');
 a.equal(row.imageFinishMatch,'exact');a.equal(row.treemmeImageKind,'render');
 a.equal(row.treemmeImageReference,row.reference);
 a.match(row.image,/it2514015fzz\.webp$/);
 a.equal(row.treemmeViewerFinish,'PVD01');
 a.ok(row.treemmeOfficialViewerUrl.includes('model=IT2514IS5FZZ'));
 a.notEqual(media.composition(rows.find(x=>x.reference==='IT7A16DDK2ZZ')),media.composition(rows.find(x=>x.reference==='IT7A16DDKOZZ')));
 a.ok(Object.keys(payload.viewers).length>11000);
 for(const p of rows){
  a.ok(!('purchasePrice'in p));a.ok(!('purchaseDiscount'in p));
 }
});
test('Treemme technical mappings preserve custom and already-linked documents',()=>{
 const refs=Object.keys(payload.documents),ref=refs.find(k=>payload.documents[k].technicalSheetUrl);
 a.ok(refs.length>=140);
 const src=payload.documents[ref].technicalSheetUrl;
 const saved={manufacturer:'Treemme',reference:ref};media.applyDocuments(saved,payload);
 a.equal(saved.technicalSheetUrl,src);
 const custom={manufacturer:'Treemme',reference:ref,technicalSheetUrl:'/private.pdf',customTechnicalSheet:true};
 media.applyDocuments(custom,payload);a.equal(custom.technicalSheetUrl,'/private.pdf');
 const spoof={manufacturer:'Treemme',reference:'bogus'};media.applyDocuments(spoof,{documents:{bogus:{technicalSheetUrl:'https://other.invalid/fr/prd-data-sheet/x.pdf'}}});
 a.equal(spoof.technicalSheetUrl,undefined);
});
test('X-Change Mono 235 has nine distinct exact official product renders, never a swatch',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const scoped=rows.filter(x=>/^RWIT75C6[A-Z]{2}01$/.test(x.reference));
 a.equal(scoped.length,9);
 for(const p of scoped){
  a.equal(p.imageFinishMatch,'exact');
  a.equal(p.treemmeImageKind,'render');
  a.equal(p.treemmeImageReference,p.reference);
  a.equal(p.image,'/treemme/media/'+p.reference.toLowerCase()+'.webp');
  a.match(p.treemmeOfficialSwatch,/swatch-/);
  a.equal(fs.readFileSync(path.join(dir,p.image)).subarray(8,12).toString(),'WEBP');
 }
 a.equal(new Set(scoped.map(p=>fs.readFileSync(path.join(dir,p.image)).toString('base64'))).size,9);
 const good=scoped.find(p=>p.finishCode==='DZ');
 const old={manufacturer:'Treemme',reference:good.reference,id:'old',priceOverride:500,
  image:'https://configuratore.rubinetterie3m.it/images/materials/DZ.jpg',imageFinishMatch:'exact'};
 a.ok(media.applyProjectImage(old,good));
 a.equal(old.image,good.image);a.equal(old.pdfImage,good.image);a.equal(old.priceOverride,500);
 a.equal(media.applyProjectImage(old,good),false);
 a.equal(media.projectImage(old,scoped.find(p=>p.finishCode==='CC')).src,'');
 a.equal(media.projectImage(old,{...good,image:old.image,treemmeImageReference:'wrong'}).src,'');
 a.equal(media.projectImage(old,{...good,image:good.treemmeOfficialSwatch,imageFinishMatch:'model-only'}).src,'');
 const manual={...old,customImage:true,image:'/user-photo.jpg'};
 a.equal(media.applyProjectImage(manual,good),false);
 a.equal(manual.image,'/user-photo.jpg');
});
test('Bliss 176 non-viewer PVD variants map to the official swatch and the exact product geometry',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const scoped=rows.filter(p=>/^IT1E63(?:0[134689]|IS)ZZZZ$/.test(p.reference));
 a.equal(scoped.length,7);
 for(const p of scoped){
  a.equal(p.treemmeOfficialViewerUrl,undefined);
  a.equal(p.imageFinishMatch,'exact');a.equal(p.treemmeImageReference,p.reference);
  a.equal(p.treemmeImageKind,p.finishCode==='IS'?'photo':'model-render');
  a.equal(p.image,'/treemme/media/'+p.reference.toLowerCase()+'.webp');
  a.equal(p.treemmeOfficialSwatch,'/treemme/media/swatch-'+(p.finishCode==='IS'?'is':'pvd'+p.finishCode)+'.webp');
  a.equal(p.price,p.finishCode==='IS'?307:446);
  a.equal(fs.readFileSync(path.join(dir,p.image)).subarray(8,12).toString(),'WEBP');
 }
 a.equal(rows.find(p=>p.reference==='IT1E6306ZZHF').imageFinishMatch,'model-only');
 const allPvd=rows.filter(p=>p.treemmeTariff==='inox-2026'&&/^(01|03|04|06|08|09)$/.test(p.finishCode));
 a.equal(allPvd.length,1476);for(const p of allPvd)a.ok(p.treemmeOfficialSwatch,p.reference);
});
test('Bliss 219 switches between seven verified views and carries the exact render into the project',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const scoped=rows.filter(p=>/^RWIT1E60(?:0[134689]|IS)50$/.test(p.reference));
 a.equal(scoped.length,7);
 const images=new Set();
 for(const p of scoped){
  a.equal(p.imageFinishMatch,'exact',p.reference);
  a.equal(p.treemmeImageReference,p.reference);
  a.equal(media.simulationUrl(p),'');
  if(p.finishCode==='IS')continue;
  a.equal(p.treemmeImageKind,'render');
  a.equal(p.image,'/treemme/media/'+p.reference.toLowerCase()+'.webp');
  const bytes=fs.readFileSync(path.join(dir,p.image));
  a.equal(bytes.subarray(8,12).toString(),'WEBP');
  images.add(bytes.toString('base64'));
 }
 a.equal(images.size,6);
 const bronze=scoped.find(p=>p.finishCode==='03');
 a.equal(bronze.price,921);
 a.equal(cfg.priceFor(bronze).total,1098);
 a.equal(cfg.priceFor(bronze).body.reference,'RWIT3A60ZZ02');
 const project={manufacturer:'Treemme',reference:bronze.reference,quantity:1};
 a.equal(media.applyProjectImage(project,bronze),true);
 a.equal(project.pdfImage,bronze.image);
 a.equal(media.projectImage(project,scoped.find(p=>p.finishCode==='04')).src,'');
});
test('The two related Bliss models each have six exact non-substituted PVD views',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const scoped=rows.filter(p=>/^RWIT1E(?:52(?:0[134689])50|40(?:0[134689])01)$/.test(p.reference));
 a.equal(scoped.length,12);
 const images=new Set();
 for(const p of scoped){
  a.equal(p.treemmeImageKind,'render',p.reference);
  a.equal(p.imageFinishMatch,'exact',p.reference);
  a.equal(p.treemmeImageReference,p.reference);
  a.equal(p.image,'/treemme/media/'+p.reference.toLowerCase()+'.webp');
  const bytes=fs.readFileSync(path.join(dir,p.image));
  a.equal(bytes.subarray(8,12).toString(),'WEBP');
  images.add(bytes.toString('base64'));
 }
 a.equal(images.size,12);
});
test('The supported Bliss PVD combinations use unique manufacturer renders per model',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const scoped=rows.filter(p=>p.collection==='Bliss'&&p.treemmeTariff==='inox-2026'&&
  /^(01|03|04|06|08|09)$/.test(p.finishCode)&&payload.viewers[p.reference]);
 a.equal(scoped.length,120);
 const groups=new Map();
 for(const p of scoped){
  a.equal(p.treemmeImageKind,'render',p.reference);
  a.equal(p.imageFinishMatch,'exact',p.reference);
  a.equal(p.treemmeImageReference,p.reference);
  a.equal(p.image,'/treemme/media/'+p.reference.toLowerCase()+'.webp');
  const bytes=fs.readFileSync(path.join(dir,p.image));
  a.equal(bytes.subarray(8,12).toString(),'WEBP');
  a.equal(payload.viewers[p.reference].finish,'PVD'+p.finishCode);
  const key=payload.viewers[p.reference].model;
  const seen=groups.get(key)||new Set();
  a.ok(!seen.has(bytes.toString('base64')),p.reference+' is not a duplicated finish');
  seen.add(bytes.toString('base64'));groups.set(key,seen);
 }
 a.equal(groups.size,20);
 for(const seen of groups.values())a.equal(seen.size,6);
});
test('Treemme 5mm maps the 44 verified new finishes to exact distinct renders',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const refs=new Set([
  'IT2515085FZZ', 'IT2515095FZZ', 'IT2516015NZZ', 'IT2516035NZZ', 'IT2516045NZZ', 'IT2516065NZZ',
  'IT2516085NZZ', 'IT2516095NZZ', 'IT2811015MZZ', 'IT2811035MZZ', 'IT2811045MZZ', 'IT2811065MZZ',
  'IT2811085MZZ', 'IT2811095MZZ', 'IT2818015MZZ', 'IT2818035MZZ', 'IT2818045MZZ', 'IT2818065MZZ',
  'IT2818085MZZ', 'IT2818095MZZ', 'RWIT25510110', 'RWIT25510310', 'RWIT25510410', 'RWIT25510610',
  'RWIT25510810', 'RWIT25510910', 'RWIT25520110', 'RWIT25520310', 'RWIT25520410', 'RWIT25520610',
  'RWIT25520810', 'RWIT25520910', 'RWIT28510196', 'RWIT28510197', 'RWIT28510396', 'RWIT28510397',
  'RWIT28510496', 'RWIT28510497', 'RWIT28510696', 'RWIT28510697', 'RWIT28510896', 'RWIT28510897',
  'RWIT28510996', 'RWIT28510997',
 ]);
 const scoped=rows.filter(p=>refs.has(p.reference));
 a.equal(scoped.length,44);
 const seen=new Set();
 for(const p of scoped){
  a.equal(p.imageFinishMatch,'exact',p.reference);
  a.equal(p.treemmeImageReference,p.reference);
  a.equal(p.image,'/treemme/media/'+p.reference.toLowerCase()+'.webp');
  const asset=fs.readFileSync(path.join(dir,p.image));
  a.equal(asset.subarray(8,12).toString(),'WEBP');
  const key=payload.viewers[p.reference].model+'|'+asset.toString('base64');
  a.ok(!seen.has(key),p.reference+' is not a repeated image of the same model');
  seen.add(key);
 }
 const bronze=rows.find(p=>p.reference==='RWIT25510310');
 a.equal(cfg.priceFor(bronze).total,1583);
 a.equal(cfg.priceFor(bronze).body.reference,'RWIT2551ZZ11');
 a.equal(media.projectImage(bronze,bronze).src,'/treemme/media/rwit25510310.webp');
});

test('Second 5mm batch ships exact per-reference renders through the installer',()=>{
 const members=require('../treemme-photo-packs/members.json');
 const refs=Object.keys(members).filter(key=>members[key][0]>=2&&members[key][0]<=12);
 a.equal(refs.length,164);
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const scoped=rows.filter(p=>refs.includes(p.reference.toLowerCase()));
 a.equal(scoped.length,164);
 const groups=new Map();
 for(const p of scoped){
  const k=p.reference.toLowerCase();
  a.equal(p.imageFinishMatch,'exact',p.reference);
  a.equal(p.treemmeImageKind,'render');
  a.equal(p.treemmeImageReference,p.reference);
  a.equal(p.image,'/treemme/media/'+k+'.webp');
  const bytes=fs.readFileSync(path.join(dir,p.image));
  const check=require('node:crypto').createHash('sha256').update(bytes).digest('hex');
  a.equal(check,members[k][3]);
  const key=payload.viewers[p.reference].model;
  const seen=groups.get(key)||new Set();
  a.ok(!seen.has(check));
  seen.add(check); groups.set(key,seen);
  a.equal(media.projectImage(p,p).src,p.image);
 }
 a.equal(groups.size,28);
 const bronze=rows.find(p=>p.reference==='RWIT28520396');
 a.equal(cfg.priceFor(bronze).total,1499);
 a.equal(cfg.priceFor(bronze).body.reference,'RWIT2851ZZ98');
});

test('5mm : rendus directs 28C2 en bronze et or, sans changer les données d’achat',()=>{
  const bronze=model.find(p=>p.reference==='RWIT28C20303');
  const gold=model.find(p=>p.reference==='RWIT28C20403');
  for(const row of [bronze,gold]){
    a.equal(row.internalReference,'RWIT22A2ZZ01');
    a.equal(row.price+row.internalPrice,896);
  }
  const b=payload.variants[bronze.reference], g=payload.variants[gold.reference];
  a.equal(b.kind,'render'); a.equal(g.kind,'render');
  a.match(b.image,/rwit28c20303\.webp$/); a.match(g.image,/rwit28c20403\.webp$/);
  a.notEqual(b.image,g.image);
});

test('5mm : rendu officiel du thermostat 7286 et conservation de son corps',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const refs=['RWIT72860385','RWIT72860485'];
 const images=refs.map(ref=>{
  const row=rows.find(p=>p.reference===ref);
  a.equal(row.imageFinishMatch,'exact');a.equal(row.treemmeImageKind,'render');
  a.equal(cfg.priceFor(row).total,551);
  a.equal(cfg.priceFor(row).body.reference,'RWIT7286ZZ70');
  a.equal(media.projectImage(row,row).src,row.image);
  a.match(row.image,new RegExp(ref.toLowerCase()+'\\.webp$'));
  return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...images);
});

test('3.6 : deux finitions officielles du 3DA5, corps et prix préservés',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const refs=['RWIT3DA50341','RWIT3DA50441'];
 const images=refs.map(ref=>{
  const row=rows.find(p=>p.reference===ref);
  a.equal(row.imageFinishMatch,'exact');a.equal(row.treemmeImageKind,'render');
  a.equal(cfg.priceFor(row).total,1085);
  a.equal(cfg.priceFor(row).body.reference,'RWIT51A5ZZ01');
  a.equal(media.projectImage(row,row).src,row.image);
  a.match(row.image,new RegExp(ref.toLowerCase()+'\\.webp$'));
  return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...images);
});

test('3.6 : deuxième lot, finitions 3DA3 et corps conservés au projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const images=['RWIT3DA30341','RWIT3DA30441'].map(ref=>{
   const row=rows.find(p=>p.reference===ref);
   a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
   a.equal(cfg.priceFor(row).total,912); a.equal(cfg.priceFor(row).body.reference,'RWIT22A2ZZ01');
   a.equal(media.projectImage(row,row).src,row.image);
   a.equal(row.image,'/treemme/media/'+ref.toLowerCase()+'.webp');
   return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...images);
});

test('Hedó : deux finitions du 09A2 conservent le visuel, le corps et le total',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const images=['RWIT09A2SZ01','RWIT09A2DD01'].map(ref=>{
   const row=rows.find(p=>p.reference===ref);
   a.equal(row.collection,'Hedó');
   a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
   a.equal(cfg.priceFor(row).total,919.5); a.equal(cfg.priceFor(row).body.reference,'RWIT22A2ZZ01');
   a.equal(media.projectImage(row,row).src,row.image);
   a.equal(row.image,'/treemme/media/'+ref.toLowerCase()+'.webp');
   return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...images);
});

test('Appia : deux finitions du 3C52 conservent le visuel, le corps et le total',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const images=['RWIT3C52SZ50','RWIT3C52DD50'].map(ref=>{
   const row=rows.find(p=>p.reference===ref);
   a.equal(row.collection,'Appia');
   a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
   a.equal(cfg.priceFor(row).total,1277.4); a.equal(cfg.priceFor(row).body.reference,'RWIT3A60ZZ02');
   a.equal(media.projectImage(row,row).src,row.image);
   a.equal(row.image,'/treemme/media/'+ref.toLowerCase()+'.webp');
   return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...images);
});

test('Appia : les finitions du 364 sont distinctes et transmises au projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const images=['ITRTBR364SZ','ITRTBR364DD'].map(ref=>{
   const row=rows.find(p=>p.reference===ref);
   a.equal(row.collection,'Appia');
   a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
   a.equal(cfg.priceFor(row).total,3094.35); a.equal(cfg.priceFor(row).body,null);
   a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
   return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...images);
});

test('X-Change : deux finitions officielles du 7252, corps et prix préservés',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const images=['RWIT7252SZ50','RWIT7252DZ50'].map(ref=>{
   const row=rows.find(p=>p.reference===ref);
   a.equal(row.collection,'X-Change');
   a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
   a.equal(cfg.priceFor(row).total,653.7); a.equal(cfg.priceFor(row).body.reference,'RWIT3A60ZZ02');
   a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
   return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...images);
});

test('Watt et X-Change : les nouveaux rendus exacts suivent la finition jusqu’au projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 for(const [refs,collection,body,total] of [
   [['RWIT2B86SZ01','RWIT2B86DD01'],'Watt','RWIT2B86ZZ30',1828.05],
   [['RWIT72D6SZ01','RWIT72D6DZ01'],'X-Change','RWIT7AD5ZZ01',499.25],
 ]){
   const images=refs.map(ref=>{
     const row=rows.find(p=>p.reference===ref);
     a.equal(row.collection,collection);
     a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
     a.equal(cfg.priceFor(row).total,total); a.equal(cfg.priceFor(row).body.reference,body);
     a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
     return fs.readFileSync(path.join(dir,row.image));
   });
   a.notDeepEqual(...images);
 }
});

test('TAG# Tonda : deux finitions officielles du 2Z01 suivent l’article au projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const images=['IT2Z01SZZZZZ','IT2Z01DDZZZZ'].map(ref=>{
   const row=rows.find(p=>p.reference===ref);
   a.equal(row.collection,'TAG# Tonda');
   a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
   a.equal(cfg.priceFor(row).total,292.95); a.equal(cfg.priceFor(row).body,null);
   a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
   return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...images);
});

test('Le chargeur reconstitue les parties 99 et 100, et rejette un indice hors borne',()=>{
 const os=require('node:os'), cp=require('node:child_process'),crypto=require('node:crypto');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'treemme-pack-'));
 try{
   const packs=path.join(root,'treemme-photo-packs'), scripts=path.join(root,'scripts');
   fs.mkdirSync(packs);fs.mkdirSync(scripts);
   const script=path.join(scripts,'unpack-treemme-photos.cjs');
   fs.copyFileSync(path.join(__dirname,'../scripts/unpack-treemme-photos.cjs'),script);
   const b=fs.readFileSync(path.join(dir,'treemme/media/it3z01szzzzz.webp'));
   const sha=crypto.createHash('sha256').update(b).digest('hex');
   for(const i of [99,100])fs.writeFileSync(path.join(packs,'part-'+i+'.bin'),b);
   const m=path.join(packs,'members.json');
   fs.writeFileSync(m,JSON.stringify({part99:[99,0,b.length,sha],part100:[100,0,b.length,sha]}));
   cp.execFileSync(process.execPath,[script]);
   for(const i of [99,100])a.deepEqual(fs.readFileSync(path.join(root,'public/treemme/media/part'+i+'.webp')),b);
   fs.writeFileSync(m,JSON.stringify({invalid:[1000,0,b.length,sha]}));
   const failure=cp.spawnSync(process.execPath,[script],{encoding:'utf8'});
   a.notEqual(failure.status,0);a.match(failure.stderr,/Invalid Treemme photo member/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test('TAG# Tonda et Filo gardent le rendu exact, le total et l’article dans le projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 for(const [refs,collection,total] of [
   [['IT2Z17SZZZZZ','IT2Z17DDZZZZ'],'TAG# Tonda',936.6],
   [['IT3Z01SZZZZZ','IT3Z01DDZZZZ'],'TAG# Filo',154.35],
 ]){
   const images=refs.map(ref=>{
     const row=rows.find(p=>p.reference===ref);
     a.equal(row.collection,collection);
     a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
     a.equal(cfg.priceFor(row).total,total); a.equal(cfg.priceFor(row).body,null);
     a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
     return fs.readFileSync(path.join(dir,row.image));
   });
   a.notDeepEqual(...images);
 }
});

test('TAG# Quadra conserve la bonne finition et 255,15 € HT dans le projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 const pics=['IT1Z01SZZZZZ','IT1Z01DDZZZZ'].map(ref=>{
   const row=rows.find(p=>p.reference===ref);
   a.equal(row.collection,'TAG# Quadra'); a.equal(row.imageFinishMatch,'exact'); a.equal(row.treemmeImageKind,'render');
   a.equal(cfg.priceFor(row).total,255.15); a.equal(cfg.priceFor(row).body,null);
   a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
   return fs.readFileSync(path.join(dir,row.image));
 });
 a.notDeepEqual(...pics);
});

test('W-Smart transmet le rendu exact, le total et le corps compatible au projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 for(const [refs,total,body] of [
   [['RWIT5C86SZ01','RWIT5C86DD01'],1495.2,'RWIT5C86ZZ30'],
   [['RWIT2705SZ74','RWIT2705DD74'],283.5,null],
 ]){
   const images=refs.map(ref=>{
     const row=rows.find(p=>p.reference===ref);
     a.equal(row.collection,'W-Smart');a.equal(row.imageFinishMatch,'exact');a.equal(row.treemmeImageKind,'render');
     a.equal(cfg.priceFor(row).total,total);a.equal(cfg.priceFor(row).body?.reference??null,body);
     a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
     return fs.readFileSync(path.join(dir,row.image));
   });
   a.notDeepEqual(...images);
 }
});

test('Band conserve les finitions exactes et le prix catalogue dans le projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 for(const [refs,total] of [
   [['IT5Z0101ZZZZ','IT5Z0103ZZZZ'],276],
   [['IT5Z0401ZZZZ','IT5Z0403ZZZZ'],252],
 ]) {
   const images=refs.map(ref=>{
     const row=rows.find(p=>p.reference===ref);
     a.equal(row.collection,'Band');a.equal(row.imageFinishMatch,'exact');a.equal(row.treemmeImageKind,'render');
     a.equal(cfg.priceFor(row).total,total);a.equal(cfg.priceFor(row).body,null);
     a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
     return fs.readFileSync(path.join(dir,row.image));
   });
   a.notDeepEqual(...images);
 }
});

test('W-Touch conserve le rendu exact, le total et le corps compatible dans le projet',()=>{
 const rows=structuredClone(model);
 media.hydrate(rows,payload);
 for(const [refs,total,body] of [
   [['RWIT1B86SZ01','RWIT1B86DD01'],1860.6,'RWIT1B86ZZ30'],
   [['RWIT1B98SZ01','RWIT1B98DD01'],2914.8,'RWIT1B98ZZ30'],
 ]) {
   const images=refs.map(ref=>{
     const row=rows.find(p=>p.reference===ref);
     a.equal(row.collection,'W-Touch');a.equal(row.imageFinishMatch,'exact');a.equal(row.treemmeImageKind,'render');
     a.equal(cfg.priceFor(row).total,total);a.equal(cfg.priceFor(row).body?.reference,body);
     a.equal(media.projectImage(row,row).src,'/treemme/media/'+ref.toLowerCase()+'.webp');
     return fs.readFileSync(path.join(dir,row.image));
   });
   a.notDeepEqual(...images);
 }
});

'use strict';
// Référentiel d'audit uniquement ; ne modifie ni application, ni tarif.
// node build-reference-ledger.cjs <checkout> <inventaire.json> <répertoire sortie>
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const assert=require('node:assert/strict');
const [repo,inventory,out,galassiaCsv=path.join(__dirname,"galassia-pages-code.csv")]=process.argv.slice(2);
const pub=path.resolve(repo,'public');
const read=f=>{const b=fs.readFileSync(path.join(pub,f));return JSON.parse((b[0]===31&&b[1]===139?z.gunzipSync(b):b).toString());};
const expected=JSON.parse(fs.readFileSync(inventory,'utf8'));
const all=[];
function addRows(rows,source){if(!Array.isArray(rows))throw Error('Source non interprétable: '+source);for(const r of rows)if(expected[r.manufacturer])all.push({r,source});}
const manifest=read('catalog_manifest.json');
for(const c of manifest.chunks){const v=read(c.file);addRows(Array.isArray(v)?v:v.products||v.items,c.file);}
require(path.join(pub,'naxani-2026-catalog.js'));addRows(globalThis.HydroNaxani2026.rows,'naxani-2026-catalog.js');
const vm=require('node:vm');const rad={window:{}};
for(const name of ['radaway-official-catalog.js','radaway-extended-catalog.js']){
  const code=fs.readFileSync(path.join(pub,name),'utf8');vm.runInNewContext(code,rad,{filename:name,timeout:5000});
}
addRows(rad.window.HydroRadawayCatalog.rows,'catalogues Radaway initial + étendu (sélections, pas SKU tarif)');
for(const brand of ['bette','carrodrain','hidrobox']){
  const asset='brand-data/'+brand+'-catalog-01.b64';
  addRows(JSON.parse(z.gunzipSync(Buffer.from(fs.readFileSync(path.join(pub,asset),'utf8'),'base64')).toString()),asset+' (catalogue général, pas toutes les variantes)');
}
const gal=require(path.join(pub,'galassia-accessories.js'));
addRows(gal.makeRows(read('galassia/sanitary-accessory-prices.json'),all.map(x=>x.r).filter(p=>p.manufacturer==='Galassia'),read('galassia/official-tree.json'),read('galassia/pricelist-core-next-colors.json')),'compléments au tarif Galassia');
const norm=s=>String(s??'').replace(/[^a-z0-9]/gi,'').toUpperCase();
const buildSet=(x)=>new Set(x.map(norm));
const ai=buildSet(read('alpi_official_products.json').products.map(p=>p.reference));
const ad=buildSet(Object.keys(read('alpi-2026-drawings.json').references));
const ni=read('nicolazzi_pdf_index.json').models;
const assetsN=read('nicolazzi_pdf_assets.json.gz').models;
function nicolazziCatalogue(r){
 const x=ni[r.base],y=assetsN[r.base];
 return x&&y&&Number.isInteger(x.page)&&x.page>=1&&x.page<=434&&x.page===y.page&&
  x.collection===r.collection&&typeof y.image==='string'&&y.image.startsWith('UklGR')?x:null;
}
const dbPhoto=require(path.join(pub,'dornbracht-prepared-photos.js'));
const dbDocs=require(path.join(pub,'dornbracht-technical-documents.js'));
const ritCatalogueFinish=new Set(['PR50AA201ICX','PR50AA201INOX','PR50AA201IBX']);
const ritPlanBase=new Set(['PR50AA211','PR50AA212']);
const sourceDir=path.join(path.dirname(path.resolve(inventory)),'fabricant-pages');
const take=(f)=>JSON.parse(fs.readFileSync(path.join(sourceDir,f),'utf8'));
const zMap=take('zucchetti-product-codes.json').items;
const zTech=take('zucchetti-opened-specs.json');
const zukDocs=new Set(['R96301',...Object.keys(zTech.bodySheets)]);
const ritPages=take('ritmonio-product-codes.json');
const ritCandidates=Object.fromEntries(Object.entries(ritPages).map(([k,v])=>[k,new Set(Object.keys(v.items).filter(x=>x.includes('+')).map(x=>x.split('+')[0]))]));


const cd=buildSet(Object.keys(read('catalano-drawings-index.json').references));
const cs=read('catalano-sheets-index.json').references;
const cse=buildSet(Object.keys(cs).filter(k=>norm(k)===norm(cs[k].reference)));
const csa=buildSet(Object.keys(cs));
const cp=read('coalbrook-official-assets-2026.json');
const cpi=buildSet(Object.keys(cp.images));const cpd=buildSet(Object.keys(cp.documents));
const lf=read('lefroy-tap-official-index.json').models;
const lfv=buildSet(Object.values(lf).flatMap(p=>p.variants||[]).map(v=>v.reference));
const lfm=buildSet(Object.keys(lf));
const gi=read('gessi-verified-product-media.json');
const giv=buildSet(Object.values(gi.collections).flatMap(c=>c.products.flatMap(p=>p.finishes.map(f=>p.code+f.code))));
const tr=read('treemme-product-media.json.gz'), trp=buildSet(Object.keys(tr.variants).filter(k=>tr.variants[k].verifiedBytes===true)), trv=buildSet(Object.keys(tr.viewers));
const grades={...read('florim-slip-grades.json'),...read('marazzi-slip-grades.json'),...read('fioranese-slip-grades.json')};
const packages=read('florim-packaging-index.json');
const amphora=require(path.join(pub,'amphora-technical-index.js'));
const sd=require(path.join(pub,'sbordoni-documents.js'));
const ones=new Set(['4100886','4100887','4100889','4100890','4100891','4100892','4100893','4100894']);
const brickWalls=new Set(['GB731TR','GB732TR','GB733TR','GB734TR','GB736TR','GB737TR']);
const galassiaPages=new Map(fs.readFileSync(galassiaCsv,"utf8").trim().split(/\r?\n/).slice(1).map(line=>{
 const [code,collection,level,links]=line.split(";");
 assert.equal(level,"page_code_et_collection");
 const urls=links.split(/\s*\|\s*/).map(raw=>new URL(raw));
 assert(urls.every(u=>u.protocol==="https:"&&u.hostname==="www.ceramicagalassia.it"&&u.pathname.startsWith("/catalogo/")));
 return [JSON.stringify([code,collection]),urls.map(u=>u.href)];
}));
assert.equal(galassiaPages.size,141);
const galassiaConsumed=new Set();
const brands=Object.fromEntries(Object.keys(expected).map(k=>[k,{expected:expected[k].rows,observed:0,distinct:0,duplicateRows:0,withoutRef:0,photoFieldEmpty:0,documentFieldEmpty:0,atLeastOneEvidence:0,knownR:0,evidenceKinds:{}}]));
const keys=new Set();const exportRows=[];
const present=(...vals)=>vals.some(v=>typeof v==='string'&&v.trim()||Array.isArray(v)&&v.some(x=>x));
for(const {r,source} of all){
 const b=brands[r.manufacturer];const ref=String(r.reference??'').trim();const k=norm(ref);const id=r.manufacturer+'|'+ref;const e=[];
 const push=(cond,val)=>{if(cond)e.push(val);};
 b.observed++;if(!ref)b.withoutRef++;else if(keys.has(id))b.duplicateRows++;else{keys.add(id);b.distinct++;}
 const photo=present(r.image,r.images);const doc=present(r.drawingUrl,r.technicalSheetUrl,r.installationGuideUrl);
 if(!photo)b.photoFieldEmpty++;if(!doc)b.documentFieldEmpty++;
 let grade=grades[id]||null;let application=null;if(grade){e.push('classe-R-index-exact');}
 switch(r.manufacturer){
  case 'Alpi': push(ai.has(k),'fiche-index-fabricant-code');push(ad.has(k),'dessin-tarif-fr-code');break;
  case 'Nicolazzi':{const model=nicolazziCatalogue(r);push(model,'visuel-tarif-2024-modele-pas-finition');push(model?.externalHandleSelection,'poignee-a-choisir-separement');break;}
  case 'Dornbracht':{const photo=dbPhoto.get(ref);const d=dbDocs.get(r);
   push(photo,'photo-index-fr-code');
   push(photo?.image?.startsWith('/dornbracht-verified/')&&fs.existsSync(path.join(pub,photo.image.slice(1))),'photo-locale-reference');
   push(d?.technicalSheet,'fiche-index-fr-code');push(d?.installationGuide,'notice-index-fr-code');push(d?.drawing,'plan-index-fr-code');break;}
  case 'Ritmonio':{
   push(ritCatalogueFinish.has(ref),'variante-code-catalogue-fabricant');push(ritPlanBase.has(r.base),'plan-fabricant-modele');
   const c=String(r.collection||'').trim().toUpperCase(),d=ritPages[c]?.items;const asset=String(r.base||'').trim().toUpperCase();
   if(d?.[ref])push(true,'page-fabricant-code');
   else if(d?.[asset])push(true,'page-fabricant-modele');
   else if(ritCandidates[c]?.has(asset))r.auditCompositionAConfirmer=true;
   break;
  }
  case 'Zucchetti':{
   const code=ref.toUpperCase(),base=String(r.base||'').trim().toUpperCase();
   if(Object.hasOwn(zMap,code))push(true,'sitemap-fabricant-code');
   else push(Object.hasOwn(zMap,base),'sitemap-fabricant-modele');
   push(zukDocs.has(code),'fiche-fabricant-pdf-ouvert-code');
   const pair=zTech.manufacturerPairs[base];
   if(pair&&pair.bodies.length===1&&pair.bodies[0]===r.internalReference)push(true,'corps-reference-confirmee-sur-fiche-exterieure');
   if(pair&&pair.bodies.length>1){r.auditCompositionAConfirmer=true;push(true,'choix-corps-2-ou-3-voies-documente');}
   // A valid document for the proposed body does not prove that it fits every trim.
   if(zTech.bodySheets[r.internalReference]&&(!pair||pair.bodies.length!==1))push(true,'fiche-corps-propose-coherence-a-verifier');
   break;
  }
  case 'Galassia':{
   const key=JSON.stringify([ref,String(r.collection||'')]);
   if(galassiaPages.has(key)){
    assert(!galassiaConsumed.has(key), "Rattachement Galassia ambigu");
    galassiaConsumed.add(key);
    e.push('page-fabricant-reference-et-collection');
   }
   break;
  }
  case 'Catalano':push(cd.has(k),'dessin-catalogue-code');push(cse.has(k),'fiche-index-code');push(!cse.has(k)&&csa.has(k),'fiche-index-alias');break;
  case 'Coalbrook':push(cpi.has(k),'visuel-index-code');push(cpd.has(k),'document-index-code');break;
  case 'Lefroy Brooks':push(lfv.has(k),'variante-fabricant-code');push(lfm.has(k),'page-modele-code');break;
  case 'Gessi':push(giv.has(k),'visuel-index-finition-code');break;
  case 'Treemme':push(trp.has(k),'photo-index-octets-verifies');push(trv.has(k),'visionneuse-index-code');break;
  case 'Florim':case 'CEDIT':push(Object.hasOwn(packages,id),'conditionnement-index-code');break;
  case 'Amphora':{const d=amphora[r.base];push(d?.drawing,'dessin-modele');push(d?.guide,'notice-modele');break;}
  case 'Sbordoni':push(sd.forProduct(r)?.length,'document-regles-et-alias');break;
  case '41zero42':if(ones.has(ref)){grade='R10';application=['4100886','4100887'].includes(ref)?'trafic-eleve':'interieur-trafic-leger';e.push('fiche-fabricant-one-code');}break;
  case 'Fioranese':if(brickWalls.has(ref)){application='mural-uniquement';e.push('catalogue-fabricant-2025-code');}break;
 }
 if(grade)b.knownR++;if(e.length)b.atLeastOneEvidence++;for(const x of e)b.evidenceKinds[x]=(b.evidenceKinds[x]||0)+1;
 // Aucun prix, condition commerciale, contact, ou lien de projet n’est exporté.
 exportRows.push({marque:r.manufacturer,reference:ref,collection:String(r.collection||''),categorie:String(r.category||''),origine:source,champPhoto:photo,champTechnique:doc,photoPortee:String(r.imageFinishMatch||''),classeR:grade,usageConfirme:application,preuves:e,compositionAConfirmer:r.auditCompositionAConfirmer===true,typeIdentifiant:r.internalSelectionOnly?'selection-interne':'code-catalogue'});
}
assert.equal(galassiaConsumed.size,galassiaPages.size);
const sum=(k)=>Object.values(brands).reduce((a,v)=>a+v[k],0);
const global={marques:Object.keys(brands).length,attendues:sum('expected'),lignes:sum('observed'),codesDistincts:sum('distinct'),auMoinsUnePreuveIndexee:sum('atLeastOneEvidence')};
assert.equal(global.attendues,142245);
const diffs=Object.entries(brands).filter(([k,b])=>b.expected!==b.observed).map(([k,b])=>[k,b.expected,b.observed]);
assert.equal(diffs.reduce((n,[k,a,b])=>n+a-b,0),global.attendues-global.lignes);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'preuves-articles.ndjson.gz'),z.gzipSync(exportRows.map(r=>JSON.stringify(r)).join('\n')+'\n',{level:9}));
fs.writeFileSync(path.join(out,'couverture-articles.json'),JSON.stringify({global,diffs,brands},null,2)+'\n');
console.log(JSON.stringify({global,diffs},null,2));

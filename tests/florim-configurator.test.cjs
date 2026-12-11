'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),zlib=require('node:zlib');
const {quote}=require('../public/florim-configurator');
const {loadPrices,terms}=require('../florim-price-server');
const florim=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/catalog_florim.json.gz')))),cedit=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/catalog_cedit.json.gz'))));
const by=(ref,items=florim)=>items.find(x=>x.reference===ref);
test('Read both 2027 catalogues without exposing rates or prices',()=>{
 const rows=[...florim,...cedit];assert.equal(florim.length,5889);assert.equal(cedit.length,521);
 assert.equal(new Set(rows.map(r=>r.manufacturer+'|'+r.reference)).size,6410);
 assert.ok(rows.every(r=>!('price'in r)&&!('purchaseDiscount'in r)&&!('purchasePrice'in r)));
 const meta=require('../public/florim-collections.json');
 assert.ok(rows.every(r=>meta.collections.some(c=>c.key===r.manufacturer+'|'+r.florimCollectionKey)));
 assert.ok(meta.collections.some(c=>c.key==='CEDIT|araldica'&&c.image));
 assert.ok(Object.keys(meta.effects).length>=6);
});
test('Use verified package areas, enforce explicit minimum and retain price unit',()=>{
 const plain=by('786016'),onda=by('787148'),araldica=by('763506',cedit);
 assert.equal(plain.florimPackArea,.503);assert.equal(plain.florimPcsPerPack,38);
 assert.equal(onda.florimPackArea,.45);assert.equal(onda.florimPcsPerPack,34);
 assert.deepEqual(quote(plain,1,10000),{requested:1,quantity:1.006,packs:2,total:100.6});
 assert.deepEqual(quote(onda,1,10000),{requested:1,quantity:1.35,packs:3,total:135});
 assert.deepEqual(quote(araldica,3,20000),{requested:3,quantity:5.76,packs:2,total:1152});
 assert.equal(quote({pricingUnit:'sqm'},1,10000),null);
 assert.equal(quote({pricingUnit:'piece',florimMin:5},4,10000),null);
 assert.equal(quote({pricingUnit:'piece'},1.5,10000),null);
 assert.equal(quote({pricingUnit:'lm'},1.5,10000).total,150);
});
test('Reject partial or malformed private data and use exact collection exceptions',()=>{
 const p={'Florim|786016':1500,'CEDIT|763506':2500};
 const b=zlib.gzipSync(JSON.stringify(p)).toString('base64');
 assert.deepEqual(loadPrices(b,Object.keys(p)),p);
 assert.equal(loadPrices(b,['Florim|786016']),null);
 assert.equal(terms('99,101'),null);
 const t=terms('40,43');
 assert.equal(t.base,40);assert.equal(t.extra,43);
 assert.deepEqual(t.collections,['AUTHENTIC LUXE','SENSI TERRE BY THUN','REVES DE REX','ICONIC LIFE','FORMATECH','RINASCENZA']);
});

test('Link distinct I Filati faces, keep samples and related colour separate from exact product photographs',()=>{
 const a=by('767125'),b=by('769133');
 assert.match(a.florimMediaEvidence,/face A$/);assert.match(b.florimMediaEvidence,/face B$/);
 assert.match(a.image,/_A\.jpg/i);assert.match(b.image,/_B\.jpg/i);assert.notEqual(a.image,b.image);
 const etna=by('786055');
 assert.equal(etna.image,undefined);
 const swatches=require('../public/florim-swatches.json');
 assert.match(swatches[etna.florimSwatch].src,/^data:image\/webp;base64,/);
 assert.equal(swatches[etna.florimSwatch].page,28);
 const arow=by('792663');
 assert.equal(arow.image,undefined);assert.ok(arow.florimSwatch||arow.florimRelatedImage);
});
test('Combine exact manufacturer antislip labels with finish, format and thickness',()=>{
 const {verifiedGrade,thickness,matches}=require('../public/florim-configurator');
 const grades=require('../public/florim-slip-grades.json');
 const cast=by('785379'), matte=by('785358'), foglio=by('785652',cedit), glossy=by('786016');
 assert.equal(verifiedGrade(cast,grades),'R11');
 assert.equal(verifiedGrade(matte,grades),'R10');
 assert.equal(verifiedGrade(foglio,grades),'R11');
 assert.equal(verifiedGrade(glossy,grades),'');
 assert.equal(thickness(glossy),'8,5 mm');
 assert.equal(thickness({florimThickness:'#'}),'');
 assert.ok(matches(cast,{slip:'R11',finish:'GRIP',thick:'9 mm',format:'60X120',modelSearch:'785379'},grades));
 assert.ok(!matches(cast,{slip:'R10',finish:'GRIP'},grades));
 assert.ok(!matches(cast,{slip:'R11',thick:'20 mm'},grades));
 assert.ok(!matches(glossy,{slip:'R10'},grades));
 assert.ok(matches(glossy,{slip:'Non renseignée'},grades));
 assert.ok(Object.entries(grades).every(([k,v])=>/^(Florim|CEDIT)\|\d{6}$/.test(k)&&/^R(?:9|10|11|12|13)$/.test(v)));
});
test('The myFlorim 6 mm preparation minimum is not a stock or delivery claim',()=>{
 const {preparation,orderedArea}=require('../public/florim-configurator');
 assert.match(preparation(by('751186')),/15 jours ouvrés.*après confirmation/);
 assert.equal(preparation(by('751187')),'');
 assert.equal(preparation({...by('751187'),format:'120 × 60 cm'}),'');
 assert.equal(preparation(by('785379')),'');
 assert.equal(preparation({...by('751186'),manufacturer:'Autre'}),'');
 assert.match(preparation(by('763506',cedit)),/15 jours ouvrés/);
 assert.equal(orderedArea(by('751186'),quote(by('751186'),2,1)),'2,88 m²');
});

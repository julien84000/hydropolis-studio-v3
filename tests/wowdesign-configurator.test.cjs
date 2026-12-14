'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const zlib=require('node:zlib');
const allRows=require('../public/catalog_wowdesign.json');
const rows=allRows.filter(p=>p.pricingStatus==='manufacturer-authenticated');
const meta=require('../public/wowdesign-collections.json');
const grades=require('../public/wowdesign-slip-grades.json');
const {quote,matches,facetFormat,surfaceTarget,image}=require('../public/florim-configurator');
const {install}=require('../wowdesign-price-server');
const row=ref=>rows.find(p=>p.reference===ref);

test('all June 2026 workbook item codes, unit splits and positive SKU-specific packaging',()=>{
 assert.equal(rows.length,1212);
 assert.equal(rows.filter(p=>p.pricingUnit==='sqm').length,947);
 assert.equal(rows.filter(p=>p.pricingUnit==='piece').length,265);
 assert.equal(new Set(rows.map(p=>p.reference)).size,1212);
 assert.ok(meta.collections.length>=58);
 assert.ok(rows.every(p=>p.pcsPerBox>0&&p.kgPerBox>0&&!('price' in p)&&!('purchasePrice' in p)&&!('purchaseDiscount' in p)&&!('picking' in p)));
 assert.ok(rows.every(p=>meta.collections.some(c=>c.key==='WOW Design|'+p.collection)));
 assert.ok(meta.collections.find(c=>c.label==='Nouvelle').image);
 assert.match(row('139379').image,/139379-/);
 assert.ok(row('139388').images.every(u=>u.includes('139388-'))); // Reject another SKU's photo.
 assert.equal(image('https://www.wowdesigneu.com/assets/not-a-photo.html'),'');
 assert.equal(image('https://www.wowdesigneu.com.bad.test/wp-content/uploads/foo.jpg'),'');
 assert.ok(Object.keys(grades).every(k=>allRows.some(p=>'WOW Design|'+p.reference===k)));
});

test('sell exact whole cartons at m² pricing and accessories at piece pricing',()=>{
 const dijon=row('139379'), edge=row('140072'), wave=row('139391');
 assert.equal(dijon.sqmPerBox,.461);
 assert.equal(wave.sqmPerBox,.302);
 assert.equal(edge.pricingUnit,'piece');
 assert.equal(facetFormat(dijon),'3 × 16 cm');
 assert.deepEqual(quote(dijon,27,6551),{requested:27,quantity:27.199,packs:59,total:1781.81});
 assert.equal(quote(dijon,.922,6551).packs,2);
 assert.equal(quote(dijon,.9221,6551).packs,3);
 assert.equal(quote(dijon,surfaceTarget(27,true),6551).quantity,29.965);
 assert.deepEqual(quote(edge,3,459),{requested:3,quantity:3,packs:0,total:13.77});
 assert.equal(quote(edge,1.5,459),null);
 assert.ok(matches(dijon,{format:'3 × 16 cm',finish:'Brillant',modelSearch:'139379'},grades));
 assert.ok(!matches(dijon,{format:'3 × 16 cm',finish:'Brillant',slip:'R11'},grades));
 assert.ok(!matches(dijon,{thick:'8 mm'},grades));
});

test('authenticated price route accepts only complete prices and never stores purchase conditions',()=>{
 const guard=()=>{};
 for(const valid of [false,true]){
  const prices=Object.fromEntries(rows.slice(valid?0:1).map(p=>['WOW Design|'+p.reference,1200]));
  const env={WOWDESIGN_PUBLIC_2026_06_GZ_B64:zlib.gzipSync(JSON.stringify(prices)).toString('base64')};
  install({get:(url,headers,auth,handler)=>{
   assert.equal(url,'/api/catalogue-prices/wowdesign');
   assert.equal(auth,guard);
   headers(null,{set:x=>assert.match(x['Cache-Control'],/private, no-store/)},()=>{});
   let status=200;
   handler(null,{status(v){status=v;return this;},json(data){
    assert.equal(status,valid?200:503);
    if(valid){assert.equal(data.period,'2026-06');assert.deepEqual(data.prices,prices);}
   }});
  }},{requireAuth:guard,env});
 }
});

test('WOW technical tables match 100 tiles, never transfer a grade to a gloss or accessory',()=>{
 assert.equal(rows.filter(p=>Number(p.thickness)>0).length,100);
 assert.equal(rows.filter(p=>p.wowModelSpecUrl).length,100);
 assert.equal(row('139379').thickness,8.5);
 assert.equal(row('139389').thickness,10.5);
 assert.match(row('139389').wowOfficialPhotoArchive,/PIECES_NOUVELLE-1\.zip$/);
 assert.equal(row('139389').image,undefined);
 assert.equal(row('140072').thickness,undefined);
 assert.ok(rows.every(p=>!p.technicalSheetUrl||p.technicalSheetUrl!==p.wowModelSpecUrl));
 assert.equal(grades['WOW Design|133013'],'R10');
 assert.equal(grades['WOW Design|133004'],undefined);
 assert.equal(grades['WOW Design|138127'],undefined);
 assert.equal(grades['WOW Design|129049'],'R10');
 assert.equal(grades['WOW Design|129614'],undefined);
 assert.equal(grades['WOW Design|137503'],'R10');
 assert.equal(grades['WOW Design|134266'],'R11');
 assert.ok(matches(row('137503'),{thick:'10 mm',slip:'R10'},grades));
 assert.ok(!matches(row('134266'),{thick:'10 mm',slip:'R10'},grades));
 assert.equal(Object.values(grades).filter(x=>x==='R10').length,33);
 assert.equal(Object.values(grades).filter(x=>x==='R11').length,67);
 for(const label of ['Nouvelle','Bits','Rebels','Trencadis','Sukabumi | Wellness','Faces','Mestizaje','Stripes','Twister','Casbah']){
  const c=meta.collections.find(p=>p.label===label);
  assert.ok(c.documents.some(d=>d.label.startsWith('Caractéristiques des modèles')&&/#page=\d+$/.test(d.url)));
 }
});

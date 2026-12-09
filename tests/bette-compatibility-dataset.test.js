'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const assert=require('node:assert/strict'),{test}=require('node:test');
const dir=path.join(__dirname,'../public/brand-data');
const chunks=fs.readdirSync(dir).filter(file=>file.startsWith('bette-config-')).sort();
const cfg=JSON.parse(zlib.gunzipSync(Buffer.from(chunks.map(file=>fs.readFileSync(path.join(dir,file),'utf8').trim()).join(''),'base64')));
const data=JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(dir,'bette-compatible-accessories-01.b64'),'utf8').trim(),'base64')));
const model=(g,ref)=>data.groups[g][ref];
test('Every Bette catalogue group/article has a compatibility entry with exact listed dimensions',()=>{
 assert.deepEqual(data.coverage.uncoveredArticles,[]);
 for(const g of cfg.groups){
  const articles=[...new Set(g.variants.map(x=>x.reference.slice(0,4)))];
  for(const a of articles){
   const item=model(g.id,a);
   assert.ok(item,g.id+'/'+a);
   assert.ok(g.variants.some(v=>v.reference.slice(0,4)===a &&
      JSON.stringify([v.lengthMm,v.widthMm].sort((a,b)=>a-b))===JSON.stringify(item.dimensionsMm)),g.id+'/'+a);
   for(const [category,refs] of Object.entries(item.categories)){
    assert.equal(new Set(refs).size,refs.length);
    assert.ok(['tariff-model-table','official-configurator'].includes(item.categoryScopes[category]));
    assert.ok(refs.every(x=>Number.isFinite(data.items[x]?.price)&&data.items[x].price>0),g.id+'/'+a+'/'+category);
   }
  }
 }
});
test('Bath drain lengths follow the exact online dimension, no bleed to Silhouette variants',()=>{
 const chrome=(g,a)=>model(g,a).categories.spillover.filter(x=>/^B60/.test(x)).sort();
 assert.deepEqual(chrome('bettefree','6829'),['B602-000','B602-901','B606-000','B606-901']);
 assert.deepEqual(chrome('bettefree','6832'),['B603-000','B603-901','B606-000','B606-901','B607-000','B607-901']);
 assert.deepEqual(chrome('bettestarlet','1830'),['B603-000','B603-901','B607-000','B607-901']);
 assert.ok(model('bettestarlet-oval-silhouette','2680').categories.spillover.includes('B642-440'));
 assert.ok(!model('bettestarlet-oval-silhouette','2680').categories.spillover.includes('B640-440'));
 assert.equal(data.items['B640-440'].colorCode,'440');
 assert.equal(data.items['B640-008'].colorCode,'008');
 assert.equal(data.items['B080-901'].bathSuffix,'2GR');
});
test('Exact shower surface variants and basin finishes are not interchangeable',()=>{
 const ultra=model('betteultra','5930');
 assert.equal(ultra.surfaceOptions.AS,102);
 assert.equal(ultra.surfaceOptions.AE,0);
 assert.ok(ultra.categories.spillover.includes('B568-000AX'));
 assert.ok(ultra.categories.spillover.includes('B568-008AY'));
 assert.equal(data.items['B568-000AX'].surfaceCode,'AS');
 assert.equal(data.items['B568-008AY'].surfaceCode,'AE');
 assert.equal(data.items['B568-008AY'].colorCode,'008');
 assert.ok(model('bettefloor-caro','7191').categories.spillover.includes('B568-008'));
 assert.equal(model('bettefloor-caro','7191').tariffStatus,'base-not-confirmed');
 const alva=model('vasque-bettealva','A251');
 assert.ok(alva.categories.spillover.includes('B580-440'));
 assert.ok(!alva.categories.spillover.includes('B568-000AX'));
});

test('All 51 bath groups and all 202 size entries match the manufacturer evidence exactly',()=>{
 const source=JSON.parse(fs.readFileSync(path.join(__dirname,'../scripts/data/bette-fr-extra-drains.json'),'utf8'));
 const allBaths=cfg.groups.filter(g=>g.category==='Bain');
 assert.equal(allBaths.length,52);
 const baths=allBaths.filter(g=>Object.values(data.groups[g.id]).some(row=>row.officialBathDrainId));
 assert.equal(baths.length,51);
 assert.equal(Object.keys(source.entries).length,207);
 let seen=0;
 for(const g of baths)for(const [article,row] of Object.entries(data.groups[g.id])){
  assert.ok(row.officialBathDrainId,g.id+'/'+article);
  const proof=source.entries[row.officialBathDrainId];
  assert.ok(proof,g.id+'/'+article);
  assert.equal(proof.article,article);
  assert.deepEqual(proof.dimensions,row.dimensionsMm);
  assert.equal(row.officialBathDrainUnpriced,0);
  assert.deepEqual(row.categories.spillover.map(key=>data.items[key].reference),source.refSets[proof.refSet]);
  for(const key of row.categories.spillover){
   const item=data.items[key];
   assert.equal(item.price,source.items[item.reference].price);
   assert.match(item.colorCode,/^[0-9]{3}$/);
  }
  seen++;
 }
 assert.equal(seen,202);
});

const fs=require('node:fs'),assert=require('node:assert/strict'),test=require('node:test');
const bath=require('../public/catalog-guided-bath.js'),tap=require('../public/catalog-guided.js'),tile=require('../public/catalog-guided-tiles.js');
const q=require('./astra-search.cjs');
const read=file=>fs.readFileSync(__dirname+'/../public/'+file);
const rows=require('../public/catalog_manifest.json').chunks.flatMap(({file})=>{
 const bytes=read(file);
 return JSON.parse(file.endsWith('.gz')?require('node:zlib').gunzipSync(bytes):bytes);
});
const match=(i,r)=>bath.matches(r,bath.parse(q[i]).filters);
for(const [i,yes,no] of [
 [7,'RECOR-CROSBY-137-X-76-WHITE','RECOR-CARLTON-178-X-80-RAW-NH'],
 [8,'0118501001','0119551001'],[9,'83304979-33','83304979-00']
])test(q[i],()=>{
 const f=bath.parse(q[i]).filters, hits=rows.filter(r=>bath.matches(r,f));
 assert.ok(hits.some(r=>r.reference===yes));
 assert.ok(rows.some(r=>r.reference===no)&&!hits.some(r=>r.reference===no));
 const r=hits.find(x=>x.reference===yes);
 for(const patch of [
 [{designation:'Baignoire à encastrer'},{category:'Accessoires'}],
 [{designation:'WC suspendu avec bidet'},{designation:'Bidet au sol'}],
 [{finish:'Noir brillant'},{designation:'Radiateur mural'}]
 ][i-7])assert.ok(!bath.matches({...r,...patch},f));
});
for(const pose of ['en îlot','pose libre','autoportante'])test(pose,()=>assert.deepEqual(bath.parse('baignoire blanche '+pose),bath.parse(q[7])));
test('Ten Ten',()=>{
 const f=tap.parse(q[3]).filters;
 const hits=rows.filter(r=>r.manufacturer==='Lefroy Brooks'&&tap.matches(r,f));
 assert.ok(hits.some(r=>r.reference==='TH1233PB'));
 assert.ok(hits.every(r=>/ten ten/i.test(r.collection)));
});
test('formats et classement sur une seule référence',()=>{
 const data={grades:{},manifests:{}};
 for(const [key,name] of Object.entries({florim:'Florim',marazzi:'Marazzi',wowdesign:'WOW Design',fioranese:'Fioranese'})){
  Object.assign(data.grades,JSON.parse(read(key+'-slip-grades.json')));
  data.manifests[name]=JSON.parse(read(key+'-collections.json'));
 }
 data.manifests.CEDIT=data.manifests.Florim;
 const hits=i=>rows.filter(r=>tile.matches(r,tile.parse(q[i]).filters,data));
 assert.equal(hits(0).length,13);
 assert.deepEqual(hits(1).map(r=>r.reference),['793695']);
 assert.equal(hits(11).length,0);
});
test('Cielo et Sanycces, variantes chargées à la demande',async t=>{
 t.mock.method(global,'fetch',async path=>new Response(read(path)));
 const {rows:items}=await require('../public/cielo-configurator.js').browseCatalogue({guidedMatch:()=>true});
 const cielo=items.map(r=>({...r,manufacturer:'Ceramica Cielo'}));
 assert.ok(cielo.some(r=>/^SHCOLAR60\b/.test(r.reference)&&match(2,r)));
 const refs=require('../public/sanycces-configurator.js').indexModels(JSON.parse(read('sanycces-catalogue.json')).models).flatMap(x=>x.refs);
 assert.ok(refs.length);
 for(const source of [cielo,refs])console.log(source.length,[2,7,8,9].map(i=>source.filter(r=>match(i,r)).length));
});
const extra=['bette','hidrobox','carrodrain'].flatMap(maker=>JSON.parse(require('node:zlib').gunzipSync(Buffer.from(read('brand-data/'+maker+'-catalog-01.b64').toString(),'base64'))));
const sandbox={window:{}};
for(const name of ['naxani-2026-catalog','naxani-2026-enhancements','naxani-wood-finishes-2026','radaway-official-catalog','radaway-extended-catalog']){
 require('node:vm').runInNewContext(read(name+'.js').toString(),sandbox);
}
sandbox.window.HydroNaxaniEnhancements.annotate(sandbox.window.HydroNaxani2026.rows);
sandbox.window.HydroNaxaniWoodFinishes.annotate(sandbox.window.HydroNaxani2026.rows);
const all=rows.concat(extra,sandbox.window.HydroNaxani2026.rows,sandbox.window.HydroRadawayCatalog.rows);
test('Naxani, meuble et matière inchangés',()=>{
 const hits=sandbox.window.HydroNaxani2026.rows.filter(r=>match(4,r));
 assert.ok(hits.some(r=>r.reference==='505304'));
 assert.ok(!hits.some(r=>r.reference==='505373'));
});
const index=require('../public/catalog-index.js').create(all);
const table=[];
for(const category of [...new Set(all.map(r=>r.category))].sort()){
 const group=all.filter(r=>r.category===category),sample=group.find(r=>r.reference);
 const counts=keys=>group.filter(r=>keys.some(k=>String(r[k]??'').trim())).length;
 const fields=['productType','installation mounting','color colour variantName','finish','material naWood','format dimensions width height'].map(k=>counts(k.split(' ')));
 table.push('| '+[category,group.length,fields.join(' / '),fields.map(n=>group.length-n).join(' / '),sample?.manufacturer+' '+sample?.reference].join(' | ')+' |');
 test('Index par catégorie et référence — '+category,()=>{
  assert.ok(sample);
  assert.ok(index.maker(sample.manufacturer).some(r=>r.category===category&&r.reference===sample.reference));
  assert.ok(index.reference(sample.reference));
 });
}
if(process.env.ASTRA_TABLE)fs.writeFileSync(process.env.ASTRA_TABLE,table.join('\n')+'\n');

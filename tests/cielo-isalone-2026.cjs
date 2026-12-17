'use strict';
const fs=require('node:fs'),z=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const c=require('../public/cielo-configurator.js');
const read=name=>JSON.parse(fs.readFileSync(require.resolve('../public/'+name)));
const old=JSON.parse(z.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const novelties=read('cielo-isalone-2026.json'), b={...old,novelties};
const options={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
function cards(){
 const api=c.joinPrices(c.visualSeed(read('cielo-evidence-seed.json'),read('cielo-cards-by-type.json'),read('cielo-model-codes-extra.json')),b,read('cielo-pdf-model-photos.json'));
 return c.browseModels(api,read('cielo-official-configurator-catalogue.json')).rows;
}
test('752 exact reference/finish pairs in nine series, no change to pricebook n°33',()=>{
 const rows=c.noveltyRows(b);
 assert.equal(rows.length,752);
 assert.equal(new Set(rows.map(r=>r.reference)).size,71);
 assert.equal(new Set(rows.map(r=>r.collection)).size,9);
 assert.deepEqual(rows.filter(r=>r.pricingStatus==='needs-review').map(r=>[r.reference,r.finishCode]),[['EMMTL','CO'],['EMMTL','CL']]);
 assert.equal(c.pricingIndex(b).get('ITCOLC|itaca')[0].publicPriceCents,c.pricingIndex(old).get('ITCOLC|itaca')[0].publicPriceCents);
 const affected=rows[0];assert.equal(c.noveltyRows({...b,rows:[...b.rows,affected]}).length,751);
 assert.equal(c.noveltyRows({...b,novelties:{...novelties,rows:[...novelties.rows,novelties.rows[0]]}}).length,751);
});
test('official cards and exact assembly: Catino 80 and Teti',()=>{
 const list=cards();
 const p=list.find(r=>r.id==='official-1157'),d=list.find(r=>r.id==='official-1156'),bath=list.find(r=>r.id==='tarif-TEBAT|teti');
 assert.match(p.officialImage,/catinorett-piano/);assert.match(d.officialImage,/catinorett-cassetto/);
 const rec=(card,choice)=>c.noveltySelection(card,b,choice,options);
 const parts=p=>[p,...p.cieloComponents].map(r=>[r.reference,r.price]);
 assert.equal(rec(p,['CALAR80','CASTR80 NM']),null);
 assert.equal(rec(p,['CALAR80','CASTR80 NM','CACR80L TL']),null);
 assert.equal(rec(d,['CALAR80','CASTR80 NM','CAPIR80L TL']),null);
 assert.deepEqual(parts(rec(p,['CALAR80','CASTR80 NM','CAPIR80L TL'])),[['CALAR80',693],['CASTR80 NM',858],['CAPIR80L TL',352]]);
 assert.deepEqual(parts(rec(d,['CALAR80SF SM','CASTR80 CM','CACR80E RN'])),[['CALAR80SF SM',924],['CASTR80 CM',884],['CACR80E RN',1276]]);
 assert.deepEqual(parts(rec(bath,['TEBAT BI','SHCOMEC'])),[['TEBAT BI',4708],['SHCOMEC',135]]);
 assert.deepEqual(parts(rec(bath,['TEBAT AN','SHCOMEC'])),[['TEBAT AN',7260],['SHCOMEC',135]]);
 const it=rec(bath,['TEBAT BI','SHCOMEC']);assert.ok(c.isVerifiedCieloComponents(it));assert.equal(it.image,'');
 assert.equal(c.quoteSelection(bath,bath.tariffs[0],options),null);
 assert.match(it.technicalSheetUrl,/TEBAT.pdf$/);
});
test('compatible catalogue lots and official colour metadata are separated',()=>{
 const list=cards();
 for(const id of [1142,1145,1154,1155,1150,1151]){
  const p=list.find(r=>r.id==='official-'+id),d=c.noveltyParts(p,b);
  assert.ok(d.parts.every(a=>a.length));assert.equal(c.quoteSelection(p,p.tariffs[0],options),null);
 }
 const p=list.find(r=>r.id==='official-1159');
 assert.equal(c.quoteSelection(p,p.tariffs.find(r=>r.reference==='SPETLN'),options).price,1782);
 const t=list.find(r=>r.id==='official-1146');
 assert.equal(c.quoteSelection(t,t.tariffs.find(r=>r.reference==='TSLS75'),options).price,846);
 assert.ok(c.noveltyParts(list.find(r=>r.id==='official-1145'),b).parts.every(a=>a.every(r=>r.pricingStatus==='public-source')));
 for(const r of list.filter(x=>x.id==='official-1148'||x.id==='official-1149'))assert.equal(r.tariffs.length,0);
});

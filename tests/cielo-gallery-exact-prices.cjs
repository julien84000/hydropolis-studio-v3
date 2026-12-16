'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const Cielo=require('../public/cielo-configurator');
const pub=path.resolve(__dirname,'../public');
const j=name=>JSON.parse(fs.readFileSync(path.join(pub,name)));
const prices=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(pub,'cielo-public-prices.json.gz'))));
const assemblyIds=[69,70];
const simpleAddedIds=[56,58,64,72,73,74,75,76,77,121,122,123,180,181,185,186,251,317,681,682,683,717,721,722,723,795];
const options={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const models=j('cielo-official-configurator-catalogue.json').collections.flatMap(([,collection,,rows])=>rows.map(([id,label])=>({id,collection,label})));
const api=Cielo.joinPrices(Cielo.visualSeed(j('cielo-evidence-seed.json'),j('cielo-cards-by-type.json'),j('cielo-model-codes-extra.json')),prices,j('cielo-pdf-model-photos.json'));
const unified=Cielo.browseModels(api,j('cielo-official-configurator-catalogue.json'));
assert.equal(unified.officialCount,752);
assert.equal(new Set(unified.rows.filter(r=>r.officialConfigId).map(r=>r.officialConfigId)).size,752);
for (const model of unified.rows.filter(r=>r.officialConfigId)){
 assert.ok(model.collectionIds.some(id=>unified.collections.some(c=>c.id===id)));
 assert.ok(model.typeIds.length);
}
const pedestal=unified.rows.find(r=>r.id==='344');
assert.equal(pedestal.label,'Lavabo ovale sur colonne Itaca');
assert.match(pedestal.url,/\/344$/);
assert.equal(pedestal.tariffs.length,0);
assert.ok(pedestal.docs.includes('https://img.ceramicacielo.it/prodotti-pdf/ITLAO-ITCOLC-ITCOLP.pdf'));
const card=id=>Cielo.officialTariffCard(models.find(m=>m.id===id),api.rows);
const expected={
 104:[['SHCOLAR60'],25],853:[['ITLAO'],25],1046:[['ITLAOTR'],25],
 855:[['ITFREEP','ITFREEPN'],26],899:[['ITFREEC','ITFREECN'],26],
 865:[['ITBS'],19],866:[['ITVSK','ITVSKN'],20],
 1041:[['ITVAK','ITVAKN'],20],1042:[['ITBI'],19],
 888:[['OTLS'],25],891:[['OTVSK','OTVSKN'],20],
 892:[['OTBS'],19],893:[['OTVAK','OTVAKN'],20],894:[['OTBI'],19]
};
assert.deepEqual(models.filter(m=>Cielo.officialTariffCard(m,api.rows)).map(m=>m.id).sort((a,b)=>a-b),[...Object.keys(expected).map(Number),...simpleAddedIds,...assemblyIds].sort((a,b)=>a-b));
for(const id of simpleAddedIds){
 const p=card(id);
 assert.ok(p.tariffs.length>0);
 for(const row of p.tariffs){
  const q=Cielo.quoteSelection(p,row,options);
  assert.ok(q,`Official model ${id} is not a quotable single item`);
  assert.equal(q.reference,[row.reference,row.finishCode].filter(Boolean).join(' '));
  // Printed sub-models sometimes reuse a SKU/finish. Preserve the authoritative workbook-line identity.
  assert.ok(Number.isSafeInteger(row.workbookRow)&&row.workbookRow>0);
  const source=prices.rows.filter(x=>x.workbookRow===row.workbookRow&&x.collection===row.collection&&x.reference===row.reference&&x.finishCode===row.finishCode&&x.finish===row.finish&&x.pricingStatus==='public-source');
  assert.equal(source.length,1);
  assert.equal(Math.round(q.price*100),source[0].publicPriceCents);
 }
}
for(const [id,ref,total] of [[69,'DABAT',4451],[70,'FEBAT',4975]]){
 const p=card(id), white=p.tariffs.find(t=>t.finishCode==='BI');
 assert.ok(white);
 assert.equal(Cielo.quoteSelection(p,white,options),null);
 const q=Cielo.bathAssemblySelection(p,prices,'BI',options);
 assert.equal(q.reference,ref+' BI');
 assert.deepEqual(q.cieloComponents.map(x=>[x.reference,x.price]),[['SHCOMEC',135]]);
 assert.equal(q.price+q.cieloComponents[0].price,total);
}
for(const [id,[refs,count]] of Object.entries(expected)){
 const p=card(Number(id));
 assert.deepEqual(p.refs,refs);
 assert.equal(p.tariffs.length,count);
 assert.ok(p.tariffs.every(r=>Cielo.quoteSelection(p,r,{onAdd(){},priceBasis:'HT',verifiedAddRefs:true})));
}
for(const id of [867,868,995,996,999,1000,889,910])assert.equal(card(id),null);
assert.equal(Cielo.officialTariffCard({id:1041,collection:'Otis'},api.rows),null);
const itaca=api.rows.find(p=>p.id==='347');
const bad={...itaca,tariffs:[itaca.tariffs[0],{...itaca.tariffs[0],publicPriceCents:1}]};
assert.equal(Cielo.officialTariffCard(models.find(m=>m.id===1041),[bad]),null);
const wc=card(1041), avena=wc.tariffs.find(t=>t.reference==='ITVAK'&&t.finishCode==='AV');
assert.equal(avena.publicPriceCents,79700);
assert.ok(Cielo.wcOptions(wc,avena,Cielo.pricingIndex(prices)).seats.some(s=>s.reference==='CPVITTF AV'&&s.price===326));
console.log('42 cartes officielles Cielo : 40 produits à tarif exact, 2 baignoires avec vidage obligatoire, compositions acier non rapprochées exclues.');

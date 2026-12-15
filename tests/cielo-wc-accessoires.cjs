const assert=require('node:assert/strict');
const fs=require('node:fs');const zlib=require('node:zlib');
const api=require('../public/cielo-configurator');
const book=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const data=api.joinPrices(api.visualSeed(require('../public/cielo-evidence-seed'),require('../public/cielo-cards-by-type'),require('../public/cielo-model-codes-extra')),book),prices=api.pricingIndex(book);
const get=(id,ref,code)=>{const model=data.rows.find(p=>p.id===id);const row=model.tariffs.find(r=>r.reference===ref&&(r.finishCode||'')===code);return {row,model,options:api.wcOptions(model,row,prices)}};
const seats=options=>options.seats.map(s=>[s.reference,s.price]);
const avena=get('347','ITVAK','AV');
assert.equal(avena.row.publicPriceCents,79700);
assert.deepEqual(seats(avena.options),[['CPVITTF AV',326]]);
assert.match(avena.options.fixation,/CSB27 inclus.*silicone/);
assert.deepEqual(seats(get('347','ITVAK','').options),[['CPVITT',114],['CPVITTF',194]]);
for(const [code,finish] of [['AG','AGAVE'],['AN','ARENARIA']]){
 const row=get('347','ITVAK',code);
 assert.equal(row.row.finish,finish);assert.equal(row.options.seats[0].finish,finish);
 assert.equal(row.options.seats[0].reference,'CPVITTF '+code);
}
assert.match(get('349','ITVSK','AV').options.fixation,/Fixations incluses/);
assert.deepEqual(seats(get('394','EJVSKPN','').options),[]);
assert.deepEqual(seats(get('13','LGVS','AG').options),[['CPVLGTF AG',326]]);
assert.deepEqual(seats(get('67','SHCOVAKTR','LN').options),[['CPVSHCOTF LN',356]]);
assert.deepEqual(seats(get('276','MRVSK','LN').options),[['CPVMRTF LN',326]]);
assert.equal(get('348','ITBS','AV').options,null); // No seat or WC fixation rules on bidets.
const wc=data.rows.filter(p=>p.typeIds.some(id=>[9,10,12].includes(id))&&!/bidet/i.test(p.label));
const variants=wc.flatMap(model=>model.tariffs.flatMap(row=>{const a=api.wcOptions(model,row,prices);return a?[{key:[row.reference,row.finishCode].join('|'),...a}]:[]}));
assert.equal(wc.length,35);assert.equal(new Set(variants.map(x=>x.key)).size,569);
assert.equal(new Set(variants.filter(x=>x.seats.length).map(x=>x.key)).size,568);
assert.equal(variants.filter(x=>x.fixation.startsWith('Fixations incluses')).length,319);
assert.equal(api.isVerifiedWcComposition({cieloSeat:{reference:'CPVITTF AV'}}),false);
console.log('WC Cielo : 35 modèles, 568 finitions de cuvette assorties, 319 variantes suspendues avec fixations incluses. Un noir Enjoy Pro ambigu non chiffré côté abattant.');

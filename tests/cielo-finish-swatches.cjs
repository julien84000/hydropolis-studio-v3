const assert=require('node:assert/strict');
const fs=require('node:fs');const zlib=require('node:zlib');
const api=require('../public/cielo-configurator');
const source=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const data=api.joinPrices(api.visualSeed(require('../public/cielo-evidence-seed'),require('../public/cielo-cards-by-type'),require('../public/cielo-model-codes-extra')),source);
const model=data.rows.find(p=>p.refs.includes('THLAT')&&p.tariffs?.some(r=>r.reference==='THLAT'));
const selection={onAdd:()=>true,priceBasis:'HT',verifiedAddRefs:true};
const table=[['AGAVE','Mat','THLAT AG',738],['GLOSS WHITE','Brillant','THLAT',467],['OLTREMARE','Brillant','THLAT OL',738],['FUMO','Brillant','THLAT FU',738]];
for(const [finish,group,sku,price] of table){
 const row=model.tariffs.find(r=>r.reference==='THLAT'&&r.finish===finish);
 assert.equal(api.finishChip(finish).group,group);
 assert.deepEqual([api.quoteSelection(model,row,selection).reference,api.quoteSelection(model,row,selection).price],[sku,price]);
}
assert.equal(api.finishChip('MATT WHITE/CHROME').group,'Autres finitions');
assert.equal(api.finishChip('ROVERE NERO LUCIDO').group,'Autres finitions');
assert.equal(api.finishChip('N/C').group,'Sans finition précisée');
assert.equal(api.quoteSelection(model,{...model.tariffs[0]},selection),null);
console.log('THLAT : groupes officiels et références chiffrées exactes sans régression de validation.');

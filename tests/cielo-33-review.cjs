'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),z=require('node:zlib');
const api=require('../public/cielo-configurator');
const book=JSON.parse(z.gunzipSync(fs.readFileSync('public/cielo-public-prices.json.gz')));
const index=api.pricingIndex(book);
const rows=[...index.values()].flat();
assert.equal(rows.length,10415);
assert.deepEqual(rows.filter(x=>x.pricingStatus==='needs-review').map(x=>[x.reference,x.finishCode,x.workbookRow]),[['SMBSP','TP',7383],['SMBSP','TL',7384],['KALSTRSF',null,9720]]);
const options={priceBasis:'HT',verifiedAddRefs:true,onAdd(){}};
for(const [sku,price] of Object.entries({'ELLATSF':646,'ELLATSF PM':832,'CALAO55':702,'CALAO55 N':914,
 CASBATCM:7660,'CASBATCM BR':10331,'CASBATCM AN':10331,SMVSRKP:416,'SMVSRKP N':676,
 'ITVAK NI':797,'ITVAK AM':797,'ITVAK FU':797,'ITVAK TP':797})){
 const matches=rows.filter(x=>[x.reference,x.finishCode].filter(Boolean).join(' ')===sku);
 assert.equal(matches.length,1,sku);
 const row=matches[0],product={tariffs:rows.filter(x=>x.reference===row.reference)};
 const q=api.quoteSelection(product,row,options);
 assert.equal(q.reference,sku);assert.equal(q.price,price);assert.equal(q.totalPrice,price);
 assert.equal(api.quoteSelection({...product,tariffs:[row,row]},row,options),null);
}
console.log('Cielo 33 : 12 variantes débloquées et doublon Pomice écarté');

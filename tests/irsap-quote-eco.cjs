const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/app.js'),'utf8');
const parts=[['irsapEcoUnit','commercialPriceHtml'],['quoteEditorRows','quoteEditorTarget'],['quoteRows','quotePageChunks']].map(([a,b])=>source.slice(source.indexOf('function '+a+'('),source.indexOf('function '+b+'('))).join('\n');
const radiator={manufacturer:'IRSAP',reference:'SYN-E01',roomId:'R',id:'P',price:100,quantity:3,irsapEcoHT:2.4};
const other={manufacturer:'Test',reference:'T',roomId:'R',price:10,quantity:1,irsapEcoHT:42};
const state={selected:[radiator,other],rooms:[{id:'R',title:'Salle de bains'}],commercial:{shippingFee:10,vatRate:20}};let d=25;
const q=p=>p.manufacturer==='IRSAP'?d:0,round=n=>Math.round(n*100)/100;
const ctx={
 state,itemQuantity:p=>p.quantity,quoteLineUnit:p=>p.price,quoteLineDiscount:q,quoteLineNetUnit:p=>p.price*(1-q(p)/100),
 quoteLineReference:p=>p.reference,quoteLineDesignation:p=>p.reference,quoteLineLeadTime:()=>'',quoteTilePacking:()=>'',isRealSelectedProduct:()=>true,
 selectedCatalogTotal:()=>state.selected.reduce((a,p)=>a+p.price*p.quantity,0),selectedManualTotal:()=>0,
 florimPackaging:()=>({total:0}),florimPackagingRows:()=>[],groupQuoteRows:r=>r,validManualItemsForRoom:()=>[],
 recorAutomaticSupplierShipping:()=>0,manualSupplierShipping:()=>0,negotiatedSupplierFreight:()=>({total:0}),tileFreight:()=>({total:0}),
 projectPurchaseCost:()=>100,clampPercent:x=>x,clientDiscountRate:()=>d
};
vm.createContext(ctx);vm.runInContext(parts,ctx);
let f=ctx.projectFinancials();
assert.equal(round(f.ecoHT),7.2);
assert.equal(round(f.discountAmount),75);assert.equal(round(f.net),252.2);assert.equal(round(f.vat),50.44);assert.equal(round(f.ttc),302.64);assert.equal(round(f.margin),135);
assert.equal(f.purchaseCostsPending,true);
for(const fn of ['quoteRows','quoteEditorRows']){
 const flags=ctx[fn]().filter(r=>r.kind==='eco-contribution');
 assert.equal(flags.length,1);assert.equal(flags[0].discount,0);assert.equal(flags[0].qty,3);assert.equal(round(flags[0].total),7.2);
}
d=100;radiator.quantity=2;
f=ctx.projectFinancials();assert.equal(round(f.net),24.8);assert.equal(round(f.discountAmount),200);
state.selected.shift();assert.equal(ctx.quoteRows().some(r=>r.kind==='eco-contribution'),false);assert.equal(ctx.projectFinancials().ecoHT,0);
console.log('IRSAP : quote rows / editor / HT / TVA / TTC, éco non remisable, marge intacte.');

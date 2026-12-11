'use strict';
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const rows=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/catalog_alpi_supplier.json.gz'))));
const data=require('../public/alpi-2026-rough-in.json');
const current=rows.filter(x=>x.alpiTariffStatus==='confirmed-2026');
const byRef=new Map(rows.map(r=>[r.reference,r]));
const edition='06-2026';
function stub(){
 const sandbox={window:{},URL,fetch:async url=>{
   const data=JSON.parse(fs.readFileSync(require.resolve('../public'+url),'utf8'));
   return {ok:true,json:async()=>data};
 }};
 vm.runInNewContext(fs.readFileSync(require.resolve('../public/alpi-configurator.js'),'utf8'),sandbox);
 return sandbox.window.HydroAlpiConfigurator;
}
test('2026 French public rates preserve validated amounts, exact options and no sale of stale prices by default',()=>{
 assert.equal(current.length,3357);
 assert.equal(rows.length,4646);
 assert.equal(rows.length,byRef.size);
 assert.equal(byRef.get('LO41100POR').alpiPdfBasePrice,1562);
 assert.equal(byRef.get('LO41100POR').price,1655.72);
 assert.equal(byRef.get('VR176CRMPR').alpiPdfBasePrice,642);
 assert.equal(byRef.get('VR176CRMAM').price,680.52);
 assert.equal(byRef.get('VREL876CRMPR17').alpiPdfBasePrice,702);
 assert.equal(byRef.get('VREL876CRMPR23').alpiPdfBasePrice,731);
 assert.equal(byRef.get('AL98861CR').alpiTariffStatus,'confirmed-2026');
 assert.equal(byRef.get('LO41L163DCR').alpiTariffStatus,'previous-only-2026');
 for(const row of current){
   assert.equal(Math.round(row.price*100),Math.round(row.alpiPdfBasePrice*106),row.reference);
   assert.equal(row.alpiTariffSource.pdfPage,row.alpiTariffSource.printedPage+2);
   assert.equal(row.internalPrice,0);
   assert(!('purchaseDiscount' in row || 'purchasePrice' in row || 'freight' in row));
 }
});
test('new tariff tables link the correct paid body once, and never add bodies already supplied',async()=>{
 const guide=stub();
 await guide.loadRelations();
 const manuals=new Set(data.tables.map(x=>x.body));
 assert.equal(manuals.size,22);
 for(const body of manuals)assert.equal(byRef.get(body)?.alpiTariffStatus,'confirmed-2026');
 for(const sku of ['LOEL876CR','VREL876CRMPR17','GUMELP269CR','UNELN863CR','KI15E812CR','LG14E812CR']){
   const p=byRef.get(sku);
   const comp=guide.compatibleItems(p,rows);
   assert.equal(comp.length,1,sku);
   assert.equal(comp[0].reference,p.internalReference);
   assert.equal(comp[0].required,true);
   assert.equal(comp[0].edition,edition);
   assert.equal(comp[0].rows.length,1);
 }
 const face=byRef.get('LOEL876CR'),b=byRef.get('INC1L876');
 assert.equal(Math.round((face.price+b.price)*100),50456);
 assert.ok(guide.compatibleItems(b,rows).some(x=>x.rows.some(r=>r.reference===face.reference)));
 for(const sku of Object.keys(data.included)){
   const r=byRef.get(sku),rel=guide.compatibleItems(r,rows);
   assert.equal(rel.length,1);
   assert.equal(rel[0].kind,'included');
   assert.equal(rel[0].rows.length,0);
   assert.equal(r.internalReference,null);
 }
 assert.equal(guide.compatibleItems(byRef.get('UN18L863DCR'),rows)[0].page,245);
});
test('exact current plans are local, readable and separately labeled from original official sheets',async()=>{
 const guide=stub();
 await guide.loadDocuments();
 const plans=require('../public/alpi-2026-drawings.json');
 const members=require('../alpi-catalogue-packs/members.json');
 for(const [ref,p] of Object.entries(plans.references)){
   assert.equal(byRef.get(ref).base,p.base,ref);
   assert.equal(byRef.get(ref).collection,p.collection,ref);
   assert.equal(byRef.get(ref).alpiTariffStatus,'confirmed-2026');
   assert.ok(members[p.id]);
   assert.equal(p.edition,edition);
   const bytes=fs.readFileSync(require.resolve('../public/alpi-catalogue-drawings/'+p.id+'.webp'));
   assert.equal(bytes.subarray(8,12).toString(),'WEBP');
 }
 for(const ref of ['LOEL876CR','UN18L863DCR']){
   const p=guide.documentFields(byRef.get(ref));
   assert.match(p.drawingUrl,/^\/alpi-catalogue-drawings\//);
   assert.match(p.drawingLabel,/06-2026/);
   assert.equal(p.technicalSheetUrl,undefined);
 }
});

'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readRate,install}=require('../treemme-purchase-server');
const {reconcile}=require('../public/rough-in');
const root=path.join(__dirname,'../public');
const rows=JSON.parse(zlib.gunzipSync(fs.readFileSync(root+'/catalog_treemme.json.gz')));
const byRef=new Map(rows.map(p=>[p.reference,p]));
test('Prices are increased once per exact code; catalogue has no purchase discount',()=>{
 const manifest=require('../public/catalog_manifest.json');
 assert.equal(manifest.chunks.find(x=>x.file==='catalog_treemme.json.gz').count,rows.length);
 assert.equal(rows.length,1428);
 assert.equal(byRef.size,rows.length);
 for(const p of rows){
   assert.equal(p.manufacturer,'Treemme');assert.equal(p.vat,'HT');
   assert.equal(Math.round(p.price*100),Math.floor((p.tariffCents*105+50)/100));
   assert.equal(p.totalPrice,p.price);assert.equal(p.sourceReference.replace(/\s/g,''),p.reference);
   assert.ok(p.treemmeLabelExact);
   assert.ok(p.treemmePdfPage>=721&&p.treemmePdfPage<=832);
   assert.ok(!('purchaseDiscount'in p)&&!('purchasePrice'in p));
 }
 assert.equal(byRef.get('IT5534CCUPZZ').price,675.15);
 assert.equal(byRef.get('IT2Z05CCZZZZ').price,165.90);
 assert.equal(byRef.get('RWIT51A5ZZ01').price,150.15);
 assert.equal(byRef.has('IT5534SZUPZZ'),false);
 assert.equal(byRef.has('IT0465BBZZZZ'),false);
 assert.equal(byRef.get('ITRTAE110CC').price,10.5);
 assert.equal(byRef.get('ITRTSP129ZZ').price,46.2);
});
test('Only explicitly paired bath fittings get the priced body, once, and unrelated items do not',()=>{
 const p={...byRef.get('IT0470CCZZZZ'),quantity:2,id:'line',roomId:'bath'};
 const resolve=x=>byRef.get(x.reference);
 const make=(d,roomId,parent)=>({...d,id:'child',roomId,accessoryFor:parent});
 const r=reconcile([p],resolve,make),rr=reconcile(r.records,resolve,make);
 assert.equal(p.price,361.20);
 assert.equal(r.records.length,2);
 assert.equal(r.records[1].reference,'RWIT0470ZZ10');
 assert.equal(r.records[1].quantity,2);
 assert.equal(r.records[1].price,68.25);
 assert.equal(rr.added.length,0);
 assert.equal(byRef.get('RWIT51A5ZZ01').internalReference,undefined);
});
test('The negotiated supplier rate is loaded by the authenticated, non-cacheable endpoint',()=>{
 assert.equal(readRate('52.5'),52.5);
 for(const x of [undefined,'','-1','101','52,5','NaN'])assert.equal(readRate(x),null);
 const auth=()=>{};let r;
 install({get:(...x)=>{r=x;}},{requireAuth:auth,env:{TREEMME_PURCHASE_DISCOUNT:'52.5'}});
 assert.equal(r[0],'/api/purchase-conditions/treemme');assert.equal(r[1],auth);
 const res={set:x=>{assert.match(x['Cache-Control'],/private, no-store/);},json:x=>{assert.deepEqual(x,{purchaseDiscount:52.5});}};
 r[2]({},res);
 assert.equal(Math.round(675.15*(1-52.5/100)*100)/100,320.70);
});

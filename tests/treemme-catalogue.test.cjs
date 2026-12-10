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
 assert.equal(rows.length,14306);
 assert.equal(byRef.size,rows.length);
 for(const p of rows){
   assert.equal(p.manufacturer,'Treemme');assert.equal(p.vat,'HT');
   assert.equal(Math.round(p.price*100),(p.treemmeTariff==='inox-2026'?p.tariffCents:Math.floor((p.tariffCents*105+50)/100)));
   assert.equal(p.totalPrice,p.price);assert.equal(p.sourceReference.replace(/\s/g,''),p.reference);
   assert.ok(p.designation);
   assert.ok(p.treemmePdfPage>=1&&p.treemmePdfPage<=832);
   assert.ok(!('purchaseDiscount'in p)&&!('purchasePrice'in p));
 }
 assert.equal(byRef.get('IT5534CCUPZZ').price,675.15);
 assert.equal(byRef.get('IT2Z05CCZZZZ').price,165.90);
 assert.equal(byRef.get('RWIT51A5ZZ01').price,151);
 assert.equal(byRef.has('IT5534SZUPZZ'),false);
 assert.equal(byRef.get('IT0465BBZZZZ').price,198.45);
 assert.deepEqual(byRef.get('IT0465BBZZZZ').treemmeTariffPages,[95,341,446]);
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

test('Kea engraved handle groups use only the published options; each final SKU has the right tariff',()=>{
 const similar=rows.filter(p=>p.base==='IT7A16'&&p.finishCode==='DD');
 assert.deepEqual(similar.map(p=>p.treemmeHandleCode).sort(),['K1','K2','K3','K6','KO','R2','RO']);
 assert.equal(byRef.get('IT7A16DDK2ZZ').price,1912.05);
 assert.equal(byRef.get('IT7A16DDKOZZ').price,1565.55);
 assert.equal(byRef.has('IT7A16DDK4ZZ'),false);
 assert.equal(byRef.has('IT0465NLZZZZ'),false);
 assert.equal(byRef.get('IT5B18CCZTZZ').price,296.1);
});
test('The approved face/body combination reconciles against the separate tariff; conflicts are explicitly blocked',()=>{
 for(const r of rows.filter(r=>r.internalReference)){
  assert.equal(byRef.get(r.internalReference).price,r.internalPrice,r.reference);
  assert.notEqual(r.reference,r.internalReference);
 }
 const p=byRef.get('RWIT2AA5CC04');
 assert.equal(p.collection,'Ios');
 assert.equal(p.price,332.85);
 assert.equal(p.internalReference,'RWIT51A5ZZ01');
 assert.equal(p.internalPrice,151);
 for(const code of ['RWIT7582CC04','RWIT7582NF04']){
  const r=byRef.get(code);
  assert.equal(r.treemmeBodyNeedsReview,true);
  assert.equal(r.internalPrice,undefined);
 }
 assert.equal(byRef.get('RWIT7582NN04').internalReference,'RWIT7582NN02');
});

test('Electronic models use exactly the two documented alternative bodies; one only is attached at the checked price',()=>{
 const p=byRef.get('RWIT6B95CC02');
 assert.equal(p.price,148.05);
 assert.equal(p.treemmeBodyNeedsReview,undefined);
 assert.deepEqual(p.treemmeBodyChoices,[{label:'Standard',reference:'RWIT1395ZZ01',price:591.15},{label:'Thermostatique',reference:'RWIT1395ZZMX',price:842.1}]);
 const c=p.treemmeBodyChoices[1];
 const parent={...p,id:'line',roomId:'bath',quantity:1,configuratorType:'treemme-electronic',treemmeChosenBody:c.reference,internalReference:c.reference,internalPrice:c.price};
 const r=reconcile([parent],x=>byRef.get(x.reference),(d,roomId,link)=>({...d,id:'child',roomId,accessoryFor:link}));
 assert.equal(r.records.length,2);
 assert.equal(r.records[1].reference,c.reference);assert.equal(r.records[1].price,c.price);
 assert.equal(byRef.has('IT5418CCNAXY'),false);
});

test('Inox: printed prices take precedence, separately from the +5% general tariff',()=>{
 assert.equal(rows.filter(p=>p.treemmeTariff==='inox-2026').length,1815);
 assert.equal(byRef.get('IT2514IS5FZZ').price,1082);
 assert.equal(byRef.get('IT2514015FZZ').price,1494);
 assert.deepEqual(byRef.get('RWIT51A5ZZ01').treemmeTariffVersions,['general-2024','inox-2026']);
 assert.equal(byRef.get('IT2514015FZZ').finish,'Gunmetal PVD');
});
test('The configurator groups only exact compatible geometries and requires a priced body choice',()=>{
 const cfg=require('../public/treemme-configurator');
 const models=cfg.modelGroups(rows.filter(p=>p.base==='IT7A16'));
 assert.equal(models.length,1); assert.ok(models[0].rows.some(p=>p.reference==='IT7A16DDK2ZZ'));
 assert.equal(cfg.modelKey(byRef.get('IT2514IS5FZZ')),cfg.modelKey(byRef.get('IT2514015FZZ')));
 const face=byRef.get('RWIT2AA5CC04');
 assert.deepEqual(cfg.priceFor(face,''),{part:332.85,body:{reference:'RWIT51A5ZZ01',price:151},total:483.85});
 const elec=byRef.get('RWIT6B95CC02');
 assert.equal(cfg.priceFor(elec,''),null);
 assert.equal(cfg.priceFor(elec,'RWIT1395ZZMX').total,990.15);
 assert.equal(cfg.priceFor(elec,'RWIT51A5ZZ01'),null);
 assert.equal(cfg.priceFor(byRef.get('RWIT7582CC04'),''),null);
});

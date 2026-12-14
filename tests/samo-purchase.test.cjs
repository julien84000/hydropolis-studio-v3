const {test}=require('node:test');
const assert=require('node:assert/strict');
const {settings,calculate,install}=require('../samo-purchase-server.js');
const fake={standard:[20,10],exposition:[20,40],franco:160,port:13,francoBasis:'undetermined'};
const one=[{reference:'FAKE',quantity:1,price:1,discount:100}];
const catalog={effectiveDate:'2027-02-01',rows:new Map([['FAKE',{cents:20000,active:true}]])};
const feb=new Date('2027-02-01T10:00:00Z');
test('conditions privées et cascade calculées sur la référence serveur, sans prix fourni par le client',()=>{
 const cfg=settings(JSON.stringify(fake));assert.ok(cfg);
 assert.deepEqual(calculate(one,catalog,cfg,'standard',feb),{status:'franco-basis-review',netPurchase:144,estimatedFreight:null});
 assert.deepEqual(calculate(one,catalog,cfg,'exposition',feb),{status:'franco-basis-review',netPurchase:96,estimatedFreight:null});
 assert.equal(settings(JSON.stringify({...fake,standard:[105,10]})),null);
});
test('aucune hypothèse sur le franco ; seuils testés seulement si paramétrés',()=>{
 assert.equal(calculate(one,catalog,{...fake,francoBasis:'public'},'standard',feb).estimatedFreight,0);
 assert.equal(calculate(one,catalog,{...fake,francoBasis:'net'},'standard',feb).estimatedFreight,13);
 assert.equal(calculate(one,catalog,fake,'standard',new Date('2027-01-30T12:00:00Z')).status,'tariff-not-active');
});
test('endpoint POST nécessite authentification puis rôle admin',()=>{
 const auth=()=>{},admin=()=>{};let captured;
 install({post(...args){captured=args}},{requireAuth:auth,requireAdmin:admin,env:{}});
 assert.deepEqual(captured.slice(0,3),['/api/samo/purchase-estimate',auth,admin]);
});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validate,install}=require('../freightmaster-server');
const sample=()=>({origin:'84000',destination:'13001',pallets:[{quantity:2,length_cm:120,width_cm:80,height_cm:100,weight_kg:250}],services:{private_address:true,delivery_appointment:true,tail_lift:true,small_vehicle:false}});
test('normalise les palettes sans transmettre identité ou adresse',()=>{
 const x=sample();x.name='secret';x.insurance=6000;assert.deepEqual(validate(x),{origin:{country:'FR',postal_code:'84000'},destination:{country:'FR',postal_code:'13001'},pallets:x.pallets,services:{...x.services,insurance:{declared_value:6000}}});
});
test('refuse poids manquant, quantité excessive et code postal invalide',()=>{
 for(const patch of [{weight_kg:0},{quantity:7},{height_cm:221},{weight_kg:'250'}]){const x=sample();Object.assign(x.pallets[0],patch);assert.throws(()=>validate(x))}
 const x=sample();x.destination='abc';assert.throws(()=>validate(x));
});
test('route authentifiée, clé serveur, cotation seulement, HT exact',async()=>{
 const routes={};const auth=()=>{},limit=()=>{};
 const app={get:(p,...h)=>routes[p]=h,post:(p,...h)=>routes[p]=h};
 install(app,{requireAuth:auth,limit,env:{FREIGHTMASTER_API_KEY:'test-secret'},request:async(url,opts)=>{
 assert.equal(url,'https://freightmaster.fr/api/v1/quotes');assert.equal(opts.headers.Authorization,'Bearer test-secret');assert.equal(opts.redirect,'error');
 return {ok:true,json:async()=>({currency:'EUR',quote_id:'q',expires_at:'2027-01-01T10:00:00Z',offers:[{carrier:{name:'A'},price:{total_excl_vat:166.98},bookable:true}]})};
 }});
 const route=routes['/api/freightmaster/quotes'];assert.equal(route[0],auth);assert.equal(route[1],limit);
 let result;const res={set(){},status(){return this},json(x){result=x}};
 await route[2]({body:sample()},res);assert.equal(result.offers[0].price,166.98);assert.ok(!JSON.stringify(result).includes('test-secret'));
 assert.equal(Object.keys(routes).length,2);
});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {getTerms,calculate,install}=require('./geodis-client-freight');
const terms={rates:Array.from({length:13},(_,zone)=>Array.from({length:16},(_,bracket)=>1000+100*zone+10*bracket)),residentialCents:200,securityCents:30};
const quote=(weights,overrides={},unit={})=>calculate({
 type:'pro',department:'84',packedSafely:true,residentialEligible:true,palletSafe:true,
 packages:weights.map(weightKg=>({kind:'colis',qty:1,weightKg,lengthCm:30,widthCm:20,heightCm:10,...unit})),...overrides
},terms);
test('validates private config and never exposes the rates',()=>{
 assert.ok(getTerms(JSON.stringify(terms))); assert.equal(getTerms('{}'),null);
 const r=quote([11]);assert.equal(r.amountCents,1050);assert.ok(!('rates'in r));
});
test('department and Corsica tariff',()=>{
 assert.equal(quote([2],{department:'13'}).amountCents,1130);
 assert.equal(quote([2],{department:'2a'}).amountCents,2230);
 assert.equal(quote([2],{department:'971'}).ok,false);
});
test('forfeit, exact boundary, fractional fifth tranche and cubic ratio',()=>{
 for(const [w,b,a] of [[4,4,1030],[4.1,5,1040],[99,99,1140],[99.01,100,1150],[101,110,1262],[199.01,200,2290],[490.1,500,5780],[804,810,9345]]){
   const x=quote([w]);assert.equal(x.billableKg,b);assert.equal(x.amountCents,a);
 }
 assert.equal(quote([11],{}, {lengthCm:100,widthCm:100,heightCm:100}).billableKg,150);
});
test('residential constraints and extras',()=>{
 const b={type:'particulier'},p={kind:'palette',lengthCm:120,widthCm:80,heightCm:40};
 assert.equal(quote([70],b).ok,true);assert.equal(quote([70.01],b).ok,false);
 assert.equal(quote([150],b,p).amountCents,1910);assert.equal(quote([151],b,p).ok,false);
 assert.equal(quote([804],b,p).ok,false);assert.equal(quote([50,50],b,p).ok,false);
 assert.equal(quote([90],b,{...p,widthCm:90}).ok,false);
 assert.equal(quote([40],{...b,residentialEligible:false}).ok,false);
});
test('professional limitations and no implicit splitting',()=>{
 const p={kind:'palette',lengthCm:120,widthCm:100,heightCm:90};
 assert.equal(quote([402,402],{},p).ok,true);
 assert.equal(quote([100,100,100,100],{},p).ok,false);
 assert.equal(quote([100,100,100],{}, {...p,heightCm:120}).ok,false);
 assert.equal(quote([1001],{},p).ok,false);
});
test('route delegates authentication and uses no-store',()=>{
 let registration;
 const requireAuth=()=>{};
 install({post:(...args)=>{registration=args;}},{requireAuth,env:{GEODIS_CUSTOMER_FREIGHT_2026:JSON.stringify(terms)}});
 assert.equal(registration[2],requireAuth);
 let headers;registration[1](null,{set:x=>{headers=x;}},()=>{});
 assert.match(headers['Cache-Control'],/no-store/);
});

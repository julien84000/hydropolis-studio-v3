'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const express=require('express');
const rows=require('../public/catalog_41zero42.json');
const cards=require('../public/41zero42-collections.json');
const {quote}=require('../public/41zero42-configurator.js');
const {install,load}=require('../41zero42-price-server');
const row=(ref)=>rows.find(r=>r.reference===ref);
test('41zero42 : 31 collections illustrées, 461 références sans prix publics exposés',()=>{
 assert.equal(cards.length,31);assert.equal(new Set(cards.map(c=>c.name)).size,31);
 assert.equal(rows.length,461);assert.equal(new Set(rows.map(r=>r.reference)).size,461);
 assert.equal(rows.filter(r=>r.pricingUnit==='sqm').length,371);
 for(const c of cards){
  assert.match(c.sourceImage,/^https:\/\/cdn\.41zero42\.com\//);
  assert.match(c.technicalSheetUrl,/^https:\/\/(www|cdn)\.41zero42\.com\/.+\.pdf$/);
  let img=fs.readFileSync(__dirname+'/../public'+c.image);
  assert.equal(img.toString('ascii',8,12),'WEBP');
  assert.ok(rows.some(p=>p.collection===c.name));
 }
 for(const r of rows){
  assert.equal(r.price,undefined);assert.ok(r.format);assert.match(r.reference,/^410\d{4}$/);
  if(r.pricingUnit==='sqm')assert.ok(r.sqmPerBox>0&&r.pcsPerBox>0);
 }
});
test('41zero42 : boîte entière au m², pièces distinctes, caisse conditionnelle',()=>{
 assert.deepEqual(quote(row('4101164'),1,10768),{requested:1,quantity:1.38,boxes:3,total:148.60,partialPallet:false});
 assert.equal(quote(row('4101161'),1.08,13076).boxes,3);
 assert.equal(quote(row('4101305'),.301,41475).quantity,.6);
 assert.equal(quote(row('4101290'),3,2184).total,65.52);
 assert.equal(quote(row('4101290'),1.5,2184),null);
 assert.equal(quote(row('4100886'),2.88,14399).partialPallet,true);
 assert.equal(quote(row('4100886'),69.12,14399).partialPallet,false);
 assert.equal(quote(row('4100886'),1,null),null);
});
test('41zero42 : tarif exact derrière authentification et jamais mis en cache',async()=>{
 const prices=Object.fromEntries(rows.map(r=>[r.reference,12345]));
 const payload={period:'2027-01',prices,crateCents:8500};
 const encoded=Buffer.from(JSON.stringify(payload)).toString('base64');
 assert.equal(load(encoded,Object.keys(prices)).prices['4101164'],12345);
 assert.equal(load(encoded,['4101164']),null);
 const app=express();install(app,{encoded,requireAuth:(req,res,next)=>req.headers.authorization==='Bearer test'?next():res.sendStatus(401)});
 const server=http.createServer(app);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const url='http://127.0.0.1:'+server.address().port+'/api/catalogue-prices/41zero42';
  assert.equal((await fetch(url)).status,401);
  const r=await fetch(url,{headers:{Authorization:'Bearer test'}});
  assert.match(r.headers.get('cache-control'),/no-store/);
  assert.equal((await r.json()).prices['4101164'],12345);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

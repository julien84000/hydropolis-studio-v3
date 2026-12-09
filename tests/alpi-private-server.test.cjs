'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),zlib=require('node:zlib');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {validate}=require('../alpi-private-server');
const freight=require('../public/supplier-freight.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hydro-private-alpi-'));
process.env.HYDRO_DATA_DIR=dir;
process.env.DATABASE_URL='';
// Exercise the isolated local-file store even when this test runs in a Render build.
// Production instances still reject imports without their configured persistent store.
delete process.env.RENDER;
process.env.NODE_ENV='test';
const {createApp}=require('../server');
const route='/api/purchase-conditions/alpi';
const demo={
 schema:'hydropolis-alpi-conditions-v1', purchaseDiscount:31,
 freight:{threshold:234,below:21}
};
const gzip=data=>zlib.gzipSync(JSON.stringify(data));
test('Alpi terms are separate from a validated public catalogue',()=>{
 assert.match(validate(gzip(demo)).digest,/^[a-f0-9]{64}$/);
 for(const d of [{...demo,rows:[]},{...demo,freight:{threshold:0,below:3}},
    {...demo,purchaseDiscount:150},{...demo,purchaseDiscount:'31'}])assert.throws(()=>validate(gzip(d)));
 assert.throws(()=>validate(Buffer.alloc(1024*600)));
 const catalogue=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.resolve(__dirname,'../public/catalog_alpi_supplier.json.gz'))));
 assert.equal(catalogue.length,3095);
 for(const x of catalogue)assert(!('purchaseDiscount' in x)&&!('purchasePrice' in x)&&!('freight' in x));
 const example=catalogue.find(x=>x.reference==='LO41L163DCR');assert.equal(example.price,1327.12);
 const x={manufacturer:'Alpi',netPurchase:233};
 assert.equal(freight.calculate([x]).byManufacturer.Alpi,undefined);
 assert.equal(freight.calculate([x],{alpiRule:demo.freight}).byManufacturer.Alpi.freightHT,21);
 assert.equal(freight.calculate([{...x,netPurchase:234}],{alpiRule:demo.freight}).byManufacturer.Alpi.freightHT,0);
});
test('Real app: anonymous denied; only admin can activate; logged-in accounts read uncached; no static data',async()=>{
 const app=createApp(),server=app.listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const auth=token=>token?{Authorization:'Bearer '+token}:{};
 const put=(token,body=gzip(demo))=>fetch(origin+route,{method:'PUT',headers:{...auth(token),'Content-Type':'application/gzip'},body});
 const get=token=>fetch(origin+route,{headers:auth(token)});
 const post=(route,data,token='')=>fetch(origin+route,{method:'POST',headers:{...auth(token),'Content-Type':'application/json'},body:JSON.stringify(data)});
 try{
  let res=await get();assert.equal(res.status,401);assert.match(res.headers.get('cache-control'),/no-store/);
  assert.equal((await put()).status,401);
  const admin=(await (await post('/api/auth/setup',{name:'Admin Test',username:'test-admin',password:'only-in-test-long-password'})).json()).token;
  assert.ok(admin);assert.equal((await get(admin)).status,404);
  assert.equal((await post('/api/users',{name:'User test',username:'test-user',password:'second-test-long-password'},admin)).status,200);
  const user=(await (await post('/api/auth/login',{username:'test-user',password:'second-test-long-password'})).json()).token;
  assert.ok(user);assert.equal((await put(user)).status,403);
  res=await put(admin);assert.equal(res.status,201);assert.match((await res.json()).digest,/^[a-f0-9]{64}$/);
  res=await get(user);assert.equal(res.status,200);assert.equal(res.headers.get('vary'),'Authorization');assert.match(res.headers.get('cache-control'),/private, no-store/);
  assert.deepEqual(await res.json(),demo);
  assert.equal((await put(admin,gzip({}))).status,400);
  assert.deepEqual(await (await get(admin)).json(),demo);
  assert.equal((await get()).status,401);
  const manifest=await (await fetch(origin+'/catalog_manifest.json')).json();
  assert(manifest.chunks.some(x=>x.file==='catalog_alpi_supplier.json.gz'&&x.count===3095));
  const publicFile=await fetch(origin+'/catalog_alpi_supplier.json.gz');assert.equal(publicFile.status,200);
  assert.equal(zlib.gunzipSync(Buffer.from(await publicFile.arrayBuffer())).includes('purchaseDiscount'),false);
  assert(!manifest.chunks.some(x=>/private|conditions/i.test(x.file)));
  assert(!fs.existsSync(path.resolve(__dirname,'../public/alpi_supplier_catalog.json.gz')));
 }finally{await new Promise(resolve=>server.close(resolve));fs.rmSync(dir,{recursive:true,force:true});}
});

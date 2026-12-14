'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {createPreview}=require('../scripts/groq-preview.cjs');
async function withPreview(password,fn){
 const hydro=express();hydro.all('*',(_req,res)=>res.send('Hydropolis test only'));
 const app=createPreview({hydro,password,cookieSecret:'test-signing-key'});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
 const get=(p,options)=>fetch('http://127.0.0.1:'+server.address().port+p,{redirect:'manual',...options});
 try{await fn(get);}finally{await new Promise(r=>server.close(r));}
}
const password='unique-test-only-long-secret';
test('unconfigured preview exposes nothing except health and locked access page',async()=>{
 await withPreview(undefined,async get=>{
  assert.equal((await get('/')).status,303);
  assert.equal((await get('/app.js')).status,401);
  assert.equal((await get('/api/auth/setup',{method:'POST'})).status,401);
  assert.equal((await get('/__preview/access')).status,503);
  assert.deepEqual(await (await get('/api/health')).json(),{ok:true,preview:true});
 });
});
test('password gate protects app with expiring, secure signed cookie',async()=>{
 await withPreview(password,async get=>{
  const submit=password=>get('/__preview/access',{method:'POST',body:new URLSearchParams({password})});
  assert.equal((await submit('wrong')).status,401);
  const good=await submit(password);
  assert.equal(good.status,303);
  const cookie=good.headers.get('set-cookie');
  assert.match(cookie,/HttpOnly; Secure; SameSite=Strict/);
  const saved=cookie.split(';')[0];
  assert.equal((await get('/app.js',{headers:{cookie:saved+'a'}})).status,401);
  assert.equal(await (await get('/app.js',{headers:{cookie:saved}})).text(),'Hydropolis test only');
 });
});

'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {install,MODEL}=require('../catalog-interpret-server');
const {labels}=require('../public/catalog-guided');
const output=(overrides={})=>({...Object.fromEntries(Object.keys(labels).map(k=>[k,null])),status:'ok',tone:['Doré'],...overrides});
const goodResponse=(out=output())=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(out)}}]}));
async function withRoute(env,fetchImpl,fn){
 const app=express();
 app.use(express.json());
 install(app,{env,fetchImpl,timeoutMs:30,requireAuth(req,res,next){
   if(req.get('Authorization')!=='Bearer test')return res.sendStatus(401);
   req.user={id:'tester'};next();
 }});
 const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 const post=(body,authenticated=true)=>fetch('http://127.0.0.1:'+server.address().port+'/api/catalog/interpret',{
  method:'POST',headers:{'Content-Type':'application/json',...(authenticated?{Authorization:'Bearer test'}:{})},body:JSON.stringify(body)
 });
 try{await fn(post);}finally{await new Promise(resolve=>server.close(resolve));}
}
const active={HYDRO_CATALOG_GROQ:'1',GROQ_API_KEY:'fake-test-key'};
test('only authenticated product text is transmitted with strict schema; no project data',async()=>{
 let calls=0;
 const query='Un mélangeur rétro laiton brossé';
 await withRoute(active,async(url,params)=>{
  calls++;
  assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(params.headers.Authorization,'Bearer fake-test-key');
  assert.equal(params.redirect,'error');
  const sent=JSON.parse(params.body);
  assert.equal(sent.model,MODEL);
  assert.equal(sent.response_format.json_schema.strict,true);
  assert.deepEqual(sent.messages.filter(m=>m.role==='user'),[{role:'user',content:query}]);
  return goodResponse(output({surface:['Brossé']}));
 },async post=>{
  assert.equal((await post({query},false)).status,401);
  assert.equal((await post({query,project:{name:'fake'} })).status,400);
  const success=await post({query});
  assert.equal(success.headers.get('cache-control'),'no-store');
  assert.deepEqual(await success.json(),{source:'groq',status:'ok',filters:{tone:['Doré'],surface:['Brossé']}});
  for(const query of ['contact@example.com','robinet 19 cm','0612345678','mitigeur pour Jean Dupont 15 rue du Moulin','carrelage 120 × 120 R10']){
   assert.deepEqual(await (await post({query})).json(),{source:'local'});
  }
  assert.equal(calls,1);
 });
});
test('disabled, exhausted, timed out and malformed responses fall back safely',async()=>{
 const q={query:'mitigeur lavabo'};
 await withRoute({},async()=>assert.fail('provider disabled'),async post=>{
  assert.deepEqual(await (await post(q)).json(),{source:'local'});
 });
 let calls=0;
 await withRoute(active,async(_url,{signal})=>{
  calls++;
  if(calls===1)return goodResponse(output({tone:['Inventé']}));
  if(calls===2)return new Response('busy',{status:429});
  if(calls===3)return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}));
  if(calls===4)return goodResponse(output({status:'unsupported'}));
  return goodResponse();
 },async post=>{
  for(let i=0;i<3;i++)assert.deepEqual(await (await post(q)).json(),{source:'local'});
  assert.deepEqual(await (await post({query:'mitigeur lavabo avec éclairage intégré'})).json(),{source:'local'});
  assert.deepEqual(await (await post(q)).json(),{source:'local'});
  for(let i=0;i<2;i++)assert.equal((await (await post(q)).json()).source,'groq');
  assert.deepEqual(await (await post(q)).json(),{source:'local'});
  assert.equal(calls,6);
 });
});

test('false rejection of basic brass request does not block; unknown constraints do',async()=>{
 await withRoute(active,async()=>goodResponse(output({status:'unsupported'})),async post=>{
  const simple=await post({query:'je veux un mitigeur style industriel en laiton'});
  assert.deepEqual(await simple.json(),{source:'local'});
  const withHoles=await post({query:'je veux un mitigeur style industriel 3 trous en laiton'});
  assert.deepEqual(await withHoles.json(),{source:'local'});
  const specific=await post({query:'je veux un mitigeur style industriel en laiton avec éclairage intégré'});
  assert.deepEqual(await specific.json(),{source:'local'});
 });
});

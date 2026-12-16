'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),{File}=require('node:buffer'),{createHash,webcrypto}=require('node:crypto');
const express=require('express');
const {BASE,install,createStore}=require('../lefroy-euro-specs-server');
const {verify,compare}=require('../public/lefroy-euro-admin');
const pdf=i=>Buffer.from('%PDF-1.4\nTest only '+i+'\n%%EOF\n');
const sha=b=>createHash('sha256').update(b).digest('hex');
function bundle(n=1,variantCount=n){
 const files={},references={},orderReferences={};const bins=Array.from({length:n},(_,i)=>pdf(i));
 const payload=bins.map((b,i)=>{
  const name='fixture'+i+'.pdf',hash=sha(b);files[hash]='pdf/'+name;
  const f=new File([b],name,{type:'application/pdf'});Object.defineProperty(f,'webkitRelativePath',{value:'demo/pdf/'+name});
  return f;
 });
 for(let i=0;i<variantCount;i++)references['TEST'+i]=[sha(bins[i%n])];
 if(n)orderReferences.TEST0='EU TEST0';
 const m={files,references,orderReferences};
 const mf=new File([JSON.stringify(m)],'manifest.json');Object.defineProperty(mf,'webkitRelativePath',{value:'demo/manifest.json'});
 return {m,bins,payload:[mf,...payload]};
}
test('dossier exact vérifié en local: 76 PDF / 308 références; fichiers manquants et altérés refusés',async()=>{
 const {payload}=bundle(76,308);const v=await verify(payload,webcrypto.subtle);
 assert.equal(v.pdfs.size,76);assert.equal(Object.keys(v.references).length,308);assert.deepEqual(Object.values(v.orderReferences),['EU TEST0']);
 await assert.rejects(verify(payload.slice(0,-1),webcrypto.subtle),/manquants/);
 const fake=new File([pdf(999)],'fixture0.pdf');Object.defineProperty(fake,'webkitRelativePath',{value:'demo/pdf/fixture0.pdf'});
 await assert.rejects(verify([payload[0],fake,...payload.slice(2)],webcrypto.subtle),/empreinte différente/);
 const change=compare({references:{TEST0:['old'],ABSENT:['old']},orderReferences:{}},v);
 assert.deepEqual(change.removed,['ABSENT']);assert.deepEqual(change.changed,['TEST0']);assert.equal(change.added.length,307);
});
function fakePg(){
 let row={revision:null,references:{},orderReferences:{},prior:null};const blobs=new Map();let staged=new Map(),snapshot,failDelete=false;
 const clone=x=>structuredClone(x);
 async function query(sql,args=[]){
  if(sql==='BEGIN'){snapshot={row:clone(row),staged:clone(staged)};return {rows:[]};}
  if(sql==='COMMIT'){snapshot=null;return {rows:[]};}
  if(sql==='ROLLBACK'){({row,staged}=snapshot);snapshot=null;return {rows:[]};}
  if(/^(?:CREATE TABLE|ALTER TABLE|INSERT INTO lefroy_eu_spec_active)/.test(sql))return {rows:[]};
  if(sql.startsWith('SELECT revision'))return {rows:[{...clone(row),canRestore:!!row.prior&&row.prior.owner===args[0]}]};
  if(sql.startsWith('SELECT sha'))return {rows:args[1].filter(x=>staged.has(args[0]+x)).map(x=>({sha:x}))};
  if(sql.startsWith('INSERT INTO lefroy_eu_spec_staging')){staged.set(args[0]+args[1],true);return {rows:[]};}
  if(sql.startsWith('DELETE FROM lefroy_eu_spec_staging')){if(failDelete){failDelete=false;throw Error('Synthetic transaction failure');}for(const hash of args[1])staged.delete(args[0]+hash);return {rows:[]};}
  if(sql.startsWith('SELECT blob.payload'))return {rows:Object.values(row.references).flat().includes(args[0])?[{payload:blobs.get(args[0])}]:[]};
  if(sql.startsWith('INSERT INTO lefroy_eu_spec_blobs')){blobs.set(args[0],args[1]);return {rows:[]};}
  if(sql.startsWith('UPDATE lefroy_eu_spec_active SET prior=jsonb')){
   const {revision,references,orderReferences}=clone(row);
   row={revision:args[0],references:JSON.parse(args[1]),orderReferences:JSON.parse(args[2]),prior:{revision,references,orderReferences,owner:args[3]}};
   return {rows:[]};
  }
  if(sql.startsWith('UPDATE lefroy_eu_spec_active SET revision=')){
   row={revision:args[0],references:JSON.parse(args[1]),orderReferences:JSON.parse(args[2]),prior:null};
   return {rows:[]};
  }
  throw Error('Unexpected test query');
 }
 return {query,failNextActivation:()=>{failDelete=true;},connect:async()=>({query,release(){}})};
}
test('staging distinct, restauration initiale, contrôle de révision et d’administration',async(t)=>{
 const app=express(),pg=fakePg(),store=createStore(pg);
 const requireAuth=(req,res,next)=>['Bearer admin','Bearer second','Bearer staff'].includes(req.get('Authorization'))?next():res.sendStatus(401);
 const requireAdmin=(req,res,next)=>['Bearer admin','Bearer second'].includes(req.get('Authorization'))?next():res.sendStatus(403);
 install(app,{requireAuth,requireAdmin,store});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
 t.after(()=>new Promise(r=>server.close(r)));
 const send=(p,method='GET',body,token='admin',type='application/json')=>fetch('http://127.0.0.1:'+server.address().port+BASE+p,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':type},...(body!==undefined?{body:type==='application/json'?JSON.stringify(body):body}:{})});
 const initial=await (await send('/admin')).json();
 assert.equal(initial.revision,null);assert.equal(initial.canRestore,false);
 assert.equal((await send('/admin','GET',undefined,'staff')).status,403);
 assert.equal((await send('/admin','GET',undefined,'')).status,401);
 const {m,bins}=bundle(),hash=sha(bins[0]),payload={expectedRevision:null,references:m.references,orderReferences:m.orderReferences};
 assert.equal((await send('/manifest','PUT',payload)).status,409);
 assert.equal((await send('/staging/'+hash,'PUT',bins[0],'admin','application/pdf')).status,201);
 assert.equal((await send('/pdf/'+hash,'GET',undefined,'staff')).status,404);
 assert.equal((await send('/manifest','PUT',payload,'second')).status,409);
 pg.failNextActivation();
 assert.equal((await send('/manifest','PUT',payload)).status,503);
 assert.deepEqual(await (await send('/admin')).json(),initial);
 assert.equal((await send('/pdf/'+hash,'GET',undefined,'staff')).status,404);
 let activated=await (await send('/manifest','PUT',payload)).json();
 assert.equal(activated.references,1);assert.equal((await (await send('/admin')).json()).canRestore,true);
 assert.equal((await send('/pdf/'+hash,'GET',undefined,'staff')).status,200);
 assert.equal((await send('/restore','PUT',{expectedRevision:activated.revision},'staff')).status,403);
 assert.equal((await send('/restore','PUT',{expectedRevision:'a'.repeat(64)})).status,409);
 assert.equal((await (await send('/admin')).json()).revision,activated.revision);
 assert.equal((await (await send('/admin','GET',undefined,'second')).json()).canRestore,false);
 assert.equal((await send('/restore','PUT',{expectedRevision:activated.revision},'second')).status,409);
 let restored=await (await send('/restore','PUT',{expectedRevision:activated.revision})).json();
 assert.match(restored.revision,/^[a-f0-9]{64}$/);assert.notEqual(restored.revision,activated.revision);
 assert.deepEqual(await (await send('/admin')).json(),{...initial,revision:restored.revision});
 assert.equal((await send('/manifest','PUT',payload)).status,409);
 assert.equal((await send('/manifest','PUT',{...payload,expectedRevision:restored.revision})).status,409);
 assert.equal((await send('/pdf/'+hash,'GET',undefined,'staff')).status,404);
});

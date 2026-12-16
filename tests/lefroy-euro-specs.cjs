'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {createHash}=require('node:crypto');
const express=require('express');
const {BASE,install,validateManifest}=require('../lefroy-euro-specs-server');
const client=require('../public/lefroy-euro-specs.js');
const pdf=Buffer.from('%PDF-1.4\nexample byte sequence\n%%EOF\n');
const sha=createHash('sha256').update(pdf).digest('hex');
const bundle={references:{BL1151NK:[sha]},orderReferences:{BL1151NK:'BLE 1151 NK'}};
test('exact variant, original catalog key and purchase price, no invented sibling or non-Lefroy result',()=>{
 const refs=client.cleanBundle(bundle);
 const item={manufacturer:'Lefroy Brooks',reference:'BL 1151 NK',publicPrice:983};
 const sibling={...item,reference:'BL 1151 AG'};
 const other={...item,manufacturer:'Nicolazzi'};
 client.applyOrderToNewItem(item,refs);client.applyOrderToNewItem(sibling,refs);
 assert.equal(client.orderFromNewItem(item),'BLE 1151 NK');
 assert.equal(item.reference,'BL 1151 NK');assert.equal(item.publicPrice,983);
 assert.equal(client.orderFromNewItem(sibling),'');assert.equal(client.orderFor(other,refs),'');
 assert.equal(client.docsFor(sibling,refs).length,0);
 assert.equal(client.docsFor(item,refs)[0].sha,sha);
 const snap=[{...item,customTechnicalSheet:true,technicalSheetUrl:'prior',drawingUrl:'drawing',installationGuideUrl:'notice'}];
 client.applyToTechnicalSnapshot(snap,refs);
 assert.deepEqual(snap[0].lefroyEuroTechnicalSheetUrls,[BASE+'/pdf/'+sha]);
 assert.equal(snap[0].technicalSheetUrl,'prior');assert.equal(snap[0].drawingUrl,'drawing');assert.equal(snap[0].installationGuideUrl,'notice');
 assert.equal(item.lefroyEuroTechnicalSheetUrls,undefined);
 assert.equal(validateManifest({expectedRevision:null,...bundle,orderReferences:{BL1151AG:'BLE 1151 AG'}}),null);
 assert.equal(validateManifest({expectedRevision:null,...bundle,orderReferences:{BL1151NK:'../../BLE 1151 NK'}}),null);
});
test('private, exact original PDF, staging, missing and stale activation fail without touching active revision',async(t)=>{
 const files=new Map();let active={revision:null,references:{},orderReferences:{}};
 const store={manifest:()=>active,stage:(sha,bytes)=>files.set(sha,bytes),
  read:(sha)=>Object.values(active.references).flat().includes(sha)?files.get(sha):null,
  activate(input){
   if(active.revision!==input.expectedRevision)return 'changed';
   if(!input.hashes.every(h=>files.has(h)))return 'missing';
   active={revision:input.revision,references:input.references,orderReferences:input.orderReferences};
   return {revision:active.revision};
  }};
 const app=express();
 const requireAuth=(req,res,next)=>{
  if(!['Bearer admin','Bearer user'].includes(req.get('Authorization')))return res.sendStatus(401);
  req.isAdmin=req.get('Authorization')==='Bearer admin';next();
 };
 const requireAdmin=(req,res,next)=>req.isAdmin?next():res.sendStatus(403);
 install(app,{requireAuth,requireAdmin,store});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});
 t.after(()=>new Promise(r=>server.close(r)));
 const fetchFrom=(suffix,token,options={})=>fetch('http://127.0.0.1:'+server.address().port+BASE+suffix,{...options,headers:{...(options.headers||{}),...(token?{Authorization:'Bearer '+token}:{})}});
 const activate=(payload,token='admin')=>fetchFrom('/manifest',token,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
 const stage=(hash,token='admin')=>fetchFrom('/staging/'+hash,token,{method:'PUT',headers:{'Content-Type':'application/pdf'},body:pdf});
 assert.equal((await fetchFrom('/manifest')).status,401);
 assert.equal((await fetchFrom('/pdf/'+sha)).status,401);
 assert.equal((await stage(sha,'user')).status,403);
 assert.equal((await stage('b'.repeat(64))).status,400);
 assert.equal((await activate({expectedRevision:null,...bundle})).status,409);
 assert.equal((await stage(sha)).status,201);
 assert.equal((await fetchFrom('/pdf/'+sha,'user')).status,404);
 assert.equal((await activate({expectedRevision:null,...bundle},'user')).status,403);
 assert.equal((await activate({expectedRevision:null,...bundle})).status,200);
 assert.equal((await activate({expectedRevision:null,...bundle})).status,409);
 const manifest=await (await fetchFrom('/manifest','user')).json();
 assert.deepEqual(manifest.orderReferences,bundle.orderReferences);
 const downloaded=await fetchFrom('/pdf/'+sha,'user');
 assert.equal(downloaded.status,200);
 assert.equal(downloaded.headers.get('cache-control'),'private, no-store');
 assert.match(downloaded.headers.get('content-disposition'),/^attachment;/);
 assert.deepEqual(Buffer.from(await downloaded.arrayBuffer()),pdf);
});

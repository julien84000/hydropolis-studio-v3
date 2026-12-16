'use strict';
const express=require('express');
const {createHash,randomBytes}=require('node:crypto');
const BASE='/api/lefroy-specs';
const MAX_PDF=10*1024*1024;
const SHA=/^[a-f0-9]{64}$/;
const REF=/^[A-Z0-9]{3,48}$/;
const ORDER_REF=/^[A-Z0-9][A-Z0-9 ._\-]{1,63}$/;
const digest=value=>createHash('sha256').update(value).digest('hex');
function normalizeRef(value){
 if(typeof value!=='string'||value.length>75||!/^[A-Za-z0-9 ._\-]+$/.test(value))return '';
 const key=value.toUpperCase().replace(/[ ._\-]/g,'');
 return REF.test(key)?key:'';
}
function validateManifest(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||!Object.hasOwn(body,'expectedRevision')||
    !(body.expectedRevision===null||typeof body.expectedRevision==='string'&&SHA.test(body.expectedRevision))||
    !body.references||typeof body.references!=='object'||Array.isArray(body.references))return null;
 const rows=Object.entries(body.references);
 if(!rows.length||rows.length>6000)return null;
 const sorted=Object.create(null),unique=new Set();
 for(const [ref,hashes] of rows.sort(([a],[b])=>a.localeCompare(b))){
  if(ref!==normalizeRef(ref)||!Array.isArray(hashes)||!hashes.length||hashes.length>4||
     hashes.some(k=>typeof k!=='string'||!SHA.test(k))||new Set(hashes).size!==hashes.length)return null;
  sorted[ref]=[...hashes];
  hashes.forEach(h=>unique.add(h));
 }
 if(unique.size>500)return null;
 const supplied=body.orderReferences===undefined?{}:body.orderReferences;
 if(!supplied||typeof supplied!=='object'||Array.isArray(supplied))return null;
 const orderReferences=Object.create(null);
 for(const [key,value] of Object.entries(supplied).sort(([a],[b])=>a.localeCompare(b))){
  if(!Object.hasOwn(sorted,key)||typeof value!=='string'||value.trim()!==value||!ORDER_REF.test(value)||!normalizeRef(value))return null;
  orderReferences[key]=value;
 }
 return {expectedRevision:body.expectedRevision,references:sorted,orderReferences,hashes:[...unique],revision:digest(JSON.stringify({references:sorted,orderReferences}))};
}
function verifiedPdf(data,sha){
 return Buffer.isBuffer(data)&&data.length>12&&data.length<=MAX_PDF&&data.subarray(0,5).toString('ascii')==='%PDF-'&&
  data.subarray(-8192).includes(Buffer.from('%%EOF'))&&digest(data)===sha;
}
function createStore(pgPool){
 let initialized;
 const init=()=>initialized??=(async()=>{
   await pgPool.query('CREATE TABLE IF NOT EXISTS lefroy_eu_spec_blobs (sha text PRIMARY KEY, payload bytea NOT NULL)');
   await pgPool.query('CREATE TABLE IF NOT EXISTS lefroy_eu_spec_active (singleton boolean PRIMARY KEY CHECK (singleton), revision text, refs jsonb NOT NULL)');
   await pgPool.query("ALTER TABLE lefroy_eu_spec_active ADD COLUMN IF NOT EXISTS order_refs jsonb NOT NULL DEFAULT '{}'::jsonb");
   await pgPool.query("ALTER TABLE lefroy_eu_spec_active ADD COLUMN IF NOT EXISTS prior jsonb");
   await pgPool.query('CREATE TABLE IF NOT EXISTS lefroy_eu_spec_staging (owner text NOT NULL, sha text NOT NULL REFERENCES lefroy_eu_spec_blobs(sha), staged_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,sha))');
   await pgPool.query("INSERT INTO lefroy_eu_spec_active (singleton,revision,refs) VALUES (true,NULL,'{}'::jsonb) ON CONFLICT DO NOTHING");
 })().catch(e=>{initialized=undefined;throw e;});
 return {
  async manifest(){
   await init();
   const q=await pgPool.query('SELECT revision, refs AS "references", order_refs AS "orderReferences" FROM lefroy_eu_spec_active WHERE singleton=true');
   return q.rows[0];
  },
  async admin(owner){
   await init();
   const q=await pgPool.query('SELECT revision, refs AS "references", order_refs AS "orderReferences", COALESCE(prior->>\'owner\'=$1,false) AS "canRestore" FROM lefroy_eu_spec_active WHERE singleton=true',[owner]);
   return q.rows[0];
  },
  async stage(sha,bytes,owner){
   await init();
   await pgPool.query('INSERT INTO lefroy_eu_spec_blobs (sha,payload) VALUES ($1,$2) ON CONFLICT DO NOTHING',[sha,bytes]);
   await pgPool.query("INSERT INTO lefroy_eu_spec_staging (owner,sha) VALUES ($1,$2) ON CONFLICT(owner,sha) DO UPDATE SET staged_at=now()",[owner,sha]);
  },
  async read(sha){
   await init();
   const result=await pgPool.query("SELECT blob.payload FROM lefroy_eu_spec_blobs blob WHERE blob.sha=$1 AND EXISTS(SELECT 1 FROM lefroy_eu_spec_active info CROSS JOIN LATERAL jsonb_each(info.refs) AS entry(ref,docs) WHERE info.singleton=true AND entry.docs ? $1)",[sha]);
   return result.rows[0]?.payload??null;
  },
  async activate(input,owner){
   await init();
   const conn=await pgPool.connect();
   try{
    await conn.query('BEGIN');
    const row=(await conn.query('SELECT revision,refs AS "references",order_refs AS "orderReferences" FROM lefroy_eu_spec_active WHERE singleton=true FOR UPDATE')).rows[0];
    const current=row.revision;
    if(current!==input.expectedRevision){await conn.query('ROLLBACK');return 'changed';}
    const found=(await conn.query("SELECT sha FROM lefroy_eu_spec_staging WHERE owner=$1 AND sha=ANY($2::text[]) AND staged_at >= now() - interval '2 hours'",[owner,input.hashes])).rows;
    if(found.length!==input.hashes.length){await conn.query('ROLLBACK');return 'missing';}
    const canonical=o=>JSON.stringify(Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b))));
    if(canonical(row.references)===canonical(input.references)&&canonical(row.orderReferences)===canonical(input.orderReferences)){
     await conn.query('COMMIT');return {revision:current};
    }
    const revision=randomBytes(32).toString('hex');
    await conn.query("UPDATE lefroy_eu_spec_active SET prior=jsonb_build_object('references',refs,'orderReferences',order_refs,'owner',$4::text), revision=$1,refs=$2::jsonb,order_refs=$3::jsonb WHERE singleton=true",[revision,JSON.stringify(input.references),JSON.stringify(input.orderReferences),owner]);
    await conn.query('DELETE FROM lefroy_eu_spec_staging WHERE owner=$1 AND sha=ANY($2::text[])',[owner,input.hashes]);
    await conn.query('COMMIT');return {revision};
   }catch(e){try{await conn.query('ROLLBACK');}catch{}throw e;}finally{conn.release();}
  },
  async restore(expected,owner){
   await init();
   const conn=await pgPool.connect();
   try{
    await conn.query('BEGIN');
    const row=(await conn.query('SELECT revision, prior FROM lefroy_eu_spec_active WHERE singleton=true FOR UPDATE')).rows[0];
    if(row.revision!==expected){await conn.query('ROLLBACK');return 'changed';}
    if(!row.prior||row.prior.owner!==owner){await conn.query('ROLLBACK');return 'empty';}
    const prior=row.prior,revision=randomBytes(32).toString('hex');
    await conn.query('UPDATE lefroy_eu_spec_active SET revision=$1,refs=$2::jsonb,order_refs=$3::jsonb,prior=NULL WHERE singleton=true',[revision,JSON.stringify(prior.references),JSON.stringify(prior.orderReferences)]);
    await conn.query('COMMIT');return {revision};
   }catch(e){try{await conn.query('ROLLBACK');}catch{}throw e;}finally{conn.release();}
  }
 };
}
function install(app,{requireAuth,requireAdmin,pgPool,store=pgPool?createStore(pgPool):null}){
 const noStore=(req,res,next)=>{res.set({'Cache-Control':'private, no-store','Vary':'Authorization','X-Content-Type-Options':'nosniff'});next();};
 const readable=fn=>async(req,res)=>{
  try{await fn(req,res);}catch(e){console.error('[Lefroy Euro Specs] stockage indisponible',e?.code||'');res.status(503).json({error:'Fiches Europe indisponibles.'});}
 };
 // No raw credential is persisted or exposed; only a domain-separated binding to the authenticated admin session.
 const owner=req=>digest('lefroy-eu-staging-v1\0'+req.get('Authorization').slice(7).split('.').slice(0,2).join('.'));
 const ready=(req,res,next)=>store?next():res.status(503).json({error:'Stockage persistant requis.'});
 app.get(BASE+'/manifest',noStore,requireAuth,readable(async(req,res)=>res.json(store?await store.manifest():{revision:null,references:{},orderReferences:{}})));
 app.get(BASE+'/admin',noStore,requireAuth,requireAdmin,ready,readable(async(req,res)=>res.json(await store.admin(owner(req)))));
 app.put(BASE+'/restore',noStore,requireAuth,requireAdmin,ready,
  express.json({limit:'8kb',inflate:false}),readable(async(req,res)=>{
    const value=req.body?.expectedRevision;
    if(typeof value!=='string'||!SHA.test(value))return res.status(400).json({error:'Révision active invalide.'});
    const check=await store.restore(value,owner(req));
    if(check==='changed')return res.status(409).json({error:'L’inventaire actif a changé. Aucun remplacement.'});
    if(check==='empty')return res.status(409).json({error:'Aucun inventaire précédent à rétablir.'});
    res.json(check);
  }));
 app.get(BASE+'/pdf/:sha',noStore,requireAuth,ready,readable(async(req,res)=>{
  const {sha}=req.params;
  if(!SHA.test(sha))return res.sendStatus(404);
  const bytes=await store.read(sha);
  if(!bytes)return res.sendStatus(404);
  res.type('application/pdf').set('Content-Disposition','attachment; filename="Lefroy-Brooks-Euro-'+sha.slice(0,12)+'.pdf"').send(bytes);
 }));
 app.put(BASE+'/staging/:sha',noStore,requireAuth,requireAdmin,ready,
  express.raw({type:'application/pdf',limit:MAX_PDF,inflate:false}),readable(async(req,res)=>{
   const {sha}=req.params;
   if(!SHA.test(sha)||!verifiedPdf(req.body,sha))return res.status(400).json({error:'PDF ou empreinte SHA-256 invalide.'});
   await store.stage(sha,req.body,owner(req));res.status(201).json({sha});
  }));
 app.put(BASE+'/manifest',noStore,requireAuth,requireAdmin,ready,
  express.json({limit:'1024kb',inflate:false}),readable(async(req,res)=>{
   const input=validateManifest(req.body);
   if(!input)return res.status(400).json({error:'Inventaire de références invalide.'});
   const result=await store.activate(input,owner(req));
   if(result==='changed')return res.status(409).json({error:'Les fiches ont changé pendant l’import; aucun remplacement.'});
   if(result==='missing')return res.status(409).json({error:'Certains PDF vérifiés manquent; aucun remplacement.'});
   res.json({revision:result.revision,references:Object.keys(input.references).length,pdfs:input.hashes.length,orderReferences:Object.keys(input.orderReferences).length});
  }));
}
module.exports={BASE,install,createStore,normalizeRef,validateManifest,verifiedPdf};

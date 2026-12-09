'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const zlib=require('node:zlib');
const MAX_IMPORT=512*1024;
const MAX_INFLATED=8*1024*1024;
const privateSchema='hydropolis_private';
const privateTable=privateSchema+'.alpi_catalogue';
const securityDdl=`CREATE SCHEMA IF NOT EXISTS ${privateSchema};
REVOKE ALL ON SCHEMA ${privateSchema} FROM PUBLIC;
CREATE TABLE IF NOT EXISTS ${privateTable} (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  payload BYTEA NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  imported_by TEXT NOT NULL
);
REVOKE ALL ON TABLE ${privateTable} FROM PUBLIC;
ALTER TABLE ${privateTable} ENABLE ROW LEVEL SECURITY;`;
function validMoney(n){return typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1000000;}
function validate(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<20||bytes.length>MAX_IMPORT)throw Error('Fichier tarifaire invalide.');
 let data;
 try{
  data=JSON.parse(zlib.gunzipSync(bytes,{maxOutputLength:MAX_INFLATED}).toString('utf8'),(k,v)=>{
   if(['__proto__','constructor','prototype'].includes(k))throw Error('champ interdit');
   if(typeof v==='string' && (v.length>3000||/[<>\u0000]/.test(v)))throw Error('texte invalide');
   return v;
  });
 }catch{throw Error('Archive Alpi non reconnue.');}
 if(data?.schema!=='hydropolis-alpi-private-v1'||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>15000)throw Error('Structure du tarif Alpi invalide.');
 const rule=data.freight;
 if(!validMoney(rule?.threshold)||!validMoney(rule?.below)||rule.threshold<=0)throw Error('Condition de transport invalide.');
 const refs=new Set();
 for(const r of data.rows){
  if(r?.manufacturer!=='Alpi'||typeof r.reference!=='string'||!r.reference||r.reference.length>120||refs.has(r.reference)||
      !validMoney(r.price)||r.price<=0||!validMoney(r.totalPrice)||r.vat!=='HT'||typeof r.purchaseDiscount!=='number'||
      r.purchaseDiscount<0||r.purchaseDiscount>100||!validMoney(r.purchasePrice))throw Error('Référence ou prix Alpi invalide.');
  refs.add(r.reference);
 }
 return {rows:data.rows.length,digest:crypto.createHash('sha256').update(bytes).digest('hex')};
}
function install(app,{requireAuth,requireAdmin,pgPool,dataDir,production}){
 const express=require('express');const route='/api/private-catalog/alpi';
 const local=path.join(dataDir,'alpi-private-catalogue.gz');
 let memory=null;
 const noStore=(req,res,next)=>{res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});next();};
 app.use(route,noStore,requireAuth);
 app.get(route,async(req,res)=>{
  try{
   if(!pgPool&&production)return res.status(503).json({error:'Stockage privé indisponible.'});
   let blob;
   if(pgPool){
    try{blob=(await pgPool.query(`SELECT payload FROM ${privateTable} WHERE singleton=TRUE`)).rows[0]?.payload;}
    catch(e){if(!['42P01','3F000'].includes(e?.code))throw e;}
   }else{try{blob=await fs.readFile(local);}catch(e){if(e.code!=='ENOENT')throw e;}}
   if(!blob)return res.status(404).json({error:'Tarif privé Alpi non importé.'});
   if(!memory||!memory.blob.equals(blob)) memory={blob,body:zlib.gunzipSync(blob,{maxOutputLength:MAX_INFLATED})};
   res.type('application/json');
   if(req.acceptsEncodings('gzip'))return res.set('Content-Encoding','gzip').send(memory.blob);
   return res.send(memory.body);
  }catch{res.status(503).json({error:'Tarif privé Alpi momentanément indisponible.'});}
 });
 app.put(route,requireAdmin,express.raw({type:'application/gzip',limit:MAX_IMPORT,inflate:false}),async(req,res)=>{
  if(!pgPool&&production)return res.status(503).json({error:'Un stockage persistant est requis pour importer en production.'});
  let info;
  try{info=validate(req.body);}catch(e){return res.status(400).json({error:e.message});}
  try{
   if(pgPool){
    await pgPool.query(securityDdl);
    await pgPool.query(`INSERT INTO ${privateTable}(singleton,payload,imported_by) VALUES(TRUE,$1,$2)
      ON CONFLICT(singleton) DO UPDATE SET payload=EXCLUDED.payload,imported_by=EXCLUDED.imported_by,updated_at=now()`,[req.body,req.user.id]);
   }else{
    await fs.mkdir(dataDir,{recursive:true});
    const tmp=local+'.'+crypto.randomUUID()+'.tmp';
    await fs.writeFile(tmp,req.body,{mode:0o600});await fs.rename(tmp,local);
   }
   memory=null;res.status(201).json({ok:true,...info});
  }catch{res.status(503).json({error:'Impossible d’enregistrer le tarif privé. Le précédent tarif reste disponible.'});}
 });
}
module.exports={install,validate,MAX_IMPORT};

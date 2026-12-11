'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const discountCollections=new Set(['AUTHENTIC LUXE','SENSI TERRE BY THUN','REVES DE REX','ICONIC LIFE','FORMATECH','RINASCENZA']);
function loadPrices(value,refs){
 if(typeof value!=='string'||value.length>50000||!/^[a-z0-9+/]+={0,2}$/i.test(value))return null;
 try{
  const p=JSON.parse(zlib.gunzipSync(Buffer.from(value,'base64'),{maxOutputLength:350000}));
  if(!p||Object.keys(p).length!==refs.length||!refs.every(k=>Object.hasOwn(p,k)&&Number.isInteger(p[k])&&p[k]>0&&p[k]<=1e7))return null;
  return p;
 }catch{return null}
}
function terms(value){
 const readRate=require('./treemme-purchase-server').readRate;
 const a=String(value||'').split(',').map(readRate);
 return a.length===2&&a.every(x=>x!==null)?{base:a[0],extra:a[1],collections:[...discountCollections]}:null;
}
function packagingCents(value){
 const keys=Object.keys(require('./public/florim-packaging').labels);
 try{
  const c=JSON.parse(value||'null');
  return c&&Object.keys(c).length===keys.length&&keys.every(k=>Number.isInteger(c[k])&&c[k]>0&&c[k]<=1000000)?c:null;
 }catch{return null;}
}
function install(app,{requireAuth,env=process.env}){
 const refs=['florim','cedit'].flatMap(m=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'public','catalog_'+m+'.json.gz')))).map(r=>r.manufacturer+'|'+r.reference));
 const prices=loadPrices(env.FLORIM_TARIFF_2027_GZ_B64,refs),discount=terms(env.FLORIM_PURCHASE_DISCOUNTS),packing=packagingCents(env.FLORIM_PACKAGING_2026_CENTS);
 function secure(res){res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});}
 app.get('/api/catalogue-prices/florim',requireAuth,(_req,res)=>{
  secure(res);return prices?res.json({period:'2027',prices}):res.status(503).json({error:'Tarif Florim / CEDIT non activé.'});
 });
 app.get('/api/purchase-conditions/florim',requireAuth,(_req,res)=>{
  secure(res);return discount?res.json({...discount,packagingCents:packing}):res.status(404).json({error:'Conditions d’achat Florim / CEDIT non configurées.'});
 });
}
module.exports={install,loadPrices,terms,packagingCents};

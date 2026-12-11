'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
function validated(value,refs){
 if(typeof value!=='string'||value.length>90000||!/^[a-z0-9+/]+={0,2}$/i.test(value))return null;
 try{const x=JSON.parse(zlib.gunzipSync(Buffer.from(value,'base64'),{maxOutputLength:450000}));
  return x&&!Array.isArray(x)&&Object.keys(x).length===refs.length&&refs.every(k=>Object.hasOwn(x,k)&&Number.isSafeInteger(x[k])&&x[k]>0&&x[k]<=1e7)?x:null;
 }catch{return null;}
}
function install(app,{requireAuth,env=process.env}){
 const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'public','catalog_marazzi.json.gz'))));
 const refs=raw.map(x=>'Marazzi|'+x.reference);
 if(new Set(refs).size!==refs.length||!refs.length)throw Error('Marazzi references invalid');
 const prices=validated(env.MARAZZI_PUBLIC_2027_GZ_B64,refs);
 const candidate=validated(env.MARAZZI_NET_2027_GZ_B64,refs);
 const net=candidate&&prices&&refs.every(k=>candidate[k]<=prices[k])?candidate:null;
 const protect=(_req,res,next)=>{res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});next();};
 app.get('/api/catalogue-prices/marazzi',protect,requireAuth,(_req,res)=>prices?res.json({period:'2027',prices}):res.status(503).json({error:'Tarif Marazzi non activé.'}));
 app.get('/api/purchase-conditions/marazzi',protect,requireAuth,(_req,res)=>net?res.json({period:'2027',net}):res.status(404).json({error:'Conditions d’achat Marazzi non configurées.'}));
}
module.exports={install,validated};

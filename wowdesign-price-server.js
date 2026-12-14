'use strict';
const fs=require('node:fs'),path=require('node:path');
const {validated}=require('./marazzi-price-server');
function install(app,{requireAuth,env=process.env}){
 const data=JSON.parse(fs.readFileSync(path.join(__dirname,'public','catalog_wowdesign.json'),'utf8'));
 const refs=data.filter(p=>p.pricingStatus==='manufacturer-authenticated').map(p=>'WOW Design|'+p.reference);
 if(!refs.length||new Set(refs).size!==refs.length||data.some(p=>p.manufacturer!=='WOW Design'||!/^\d{5,6}$/.test(p.reference)))throw Error('Références WOW Design invalides.');
 const prices=validated(env.WOWDESIGN_PUBLIC_2026_06_GZ_B64,refs);
 const protect=(_req,res,next)=>{res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});next();};
 app.get('/api/catalogue-prices/wowdesign',protect,requireAuth,(_req,res)=>prices?res.json({period:'2026-06',prices}):res.status(503).json({error:'Tarif public WOW Design non activé.'}));
}
module.exports={install};

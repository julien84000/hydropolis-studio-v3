'use strict';
const {validRates}=require('./public/tile-freight');
function install(app,{requireAuth,env=process.env}){
 let terms=null;try{const x=JSON.parse(env.TILE_FREIGHT_SASSUOLO_2026||'null');if(validRates(x))terms=x;}catch{}
 app.get('/api/purchase-conditions/tile-freight',(_req,res,next)=>{
  res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});next();
 },requireAuth,(_req,res)=>terms?res.json(terms):res.status(404).json({error:'Barème de transport carrelage non configuré.'}));
}
module.exports={install};

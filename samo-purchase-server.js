'use strict';
const fs=require('node:fs'),path=require('node:path');
const dateKey=now=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
function settings(raw){
 if(!raw||raw.length>2048)return null;
 try{
  const x=JSON.parse(raw);
  if(!x||!['undetermined','public','net'].includes(x.francoBasis))return null;
  if(!['standard','exposition'].every(k=>Array.isArray(x[k])&&x[k].length===2&&x[k].every(p=>Number.isFinite(p)&&p>=0&&p<=100)))return null;
  if(!['franco','port'].every(k=>Number.isFinite(x[k])&&x[k]>=0&&x[k]<=1e7))return null;
  return {standard:x.standard,exposition:x.exposition,franco:x.franco,port:x.port,francoBasis:x.francoBasis};
 }catch{return null;}
}
function calculate(items,catalog,config,mode='standard',now=new Date()){
 if(!config)return {status:'not-configured'};
 if(dateKey(now)<catalog.effectiveDate)return {status:'tariff-not-active'};
 if(!Array.isArray(items)||items.length<1||items.length>400||!['standard','exposition'].includes(mode))return {status:'invalid'};
 let gross=0,net=0;
 const factor=config[mode].reduce((f,p)=>f*(1-p/100),1);
 for(const item of items){
  const row=typeof item?.reference==='string'?catalog.rows.get(item.reference):null;const qty=item?.quantity;
  if(!row?.active||!Number.isInteger(row.cents)||!Number.isInteger(qty)||qty<1||qty>999)return {status:'invalid'};
  gross+=row.cents*qty;
  net+=Math.round(row.cents*factor)*qty;
 }
 if(config.francoBasis==='undetermined')return {status:'franco-basis-review',netPurchase:net/100,estimatedFreight:null};
 const amount=config.francoBasis==='net'?net:gross;
 return {status:'estimated',netPurchase:net/100,estimatedFreight:amount>=Math.round(config.franco*100)?0:config.port};
}
function install(app,{requireAuth,requireAdmin,env=process.env}){
 const config=settings(env.HYDRO_SAMO_PURCHASE_POLICY);
 let saved;
 app.post('/api/samo/purchase-estimate',requireAuth,requireAdmin,(req,res)=>{
  res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});
  if(!config)return res.status(503).json({status:'not-configured'});
  if(!saved){
   const src=JSON.parse(fs.readFileSync(path.join(__dirname,'public','samo-reference-index.json'),'utf8'));
   saved={effectiveDate:src.effectiveDate,rows:new Map(src.rows.map(x=>[x.ref,x]))};
  }
  const result=calculate(req.body?.items,saved,config,req.body?.mode);
  return res.status(result.status==='invalid'?400:200).json(result);
 });
}
module.exports={settings,calculate,install};

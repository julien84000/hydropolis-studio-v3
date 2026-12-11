'use strict';
const fs=require('node:fs');
const path=require('node:path');
const MAX=16000;
function load(input, refs){
 if(typeof input!=='string'||input.length>MAX||!/^[a-z0-9+/]+={0,2}$/i.test(input))return null;
 try{
  const {period,prices,crateCents}=JSON.parse(Buffer.from(input,'base64'));
  if(period!=='2027-01'||!Number.isInteger(crateCents)||crateCents<=0||crateCents>100000||!prices||Array.isArray(prices))return null;
  if(Object.keys(prices).length!==refs.length||!refs.every(r=>Object.hasOwn(prices,r)&&Number.isInteger(prices[r])&&prices[r]>0&&prices[r]<=1000000))return null;
  return {period,prices:Object.fromEntries(refs.map(r=>[r,prices[r]])),crateCents};
 }catch{return null}
}
function install(app,{requireAuth,encoded=process.env.ZERO42_TARIFF_2027_B64}){
 const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'public/catalog_41zero42.json'),'utf8'));
 const priceList=load(encoded,rows.map(r=>r.reference));
 app.get('/api/catalogue-prices/41zero42',(req,res,next)=>{
  res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});
  next();
 },requireAuth,(req,res)=>priceList?res.json(priceList):res.status(503).json({error:'Tarif 41zero42 non configuré.'}));
}
function installPurchaseConditions(app,{requireAuth,env=process.env}){
 const {readRate}=require('./treemme-purchase-server');
 app.get('/api/purchase-conditions/41zero42',requireAuth,(_req,res)=>{
  res.set({'Cache-Control':'private, no-store, max-age=0','Vary':'Authorization'});
  const rate=readRate(env.ZERO42_PURCHASE_DISCOUNT);
  if(rate===null)return res.status(404).json({error:'Remise d’achat 41zero42 non renseignée.'});
  return res.json({purchaseDiscount:rate});
 });
}
module.exports={install,load,installPurchaseConditions};

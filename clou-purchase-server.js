'use strict';
const fs=require('node:fs'),path=require('node:path');
const keys=['discountStandard','discountExposition','franco','portStandard','portBaignoireSimple','portBaignoireDouble','portClever','francoCuvettes'];
function settings(raw){
 if(!raw||raw.length>3500)return null;
 try{const x=JSON.parse(raw);
 if(!x||keys.some(k=>!Number.isFinite(x[k])||x[k]<0)||x.discountStandard>100||x.discountExposition>100||!Number.isInteger(x.francoCuvettes)||x.francoCuvettes<2)return null;return x;}catch{return null;}
}
const cents=x=>Math.round(x*100);
function classify(p){
 if(p.category==='Baignoires')return p.reference==='CL/05.60020'?'double':'baignoire-a-confirmer';
 if(p.category==='Toilettes et bidets'&&/\b(?:toilette|wc|cuvette)\b/i.test(p.designation)&&!/^(?:assise|abattant|set|bidet|support|pi[eè]ce)/i.test(p.designation))return /^clever$/i.test(p.collection)?'clever':'cuvette';
 return 'standard';
}
function calculate(items,catalog,config,mode='standard'){
 if(!config)return {status:'not-configured'};
 if(!Array.isArray(items)||items.length<1||items.length>400||!['standard','exposition'].includes(mode))return {status:'invalid'};
 let net=0,quantity=0;const kinds={double:0,'baignoire-a-confirmer':0,'baignoire-simple':0,clever:0,cuvette:0,standard:0};
 for(const item of items){
  const p=item&&catalog.get(item.reference);const qty=item?.quantity;
  if(!p||!Number.isInteger(qty)||qty<1||qty>999)return {status:'invalid'};
  const discount=mode==='exposition'?config.discountExposition:config.discountStandard;
  net+=Math.round(cents(p.price)*(1-discount/100))*qty;quantity+=qty;
  kinds[p.clouBathType==='single'?'baignoire-simple':classify(p)]+=qty;
 }
 const result=(fee,status='estimated')=>({status,netPurchase:net/100,estimatedFreight:fee===null?null:fee/100});
 const wc=kinds.cuvette+kinds.clever,baths=kinds.double+kinds['baignoire-a-confirmer']+kinds['baignoire-simple'];
 if(baths===1&&quantity===1){
  if(kinds.double)return result(cents(config.portBaignoireDouble));
  if(kinds['baignoire-simple'])return result(cents(config.portBaignoireSimple));
  return result(null,'review');
 }
 if(baths)return result(null,'review');
 if(wc>=config.francoCuvettes&&wc===quantity)return result(0);
 if(wc>=config.francoCuvettes&&wc!==quantity)return result(null,'review');
 if(wc===1&&kinds.clever&&quantity===1)return result(cents(config.portClever));
 if(wc>=2||kinds.clever)return result(null,'review');
 return result(net>=cents(config.franco)?0:cents(config.portStandard));
}
function install(app,{requireAuth,requireAdmin,env=process.env}){
 const config=settings(env.HYDRO_CLOU_PURCHASE_POLICY);
 let saved;
 app.post('/api/clou/purchase-estimate',requireAuth,requireAdmin,(req,res)=>{
  res.set({'Cache-Control':'private, no-store, max-age=0','Pragma':'no-cache','Surrogate-Control':'no-store','Vary':'Authorization'});
  if(!config)return res.status(503).json({status:'not-configured'});
  if(!saved)saved=new Map([1,2,3,4,5].flatMap(i=>JSON.parse(fs.readFileSync(path.join(__dirname,'public','clou','catalog-'+i+'.json'),'utf8'))).map(x=>[x.reference,x]));
  const result=calculate(req.body?.items,saved,config,req.body?.mode);
  return res.status(result.status==='invalid'?400:200).json(result);
 });
}
module.exports={settings,calculate,install};

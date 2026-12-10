'use strict';
function readRate(value){
  if(typeof value!=='string'||!/^\d{1,3}(?:\.\d{1,4})?$/.test(value.trim()))return null;
  const n=Number(value);
  return n>=0&&n<=100?n:null;
}
function install(app,{requireAuth,env=process.env}){
  app.get('/api/purchase-conditions/treemme',requireAuth,(_req,res)=>{
    res.set({'Cache-Control':'private, no-store, max-age=0','Vary':'Authorization'});
    const rate=readRate(env.TREEMME_PURCHASE_DISCOUNT);
    if(rate===null)return res.status(404).json({error:'Remise d’achat Treemme non renseignée.'});
    res.json({purchaseDiscount:rate});
  });
}
module.exports={install,readRate};

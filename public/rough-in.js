/* Required components are reconciled on add AND on every project load. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.HydroRoughIn=factory();
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  const norm=v=>String(v||'').replace(/\s/g,'').toUpperCase();
  const qty=v=>Math.max(1,Math.min(999,Math.floor(Number(v)||1)));
  function reconcile(records,lookup,make){
    let changed=false;const remove=new Set(),add=[];
    const parents=new Map(records.filter(p=>p&&!p.accessoryFor&&!p.requiredRoughIn).map(p=>[p.id,p]));
    for(const p of records){
      if(p.requiredRoughIn&&!parents.has(p.accessoryFor)){remove.add(p);changed=true;}
    }
    for(const p of parents.values()){
      if(/lefroy\s*brooks/i.test(p.manufacturer||''))continue;
      // Guided Alpi already validates and persists its explicitly chosen priced component.
      // Old Alpi orders must continue to use their saved tariff, not the current catalogue.
      if(p.manufacturer==='Alpi' && p.configuratorType==='alpi-configured')continue;
      const canonical=lookup(p);
      const treemmeChoice=p.manufacturer==='Treemme'&&p.configuratorType==='treemme-electronic'&&p.treemmeChosenBody===p.internalReference;
      const source=treemmeChoice || (p.manufacturer==='Alpi' && canonical?.alpiTariffStatus) ? p : (canonical||p);
      const ref=String(source.internalReference||'').trim(),price=Number(source.internalPrice);
      // An unpriced or unverified component must never become a free quote line.
      if(!ref||!Number.isFinite(price)||price<=0)continue;
      const bodySource=lookup({manufacturer:p.manufacturer,reference:ref});
      // Hotbath agreement follows the selected collection, not obsolete source-list discounts.
      // Archie uses 50+10+10 successive = 59.5%; all other Hotbath collections 55%.
      const hotbath=p.manufacturer==='Hotbath';
      const chosenSeries=String(p.hotbathSelectedCollection||'');
      const series=/^Archie$/i.test(chosenSeries||String(p.collection||''))?'Archie':'standard';
      const bodyDiscount=hotbath?(series==='Archie'?59.5:55):
        bodySource?.purchaseDiscount??source.internalPurchaseDiscount??source.purchaseDiscount??p.purchaseDiscount;
      if(/^alpi$/i.test(p.manufacturer||'')&&(!bodySource||Number(bodySource.price)!==price))continue;
      if(p.internalReference!==ref||p.internalPrice!==price){p.internalReference=ref;p.internalPrice=price;changed=true;}
      const base=Number(source.price),full=Number(source.totalPrice);
      if(Number.isFinite(base)&&full>base&&Math.abs(full-base-price)<.03){
        for(const field of ['price','totalPrice','catalogPrice','catalogTotalPrice']){
          if(Math.abs(Number(p[field])-full)<.03){p[field]=base;changed=true;}
        }
      }
      const linked=records.filter(x=>x.accessoryFor===p.id&&(x.requiredRoughIn||norm(x.reference)===norm(ref)));
      let child=linked.find(x=>norm(x.reference)===norm(ref));
      for(const x of linked){if(x!==child){remove.add(x);changed=true;}}
      if(!child){child=make({...bodySource,manufacturer:p.manufacturer,reference:ref,price,totalPrice:price,purchaseDiscount:bodyDiscount,hotbathSelectedCollection:hotbath?series==='Archie'?'Archie':'':undefined},p.roomId,p.id);add.push(child);changed=true;}
      const fields={reference:ref,roomId:p.roomId,accessoryFor:p.id,requiredRoughIn:true,mandatoryAccessory:true,
        quantity:qty(p.quantity),quantityPerParent:1,purchaseDiscount:bodyDiscount,
        designation:`Corps d’encastrement obligatoire – réf. ${ref}`};
      if(hotbath)fields.hotbathSelectedCollection=series==='Archie'?'Archie':'';
      for(const [k,v] of Object.entries(fields)){if(child[k]!==v){child[k]=v;changed=true;}}
    }
    return {records:records.filter(p=>!remove.has(p)).concat(add),added:add,changed};
  }
  return {reconcile};
});

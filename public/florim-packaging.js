(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;if(root)root.HydroFlorimPackaging=api;})(typeof window==='object'?window:null,function(){
 'use strict';
 const labels={VOX128:'Caisse bois 160 × 320',VOX129:'Caisse bois 120 × 240',VOX138:'Caisse 120 × 120, 24 pièces',VOX139:'Caisse 120 × 120, 48 pièces',VOX140:'Palette 120 × 120, 9 mm',VOX147:'Caisse bois 120 × 280'};
 function eligible(p){
  const m=String(p.format||'').trim().match(/^(\d+(?:[.,]\d+)?)\s*[X×]\s*(\d+(?:[.,]\d+)?)(?:X?\s|$)/i);
  if(!m)return false;
  const [a,b]=m.slice(1).map(v=>Number(v.replace(',','.')));
  return Math.min(a,b)>=120||([80,240].includes(a)&&a+b===320);
 }
 function calculate(products,{index=null,cents=null,quantity=p=>p.quantity}={}){
  const groups=new Map(),pending=new Set();
  for(const p of products){
   if(p?.configuratorType!=='florim-2027'||!['Florim','CEDIT'].includes(p.manufacturer))continue;
   const key=p.manufacturer+'|'+p.reference, entry=index?.[key], code=entry?.[0],capacity=entry?.[1],cost=cents?.[code],qty=Number(quantity(p));
   if(!Object.hasOwn(labels,code)||!Number.isFinite(capacity)||capacity<=0||!Number.isInteger(cost)||cost<=0||!Number.isFinite(qty)||qty<=0){
    if(eligible(p))pending.add(key);continue;
   }
   const g=groups.get(key);
   if(g){g.qty+=qty;continue;}
   groups.set(key,{roomId:p.roomId,sourceProductId:p.id,label:labels[code],reference:code,sourceReference:p.reference,manufacturer:p.manufacturer,capacity,qty,cost,designation:'Emballage '+p.manufacturer+' · '+labels[code]+' (réf. '+p.reference+')'});
  }
  let totalCents=0;
  const rows=[...groups.values()].map(({qty,capacity,cost,...r})=>{
   const count=Math.ceil(qty/capacity-1e-9);
   totalCents+=count*cost;
   return {...r,qty:count,unit:cost/100,total:count*cost/100};
  });
  return {rows,pending:[...pending],total:totalCents/100};
 }
 return {calculate,labels};
});

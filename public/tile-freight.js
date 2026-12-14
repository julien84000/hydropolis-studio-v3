(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;if(root)root.HydroTileFreight=api;})(typeof window==='object'?window:null,function(){
 'use strict';
 const makers=['Florim','CEDIT','Marazzi','41zero42','Fioranese'];
 const formats=['240x320','160x320','120x280','120x120','80x180'];
 const tiers=[1500,3000,8000,15000,22000];
 const num=v=>typeof v==='string'&&v.trim()!==''||typeof v==='number'?Number(typeof v==='string'?v.replace(',','.'):v):NaN;
 const round=(n,d=2)=>Number(n.toFixed(d));
 const frame=d=>Array.isArray(d)&&d.length===2&&d.every(x=>Number.isFinite(x)&&x>0)?[...d].sort((a,b)=>a-b).join('x'):'';
 function dimensions(p){const x=String(p.format||'').match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)/i);return x?x.slice(1).map(num):[];}
 const knownMaker=p=>makers.includes(p?.manufacturer);
 function validRates(x){
  const pos=v=>Number.isSafeInteger(v)&&v>0&&v<1000000;
  return !!x&&Array.isArray(x.weight)&&x.weight.length===5&&x.weight.every(pos)&&pos(x.truck)&&pos(x.pickup)&&!!x.crates&&Object.keys(x.crates).length===formats.length&&formats.every(k=>pos(x.crates[k]));
 }
 function calculate(products,{index={},rates=null,quantity=p=>p.quantity,input={}}={}){
  const groups=new Map(),missing=[],unknownCrates=new Set(),auto={};let weight=0,hasKnownWeight=false,tarePending=false;
  for(const p of products||[]){
   if(!knownMaker(p))continue;
   const qty=num(quantity(p));if(!(qty>0))continue;
   const key=p.manufacturer+'|'+p.reference, form=frame(dimensions(p));const data=index[key];
   const g=groups.get(key)||{key,format:form,qty:0,pk:0};
   g.qty+=qty;
   if(data?.[0]>0)g.pk+=Math.ceil(qty/data[0]-1e-8);
   groups.set(key,g);
  }
  for(const g of groups.values()){
   const row=index[g.key];if(!row||!g.pk){missing.push(g.key);if(!g.format||big(g.format))unknownCrates.add(g.key);continue;}
   const [step,kg,d,pack,per,tare,full,ext]=row;
   const f=frame(d)||g.format;g.format=f;g.boxWeight=kg;g.packageFormat=frame(ext);
   g.containers=Number.isInteger(per)&&per>0?Math.ceil(g.pk/per):0;
   let m=g.pk*kg;
   if(g.containers&&tare>0)m+=g.containers*tare;
   else if(pack!=='crate'||!tare)tarePending=true;
   // A discrepancy between nominal box and the printed full weight is not double counted.
   if(g.containers&&full>0&&g.pk%per===0)m=Math.max(m,g.containers*full);
   g.kg=round(m,3);weight+=g.kg;hasKnownWeight=true;
   if(pack==='crate'){
    if(formats.includes(f)&&g.containers>0)auto[f]=(auto[f]||0)+g.containers;
    else unknownCrates.add(g.key);
   }else if(!pack&&(!f||big(f)))unknownCrates.add(g.key);
  }
  const override=num(input.grossKg),fullTruck=!!input.fullTruck;
  const knownOverride=override>0&&override<=50000;
  const gross=knownOverride?override:(!missing.length&&hasKnownWeight?round(weight,3):null);
  // Gazzotti collects even single-supplier loads. Keep a minimum of one stop,
  // while multiple real stops can be entered without guessing from brand count.
  const rawPickups=input.pickups,requested=num(rawPickups);
  const pickup=(rawPickups==null||String(rawPickups).trim()===''||requested===0)?1:requested;
  const hasPickups=Number.isSafeInteger(pickup)&&pickup>=1&&pickup<=100;
  const useManual=input.confirmCrates===true;
  const crateCounts=useManual?Object.fromEntries(formats.map(k=>[k,normalizeCount(input.crates?.[k])])):auto;
  const extra=num(input.extraEuro),extraCents=(useManual&&extra>=0&&extra<=100000)?Math.round(extra*100):0;
  let base=null,crates=null,pickupCost=null,estimate=null,total=null;
  if(groups.size&&validRates(rates)){
   if(gross!==null&&(gross<=22000||fullTruck)){
    const i=tiers.findIndex(t=>gross<=t);
    base=fullTruck?Math.round(gross*rates.truck/1000):(i<2?rates.weight[i]:Math.round(gross*rates.weight[i]/1000));
   }
   crates=Object.entries(crateCounts).reduce((a,[k,n])=>a+rates.crates[k]*n,extraCents);
   pickupCost=hasPickups?pickup*rates.pickup:null;
   if(base!==null)estimate=round((base+crates+(pickupCost||0))/100);
   if(base!==null&&hasPickups&&(useManual||!unknownCrates.size))total=estimate;
  }
  return {hasRows:!!groups.size,groups:[...groups.values()],missing,unknownCrates:[...unknownCrates],gross,weight:round(weight,3),knownOverride,tarePending:!knownOverride&&tarePending,
   base:base===null?null:base/100,crates:crates===null?null:crates/100,pickupCost:pickupCost===null?null:pickupCost/100,crateCounts,estimate,total,fullTruck,pickups:hasPickups?pickup:null,hasPickups,configured:validRates(rates)};
 }
 function normalizeCount(x){const v=num(x);return Number.isSafeInteger(v)&&v>=0&&v<=300?v:0;}
 function big(f){const [x,y]=f.split('x').map(Number);return (x>=120&&y>=120)||f==='80x180';}
 return {calculate,knownMaker,validRates,formats,tiers};
});

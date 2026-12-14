(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.HydroGeodisPacking=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const rounded=(x,d)=>Number(x.toFixed(d));
function fromProject(rows,index,quantity){
 const missing=[];let cartons=0,grossCartons=0,covered=0;
 for(const p of rows){
  const q=Number(quantity(p));
  if(!valid(q))continue;
  const code=p.manufacturer+'|'+p.reference, entry=index?.[code];
  if(!valid(entry?.[0])||!valid(entry?.[1])){
   missing.push({maker:p.manufacturer||'',ref:p.reference||'',label:p.designation||''});continue;
  }
  const boxes=Math.ceil(q/entry[0]-1e-8);
  if(boxes<1){missing.push({maker:p.manufacturer||'',ref:p.reference||'',label:p.designation||''});continue;}
  cartons+=boxes;grossCartons+=boxes*entry[1];covered++;
 }
 return {covered,cartons,grossCartons:rounded(grossCartons,3),missing};
}
function fromPackages(rows){
 let kg=0,m3=0,weightComplete=rows.length>0,volumeComplete=rows.length>0;
 for(const p of rows){
  const qty=Number.isSafeInteger(p.qty)&&p.qty>0?p.qty:0;
  if(qty&&valid(p.weightKg))kg+=qty*p.weightKg;else weightComplete=false;
  if(qty&&[p.lengthCm,p.widthCm,p.heightCm].every(valid))m3+=qty*p.lengthCm*p.widthCm*p.heightCm/1e6;
  else volumeComplete=false;
 }
 return {weightKg:rounded(kg,3),volumeM3:rounded(m3,4),weightComplete,volumeComplete};
}
return {fromProject,fromPackages};
});

'use strict';

const {renderHotbathFinish,recolor,isLightNeutral}=require('./hotbath-finish-render');

// A reflective metal highlight still belongs to the product. Only keep large,
// flat, enclosed paper-white openings untouched (e.g. behind a looped hose).
function enclosedWhiteOpenings(p,mask,w,h){
 const skip=new Uint8Array(mask.length),seen=new Uint8Array(mask.length);
 const queue=new Int32Array(mask.length);
 function paper(i){
  const k=i*4;
  return mask[i]&&p[k]>=251&&p[k+1]>=251&&p[k+2]>=251&&Math.max(p[k],p[k+1],p[k+2])-Math.min(p[k],p[k+1],p[k+2])<=3;
 }
 for(let i=0;i<mask.length;i++){
  if(seen[i]||!paper(i))continue;
  let head=0,tail=0,x0=w,x1=0,y0=h,y1=0;
  const push=j=>{if(!seen[j]&&paper(j)){seen[j]=1;queue[tail++]=j;}};
  push(i);
  while(head<tail){
   const j=queue[head++],x=j%w,y=(j-x)/w;
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
   if(x>0)push(j-1);if(x<w-1)push(j+1);
   if(y>0)push(j-w);if(y<h-1)push(j+w);
  }
  if(Math.min(x1-x0,y1-y0)>=Math.max(14,.03*Math.min(w,h))&&tail>=Math.max(180,.0012*mask.length)){
   for(let j=0;j<tail;j++)skip[queue[j]]=1;
  }
 }
 return skip;
}

// The coordinates are anchored to the verified 400×600 factory crops.
// No guessed material mask is used on other products or photographs.
const profiles=Object.freeze({
 '/alpi-official-media/b804d61daaf4ada7b18e.webp': [
  [[210,145],[216,140],[225,141],[230,149],[232,174],[230,186],[225,191],[214,190],[210,183],[210,165]],
  [[222,104],[232,104],[240,111],[240,122],[236,129],[229,131],[223,125],[221,113]]
 ],
 '/alpi-model-media/lo41100-cr.webp': [
  [[155,123],[164,118],[181,114],[200,110],[224,109],[234,110],[244,114],[250,124],[249,135],[244,141],[225,146],[204,149],[180,151],[165,148],[158,143],[166,138],[165,131],[161,126]]
 ]
});

function keepMaterial(polygons,x,y){
 return polygons.some(poly=>{
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
   const [xi,yi]=poly[i],[xj,yj]=poly[j];
   if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
  }
  return inside;
 });
}

function recolorAlpi(p,mask,target,w,h,mode,polygons){
 const openings=mode==='studio'?enclosedWhiteOpenings(p,mask,w,h):null;
 const rgb=target.rgb,s=Math.min(.92,Math.max(0,target.strength));
 const lightFinish=(rgb[0]+rgb[1]+rgb[2])/3>210;
 let count=0;
 for(let i=0;i<mask.length;i++){
  if(!mask[i]||openings?.[i])continue;
  const k=i*4,r=p[k],g=p[k+1],b=p[k+2];
  if(p[k+3]<160)continue;
  const x=i%w,y=(i-x)/w;
  if(keepMaterial(polygons,(x+.5)*400/w,(y+.5)*600/h))continue;
  const l=.2126*r+.7152*g+.0722*b;
  const t=Math.max(0,(l-158)/97);
  const dark=l<45?.30+.70*l/45:1;
  const mix=Math.min(.93,(s+(isLightNeutral(r,g,b)&&!lightFinish?.07:0))*dark);
  for(let c=0;c<3;c++){
   // Tint the body and keep a soft specular highlight, not a pure chrome stripe.
   const scale=Math.min(1.43,Math.max(.22,l/157));
   const base=Math.min(255,rgb[c]*scale);
   const sheen=lightFinish?.42:.22;
   const coloured=base+(255-base)*sheen*t*t*t;
   p[k+c]=Math.round(p[k+c]*(1-mix)+coloured*mix);
  }
  count++;
 }
 return count;
}

function renderAlpiFinish(bytes,target,source){
 const profile=Object.hasOwn(profiles,source)?profiles[source]:null;
 if(!profile)return renderHotbathFinish(bytes,target);
 return renderHotbathFinish(bytes,target,undefined,(p,mask,t,w,h,mode)=>
  w===400&&h===600?recolorAlpi(p,mask,t,w,h,mode,profile):recolor(p,mask,t)
 );
}
module.exports={renderAlpiFinish};

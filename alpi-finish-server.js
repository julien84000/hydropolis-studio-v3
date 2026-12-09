'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const axios=require('axios');
const media=require('./public/alpi-project-visual');
const {renderHotbathFinish}=require('./hotbath-finish-render');
function install(app,{assertPublicHttpUrl,readRemote,render=renderHotbathFinish}={}){
 let busy=false;
 const cache=new Map();
 let bytesCached=0;
 app.get('/api/alpi-finish-simulation',async(req,res)=>{
  const src=media.simulationSource(req.query.source),code=media.targetCode(req.query.finish);
  const target=Object.hasOwn(media.targets,code)?media.targets[code]:null;
  if(!src||!target)return res.status(400).json({error:'Photo ou finition Alpi non prise en charge'});
  const key=src+'|'+code;
  const send=bytes=>res.type('image/png').set('Cache-Control','private, max-age=3600').send(bytes);
  if(cache.has(key))return send(cache.get(key));
  if(busy)return res.status(429).json({error:'Une simulation est déjà en cours. Réessayer.'});
  busy=true;
  try{
   let bytes;
   if(src.startsWith('/')){
    bytes=await fs.readFile(path.join(__dirname,'public',src.split('/')[1],path.basename(src)));
   }else if(readRemote){
    bytes=await readRemote(src);
   }else{
    await assertPublicHttpUrl(src);
    const r=await axios.get(src,{responseType:'arraybuffer',timeout:12000,maxContentLength:3*1024*1024,maxRedirects:0,headers:{'Accept':'image/*'}});
    if(!/^image\/(?:png|jpeg|webp|avif)\b/i.test(String(r.headers['content-type']||'')))return res.status(415).json({error:'Ressource non image'});
    bytes=Buffer.from(r.data);
   }
   const out=await render(bytes,target);
   if(!out.ok)return res.status(422).json({error:'Simulation indisponible sur cette photo · photo d’origine conservée.'});
   if(out.bytes.length<=1024*1024){
     while((bytesCached+out.bytes.length>5*1024*1024||cache.size>=30)&&cache.size){
      const oldest=cache.keys().next().value;bytesCached-=cache.get(oldest).length;cache.delete(oldest);
     }
     cache.set(key,out.bytes);bytesCached+=out.bytes.length;
   }
   return send(out.bytes);
  }catch{return res.status(502).json({error:'Simulation Alpi momentanément indisponible'})}
  finally{busy=false;}
 });
}
module.exports=install;

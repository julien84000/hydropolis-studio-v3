'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {gunzip}=require('node:zlib'),{promisify}=require('node:util');
const unzip=promisify(gunzip);
const media=require('./public/treemme-media');
const {renderHotbathFinish}=require('./hotbath-finish-render');
function install(app,{publicDir,safeRemoteGet,requestLimit}){
 let indexPromise,worker=null,queued=0;
 const cache=new Map(),pending=new Map();
 let bytesCached=0;
 function index(){
  if(!indexPromise)indexPromise=Promise.all(['catalog_treemme','treemme-product-media'].map(async name=>
    JSON.parse(await unzip(await fs.readFile(path.join(publicDir,name+'.json.gz')))))).then(([rows,payload])=>{
    media.hydrate(rows,payload);
    return new Map(rows.flatMap(r=>{const spec=media.simulationInput(r);return spec?[[r.reference,spec]]:[];}));
   }).catch(err=>{indexPromise=null;throw err;});
  return indexPromise;
 }
 function render(ref,spec){
  if(cache.has(ref))return Promise.resolve(cache.get(ref));
  if(pending.has(ref))return pending.get(ref);
  if(queued>=4)return null;
  queued++;
  const next=Promise.resolve(worker).catch(()=>{}).then(async()=>{
   let data;
   if(spec.source.startsWith('/treemme/media/')){
    const filename=path.join(publicDir,spec.source.slice(1));
    if((await fs.stat(filename)).size>3*1024*1024)throw Error('Source trop lourde');
    data=await fs.readFile(filename);
   }else{
    const r=await safeRemoteGet(spec.source,{responseType:'arraybuffer',timeout:6500,maxContentLength:3*1024*1024});
    if(!/^image\/(?:png|jpeg|webp)/i.test(String(r.headers['content-type']||'')))throw Error('Source non image');
    data=Buffer.from(r.data);
   }
   const result=await renderHotbathFinish(data,spec.target);
   if(result.ok&&result.bytes.length<=1024*1024){
    cache.set(ref,result.bytes);bytesCached+=result.bytes.length;
    while(cache.size>32||bytesCached>8*1024*1024){const old=cache.keys().next().value;bytesCached-=cache.get(old).length;cache.delete(old);}
    return result.bytes;
   }
   return null;
  }).finally(()=>{queued--;pending.delete(ref);});
  worker=next;pending.set(ref,next);
  return next;
 }
 app.get('/api/treemme-finish-simulation/:reference',requestLimit(32,60000,'treemme-finish'),async(req,res)=>{
  const ref=req.params.reference;
  if(!/^[A-Z0-9]{6,24}$/.test(ref))return res.sendStatus(400);
  try{
   const spec=(await index()).get(ref);
   if(!spec)return res.sendStatus(404);
   const p=render(ref,spec);
   if(!p)return res.status(429).set('Retry-After','2').end();
   const bytes=await p;
   if(!bytes)return res.sendStatus(422);
   res.type('png').set('Cache-Control','public, max-age=3600').send(bytes);
  }catch{return res.sendStatus(502);}
 });
}
module.exports={install};

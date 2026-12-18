'use strict';
const fs=require('node:fs'),vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {test}=require('node:test');
const media=require('../public/alpi-project-visual');
const official=require('../public/official-media');
const catalogue=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/catalog_alpi_supplier.json.gz'))));
const chosen=catalogue.find(x=>x.reference==='LG14600POI');
function guide(){
 const sandbox={window:{HydroAlpiProjectVisual:media},URL,fetch:async p=>{try{const d=JSON.parse(fs.readFileSync(__dirname+'/../public'+p.split('?')[0],'utf8'));return {ok:true,json:async()=>d};}catch{return {ok:false,status:404};}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../public/alpi-configurator.js'),'utf8'),sandbox);
 return sandbox.window.HydroAlpiConfigurator;
}
test('Le Grand POI keeps the exact model chrome photograph but never claims the exact finish',async()=>{
 const api=guide();await api.loadPhotos();
 const group=api.makeGroups(catalogue).find(g=>g.variants.some(x=>x.reference===chosen.reference));
 const photo=api.projectPhoto(chosen,group);
 assert.equal(photo.image,'/alpi-model-media/lg14600-cr.webp');
 assert.equal(photo.imageFinishMatch,'model-only');
 assert.match(photo.alpiPhotoReference.replace(/\s/g,''),/^LG14600CR$/);
 assert(!media.photoFields({kind:'model',match:'official-facade-preview',image:photo.image}).image);
 const row={...chosen,...photo};assert(media.supports(row));assert.equal(media.view(row).scope,'model');
 assert(media.setMode(row,'simulation'));assert.match(media.view(row).src,/finish=POI&rev=2$/);
 assert.match(media.view(row).caption,/non contractuel/);
 assert.equal(row.image,photo.image);assert.equal(row.price,chosen.price);
 assert.equal(row.reference,chosen.reference);assert.equal(row.finishCode,'POI');
 assert(media.setMode(row,'photo'));assert.equal(media.view(row).src,photo.image);assert(!row.imageSimulation);
 assert(!media.supports({...row,imageFinishMatch:'exact'}));
 assert(!media.supports({...row,reference:'PO003POSMBO'}));
 assert(!media.supports({...row,customImage:true}));
 assert(official.allowed('/alpi-pdf-media/lo41861.webp',row));
});
test('Simulation accepts only photos on the Alpi asset host or known local catalogue paths',()=>{
 for(const bad of ['https://localhost/a.jpg','https://alpirubinetterie.com:1111/wp-content/uploads/a.jpg','https://evil.alpirubinetterie.com/wp-content/uploads/a.jpg','/alpi-pdf-media/../../x.webp','https://alpirubinetterie.com/wp-content/uploads/a.jpg?url=http://localhost','https://alpirubinetterie.com/wp-content/uploads/f.pdf'])assert.equal(media.source(bad),'');
 assert.equal(media.targetCode('OI'),'POI');
 assert.equal(media.source('/alpi-pdf-media/lo41861.webp'),'/alpi-pdf-media/lo41861.webp');
});
test('Simulation endpoint uses Alpi palette and reuses a completed image',async()=>{
 const express=require('express'),app=express();let renders=0;
 require('../alpi-finish-server')(app,{readRemote:async()=>Buffer.from('test'),render:async(_,target)=>{
  assert.equal(target.label,'Or anglais PVD');renders++;
  return {ok:true,bytes:Buffer.from('generated-png')};
 }});
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
 try{
  const path='http://127.0.0.1:'+server.address().port+'/api/alpi-finish-simulation';
  const i='https://alpirubinetterie.com/wp-content/uploads/2022/09/LG14600_F-400x600.jpg';
  assert.equal((await fetch(path+'?source=https://example.com/a.jpg&finish=POI')).status,400);
  const u=path+'?source='+encodeURIComponent(i)+'&finish=POI';
  const r=await fetch(u);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/png');
  assert.equal(await r.text(),'generated-png');
  assert.equal(await (await fetch(u)).text(),'generated-png');assert.equal(renders,1);
 }finally{await new Promise(r=>server.close(r));}
});
test('Sidebar import left no overlay control; purchase-conditions API remains untouched',()=>{
 const app=fs.readFileSync(require.resolve('../public/app.js'),'utf8');
 assert.doesNotMatch(app,/alpiPrivateImportBtn|choosePrivateAlpiImport/);
 assert.match(app,/HydroAlpiProjectVisual\?\.mount/);
 assert.match(app,/alpi\.caption/);
 assert.match(app,/api\/purchase-conditions\/alpi/);
});

test('London chrome detail keeps the same working manufacturer URL as its catalogue tile',async()=>{
 const api=guide();await api.loadPhotos();
 const row=catalogue.find(x=>x.reference==='LO41100CR');
 const group=api.makeGroups(catalogue).find(g=>g.variants.some(x=>x.reference===row.reference));
 const card=api.displayPhoto(row,group),detail=media.view({...row,...api.projectPhoto(row,group)});
 assert.equal(card.kind,'exact');
 assert.equal(detail.scope,'exact');
 assert.match(detail.src,/^\/alpi-(official|model)-media\/.*\.webp$/);
 assert.equal(detail.src,media.displaySource(card.image));
 assert.equal(detail.original,card.image);
 assert.match(media.fallbackUrl(detail.src),/^\/api\/image-proxy\?url=/);
 assert.equal(media.fallbackUrl('/api/alpi-finish-simulation?source=a'),'');
});

test('London POR simulation uses local copies while project photos keep the manufacturer originals',async()=>{
 const api=guide();await api.loadPhotos();
 const groups=api.makeGroups(catalogue);
 const {renderHotbathFinish}=require('../hotbath-finish-render');
 for(const base of ['LO41100','LO89163']){
  const row=catalogue.find(x=>x.reference===base+'POR');
  const group=groups.find(g=>g.variants.some(x=>x.reference===row.reference));
  const configured={...row,...api.projectPhoto(row,group)};
  assert(media.supports(configured));
  assert.match(configured.image,/^https:\/\/alpirubinetterie\.com\//);
  assert.match(media.view(configured).src,/^\/alpi-(official|model)-media\/.*\.webp$/);
  const sim=new URL(media.urlFor(configured),'http://localhost');
  const copy='/alpi-model-media/'+base.toLowerCase()+'-cr.webp';
  assert.equal(sim.searchParams.get('source'),copy);
  assert.equal(sim.searchParams.get('finish'),'POR');
  const result=await renderHotbathFinish(fs.readFileSync(require.resolve('../public'+copy)),media.targets.POR);
  assert(result.ok&&result.count>20000);
 }
});

test('Bundled Alpi media are real WebP, match the manufacturer URL and preserve the original',()=>{
 const index=require('../public/alpi-official-media-index');
 const {createHash}=require('node:crypto');
 assert(Object.keys(index).length>=50);
 for(const [remote,copy] of Object.entries(index)){
  assert.equal(media.source(remote),remote);
  assert.equal(copy,'/alpi-official-media/'+createHash('sha256').update(remote).digest('hex').slice(0,20)+'.webp');
  const bytes=fs.readFileSync(require.resolve('../public'+copy));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
 }
 const [remote,copy]=Object.entries(index).find(([url])=>!url.includes('LO41100_')&&!url.includes('LO89163_')&&!url.includes('LG14600_'));
 const saved={manufacturer:'Alpi',image:remote,imageFinishMatch:'model-only',finishCode:'BR'};
 const view=media.view(saved);
 assert.equal(view.src,copy);
 assert.equal(view.original,remote);
 assert.equal(media.simulationSource(saved.image),copy);
 assert.equal(media.source('/alpi-official-media/00000000000000000000.webp'),'');
 assert.equal(media.view({...saved,customImage:true}).src,remote);
});

test('London bronze tints chrome reflections without colouring white hand showers or the studio backdrop',async()=>{
 const {renderAlpiFinish}=require('../alpi-finish-render');
 const {renderHotbathFinish}=require('../hotbath-finish-render');
 const {createCanvas,loadImage}=require('@napi-rs/canvas');
 async function frame(bytes){
  const img=await loadImage(bytes),c=createCanvas(img.width,img.height),ctx=c.getContext('2d');
  ctx.drawImage(img,0,0);
  return ctx.getImageData(0,0,img.width,img.height).data;
 }
 const source='/alpi-official-media/b804d61daaf4ada7b18e.webp';
 const bytes=fs.readFileSync(require.resolve('../public'+source));
 const original=await frame(bytes);
 const old=await frame((await renderHotbathFinish(bytes,media.targets.BR)).bytes);
 const rendered=await renderAlpiFinish(bytes,media.targets.BR,source);
 assert(rendered.ok);
 const result=await frame(rendered.bytes);
 const pixel=(data,x,y)=>Array.from(data.subarray((y*400+x)*4,(y*400+x)*4+4));
 for(const [x,y] of [[15,15],[390,590],[220,162],[232,116]])assert.deepEqual(pixel(result,x,y),pixel(original,x,y));
 let neutralChrome=0,converted=0;
 for(let y=245;y<514;y++)for(let x=174;x<210;x++){
  const p=pixel(old,x,y),v=pixel(result,x,y);
  if(p[0]>=226&&Math.max(...p.slice(0,3))-Math.min(...p.slice(0,3))<=4 && v[0]-v[2]>=15 && v[0]<=225){converted++;}
  if(p[0]>=226&&Math.max(...p.slice(0,3))-Math.min(...p.slice(0,3))<=4)neutralChrome++;
 }
 assert(converted>=1500&&converted<neutralChrome);
 const other=await renderAlpiFinish(bytes,media.targets.BR,'/alpi-official-media/unreviewed.webp');
 assert.deepEqual(await frame(other.bytes),old);
 const london='/alpi-model-media/lo41100-cr.webp',second=fs.readFileSync(require.resolve('../public'+london));
 const gold=await renderAlpiFinish(second,media.targets.POR,london);
 assert(gold.ok);
 assert.deepEqual(pixel(await frame(gold.bytes),208,128),pixel(await frame(second),208,128));
});

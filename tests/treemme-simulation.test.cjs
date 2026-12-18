'use strict';
const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib');
const a=require('node:assert/strict'),{test}=require('node:test');
const media=require('../public/treemme-media');
const dir=path.join(__dirname,'../public');
const rows=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(dir,'catalog_treemme.json.gz'))));
const data=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(dir,'treemme-product-media.json.gz'))));
media.hydrate(rows,data);
const row=ref=>rows.find(x=>x.reference===ref);
test('Treemme photo catalogue Romantica par référence complète, sans manette VE à la place de PV',()=>{
 for(const r of ['IT3601CCPVZZ','IT3606CCPVZZ','IT3607CCPVZZ']){
  const p=row(r);a.equal(p.imageFinishMatch,'exact');a.equal(p.treemmeImageReference,r);a.match(p.image,new RegExp(r.toLowerCase()+'\\.webp$'));
 }
});
test('Simulation Treemme uniquement sur photo vérifiée du même modèle ; photo exacte et photo manuelle prioritaires',()=>{
 const p=row('IT3601DZPVZZ');a.equal(p.imageFinishMatch,'model-only');
 a.equal(p.treemmeImageReference,'IT3601CCPVZZ');
 a.equal(media.simulationUrl(p),'/api/treemme-finish-simulation/IT3601DZPVZZ?rev=2');
 a.equal(media.simulationUrl(row('IT3601CCPVZZ')),'');
 a.equal(media.simulationUrl({...p,treemmeImageComposition:media.composition(row('IT3607CCPVZZ'))}),'');
 a.equal(media.simulationUrl({...p,treemmeHandleCode:'K2'}),'');
 const saved={...p,treemmeVisualMode:'simulation'};a.equal(media.applyProjectImage(saved,p),true);
 a.equal(saved.image,media.simulationUrl(p));a.equal(saved.imageFinishMatch,'simulation');
 const exact=row('IT3601CCPVZZ');a.equal(media.projectImage({...exact,treemmeVisualMode:'simulation'},exact).src,exact.image);
 a.equal(media.projectImage({...saved,customImage:true,image:'/custom.webp'},p).src,'/custom.webp');
});
test('Endpoint bounded reference-only; renders an actual image and refuses unknown/all-exact source',async()=>{
 const express=require('express'),app=express();
 require('../treemme-finish-server').install(app,{publicDir:dir,safeRemoteGet:()=>{throw Error('Network forbidden in test')},requestLimit:()=> (req,res,next)=>next()});
 const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s));});
 const base='http://127.0.0.1:'+server.address().port+'/api/treemme-finish-simulation/';
 try{
  a.equal((await fetch(base+'IT3601CCPVZZ')).status,404);
  a.equal((await fetch(base+'UNKNOWNREF')).status,404);
  a.equal((await fetch(base+'https%3A%2F%2Fexample.com')).status,400);
  const p=await fetch(base+'IT3601DZPVZZ?url=http://localhost/');
  a.equal(p.status,200);a.match(p.headers.get('content-type'),/^image\/png/);
  const buffer=Buffer.from(await p.arrayBuffer());
  a.equal(buffer.subarray(1,4).toString(),'PNG');a.ok(buffer.length>500);
  const {createCanvas,loadImage}=require('@napi-rs/canvas');
  async function pixels(data,x,y){const picture=await loadImage(data),c=createCanvas(picture.width,picture.height);const ctx=c.getContext('2d');ctx.drawImage(picture,0,0);return [...ctx.getImageData(x,y,1,1).data];}
  const source=fs.readFileSync(path.join(dir,'treemme/media/it3601ccpvzz.webp'));
  for(const [x,y] of [[180,37],[207,135],[5,5]])a.deepEqual(await pixels(buffer,x,y),await pixels(source,x,y));
  a.notDeepEqual(await pixels(buffer,175,84),await pixels(source,175,84));
  a.deepEqual(buffer,Buffer.from(await (await fetch(base+'IT3601DZPVZZ')).arrayBuffer()));
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
test('Catalogue drawing follows exact SKU across client technical export without overwriting existing plans',()=>{
 for(const r of ['IT3601CCPVZZ','IT3606CCPVZZ','IT3607CCPVZZ','IT3601DZPVZZ']){
  const p=row(r);a.equal(p.drawingType,'image');a.match(p.drawingUrl,/^\/treemme\/drawings\/[a-f0-9]{16}\.webp$/);
  a.equal(fs.readFileSync(path.join(dir,p.drawingUrl)).subarray(8,12).toString(),'WEBP');
  a.match(p.drawingLabel,/Plan coté fabricant/);
  const old={manufacturer:'Treemme',reference:r,drawingUrl:'/manual' };
  media.applyDocuments(old,data);a.equal(old.drawingUrl,'/manual');
  const model=require('../public/dossier-technique').collect({rooms:[{id:'room',title:'Bain'}],selected:[{...p,roomId:'room'}]});
  a.ok(model.rooms.flatMap(x=>x.items).flatMap(x=>x.docs).some(x=>x.url===p.drawingUrl));
 }
});
test('Kea marble and crystal illustrations stay distinct, never substituted in the client dossier',()=>{
 const marble=row('IT7A16CCK1ZZ'),crystal=row('IT7A16CCR2ZZ');
 for(const p of [marble,crystal]){
  a.equal(p.treemmeImageKind,'handle-illustration');
  a.equal(p.imageFinishMatch,'model-only');
  a.equal(media.simulationUrl(p),'');
  a.equal(media.projectImage(p,p).src,'');
 }
 a.notEqual(marble.image,crystal.image);
});

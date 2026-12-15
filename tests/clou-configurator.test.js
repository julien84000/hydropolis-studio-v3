'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {groups,filter}=require('../public/clou-configurator');
const {calculate,settings}=require('../clou-purchase-server');
const manifest=require('../public/catalog_manifest.json');
const chunks=manifest.chunks.filter(c=>c.file.startsWith('clou/'));
const rows=chunks.flatMap(c=>{const x=require('../public/'+c.file);assert.equal(x.length,c.count);return x});
test('Clou: import exhaustif des lignes unitaires au prix exploitable',()=>{
 assert.equal(rows.length,1105);
 assert.equal(new Set(rows.map(r=>r.reference)).size,rows.length);
 assert.ok(rows.every(r=>r.manufacturer==='Clou'&&r.price>0&&r.price===r.totalPrice));
 for(const {label} of groups.slice(1)){
  const p=filter(rows,label)[0];assert.ok(p,label);
  assert.ok(filter(rows,label,p.collection,p.reference,p.finish).some(x=>x.reference===p.reference));
 }
 assert.equal(filter(rows,'Nouveaux produits').length,110);
 assert.equal(rows.find(p=>p.reference==='CL/02.01030').price,716.10);
 assert.ok(rows.find(p=>p.reference==='CL/04.01070.21').technicalSheetUrl);
 assert.match(rows.find(p=>p.reference==='CL/04.01070.21').image,/cl-04-01070-21/i);
});
const cfg=settings(JSON.stringify({discountStandard:30,discountExposition:55,franco:160,portStandard:12,portBaignoireSimple:82,portBaignoireDouble:151,portClever:89,francoCuvettes:4}));
const products=new Map([['A',{price:159.99,category:'Meubles'}],['B',{price:160,category:'Meubles'}],['C',{price:160.01,category:'Meubles'}],['D',{price:400,category:'Toilettes et bidets',designation:'cuvette',collection:'Clever'}],['E',{price:400,category:'Baignoires',reference:'CL/05.60020'}]]);
test('Clou: franco inclusif sur le prix d’achat net; port spécifique ou confirmation',()=>{
 for(const [reference,fee] of [['A',12],['B',0],['C',0]])assert.equal(calculate([{reference,quantity:1}],products,{...cfg,discountStandard:0}).estimatedFreight,fee);
 assert.equal(calculate([{reference:'E',quantity:1}],products,cfg).estimatedFreight,151);
 assert.equal(calculate([{reference:'D',quantity:4}],products,cfg).estimatedFreight,0);
 assert.equal(calculate([{reference:'D',quantity:2}],products,cfg).status,'review');
 assert.equal(calculate([{reference:'B',quantity:1}],products,cfg,'exposition').netPurchase,72);
 assert.equal(calculate([{reference:'B',quantity:1}],products,null).status,'not-configured');
});

test('Clou : galerie et dessin exacts, pas une finition ni un hébergeur voisin',()=>{
 const {parseExactProduct}=require('../clou-media-server');
 const html='<h1>CL/01.12345</h1><div class="downloads"><ul><a href="https://clou.nl/wp-content/uploads/2026/01/CL_01.12345.pdf">Dimensional drawing detailed</a></ul></div>'
  +'<a data-fancybox="gallery" href="https://clou.nl/wp-content/uploads/2026/01/CL_01.12345.21.jpg">'
  +'<a data-fancybox="gallery" href="https://clou.nl.other.invalid/wp-content/uploads/2026/01/CL_01.12345.jpg">'
  +'<a data-fancybox="gallery" href="https://clou.nl/wp-content/uploads/2026/01/CL_01.12345.jpg">';
 assert.equal(parseExactProduct(html,'CL/01.12345.21'),null);
 const m=parseExactProduct(html,'CL/01.12345');
 assert.match(m.image,/\/CL_01\.12345\.jpg$/);
 assert.match(m.technicalSheetUrl,/\/CL_01\.12345\.pdf$/);
});

test('Clou : photos d’origine précises et serveur en secours sans URL libre', async ()=>{
 const {photoUrl}=require('../public/clou-configurator');
 const {photoCandidates,readPhoto}=require('../clou-media-server');
 const exact=rows.find(p=>p.reference==='IB/04.01141.20');
 assert.equal(photoUrl(exact.reference),'/api/clou/photo?ref=IB%2F04.01141.20');
 assert.equal(photoUrl('https://example.com/image.jpg'),'');
 assert.equal(photoCandidates({...exact,image:'https://clou.nl.example.com/wp-content/uploads/2026/01/photo.jpg'}).length,1);
 const attempts=[];
 const result=await readPhoto(exact,{get:async(url,options)=>{
   attempts.push(url);assert.equal(options.maxRedirects,0);
   if(attempts.length===1)return {data:Buffer.from('<html>'),headers:{'content-type':'text/html'}};
   return {data:Buffer.from([255,216,255]),headers:{'content-type':'image/jpeg'}};
 }});
 assert.equal(attempts.length,2);
 assert.equal(result.mime,'image/jpeg');
 for(const ref of ['CL/02.27011','IB/04.01141.20','CL/07.116.7038.67','IB/07.106.208.01.64']){
   const file=ref.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.webp';
   assert.equal(require('node:fs').readFileSync(require('node:path').join(__dirname,'../public/clou/verified',file)).toString('ascii',8,12),'WEBP');
 }
});

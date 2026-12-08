'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const cheerio=require('cheerio');
const Dornbracht=require('../public/dornbracht-configurator.js');
const installMedia=require('../dornbracht-media-server.js');
function products(){
 const mk=(reference,collection,designation,category,price,finish='',base=reference.split('-')[0])=>({
  manufacturer:'Dornbracht',reference,base,collection,designation,category,price,finish
 });
 return [
  mk('36860845-00','LISSÉ','Mitigeur monocommande de lavabo mural sans garniture d’écoulement','Lavabo',933.7,'Chrome','36860845'),
  mk('36860845-06','LISSÉ','Mitigeur monocommande de lavabo mural sans garniture d’écoulement','Lavabo',1395.1,'Platine brossé','36860845'),
  mk('3586097090','ARTICLES GÉNÉRIQUES','Mitigeur monocommande mural à encastrer','Autres',257.3,''),
  mk('3581697090','ARTICLES GÉNÉRIQUES','Mitigeur monocommande mural à encastrer mitigeur à droite','Autres',441.8,''),
  mk('20705882-42','TARA','Mélangeur lavabo à 3 trous','Lavabo',1500,'Bronze brossé','20705882')
 ];
}
test('Dornbracht prices: exact tariff variants and correct visual hierarchy',()=>{
 const i=Dornbracht.indexRows(products());
 assert.equal(i.originals.length,5);
 assert.equal(i.collections.get('LISSÉ').rows.length,2);
 const categories=i.collections.get('LISSÉ').categories;
 assert.ok(categories.has('Mitigeurs et mélangeurs'));
 const model=categories.get('Mitigeurs et mélangeurs').models.get('36860845');
 assert.equal(model.variants.length,2);
 assert.equal(model.variants[0].price,933.7);
 assert.equal(Dornbracht.mayNeedBody(model.variants[0]),true);
 assert.equal(Dornbracht.mayNeedBody(i.byRef.get('3586097090')),false);
});
test('Dornbracht FR: only documented, French-page-verified, priced accessories are selectable',()=>{
 const i=Dornbracht.indexRows(products());
 const a=Dornbracht.accessoryOptions({accessories:[
  {reference:'3586097090',label:'Standard',francePageVerified:true},
  {reference:'3581697090',label:'Mitigeur à droite',francePageVerified:false},
  {reference:'9999999999',label:'Autre',francePageVerified:true}
 ]},i.byRef);
 assert.equal(a[0].selectable,true);
 assert.equal(a[0].row.price,257.3);
 assert.equal(a[1].selectable,false,'Missing French product page must block this option');
 assert.equal(a[2].selectable,false,'No fabricated SKU or price');
});
test('Dornbracht server: necessary accessories are extracted only from manufacturer group',()=>{
 const urls={};
 const api=installMedia({get:(route,fn)=>urls[route]=fn});
 assert.ok(urls['/api/dornbracht-product-config']);
 assert.equal(api.safeSku('36860845-00'),true);
 assert.equal(api.safeSku('http://evil.test'),false);
 assert.equal(api.safeImage('https://evil.test/image.webp'),'');
 const $=cheerio.load('<html><head><title>LISSÉ - Chrome</title></head><body>'+
  '<h3>Accessoires nécessaires</h3><div>'+
  '<a href="https://www.dornbracht.com/fr-fr/produits/3586097090/standard">Mitigeur mural à encastrer</a>'+
  '<a href="https://www.dornbracht.com/fr-fr/produits/3581697090/droite">Mitigeur à droite</a>'+
  '</div><h3>Informations techniques</h3><a href="https://www.dornbracht.com/fr-fr/produits/1234567890/autre">Autre</a></body></html>');
 const options=api.accessoriesFromHtml($);
 assert.deepEqual(options.map(x=>x.reference),['3586097090','3581697090']);
 assert.equal(api.validRefPage(cheerio.load('<title>LISSÉ</title><body>Référence article 36 860 845-00</body>'),
    'https://www.dornbracht.com/fr-fr/produits/36860845-00','36860845-00'),true);
});
test('Dornbracht UI loads before app and has direct launcher',()=>{
 const fs=require('fs'),path=require('path'),base=path.join(__dirname,'../public');
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 const app=fs.readFileSync(path.join(base,'app.js'),'utf8');
 const js=fs.readFileSync(path.join(base,'dornbracht-configurator.js'),'utf8');
 assert.ok(html.indexOf('dornbracht-configurator.js')<html.indexOf('src="app.js'));
 assert.ok(html.includes('dornbracht-configurator.css'));
 assert.ok(app.includes('function launchDornbrachtConfigurator('));
 assert.ok(app.includes('function addDornbrachtConfigured('));
 assert.ok(app.includes('dornbracht-direct-open'));
 assert.ok(js.includes('/api/dornbracht-product-config'));
});

test('Dornbracht FAB-DIS 2026: no price omitted and every listed finish preserved in the model index',()=>{
 const fs=require('fs'),path=require('path');
 const rows=Array.from({length:9},(_,i)=>JSON.parse(fs.readFileSync(
  path.join(__dirname,'../public/catalog_dornbracht_'+(i+1)+'.json'),'utf8'))).flat();
 assert.equal(rows.length,8996);
 assert.equal(rows.filter(p=>!(Number(p.price)>0)).length,0);
 const emptyFinish=rows.filter(p=>!p.finish);
 assert.equal(emptyFinish.length,452);
 const idx=Dornbracht.indexRows(rows);
 assert.equal(idx.originals.length,8996);
 const main=idx.collections.get('LISSÉ').categories.get('Mitigeurs et mélangeurs').models.get('36860845');
 assert.ok(main.variants.some(p=>p.reference==='36860845-00'&&p.price===933.7));
 assert.equal(new Set(main.variants.map(p=>p.reference)).size,main.variants.length);
 assert.equal(new Set(idx.byRef.keys()).size,8996);
});
test('Dornbracht fast thumbnails do not load accessory verification and do not rebuild grid on image arrival',()=>{
 const fs=require('fs'),path=require('path');
 const ui=fs.readFileSync(path.join(__dirname,'../public/dornbracht-configurator.js'),'utf8');
 const backend=fs.readFileSync(path.join(__dirname,'../dornbracht-media-server.js'),'utf8');
 const css=fs.readFileSync(path.join(__dirname,'../public/dornbracht-configurator.css'),'utf8');
 assert.ok(ui.includes("boundedFetch('/api/dornbracht-product-media?reference='"));
 assert.ok(ui.includes("boundedFetch('/api/dornbracht-product-config?reference='"));
 assert.ok(ui.includes('function updateModelPhoto(ref)'));
 assert.ok(ui.includes("previews=PHOTO_CACHE"));
 assert.ok(ui.includes("data-dornbracht-finish"));
 assert.ok(ui.includes("$$('[data-dornbracht-finish]')"));
 assert.ok(backend.includes("route(lookupImage)"));
 assert.ok(backend.includes("route(lookup)"));
 assert.ok(css.includes(".dornbracht-finish-tile.active"));
});

test('Dornbracht exact audited TARA-42 cache is fast, scoped to one finish and expiring',async()=>{
 const lookups=[];
 const http={get:async url=>{lookups.push(url);throw Error('offline')}};
 const install=stamp=>installMedia({get(){}},{http,now:()=>Date.parse(stamp)});
 const current=install('2026-12-08T15:00:00Z');
 const result=await current.lookup('20713882-42');
 assert.equal(result.reference,'20713882-42');
 assert.deepEqual(result.accessories,[]);
 assert.equal(result.verifiedAt,'2026-12-08');
 assert.equal(lookups.length,0);
 await assert.rejects(current.lookup('20713882-00'));
 assert.equal(lookups.length,1);
 await assert.rejects(install('2027-01-08T01:00:00Z').lookup('20713882-42'));
 assert.equal(lookups.length,2);
});

test('Dornbracht preview and full verification share exact page; transient accessory failures can be retried',async()=>{
 const refs=[];
 const parent='36860845-00',child='3586097090';
 let failChild=true;
 const api=installMedia({get(){}},{http:{get:async(url,{timeout,signal})=>{
  assert.equal(timeout,5000);
  assert.ok(signal instanceof AbortSignal);
  const ref=url.split('/').pop();refs.push(ref);
  if(ref===child&&failChild)throw Error('timeout');
  const required=ref===parent?'<h3>Accessoires nécessaires</h3><div><a href="/fr-fr/produits/'+child+'">Standard</a></div>':'';
  return {data:'<title>Produit Dornbracht '+ref+'</title><body>Référence article '+ref+required+'</body>'};
 }}});
 const [pic,first]=await Promise.all([api.lookupImage(parent),api.lookup(parent)]);
 assert.deepEqual(pic.accessories,[]);
 assert.equal(first.accessories[0].francePageVerified,false);
 assert.deepEqual(refs,[parent,child],'No duplicate main product request');
 failChild=false;
 const second=await api.lookup(parent);
 assert.equal(second.accessories[0].francePageVerified,true);
 assert.deepEqual(refs,[parent,child,child],'Retry only the specific failed French page');
 assert.equal(api.validRefPage(cheerio.load('<title>Product '+parent+'</title><body>'+parent+'</body>'),
  'https://www.dornbracht.com/fr-fr/produits/'+parent+'0',parent),false);
});

test('all shipped TARA previews are SKU-specific and do not call the supplier',async()=>{
 const fs=require('node:fs'),assets=require('../public/dornbracht-verified-tara');
 const api=installMedia({get(){}},{http:{get:async()=>assert.fail('preverified photo fetched supplier at runtime')},now:()=>Date.parse('2026-12-08T15:00:00Z')});
 assert(Object.keys(assets).length>=10);
 const chosen=await api.lookup('20705882-46');
 assert.match(chosen.title,/Champagne brossé/);
 assert.equal(chosen.image,'/dornbracht-verified/20705882-46.webp');
 assert.deepEqual(chosen.accessories,[]);
 for(const [key,value] of Object.entries(assets)){
  assert.equal(key,value.reference);
  const bytes=fs.readFileSync(require('node:path').join(__dirname,'../public',value.image));
  assert.equal(bytes.subarray(8,12).toString(),'WEBP');
 }
 assert.notEqual(chosen.sourceImage,assets['20705882-00'].sourceImage);
});
test('photo lookup does not accept a generic hero on the exact product page',async()=>{
 const api=installMedia({get(){}},{http:{get:async()=>({data:`<title>Produit TARA</title><body>Référence article 20705892-46
   <img fetchpriority="high" src="https://media.cdn.dornbracht.com/v/generic/chrome.webp" alt="Modèle 20705892-00">
   <img src="https://media.cdn.dornbracht.com/v/exact/finish.webp" alt="Champagne brossé - 20 705 892-46">
   </body>`})}});
 assert.equal((await api.lookup('20705892-46')).image,'https://media.cdn.dornbracht.com/v/exact/finish.webp');
});
test('Dornbracht photo-only snapshot does not approve any accessory selection',async()=>{
 const calls=[];
 const api=installMedia({get(){}},{now:()=>Date.parse('2026-12-08T15:00:00Z'),http:{get:async(url)=>{
  calls.push(url);
  return {data:'<title>Produit TARA</title><body>Référence article 13512892-42<h3>Accessoires nécessaires</h3></body>'};
 }}});
 const photo=await api.lookupImage('13512892-42');
 assert.equal(photo.image,'/dornbracht-verified/13512892-42.webp');
 assert.equal(calls.length,0);
 await assert.rejects(api.lookup('13512892-42'),/Liste des accessoires/);
 assert.equal(calls.length,1);
});
test('Dornbracht placeholder page cannot be mistaken for an explicit empty accessory list',async()=>{
 const api=installMedia({get(){}},{http:{get:async()=>({data:'<title>bec déverseur</title><body><main>Référence article 13 512 892-10 Blanc mat<br>Serie: Description: Détails produit</main></body>'})}});
 const photo=await api.lookupImage('13512892-10');
 assert.equal(photo.image,'');
 await assert.rejects(api.lookup('13512892-10'),/Liste des accessoires/);
});

test('VAIA prepared photos serve exact finishes with no accessory approval',async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const photos=require('../public/dornbracht-prepared-photos');
 const chosen=photos.get('20705809-46');
 assert.equal(chosen.image,'/dornbracht-verified/20705809-46.webp');
 assert.match(chosen.sourceImage,/\/u5rRnCea\//);
 assert.equal(photos.get('20705809-46').photoOnly,true);
 const variantList=Object.keys(photos.entries).filter(key=>key.startsWith('20705809-'));
 assert.equal(variantList.length,10);
 assert(variantList.every(key=>fs.statSync(path.join(__dirname,'../public',photos.get(key).image)).size>2000));
 assert.equal(new Set(variantList.map(key=>photos.get(key).sourceImage)).size,10);
 assert(Object.keys(photos.entries).length>=650);
 assert.equal(photos.get('20705809-XX'),null);
 const calls=[];
 const api=installMedia({get(){}},{http:{get:async url=>{
  calls.push(url);
  return {data:'<title>VAIA Champagne brossé</title><body>Référence article 20705809-46<h3>Accessoires nécessaires</h3></body>'};
 }}});
 assert.equal((await api.lookupImage('20705809-46')).image,chosen.image);
 assert.equal(calls.length,0);
 await assert.rejects(api.lookup('20705809-46'),/Liste des accessoires/);
 assert.equal(calls[0],chosen.manufacturerUrl);
});

test('one French product page seeds sibling photo cache without seeding accessory verification',async()=>{
 const refs=[];
 const parent='36860845-00',other='36860845-46';
 const make=()=>{
  const d=[null];const put=value=>{d.push(value);return d.length-1;};
  const image=(id,type='Product Image A (PA)')=>put({
   type:put(type), medium:put({url:put('https://media.cdn.dornbracht.com/v/'+id+'////fit-in:300x100000')})
  });
  const variant=(ref,code,id,type)=>({
   productNumber:put(ref),variantCode:put(code),formattedProductNumber:put(ref),
   images:put([image(id,type)]),title:put('Photo '+ref)
  });
  const details=put({...variant(parent,'00','ExampleA'),
   variants:put([put(variant(other,'46','ExampleB')),put(variant('12345678-46','46','OtherABC')),put(variant('36860845-06','06','SwatchA','Price List Image (PL)'))])});
  d[0]=['ShallowReactive',put({data:put(['ShallowReactive',put({['pdp-init:fr:fr:'+parent]:put({details})})])})];
  return '<script type="application/json" id="__NUXT_DATA__">'+JSON.stringify(d)+'</script>';
 };
 const service=installMedia({get(){}},{http:{get:async url=>{
  const ref=url.split('/').pop();refs.push(ref);
  if(ref!==parent)throw Error('offline');
  return {data:'<title>Dornbracht '+parent+'</title><body>Référence article '+parent+'</body>'+make()};
 }}});
 const photo=await service.lookupImage(parent);
 assert.equal(photo.relatedPhotos.length,2);
 assert.match((await service.lookupImage(other)).image,/\/ExampleB\//);
 assert.deepEqual(refs,[parent]);
 // Document retrieval and compatibility use the exact finish, not its sibling.
 await assert.rejects(service.lookupImage(other,{documents:true}));
 await assert.rejects(service.lookup(other));
 assert.deepEqual(refs,[parent,other,other]);
});

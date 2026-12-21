'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),test=require('node:test');
const {extractProductMedia,officialAsset,officialPage,catalogueSources}=require('../zucchetti-finish-server');
const seed=require('../public/zucchetti-finish-media.json');
const example='https://www.zucchettidesign.it/en/products/zpa418';
const photo='https://assets.zucchettidesign.it/uploads/_jpg1200/3267807/ZPA418.P31.jpg';
const basePhoto='https://assets.zucchettidesign.it/uploads/_jpg1200/4167599/ZPA418_2026-06-23-091809_evdx.jpg';
const swatch='https://assets.zucchettidesign.it/uploads/_webp600/49468/P31.webp';
function fixture({duplicate=false,wrong=false}={}){
 const d=[];
 function add(x){const i=d.length;d.push(x);return i;}
 const field=(data)=>add(Object.fromEntries(Object.entries(data).map(([k,v])=>[k,add(v)])));
 const asset=field({jpegs:photo,title:'ZPA418 P31'});
 const chrome=field({jpegs:basePhoto,title:'ZPA418'});
 const material=field({webp0:swatch,title:'P31'});
 const finish=add({code:add('P31'),swatch:add([material])});
 const primary=add({partName:add('Primaria'),swatch:add(true),finishing:add([finish])});
 const videos=add([]), variant=add({sku:add('ZPA418.P31'),mainImage:add([wrong?chrome:asset]),parts:add([primary])});
 const baseline=add({sku:add('ZPA418'),mainImage:add([chrome]),parts:videos});
 const different=add({sku:add('ZPA419.P31'),mainImage:add([duplicate?asset:chrome]),parts:videos});
 add({__typename:add('zucchetti_Product'),url:add(example),variants:add([variant,baseline,different])});
 return '<script type="application/json" id="__NUXT_DATA__">'+JSON.stringify(d)+'</script>';
}
test('exact product SVG-free CDN photo and swatch originate from the declared variant',()=>{
 const allowed=new Set(['ZPA418.P31','ZPA418']);
 const data=extractProductMedia(fixture(),example,allowed);
 assert.deepEqual(data.variants['ZPA418.P31'],{image:photo,swatch});
 assert.equal(data.variants.ZPA418.image,basePhoto);
 assert.equal(Object.keys(data.variants).length,2);
 assert.equal(extractProductMedia(fixture(),example.replace('418','419'),allowed),null);
 assert.equal(extractProductMedia(fixture(),example,new Set(['ZPA418.P3'])),null);
});
test('a different or shared photo never masquerades as an exact finish',()=>{
 assert.deepEqual(extractProductMedia(fixture({wrong:true}),example,new Set(['ZPA418.P31'])).variants['ZPA418.P31'],{swatch});
 assert.deepEqual(extractProductMedia(fixture({duplicate:true}),example,new Set(['ZPA418.P31','ZPA419.P31'])).variants['ZPA418.P31'],{swatch});
 assert.equal(officialAsset('https://assets.zucchettidesign.it.evil.example/uploads/P31.jpg'),'');
 assert.equal(officialAsset('https://assets.zucchettidesign.it/images/P31.jpg'),'');
 assert.equal(officialPage(example.replace('www.zucchettidesign.it','evil.example')),'');
 assert.equal(officialPage('https://www.zucchettidesign.it/en/products/../../x'),'');
 const known=catalogueSources([{base:'ZPA418',reference:'ZPA418.P31',manufacturerUrl:example},{base:'ZPA419',reference:'ZPA419.P31',manufacturerUrl:'https://example.net'}]);
 assert.deepEqual([...known.get('ZPA418').get(example)],['ZPA418.P31']);
 assert.equal(known.get('ZPA419'),undefined);
});
test('official seed and guide respect nominal SKU and distinguish photograph from swatch',()=>{
 const dir=path.join(__dirname,'..','public');
 const win={};vm.runInNewContext(fs.readFileSync(path.join(dir,'manufacturer-guide.js'),'utf8'),{window:win});
 const api=win.HydroManufacturerGuide, media={collections:{models:{Zucchetti:{ZPA418:basePhoto}}},zucchetti:seed};
 const gold={manufacturer:'Zucchetti',base:'ZPA418',reference:'ZPA418.P31',finishCode:'P31',finish:'PVD British Gold brossé',price:620};
 assert.equal(api.findModelVisual('Zucchetti',gold,gold.base,media).image,photo);
 assert.match(api.finishTiles('Zucchetti',[gold],gold.reference,gold.base,media),/3267807\/ZPA418.P31.jpg/);
 const legacy={...gold,reference:'ZLEG1.P31',base:'ZLEG1'};
 assert.equal(api.findModelVisual('Zucchetti',legacy,legacy.base,media).match,'missing');
 assert.match(api.finishTiles('Zucchetti',[legacy],legacy.reference,legacy.base,media),/Échantillon fabricant \(pas une photo du produit\)/);
 assert.ok(Object.keys(seed.models).length>=20);
 assert.equal(Object.keys(seed.models.ZPA418.variants).length,12);
 const catalogue=fs.readdirSync(dir).filter(x=>/^catalog_zucchetti_\d+\.json$/.test(x)).flatMap(x=>JSON.parse(fs.readFileSync(path.join(dir,x))));
 const valid=catalogueSources(catalogue);
 for(const [key,model] of Object.entries(seed.models)){
  const permitted=valid.get(key)?.get(model.source);
  assert.ok(permitted,key+' trusted catalogue source');
  for(const [sku,entry] of Object.entries(model.variants)){
   assert.ok(permitted.has(sku),key+' '+sku+' nominal tariff SKU');
   if(entry.image)assert.equal(officialAsset(entry.image),entry.image);
   if(entry.swatch)assert.equal(officialAsset(entry.swatch),entry.swatch);
  }
 }
 assert.equal(catalogue.find(x=>x.reference===gold.reference).price,620);
});

'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),{test}=require('node:test');
const install=require('../dornbracht-media-server');
const docs=require('../public/dornbracht-technical-documents');
const photo=require('../public/dornbracht-verified-tara');
const ref='20705782-00';
const item=()=>({manufacturer:'Dornbracht',reference:ref});

test('MEM project hydration supplies the official drawing without overwriting existing or custom documents',()=>{
 const p={...item(),technicalSheetUrl:'https://existing.example.org/datasheet.pdf',installationGuideAsset:{file:'existing-guide'},includeDrawing:false};
 const original=docs.get(p);
 assert.ok(docs.hydrate([p]));
 assert.match(p.drawingUrl,/DOC-36184/);
 assert.equal(p.drawingType,'image');
 assert.equal(p.includeDrawing,false);
 assert.equal(p.technicalSheetUrl,'https://existing.example.org/datasheet.pdf');
 assert.equal(p.installationGuideUrl,undefined);
 assert.equal(docs.localPreview(p,original.installationGuide.url,1),'');
 assert.equal(docs.localPreview(p,original.drawing.url+'&from=previous',1),'/dornbracht-docs/20705782-00-drawing.webp');
 assert.equal(docs.localPreview({...p,customDrawing:true},original.drawing.url,1),'');
 assert.equal(docs.localPreview(p,'https://api-prod.dornbracht.com/v1/documents/download/fr/fr/%ZZ',1),'');
 assert.equal(docs.hydrate([{...p,reference:'20705782-06'}]),false);
 assert.equal(photo[ref].photoOnly,true);
 for(const file of [photo[ref].image,...['drawing','technicalSheet','installationGuide'].flatMap(k=>Object.values(original[k].previews))]){
  assert.equal(fs.readFileSync(path.join(__dirname,'../public',file)).subarray(8,12).toString(),'WEBP');
 }
});
test('Dornbracht structured document parser needs both exact PDP and same exact filename',()=>{
 const $=require('cheerio'),api=install({get(){}});
 const record=['ShallowReactive',1];
 const data=[record,{data:2},['ShallowReactive',3],{['pdp-init:fr:fr:'+ref]:4},{details:5},
  {productNumber:6,documents:7},ref,[8,13],{id:9,name:10,type:11,fileType:12},'DOC-36184',
  ref+' Schéma coté mm + inch.jpg','MasszeichnungJPGLink','jpg',
  {id:14,name:15,type:11,fileType:12},'DOC-99999','20705782-06 Other drawing.jpg'];
 const load=()=>$.load('<script id="__NUXT_DATA__" type="application/json">'+JSON.stringify(data)+'</script>');
 assert.deepEqual(Object.keys(api.technicalDocumentsFromPayload(load(),ref)),['reference','drawing']);
 data[6]='20705782-06';
 assert.equal(api.technicalDocumentsFromPayload(load(),ref),null);
});

test('all ten MEM finishes have a separate exact photo and drawing indexed',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const photos=require('../public/dornbracht-verified-tara');
 const docs=require('../public/dornbracht-technical-documents');
 const refs=Object.keys(photos).filter(x=>x.startsWith('20705782-')).sort();
 assert.equal(refs.length,10);
 for(const reference of refs){
  const photo=photos[reference],record=docs.get({manufacturer:'Dornbracht',reference});
  assert.equal(record.reference,reference);
  assert.match(new URL(record.drawing.url).searchParams.get('name'),new RegExp('^'+reference+' '));
  for (const asset of [record.drawing.previews[1],photo.image]){
   assert.ok(fs.existsSync(path.join(__dirname,'../public',asset)),asset);
   assert.match(asset,new RegExp(reference));
  }
  assert.equal(photo.photoOnly,true);
 }
});

'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const docs=require('../public/amphora-technical-documents');
const index=require('../public/amphora-technical-index');
test('official Reel product PDFs are associated with the exact base reference',()=>{
 assert.equal(Object.keys(index).length,55);
 assert.equal(Object.values(index).filter(x=>x.guide).length,39);
 const part=docs.lookup('RE044.BS');
 assert.match(part.drawing.url,/\/RE044TD\.pdf$/);
 assert.match(part.installationGuide.url,/ISTRUZIONI-RE044-R1\.pdf$/);
 assert.equal(part.installationGuide.pages,2);
 assert.deepEqual(docs.lookup('RE044.BB'),part);
 assert.notEqual(docs.lookup('RE002.EXT.BS').drawing.url,part.drawing.url);
 assert.equal(docs.lookup('RE009.BS').drawing,null,'do not use misleading RE010 from the source');
 assert.equal(docs.lookup('RE030.BS').drawing,null);
});
test('replace bad saved Amphora anchor; preserve inclusion and custom notice',()=>{
 const look=docs.lookup('RE044.BS');
 const item={manufacturer:'Amphora',reference:'RE044.BS',drawingUrl:'https://www.amphoradesign.it/prodotto/re044/#content',drawingType:'image',includeDrawing:true};
 docs.hydrate([item]);
 assert.equal(item.drawingUrl,look.drawing.url);
 assert.equal(item.drawingType,'pdf');
 assert.equal(item.includeDrawing,true);
 assert.equal(docs.pageCount(item,'installationGuide',item.installationGuideUrl),2);
 const custom={...item,installationGuideAsset:{file:'private-file'},installationGuideUrl:'https://example.test/guide.pdf'};
 docs.hydrate([custom]);
 assert.equal(custom.installationGuideUrl,'https://example.test/guide.pdf');
 assert.equal(docs.pageCount(custom,'installationGuide',custom.installationGuideUrl),1);
});
test('known public notices recover old product links and all prepared pages, but not different or private documents',()=>{
 const fs=require('node:fs'),path=require('node:path');
 for(const [sku,slug,pages] of [['RE044.BS','re044',2],['RE002L.EXT.BS','re002',8]]){
  const item={manufacturer:'Amphora',reference:sku,installationGuideUrl:'https://www.amphoradesign.it/prodotto/'+slug+'/#content'};
  docs.hydrate([item]);
  const canonical=docs.lookup(sku).installationGuide.url;
  assert.equal(item.installationGuideUrl,canonical);
  const local=docs.preparedGuide(item,canonical+'?download=1#page=1');
  assert.equal(local.length,pages);
  local.forEach((f,i)=>{
   assert.equal(f,'/amphora-docs/'+slug+'-guide-'+(i+1)+'.webp');
   const b=fs.readFileSync(path.join(__dirname,'../public',f));
   assert.equal(b.toString('ascii',8,12),'WEBP');
  });
  assert.deepEqual(docs.preparedGuide({...item,installationGuideAsset:{file:'private'}},canonical),[]);
  assert.deepEqual(docs.preparedGuide(item,'https://www.amphoradesign.it/wp-content/uploads/2025/06/another.pdf'),[]);
 }
});

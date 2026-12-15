'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ManufacturerAssetResolver,hostAllowed}=require('../official-assets-server');
const {models}=require('../public/sira_models.json');
const tariff=require('../public/sira_tariff_2027.json');
const verified=require('../sira-verified-media.json');

test('official Sira pigment images do not depend on a live request to manufacturer HTML',async()=>{
 let count=0;
 const resolver=new ManufacturerAssetResolver({request:async()=>{count++;throw Error('upstream offline');}});
 try{
  for(const model of models){
   const photos=[];
   assert.equal(verified[model.code].productUrl,model.productUrl);
   for(const color of Object.keys(tariff.colors)){
    const row=await resolver.sira({modelCode:model.code,color});
    assert.equal(row.finishMatch,'exact',model.code+'/'+color);
    assert.equal(row.finishCode,color);
    assert.ok(hostAllowed(row.image,'sira'));
    photos.push(row.image);
   }
   assert.equal(new Set(photos).size,Object.keys(tariff.colors).length,model.code);
  }
  assert.equal(count,0);
  const a=await resolver.sira({modelCode:'CR2',color:'OB'});
  assert.match(a.image,/08-CREEK-OB-1200x1498\.jpeg$/);
  assert.match(a.technicalSheetUrl,/Creek-Spec-Sheet-3\.pdf$/);
  assert.equal(tariff.skus.CR2OB[0],4650);
  const unknown=await resolver.sira({modelCode:'CR2',color:'UNKNOWN'});
  assert.equal(unknown.finishMatch,'generic');
  assert.notEqual(unknown.image,a.image);
  assert.equal(count,1);
 }finally{resolver.close();}
});

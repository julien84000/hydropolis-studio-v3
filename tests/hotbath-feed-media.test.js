'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const h=require('../public/hotbath-finish-media');
const feed=require('../public/hotbath-feed-media.json');
const tariff=require('../public/catalog_hotbath.json');
h.registerFeed(feed);
const selected={
 manufacturer:'Hotbath',collection:'Cobber',base:'CB095-15',reference:'CB095-15.BCP',finishCode:'BCP'
};
test('Official RSS exact image only attaches to the matching purchasable model and finish',()=>{
 assert.equal(feed.source,'https://hotbath.com/sitemap.xml?type=products');
 for(const item of Object.values(feed.models))for(const [finish,meta] of Object.entries(item.finishes)){
  assert(tariff.some(r=>r.base===item.model&&r.finishCode===finish&&r.manufacturer==='Hotbath'));
  assert.equal(h.publishedFeedPhoto(item.model,finish).src,meta.image);
  assert.equal(h.publishedFeedPhoto(item.model,finish).scope,'exact');
  assert.match(meta.sha256,/^[a-f0-9]{64}$/);assert(meta.bytes>=2500);
 }
 const copper=h.publishedFeedPhoto(selected.base,'BCP');
 assert.match(copper.src,/\/CB095\/CB095-15BCP_02\.png/);
 assert.equal(h.sameModel(copper.src,'CB095-15'),true);
 assert.equal(h.sameModel(copper.src,'CB095-18'),false);
 assert.equal(h.sameModel(copper.src.replace('CB095-15','CB095-18'),'CB095-15'),false);
 assert.equal(h.publishedFeedPhoto(selected.base,'CR').scope,'model');
 assert.equal(h.publishedFeedPhoto(selected.base,'BCP',src=>src!==copper.src).scope,'model');
});
test('Saved missing or illustrative media receives an exact published finish, without replacing verified or private photos',()=>{
 const exact=h.original(selected);
 assert.equal(exact.scope,'exact');
 assert.match(exact.src,/CB095-15BCP/);
 const earlier='https://hotbath.com/images/compano/CB095-15/CB095-15BCP_01.png';
 assert.equal(h.original({...selected,image:earlier,imageFinishMatch:'exact'}).src,earlier);
 assert.equal(h.original({...selected,image:'data:image/png;base64,private',customImage:true}).scope,'custom');
 assert.equal(h.view({...selected,finishCode:'CR',reference:'CB095-15.CR'}).caption,'Photo générique du même modèle — finition illustrative');
});

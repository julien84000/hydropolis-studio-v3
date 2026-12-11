'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {test}=require('node:test');
const c=require('../public/catalog_41zero42.json');
const m=require('../public/41zero42-models.json');
const packs=require('../zero42-model-packs/members.json');
test('toutes les références et les 31 collections ont un visuel documenté',()=>{
 assert.equal(new Set(c.map(r=>r.collection)).size,31);
 assert.equal(c.length,461);
 assert.deepEqual(Object.keys(m).sort(),c.map(x=>x.reference).sort());
 assert.deepEqual(Object.keys(m).sort(),Object.keys(packs).sort());
 for (const [ref,v] of Object.entries(m)){
  assert.equal(v.image,'/41zero42/models/'+ref+'.webp');
  assert.match(v.source,/^https:\/\/(?:www\.|cdn\.)41zero42\.com\//);
  assert.ok(v.match && (v.file || (v.page>0 && v.crop.length===4)));
  assert.equal(fs.readFileSync(path.resolve(__dirname,'../public'+v.image)).toString('ascii',8,12),'WEBP');
 }
});
test('les huit décors One ne pointent pas vers une ambiance commune',()=>{
 const one=c.filter(x=>x.collection==='One');
 assert.equal(one.length,8);
 assert.equal(new Set(one.map(x=>packs[x.reference][3])).size,8);
 assert.equal(m['4100891'].page,3);
 assert.equal(m['4100892'].page,3);
 assert.notDeepEqual(m['4100891'].crop,m['4100892'].crop);
});

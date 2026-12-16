'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const Cielo=require('../public/cielo-configurator');
const json=name=>require('../public/'+name+'.json');
const book=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const data=Cielo.visualSeed(json('cielo-evidence-seed'),json('cielo-cards-by-type'),json('cielo-model-codes-extra'));
const product=data.rows.find(r=>r.id==='369');
const opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const select=(reference,finish,plumbing='sans',o=opts)=>Cielo.kantoSelection(product,book,{reference,finish,plumbing},o);
test('all 103 verified Kanto ceramic choices retain exact finishes and three product lines',()=>{
 let count=0;
 for(const ref of ['KALS','KALSSF','KALSTR','KALSTRSF']){
  const rows=book.rows.filter(r=>r.collection==='Kanto'&&(r.reference===ref||r.reference===ref+'N'));
  for(const row of rows){
   const b=select(ref,row.finish);
   if(ref==='KALSTRSF'&&row.finish==='GLOSS WHITE'){assert.equal(b,null);continue;}
   assert.equal(b.reference,[row.reference,row.finishCode].filter(Boolean).join(' '));
   assert.equal(b.finish,row.finish);assert.equal(b.price,row.publicPriceCents/100);
   assert.equal(b.cieloComponents[0].finish,b.finish);
   assert.equal(b.cieloComponents[1].reference,'KAFI NM');
   assert.equal(b.cieloComponents[1].price,170);assert.equal(b.cieloComponents.length,2);
   assert.ok(Cielo.isVerifiedCieloComponents(b));assert.equal(Cielo.isVerifiedCieloComponents({...b}),false);
   count++;
  }
 }
 assert.equal(count,103);
});
test('exact white/chrome plumbing and black finishes; no guessed variant or price basis',()=>{
 const b=select('KALS','GLOSS WHITE','chrome');
 assert.deepEqual([b,...b.cieloComponents].map(r=>[r.reference,r.price]),[['KALS',371],['KAML',326],['KAFI NM',170],['PIL01B',98],['SISP',137]]);
 const n=select('KALSTRSF','GLOSS BLACK','mat');
 assert.deepEqual([n,...n.cieloComponents].map(r=>r.reference),['KALSTRSFN','KAMLN','KAFI NM','PIL01NMN','SIFN']);
 assert.equal(select('KALS','GLOSS WHITE',''),null);assert.equal(select('KALS','GLOSS WHITE','autre'),null);
 assert.equal(select('KALS','TALCO','chrome',{...opts,priceBasis:'TTC'}),null);
 assert.equal(select('KALS','GLOSS WHITE','sans',{...opts,verifiedAddRefs:['KALS|kanto']}),null);
});

'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const zlib=require('node:zlib');
const r=name=>fs.readFileSync(path.join(__dirname,'..','public',name));
const read=name=>JSON.parse(r(name));
const c=require('../public/cielo-configurator');
const book=JSON.parse(zlib.gunzipSync(r('cielo-public-prices.json.gz')));
const p=c.joinPrices(c.visualSeed(read('cielo-evidence-seed.json'),read('cielo-cards-by-type.json'),read('cielo-model-codes-extra.json')),book,read('cielo-pdf-model-photos.json')).rows.find(row=>row.id==='344');
const opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const select=(drain,overflow,finish,b=book,o=opts)=>c.itacaPedestalSelection(p,b,{drain,overflow,finish},o);
const all=item=>[item,...item.cieloComponents];
test('all Itaca #344 choices use the four exact source rows for all 26 common finishes',()=>{
 assert.ok(p);
 const amount=x=>all(x).reduce((sum,r)=>sum+Math.round(r.price*100),0);
 for(const drain of ['mur','sol'])for(const overflow of [false,true]){
  const finishes=c.itacaPedestalFinishes(p,book,drain,overflow);
  assert.equal(new Set(finishes).size,26);
  assert.equal(finishes.includes('CIOCCOLATO'),false);
  for(const name of finishes){
   const item=select(drain,overflow,name);
   assert.ok(c.isVerifiedItacaPedestalComposition(item));
   assert.ok(all(item).every(l=>l.price===l.totalPrice&&l.quantity===1));
   assert.equal(amount(item),name==='GLOSS WHITE'?(drain==='mur'?104200:101600):(drain==='mur'?142900:140300));
   assert.equal(item.imageFinishMatch,'model-only');
   assert.match(item.imageSource,/finition non illustrée/);
   assert.match(item.technicalSheetUrl,/ITLAO-ITCOLC-ITCOLP/);
  }
 }
 assert.deepEqual(all(select('mur',false,'GLOSS WHITE')).map(x=>x.reference),['ITLAO','ITCOLP','PROTIB','ITFI']);
 assert.deepEqual(all(select('sol',true,'GLOSS BLACK')).map(x=>x.reference),['ITLAOTRN','ITCOLCN','PROTIB','SHFRSI']);
 assert.deepEqual(all(select('mur',true,'OLTREMARE')).map(x=>x.reference),['ITLAOTR OL','ITCOLP OL','PROTIB','ITFI']);
});
test('partial, unsupported, ambiguous and non-HT configurations are not addable',()=>{
 const badBook={...book,rows:book.rows.filter(r=>r.workbookRow!==8394)};
 assert.equal(select('mur',false,'GLOSS WHITE',badBook),null);
 assert.ok(select('sol',false,'GLOSS WHITE',badBook));
 const duplicated={...book,rows:[...book.rows,book.rows.find(r=>r.workbookRow===6269)]};
 assert.equal(select('sol',false,'GLOSS WHITE',duplicated),null);
 assert.equal(select('autre',false,'GLOSS WHITE'),null);
 assert.equal(select('mur','oui','GLOSS WHITE'),null);
 assert.equal(select('mur',false,'CIOCCOLATO'),null);
 assert.equal(select('mur',false,'GLOSS WHITE',book,{...opts,priceBasis:'TTC'}),null);
 assert.equal(select('mur',false,'GLOSS WHITE',book,{...opts,verifiedAddRefs:['ITLAO|itaca']}),null);
 assert.equal(c.itacaPedestalSelection({...p,id:'345'},book,{drain:'mur',overflow:false,finish:'GLOSS WHITE'},opts),null);
});
test('Studio inserts all four lines in one batch, with quantities linked and no partial insertion on a failure',()=>{
 const s=r('app.js').toString('utf8');
 const start=s.indexOf('function addCieloToProject('),end=s.indexOf('function addSanyccesToProject(',start);
 assert.ok(start>=0&&end>start);
 const batches=[];
 let attempts=0,failAttempt=-1;
 const context={window:{HydroCieloConfigurator:c},cloud:{loadingProject:false,currentProjectId:'test-p'},
  roomById:id=>id==='test-room',toast(){},createSelectedProductRecord:(row,room,parent)=>{
   if(++attempts===failAttempt)return null;
   return {id:String(attempts),room,parent,reference:row.reference,quantity:row.quantity,price:row.price};
  },commitSelectedRecords:rows=>{batches.push(rows);return rows.map(x=>x.id);}
 };
 const add=vm.runInNewContext(s.slice(start,end)+';addCieloToProject;',context);
 const item=select('mur',false,'GLOSS WHITE');
 assert.equal(add(item,'test-room','test-p'),'1');
 assert.equal(batches.length,1);
 assert.equal(batches[0].length,4);
 for(const child of batches[0].slice(1))assert.equal(child.parent,'1'),assert.equal(child.quantityPerParent,1);
 assert.throws(()=>add({...item},'test-room','test-p'),/non vérifiée/);
 assert.throws(()=>add(item,'test-room','wrong-project'),/changé/);
 failAttempt=attempts+3;
 assert.throws(()=>add(item,'test-room','test-p'),/Aucun article ajouté/);
 assert.equal(batches.length,1);
});

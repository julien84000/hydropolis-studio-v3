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
const api=c.joinPrices(c.visualSeed(read('cielo-evidence-seed.json'),read('cielo-cards-by-type.json'),read('cielo-model-codes-extra.json')),book,read('cielo-pdf-model-photos.json'));
const opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const select=(p,finish,b=book,o=opts)=>c.bathAssemblySelection(p,b,finish,o);
const p=(id)=>api.rows.find(x=>x.id===id);
const total=item=>Math.round([item,...item.cieloComponents].reduce((s,r)=>s+r.price,0)*100);
test('Dafne and Febe: all ten exact finishes include the mandatory waste, not a stand-alone shell',()=>{
 for(const [id,ref,white,coloured,officialId] of [['172','DABAT',445100,639400,69],['174','FEBAT',497500,715400,70]]){
  const card=p(id);
  assert.equal(card.tariffs.length,10);
  assert.ok(card.docs.some(d=>d.endsWith('/'+ref+'.pdf')));
  for(const row of card.tariffs){
   const item=select(card,row.finishCode);
   assert.ok(c.isVerifiedCieloComponents(item));
   assert.ok(!c.isVerifiedItacaPedestalComposition(item));
   assert.equal(item.reference,ref+' '+row.finishCode);
   assert.equal(total(item),row.finishCode==='BI'?white:coloured);
   assert.equal(item.cieloComponents.length,1);
   assert.equal(item.cieloComponents[0].reference,'SHCOMEC');
   assert.equal(item.cieloComponents[0].price,135);
   assert.equal(item.cieloComponents[0].image,'');
   assert.equal(item.imageFinishMatch,'model-only');
   assert.equal(c.quoteSelection(card,row,opts),null);
  }
  const browse=c.browseModels(api,read('cielo-official-configurator-catalogue.json')).rows;
  const found=browse.find(x=>x.id==='official-'+officialId);
  assert.ok(select(found,'BI'));
  assert.ok(!browse.some(x=>x.id===id),'no second, unpriced model card for the same configuration');
 }
});
test('Unknown finish, missing or duplicated compulsory waste, suspect source and tampering are blocked',()=>{
 assert.equal(select(p('172'),'SM'),null);
 assert.equal(select(p('174'),'BI',{...book,edition:'other'}),null);
 const waste=book.rows.find(r=>r.workbookRow===6278);
 assert.equal(select(p('172'),'BI',{...book,rows:book.rows.filter(x=>x!==waste)}),null);
 assert.equal(select(p('172'),'BI',{...book,rows:[...book.rows,waste]}),null);
 assert.equal(select(p('174'),'BI',book,{...opts,verifiedAddRefs:['FEBAT|arcadia']}),null);
 assert.equal(select({...p('172'),officialConfigId:70},'BI'),null);
 assert.equal(c.isVerifiedCieloComponents({...select(p('172'),'BI')}),false);
});
test('Studio inserts the bathtub and single child waste in together, without partial insertion',()=>{
 const s=r('app.js').toString('utf8');
 const start=s.indexOf('function addCieloToProject('),end=s.indexOf('function addSanyccesToProject(',start);
 assert.ok(start>=0&&end>start);
 let attempt=0,failAt=-1;const batches=[];
 const context={window:{HydroCieloConfigurator:c},cloud:{loadingProject:false,currentProjectId:'test-p'},
  roomById:id=>id==='test-room',toast(){},createSelectedProductRecord:(row,room,parent)=>{
   if(++attempt===failAt)return null;
   return {id:String(attempt),room,parent,reference:row.reference,quantity:row.quantity,price:row.price};
  },commitSelectedRecords:rows=>{batches.push(rows);return rows.map(x=>x.id);}
 };
 const add=vm.runInNewContext(s.slice(start,end)+';addCieloToProject;',context);
 const item=select(p('174'),'AG');
 assert.equal(add(item,'test-room','test-p'),'1');
 assert.equal(batches.length,1);assert.equal(batches[0].length,2);
 assert.equal(batches[0][1].parent,'1');assert.equal(batches[0][1].quantityPerParent,1);
 assert.throws(()=>add({...item},'test-room','test-p'),/non vérifiée/);
 failAt=attempt+2;
 assert.throws(()=>add(item,'test-room','test-p'),/Aucun article ajouté/);
 assert.equal(batches.length,1);
});

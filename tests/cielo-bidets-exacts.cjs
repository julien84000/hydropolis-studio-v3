'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),zlib=require('node:zlib');
const Cielo=require('../public/cielo-configurator');
const r=name=>require('../public/cielo-'+name+'.json');
const book=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'../public/cielo-public-prices.json.gz'))));
const opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const compile=b=>Cielo.joinPrices(Cielo.visualSeed(r('evidence-seed'),r('cards-by-type'),r('model-codes-extra')),b,r('pdf-model-photos'));
const data=compile(book),prices=Cielo.pricingIndex(book);
const scoped=data.rows.filter(p=>p.bidetEvidence);
const find=(id,fin)=>{
 const p=scoped.find(p=>p.id===id),row=p.tariffs.find(r=>r.finish===fin);
 return [p,row,Cielo.quoteSelection(p,row,opts)];
};
test('19 native cards and 18 exact bidets: 320 distinct verified finished references',()=>{
 assert.equal(scoped.length,19);
 assert.equal(new Set(scoped.map(p=>p.bidetEvidence.reference)).size,18);
 const observed=new Set;let total=0;
 for(const p of scoped){
  assert.ok(p.docs.includes('https://img.ceramicacielo.it/prodotti-pdf/'+p.bidetEvidence.reference+'.pdf'));
  for(const row of p.tariffs){
   const q=Cielo.quoteSelection(p,row,opts);
   if(row.pricingStatus==='needs-review'){
    assert.equal(q,null);assert.match(row.reference, /^SMBSP$/);assert.match(row.finishCode,/^(TL|TP)$/);continue;
   }
   assert.equal(q.category,'Bidet');assert.equal(q.technicalSheetUrl,p.bidetEvidence.technicalSheet);
   assert.equal(q.reference,[row.reference,row.finishCode].filter(Boolean).join(' '));
   assert.equal(q.price,row.publicPriceCents/100);assert.equal(Cielo.wcOptions(p,row,prices),null);
   const options=Cielo.bidetOptions(p,row,prices);
   assert.ok(options.drains.length>0);
   assert.ok(options.drains.every(d=>/^(?:PIL01BR|PIL01CM|PIL01NM|PIL01)/.test(d.reference)&&d.finish.toUpperCase()===q.finish.toUpperCase()));
   assert.equal(options.requiresDrain,p.id==='229'||p.id==='230');
   seen(q);total++;
  }
 }
 function seen(q){observed.add(q.collection+'|'+q.reference);}
 assert.equal(total,339);assert.equal(observed.size,320);
 assert.deepEqual(scoped.filter(p=>p.bidetEvidence.requiresDrain).map(p=>p.id).sort(),['229','230']);
 assert.equal(compile({...book,edition:'autre édition'}).rows.filter(p=>p.bidetEvidence).length,0);
});
test('exact invoice amounts: Era suspended white 445+98, floor 433+98, Enjoy Pro black and no assumed supports',()=>{
 const [p,row,q]=find('230','GLOSS WHITE'), opts=Cielo.bidetOptions(p,row,prices);
 assert.equal(q.price,445);assert.equal(q.reference,'ERBS');
 const drain=opts.drains.find(d=>d.reference==='PIL01B');assert.equal(drain.price,98);
 const combo=Cielo.withBidetDrain(q,opts,drain);
 assert.equal(Cielo.isVerifiedBidetComposition(combo),true);
 assert.equal(combo.price+combo.cieloComponents[0].price,543);
 assert.deepEqual(combo.cieloComponents.map(x=>x.reference),['PIL01B']);
 assert.equal(Cielo.withBidetDrain({...q,reference:'ERBI'},opts,drain),null);
 assert.equal(Cielo.withBidetDrain(q,{...opts},drain),null);
 assert.equal(Cielo.withBidetDrain(q,opts,{...drain}),null);
 const [p2,row2,q2]=find('229','GLOSS WHITE');assert.equal(q2.price,433);
 assert.equal(Cielo.bidetOptions(p2,row2,prices).drains.find(d=>d.reference==='PIL01B').price,98);
 const [p3,row3,q3]=find('395','GLOSS BLACK');assert.equal(q3.reference,'EJBSPN');assert.equal(q3.price,626);
 assert.equal(Cielo.bidetOptions(p3,row3,prices).requiresDrain,false);
 assert.equal(q3.technicalSheetUrl,'https://img.ceramicacielo.it/prodotti-pdf/EJBSP.pdf');
});
test('Era cannot bypass required bonde or commit incomplete quote through actual project entry',()=>{
 const s=fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8'), start=s.indexOf('function addCieloToProject('),end=s.indexOf('function addSanyccesToProject(',start);
 const batches=[];let fail=false,idx=0;
 const ctx={window:{HydroCieloConfigurator:Cielo},cloud:{currentProjectId:'demo'},roomById:()=>({}),toast(){},
  createSelectedProductRecord:(r,room,parent)=>fail&&parent?null:{id:String(++idx),reference:r.reference,price:r.price,quantity:r.quantity,parent},
  commitSelectedRecords:rows=>{batches.push(rows);return rows.map(r=>r.id);}
 };
 const add=vm.runInNewContext(s.slice(start,end)+';addCieloToProject;',ctx);
 const [p,row,q]=find('230','GLOSS WHITE'),options=Cielo.bidetOptions(p,row,prices);
 const data=Cielo.withBidetDrain(q,options,options.drains[0]);
 assert.throws(()=>add(q,'room','demo'),/Bonde obligatoire/);
 assert.throws(()=>add({...data},'room','demo'),/Bonde obligatoire/);
 fail=true;assert.throws(()=>add(data,'room','demo'),/Aucun article ajouté/);
 assert.equal(batches.length,0);fail=false;
 assert.equal(add(data,'room','demo'),'2');assert.equal(batches.length,1);assert.equal(batches[0].length,2);
 assert.equal(batches[0][1].parent,batches[0][0].id);assert.equal(batches[0][1].quantityPerParent,1);
});
test('normal exact catalogue keeps a configuration-only entry for Era and hides disputed prices',async()=>{
 const saved=global.fetch;
 global.fetch=async (pathname)=>{
  const raw=fs.readFileSync(path.join(__dirname,'../public',path.basename(pathname)));
  return new Response(raw);
 };
 try{
  const era=await Cielo.browseCatalogue({q:'ERBS',exact:'1'});
  assert.equal(era.total,1);assert.equal(era.rows[0].pricingStatus,'configuration-required');assert.equal(era.rows[0].price,445);
  const conflict=await Cielo.browseCatalogue({q:'SMBSP TL',exact:'1'});
  assert.equal(conflict.total,1);assert.equal(conflict.rows[0].pricingStatus,'consultation-only');assert.equal(conflict.rows[0].price,undefined);
 }finally{global.fetch=saved;}
});

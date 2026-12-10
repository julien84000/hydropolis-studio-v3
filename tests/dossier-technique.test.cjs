'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const lib=require('pdf-lib');
const {collect,build,fileName}=require('../public/dossier-technique');
const {allowed,read}=require('../technical-export-source');
const extract=async bytes=>{
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const pdf=await getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
 try{
  return await Promise.all(Array.from({length:pdf.numPages},async(_,i)=>{
   const p=await pdf.getPage(i+1);
   return (await p.getTextContent()).items.map(x=>x.str).join(' ');
  }));
 }finally{await pdf.destroy();}
};
async function fixture(...texts){
 const d=await lib.PDFDocument.create();
 for(const t of texts)d.addPage([300,400]).drawText(t,{x:20,y:325});
 return d.save();
}
test('All articles and available technical files, in project order, including hidden-photo items; no commercial data',()=>{
 const m=collect({project:{name:'Villa',email:'private@example.test'},rooms:[{id:'one',title:'Suite',subtitle:'Douche'},{id:'two',title:'Invités'}],selected:[
  {roomId:'two',reference:'SECOND',includeTechnicalSheet:true,technicalSheetUrl:'/s.pdf',price:999},
  {roomId:'one',reference:'UNCHECKED',includeDrawing:false,drawingUrl:'/no.png'},
  {roomId:'one',reference:'UNDOCUMENTED'},
  {roomId:'one',reference:'FIRST',includeDrawing:true,drawingType:'pdf',drawingPage:3,drawingUrl:'/first.pdf',hideFromDossier:true,clientDiscount:45,finish:'Cemento',finishCode:'0023',includeInstallationGuide:true,installationGuideAsset:{file:'guide.pdf'}},
 ]});
 assert.equal(m.documentCount,4);
 assert.equal(m.itemCount,4);
 assert.deepEqual(m.rooms.map(r=>[r.title,r.space,r.items.map(p=>p.reference)]),[['Suite','Douche',['UNCHECKED','UNDOCUMENTED','FIRST']],['Invités','',['SECOND']]]);
 assert.deepEqual(m.rooms[0].items[2].docs[0].pages,[3]);
 assert.equal(m.rooms[0].items[2].docs[1].file,'guide.pdf');
 assert.equal(m.rooms[0].items[2].finish,'Cemento · 0023');
 assert.doesNotMatch(JSON.stringify(m),/999|private@example|clientDiscount/);
 assert.equal(fileName('A/B : C'),'Dossier technique - A B C.pdf');
});
test('Technical PDF includes the requested original page and full selected notices, with an explicit omission and correct index',async()=>{
 const model=collect({project:{name:'Villa Démo'},rooms:[{id:'a',title:'Salle de bains',subtitle:'Douche'}],selected:[
  {roomId:'a',manufacturer:'Catalano',reference:'0111750023',designation:'WC Zero',finish:'Cemento satiné',includeDrawing:true,drawingType:'pdf',drawingPage:2,drawingUrl:'/wc.pdf'},
  {roomId:'a',manufacturer:'Amphora',reference:'RE044',designation:'Siphon',includeInstallationGuide:true,installationGuideUrl:'/notice.pdf'},
  {roomId:'a',reference:'MISSING',designation:'Vasque',includeTechnicalSheet:true,technicalSheetUrl:'/gone.pdf'}
 ]});
 const sources={'/wc.pdf':await fixture('EXCLUDED','DRAWING ONLY'),'/notice.pdf':await fixture('NOTICE FIRST','NOTICE LAST')};
 const r=await build({PDFLib:lib,model,resolve:async d=>({bytes:sources[d.url],type:'pdf'})});
 assert.equal(r.success,2);assert.equal(r.missing.length,1);
 const pages=await extract(r.bytes);
 assert.equal(pages.length,4);assert.match(pages[0],/Villa Démo.*Salle de bains.*Douche.*0111750023.*p\. 2.*RE044.*p\. 3 à 4.*MISSING.*Non intégré/);
 assert.equal(pages[1],'DRAWING ONLY');assert.equal(pages[2],'NOTICE FIRST');assert.equal(pages[3],'NOTICE LAST');
});
test('Multipage index uses correct numbering, dedupes shared PDFs and stays downloadable without documents',async()=>{
 const seed=await fixture('PAGE DU FABRICANT');
 const model=collect({project:{name:'Projet'},rooms:[{id:'a',title:'Pièce'}],selected:Array.from({length:38},(_,i)=>({roomId:'a',reference:'R-'+i,designation:'Appareil '+i,includeTechnicalSheet:true,technicalSheetUrl:'/fixture.pdf?model='+(i===37?0:i)}))});
 const r=await build({PDFLib:lib,model,resolve:async()=>({bytes:seed,type:'pdf'})});
 const pages=await extract(r.bytes);
 const offset=pages.findIndex(p=>p==='PAGE DU FABRICANT');
 assert(offset>1);assert.equal(pages.length,offset+37);
 assert.match(pages[0],new RegExp('p\\. '+(offset+1)+'\\b'));
 const withoutFiles=await build({PDFLib:lib,model,resolve:async()=>null});
 assert.equal(withoutFiles.success,0);
 assert.equal(withoutFiles.missing.length,38);
 assert.match((await extract(withoutFiles.bytes)).join(' '),/R-37.*Non intégré/);
 const blank=collect({selected:[{designation:'Accessoire sans fiche'}]});
 const blankPdf=await build({PDFLib:lib,model:blank,resolve:async()=>assert.fail('Nothing to fetch')});
 assert.match((await extract(blankPdf.bytes))[0],/Accessoire sans fiche.*Aucun document technique associé/);
});
test('Manufacturer document download accepts verified HTTPS PDFs and rechecks every redirect',async()=>{
 const hostAllowed=h=>h==='example.com';
 const hops=[];
 const bytes=await read('https://example.com/doc.pdf',{hostAllowed,assertPublic:async u=>hops.push(u),request:async u=>
  u.endsWith('final.pdf')?{status:200,headers:{},data:Buffer.from('%PDF-1.7')}:{status:302,headers:{location:'/final.pdf'}}});
 assert.equal(bytes.toString(),'%PDF-1.7');
 assert.deepEqual(hops,['https://example.com/doc.pdf','https://example.com/final.pdf']);
 assert.throws(()=>allowed('http://example.com/doc.pdf',hostAllowed));
 assert.throws(()=>allowed('https://unrelated.example/doc.pdf',hostAllowed));
 await assert.rejects(read('https://example.com/doc.pdf',{hostAllowed,assertPublic:async()=>{},request:async()=>({status:200,headers:{},data:Buffer.from('<html>')})}));
});

test('Client presentation does not append technical pages or show retired opt-ins',()=>{
 const source=require('fs').readFileSync(require.resolve('../public/app.js'),'utf8');
 const presentation=source.slice(source.indexOf('function buildDocument()'),source.indexOf('function buildDocument()')+20000);
 const template=presentation.slice(0,presentation.indexOf('html+=salespersonContactPage'));
 assert.doesNotMatch(template,/drawing-page|technicalDocumentPage|includeDrawing|includeTechnicalSheet|includeInstallationGuide/);
 assert.doesNotMatch(source,/class="(?:drawing-check|techsheet-check|install-check)"/);
});

test('All sheets use exact A4 portrait: vector PDFs keep crop and rotation, wide image is fitted, blank source page is retained',async()=>{
 const original=await lib.PDFDocument.create();
 const horizontal=original.addPage([1000,470]);
 horizontal.setCropBox(100,50,800,370);
 horizontal.drawText('LANDSCAPE TEXT',{x:475,y:235,size:20});
 horizontal.drawText('OUTSIDE CROP',{x:10,y:15,size:15});
 for(const rotation of [90,180,270]){
  const pg=original.addPage([500,690]);
  pg.setCropBox(45,70,410,550);
  pg.setRotation(lib.degrees(rotation));
  pg.drawText('ROTATED '+rotation,{x:220,y:325,size:18});
 }
 original.addPage([400,500]);
 const {createCanvas}=require('@napi-rs/canvas');
 const canvas=createCanvas(850,320),ctx=canvas.getContext('2d');ctx.fillStyle='#336688';ctx.fillRect(0,0,850,320);
 const png=canvas.toBuffer('image/png'),pdf=await original.save();
 const model=collect({project:{name:'Formats mélangés'},selected:[
   {reference:'VECTEUR',designation:'Notice originale',technicalSheetUrl:'/source.pdf'},
   {reference:'IMAGE',designation:'Dessin horizontal',drawingType:'image',drawingUrl:'/image.png'},
 ]});
 const r=await build({PDFLib:lib,model,resolve:async d=>d.kind==='drawing'?{bytes:png,type:'png'}:{bytes:pdf,type:'pdf'}});
 assert.equal(r.success,2);assert.equal(r.missing.length,0);
 const doc=await lib.PDFDocument.load(r.bytes);
 assert.equal(doc.getPageCount(),7);
 for(const pg of doc.getPages()){
  assert.deepEqual(pg.getSize(),{width:595.28,height:841.89});assert.equal(pg.getRotation().angle,0);
 }
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const rendered=await getDocument({data:new Uint8Array(r.bytes),useSystemFonts:true}).promise;
 try{
  for(const [index,angle] of [[2,0],[3,90],[4,180],[5,270]]){
   const pg=await rendered.getPage(index), content=(await pg.getTextContent()).items;
   const text=content.find(t=>t.str===(angle?'ROTATED '+angle:'LANDSCAPE TEXT'));
   assert.ok(text);
   assert.ok(text.transform[4]>18&&text.transform[4]<577.28);
   assert.ok(text.transform[5]>18&&text.transform[5]<823.89);
   if(angle===90)assert.ok(text.transform[1]<0);
   if(angle===180)assert.ok(text.transform[0]<0);
   if(angle===270)assert.ok(text.transform[1]>0);
  }
  assert.equal((await (await rendered.getPage(6)).getTextContent()).items.length,0);
  assert.match((await (await rendered.getPage(7)).getTextContent()).items.map(x=>x.str).join(' '),/Plan coté.*IMAGE/);
 }finally{await rendered.destroy();}
});

test('A Studio-generated Gessi summary is never labelled a manufacturer sheet in the technical export',()=>{
 const model=collect({selected:[
  {manufacturer:'Gessi',reference:'75051#031',designation:'Incastri',technicalSheetUrl:'/api/gessi/technical-pdf/75051'},
  {manufacturer:'Gessi',reference:'66001#031',designation:'Origini',technicalSheetUrl:'https://www.gessi.com/official.pdf'},
 ]});
 assert.equal(model.rooms[0].items[0].docs[0].label,'Synthèse technique Studio');
 assert.equal(model.rooms[0].items[1].docs[0].label,undefined);
});

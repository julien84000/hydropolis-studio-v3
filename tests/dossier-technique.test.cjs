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
 assert.equal(pages.length,4);assert.match(pages[0],/Villa Démo.*Salle de bains.*Douche.*0111750023.*p\. 2.*RE044.*p\. 3 à 4.*MISSING.*Indisponible/);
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
 assert.match((await extract(withoutFiles.bytes)).join(' '),/R-37.*Indisponible/);
 const blank=collect({selected:[{designation:'Accessoire sans fiche'}]});
 const blankPdf=await build({PDFLib:lib,model:blank,resolve:async()=>assert.fail('Nothing to fetch')});
 assert.match((await extract(blankPdf.bytes))[0],/Accessoire sans fiche.*Aucun document technique disponible/);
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

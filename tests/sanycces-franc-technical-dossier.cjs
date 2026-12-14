const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const lib=require('pdf-lib');
const spec=require('../public/dossier-technique');
const data=require('../public/sanycces-catalogue.json');
const api=require('../public/sanycces-configurator');
(async()=>{
 const items=['WCM50454BM','WCM50454WM','WCM50454WG'].map(ref=>({...api.quoteRecord(data.models,'vortex-wall-mounted-toilet',ref),roomId:'a'}));
 assert.ok(items.every(x=>x.technicalSheetUrl==='/sanycces-technical/franc-wcm50454.pdf'));
 const model=spec.collect({project:{name:'Projet test'},rooms:[{id:'a',title:'WC'}],selected:items});
 const out=await spec.build({PDFLib:lib,model,resolve:async d=>({bytes:fs.readFileSync(path.resolve(__dirname,'../public'+d.url)),type:'pdf'})});
 assert.equal(out.missing.length,0);
 const d=await lib.PDFDocument.load(out.bytes);
 assert.equal(d.getPageCount(),2);
 assert.equal(model.itemCount,3);
 console.log('Franc PDF fabricant : trois finitions dans le dossier, une seule fiche imprimée, zéro omission.');
})().catch(err=>{console.error(err);process.exitCode=1;});

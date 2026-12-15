const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const app=fs.readFileSync(process.env.IRSAP_FULL_APP||path.join(__dirname,'../public/app.js'),'utf8');
const read=app.slice(app.indexOf('async function openIrsapCatalogue()'),app.indexOf('function syncBrandRail()'));
const {documentLinks}=require(process.env.IRSAP_CONFIG_JS||'../public/irsap-configurator.js');
const notice='https://www.irsap.com/fr/assistance/documento/48/7562/download';
const sheet='https://www.irsap.com/resources/images/products/technical_documents/FR/STEP_E_ELETTRICO.pdf';
assert.deepEqual(documentLinks({technicalSheet:sheet,installation:notice}),[{url:sheet,label:'Fiche technique'},{url:notice,label:'Notice de pose'}]);
assert.deepEqual(documentLinks({technicalSheet:notice,installation:notice+'?unsafe=1'}),[]);
assert.deepEqual(documentLinks({installation:'https://test.irsap.com/fr/assistance/documento/48/7562/download'}),[]);
assert.deepEqual(documentLinks({installation:'https://www.irsap.com/fr/assistance/documento/47/7562/download'}),[]);
const range='Série test / A + B',row={reference:'SYN-A'},cloud={token:'dummy-auth'},host={innerHTML:''},buttons=[{dataset:{maker:'IRSAP'}}], requests=[];
let open, ready=false;
const ctx={
 URLSearchParams,normalizedRoomId:()=>'',roomById:()=>null,document:{querySelector:()=>null},cloud,CATALOG:[],esc:v=>v,fillSelect:(id)=>assert.equal(id,"manufacturerFilter"),valuesFor:()=>['Clou'],
 $:sel=>sel==='#brandRail'?host:{value:''},$$:()=>buttons,toast:msg=>{throw Error(msg)},
 window:{HydroIrsap:{open:o=>{open=o;}}},
 fetch:async()=>({ok:true,json:async()=>[]}),apiFetch:async(url,opt)=>{
 assert.equal(opt.cache,'no-store');requests.push(url);
 if(url.endsWith('/status'))return {ready};
 if(url.endsWith('/groups'))return {groups:[{kind:'radiateurs',range,count:99,energy:['eau-chaude']}]};
 assert.equal(new URL(url,'https://studio.test').searchParams.get('range'),range);
 return {rows:[row]};
 }};
vm.createContext(ctx);vm.runInContext(read,ctx);
(async()=>{
 ctx.renderBrandRail();
 assert.doesNotMatch(host.innerHTML,/data-maker="IRSAP"/);
 ctx.refreshIrsapCatalogueAvailability();await new Promise(setImmediate);
 assert.doesNotMatch(host.innerHTML,/data-maker="IRSAP"/);
 ready=true;ctx.refreshIrsapCatalogueAvailability();await new Promise(setImmediate);
 assert.match(host.innerHTML,/data-maker="IRSAP">IRSAP<small>Catalogue/);
 assert.doesNotMatch(host.innerHTML,/99/);
 await ctx.openIrsapCatalogue();
 assert.equal(open.groups[0].name,range);
 assert.equal(open.onAdd,undefined);
 assert.equal((await open.loadRows(open.groups[0]))[0],row);
 cloud.token='';
 await assert.rejects(open.loadRows(open.groups[0]),/Session/);
 await assert.rejects(ctx.openIrsapCatalogue(),/Connectez-vous/);
 ctx.renderBrandRail();
 assert.doesNotMatch(host.innerHTML,/data-maker="IRSAP"/);
 assert.equal(requests.length,4);
 console.log('IRSAP : catalogue authentifié, libellé et notices sûrs, masqué tant que le tarif n’est pas chargé.');
})().catch(err=>{console.error(err);process.exit(1)});

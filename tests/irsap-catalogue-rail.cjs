const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const app=fs.readFileSync(process.env.IRSAP_FULL_APP||path.join(__dirname,'../public/app.js'),'utf8');
const read=app.slice(app.indexOf('async function openIrsapCatalogue()'),app.indexOf('function syncBrandRail()'));
const {documentLinks,browseSections,sectionEvidence,sectionMatches,configurationOption}=require(process.env.IRSAP_CONFIG_JS||'../public/irsap-configurator.js');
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

const ir=(range,energy,designation,other={})=>({kind:'seche-serviettes',range,energy,designation,...other});
const hydroStepV=ir('Step','eau-chaude','Step',{heightMm:1100,widthMm:500});
const hydroStepH=ir('Step','eau-chaude','Step',{heightMm:500,widthMm:1100});
const eSoul=ir('Soul_S','electrique','Soul_S E-Central');
const eSoulOther=ir('Soul_S','electrique','Soul_S électrique');
const eKal=ir('Kalimba','electrique','Kalimba électrique connecté',{reference:'CBM050V10A401NNN'});
assert.equal(configurationOption(eKal,'now').value,'Collecteur à droite');
assert.equal(configurationOption(ir('Ares','eau-chaude','Ares',{reference:'EIG043B50IR01NNN'}),'classic').value,'Raccordement central 50 mm');
assert.equal(sectionMatches(hydroStepV,'horizontal'),false);
assert.equal(sectionMatches(hydroStepH,'horizontal'),true);
assert.equal(sectionMatches(hydroStepH,'collection'),false);
assert.equal(sectionMatches(eSoulOther,'central'),false);
assert.equal(sectionMatches(eSoul,'central'),true);
const rs=[hydroStepV,hydroStepH,eSoul,eSoulOther,eKal,ir('Net','electrique','Net'),ir('Get Up','eau-chaude','Get Up'),ir('Novo','eau-chaude','Novo'),ir('Gamme libre','electrique','Gamme libre')];
const groups=[...new Set(rs.map(r=>r.range))].map(name=>{
 const rows=rs.filter(r=>r.range===name);
 return {kind:'seche-serviettes',name,supportedEnergy:[...new Set(rows.map(r=>r.energy))],sections:sectionEvidence(rows)};
});
assert.deepEqual(browseSections(groups,'seche-serviettes','eau-chaude').map(g=>g.label),['La collection','Amovible','Horizontal','Classique']);
assert.deepEqual(browseSections(groups,'seche-serviettes','electrique').map(g=>g.label),['Asymétrique','Symétrique','E-Central','Connecté NOW','Autres gammes']);

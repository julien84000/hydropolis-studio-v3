const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),z=require('node:zlib');
const api=require('../public/catalog-guided-tiles.js');
const grades={...require('../public/florim-slip-grades.json'),...require('../public/marazzi-slip-grades.json')};
const florim=require('../public/florim-collections.json'),marazzi=require('../public/marazzi-collections.json');
const manifests={Florim:florim,CEDIT:florim,Marazzi:marazzi};
const read=name=>JSON.parse(z.gunzipSync(fs.readFileSync(require('node:path').resolve(__dirname,'../public',name))).toString());
test('format et R exacts, teinte et veinage au rang des préférences',()=>{
 const q=api.parse('un marbre très veiné en 120x120 cm R10 plutôt vert');
 assert.deepEqual(q.filters,{family:['Carrelage'],tileFormat:['120 × 120 cm'],tileR:['R10'],tileEffect:['marbre']});
 assert.equal(q.preferredTone,'vert');assert.equal(q.preferredVein,true);
 assert.equal(api.parse('carrelage 120 × 120 R10 ou R11').valid,false);
 assert.equal(api.parse('marbre 120 x 120, sans brillant').valid,false);
 assert.equal(api.parse('vasque en marbre'),null);
});
test('les références de catalogue réelles ne perdent ni la classe ni le format',()=>{
 const q=api.parse('marbre 120 × 120 R10');
 const rows=[...read('catalog_florim.json.gz'),...read('catalog_cedit.json.gz')];
 const p=rows.find(p=>p.reference==='775046');
 assert.ok(p); assert.equal(grades['Florim|775046'],'R10');
 assert.equal(api.matches(p,q.filters,{grades,manifests}),false);
 for(const a of rows.filter(p=>api.matches(p,q.filters,{grades,manifests}))){
  assert.match(a.format,/^120X120(?:$|\s)/);
  assert.equal(grades[a.manufacturer+'|'+a.reference],'R10');
 }
});
test('un bon format ne suffit pas pour le voisin ni pour l’effet terrazzo',()=>{
 const q=api.parse('marbre vert 120 × 120 R10');
 const P={manufacturer:'Marazzi',reference:'MMZW',category:'Carrelage',collection:'Frammento',format:'120 × 120 cm',variantName:'Verde'};
 assert.equal(api.matches(P,q.filters,{grades:{'Marazzi|MMZW':'R10'},manifests}),false);
 assert.equal(api.matches(P,{family:['Carrelage'],tileFormat:['120 × 120 cm'],tileR:['R10']},{grades:{'Marazzi|AUTRE':'R10'},manifests}),false);
 assert.equal(api.score(P,q),1);
});

test('Marazzi : effet marbre vert 120 × 120 R9, sans blanc ni autre format',()=>{
 const q=api.parse('je veux un carrelage 120x120 cm effet marbre vert R9');
 assert.deepEqual(q.filters.tileTone,['Vert']);
 const rows=read('catalog_marazzi.json.gz');
 const matching=rows.filter(p=>api.matches(p,q.filters,{grades,manifests}));
 for(const ref of ['MANE','MAF0'])assert.ok(matching.some(p=>p.reference===ref),ref);
 for(const ref of ['MQ2D','MQ2C','MQ27','MQ2A'])assert.ok(!matching.some(p=>p.reference===ref),ref);
 const sample=rows.find(p=>p.reference==='MANE');
 assert.ok(!api.matches({...sample,format:'120 × 278 cm'},q.filters,{grades,manifests}));
 assert.ok(!api.matches(sample,{...q.filters,tileR:['R10']},{grades,manifests}));
 assert.equal(api.parse('carrelage rouge').filters.tileTone[0],'Rouge');
 assert.equal(api.parse('carrelage vert ou bleu').valid,false);
});

test('palette du prisme, neutres et nuances : seuls les coloris documentés sont affichés',()=>{
 const fixture={manufacturer:'Marazzi',reference:'TEMOIN',category:'Carrelage'};
 const pairs=[['rouge','Rosso','Rouge'],['orange','Arancione','Orange'],['jaune','Yellow','Jaune'],['vert','Verde','Vert'],['bleu','Blu','Bleu'],['indigo','Indaco','Indigo'],['violet','Viola','Violet'],['blanc','Bianco','Blanc'],['noir','Nero','Noir'],['rose','Rosa','Rose'],['anthracite','Charcoal','Anthracite'],['turquoise','Turchese','Turquoise'],['crème','Ivoire','Crème'],['ocre','Ochre','Ocre'],['terracotta','Terracota','Terracotta'],['bordeaux','Burgundy','Bordeaux']];
 for(const [query,color,label] of pairs){
  const q=api.parse('carrelage '+query);
  assert.equal(q.valid,true,query);
  assert.deepEqual(q.filters.tileTone,[label]);
  assert.ok(api.matches({...fixture,color},q.filters),color);
  assert.ok(!api.matches({...fixture,collection:query},q.filters),query);
 }
 const blue=api.parse('carrelage bleu').filters;
 assert.ok(api.matches({...fixture,color:'Indaco'},blue));
 assert.ok(!api.matches({...fixture,color:'Verde'},blue));
 assert.deepEqual(api.parse('carrelage bleu indigo').filters.tileTone,['Indigo']);
});

test('les coloris bleus Azul et Azzurro sont recherchables sans fuite de famille ou du classement',()=>{
 const q=api.parse('carrelage bleu');
 for(const term of ['azul','azzurro','azzurra']){
  assert.deepEqual(api.parse('carrelage '+term).filters,q.filters);
 }
 const fioranese=require('../public/catalog_fioranese_2025.json').find(p=>p.reference==='M5716R');
 const marazziBlue=read('catalog_marazzi.json.gz').find(p=>p.reference==='MDTT');
 assert.ok(fioranese&&marazziBlue);
 assert.ok(api.matches(fioranese,q.filters));
 assert.ok(api.matches(marazziBlue,q.filters));
 assert.ok(!api.matches({...fioranese,category:'Robinetterie'},q.filters));
 assert.ok(!api.matches({...fioranese,category:'Accessoires de carrelage'},q.filters));
 assert.ok(!api.matches(fioranese,{...q.filters,tileR:['R10']},{grades:{}}));
});

test('plinthes, marches et peintures Florim séparées des carreaux bleus sans supprimer les variantes à la pièce',()=>{
 const rows=[...read('catalog_florim.json.gz'),...read('catalog_cedit.json.gz')];
 const field=api.parse('carreaux bleus');
 const kits=[
  ['plinthe bleue','Plinthe',['781378','781370','770295','770291','770262','770258']],
  ['marche bleue','Marche',['781394','781386','770270','770266']],
  ['peinture bleue','Peinture',['754552','757930','754536']]
 ];
 for(const [query,label,refs] of kits){
  const q=api.parse(query);
  assert.deepEqual(q.filters.tilePart,[label]);
  for(const reference of refs){
   const p=rows.find(p=>p.reference===reference);
   assert.ok(p,reference);
   assert.ok(!api.matches(p,field.filters),reference);
   assert.ok(api.matches(p,q.filters),reference);
  }
  assert.ok(!api.matches(rows.find(p=>p.reference==='781634'),q.filters));
 }
 for(const ref of ['781634','786065','770286'])assert.ok(api.matches(rows.find(p=>p.reference===ref),field.filters),ref);
 const format=api.parse('plinthe bleue 4,6 × 120 cm').filters;
 assert.ok(api.matches(rows.find(p=>p.reference==='781378'),format));
 assert.ok(!api.matches(rows.find(p=>p.reference==='770295'),format));
 const coded={manufacturer:'Florim',reference:'TEMOIN',category:'Carrelage',variantName:'Blue',format:'BS 4,6X120'};
 assert.ok(!api.matches(coded,field.filters));
 assert.ok(api.matches(coded,api.parse('plinthe bleue').filters));
});
test('marbre vert 120 × 120 R10 : exigence conjointe de couleur variante, effet collection, format et même SKU',()=>{
 const q=api.parse('marbre vert 120 × 120 R10').filters;
 const p={manufacturer:'Florim',reference:'TEST-R10',category:'Carrelage',collection:'TEST-MARBLE',variantName:'Verde',format:'120 × 120 cm'};
 const context={grades:{'Florim|TEST-R10':'R10','Florim|TEST-R11':'R11'},manifests:{Florim:{collections:[{brand:'Florim',label:'TEST-MARBLE',effects:['marbre']}]}}};
 assert.ok(api.matches(p,q,context));
 const real=read('catalog_florim.json.gz').find(p=>p.reference==='793695');
 assert.ok(real&&api.matches(real,q,{grades,manifests}));
 for(const bad of [{reference:'TEST-R11'},{reference:'SANS-CLASSE'},{variantName:'Bianco'},{variantName:''},{format:'120×278 cm'},{collection:'TEST-PIERRE'},{category:'Robinetterie'},{designation:'Battiscopa Verde'}])assert.ok(!api.matches({...p,...bad},q,context),JSON.stringify(bad));
});


test('une marque demandée filtre les coloris des six catalogues réels',()=>{
 const samples=[
  ['carrelage vert Florim','Florim','catalog_florim.json.gz','766927'],
  ['carrelage bleu CEDIT','CEDIT','catalog_cedit.json.gz','763506'],
  ['carrelage bleu Marazzi','Marazzi','catalog_marazzi.json.gz','MDTT'],
  ['carrelage bleu Fioranese','Fioranese','catalog_fioranese_2025.json','M5716R'],
  ['carrelage vert WOW Design','WOW Design','catalog_wowdesign.json','132905'],
  ['carreaux bleus 41zero42','41zero42','catalog_41zero42.json','4100535']
 ];
 const rows=samples.flatMap(([, ,file])=>file.endsWith('.gz')?read(file):require('../public/'+file));
 for(const [prompt,maker,,ref] of samples){
  const parsed=api.parse(prompt);
  assert.ok(parsed.valid,prompt);
  assert.deepEqual(parsed.filters.tileMaker,[maker],prompt);
  const hits=rows.filter(p=>api.matches(p,parsed.filters,{grades,manifests}));
  assert.ok(hits.some(p=>p.reference===ref),prompt);
  assert.ok(hits.every(p=>p.manufacturer===maker),prompt);
 }
 for(const word of ['Wow','WowDesign','Wow-Design'])assert.deepEqual(api.parse('carrelage vert '+word).filters.tileMaker,['WOW Design']);
 assert.deepEqual(api.parse('carrelage bleu 41 zero 42').filters.tileMaker,['41zero42']);
 for(const prompt of ['carrelage bleu Marazzi ou Florim','carrelage bleu sans Marazzi','carrelage bleu pas WOW Design','carrelage bleu marque-inconnue']){
  assert.equal(api.parse(prompt).valid,false,prompt);
 }
 const greens=api.parse('marbre vert Marazzi 120 × 120 R10').filters;
 assert.deepEqual(greens.tileR,['R10']);
 assert.equal(rows.filter(p=>api.matches(p,greens,{grades,manifests})).length,0);
});

test('une dimension exprimée seule filtre un côté, sans inventer un format carré',()=>{
 const parsed=api.parse('carrelage marbre bleu 120 cm');
 assert.deepEqual(parsed,{valid:true,filters:{family:['Carrelage'],tileSide:['120 cm'],tileEffect:['marbre'],tileTone:['Bleu']},preferredTone:'bleu',preferredVein:false});
 assert.deepEqual(api.parse('carrelage marbre bleu côté 1,20 m').filters,parsed.filters);
 assert.equal(api.parse('carrelage marbre bleu 120 cm ou 60 cm').valid,false);
 assert.equal(api.parse('carrelage marbre bleu 120 × 120 cm').filters.tileSide,undefined);
 const p={manufacturer:'Marazzi',reference:'TEMOIN-BLEU',category:'Carrelage',collection:'Marbre-test',variantName:'Blu',format:'60 × 120 cm'};
 const opts={manifests:{Marazzi:{collections:[{brand:'Marazzi',label:'Marbre-test',effects:['marbre']}]}}};
 assert.ok(api.matches(p,parsed.filters,opts));
 assert.ok(api.matches({...p,format:'120 × 278 cm'},parsed.filters,opts));
 for(const bad of [{format:'60 × 60 cm'},{format:'1200 × 1200 cm'},{variantName:'Bianco'},{collection:'Autre'},{category:'Robinetterie'}])assert.ok(!api.matches({...p,...bad},parsed.filters,opts),JSON.stringify(bad));
});

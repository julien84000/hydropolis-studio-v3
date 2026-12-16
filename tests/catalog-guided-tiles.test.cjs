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

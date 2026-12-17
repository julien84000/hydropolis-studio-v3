const test=require('node:test');
const assert=require('node:assert/strict');
const florim=require('../public/florim-configurator');
const zero=require('../public/41zero42-configurator');
const palette=require('../public/catalog-guided-tiles');
const row={manufacturer:'Marazzi',reference:'fixture',collection:'Collection bleue',variantName:'Azzurro',format:'120 × 120 cm',finish:'Mat'};
test('Les filtres couleur, format et finition s’appliquent à la même référence',()=>{
 const filters={color:'Bleu',format:row.format,finish:'Mat'};
 for (const brand of ['Florim','CEDIT','Marazzi','Fioranese','WOW Design']){
  const p={...row,manufacturer:brand};
  assert.ok(florim.matches(p,filters));
  for (const changed of [{format:'60 × 60 cm'},{finish:'Brillant'},{variantName:'Verde'},{variantName:'Neutre',image:'/blue.png'}])
   assert.ok(!florim.matches({...p,...changed},filters));
 }
 assert.equal(palette.toneLabel({...row,reference:'MANE',variantName:'Nom commercial'}),'Vert');
});
test('41zero42 conserve le prix et la sélection exacte du modèle',()=>{
 const p={...row,manufacturer:'41zero42',collection:'KitKat',variantName:'Bleu',reference:'fixture'};
 const finish=zero.finishOf(p)||'Non renseignée';
 assert.ok(zero.matches(p,p.format,finish,'Bleu'));
 assert.ok(!zero.matches(p,p.format,finish,'Vert'));
 assert.ok(!zero.matches(p,'60 × 60 cm',finish,'Bleu'));
 assert.ok(!zero.matches({...p,variantName:'Sans couleur'},p.format,finish,'Bleu'));
});

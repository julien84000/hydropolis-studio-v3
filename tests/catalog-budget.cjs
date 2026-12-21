const assert=require('node:assert/strict'),test=require('node:test');
const tap=require('../public/catalog-guided.js'),bath=require('../public/catalog-guided-bath.js'),tile=require('../public/catalog-guided-tiles.js');
const {split,label,eligible,priced}=tap.budgetFilter;
const row={reference:'X',totalPrice:500};
const ok=(s,p=row)=>eligible(p,split(s).limit,x=>x.totalPrice);
test('limites HT',()=>{
 assert.ok(!ok('moins de 500 €'));
 assert.ok(ok('500 € max'));
 assert.ok(ok('jusqu’à 1 500,01 €',{...row,totalPrice:1500.01}));
 assert.ok(!ok('entre 800 et 1 200 €'));
 for(const totalPrice of [800,1200])assert.ok(ok('entre 800 et 1 200 €',{...row,totalPrice}));
 assert.ok(split('500 € TTC').invalid);
 for(const patch of [{totalPrice:0},{totalPrice:null},{totalPrice:undefined},{taxBasis:'TTC'},{fromPrice:true},{internalReference:'Z'},{pricingStatus:'configuration-required'},{pricingStatus:'provisional'}])
  assert.ok(!ok('500 € max',{...row,...patch}));
});
test('captures et unité exacte',()=>{
 for(const phrase of ['à 50 euros /m2','à moins de 50 euros / m2']){
  const {query,limit}=split('carreau effet pierre gris r10 '+phrase);
  assert.deepEqual(tile.parse(query).filters,{family:['Carrelage'],tileEffect:['pierre'],tileTone:['Gris'],tileR:['R10']});
  assert.match(label(limit),/m²/);
 }
 const p=priced({...row,manufacturer:'Marazzi',pricingUnit:'sqm'},{marazzi:{'Marazzi|X':5999}});
 assert.ok(ok('moins de 60 €/m²',p));
 for(const pricingUnit of ['box','piece',undefined])assert.ok(!ok('moins de 60 €/m²',{...p,pricingUnit}));
});
test('familles et poses',()=>{
 assert.deepEqual(tap.parse(split('mitigeur noir mat moins de 500 €').query).filters,{type:['Mitigeur'],tone:['Noir'],surface:['Mat']});
 assert.deepEqual(bath.parse(split('bidet suspendu blanc 400 € max').query).filters,{bathFamily:['Bidet'],bathPose:['Suspendu'],bathColor:['Blanc']});
 assert.deepEqual(bath.parse(split('baignoire îlot blanche jusqu’à 1 500 €').query).filters,{bathFamily:['Baignoire'],bathPose:['Îlot'],bathColor:['Blanc']});
 assert.equal(split('carrelage marbre bleu 120 cm').limit,undefined);
});
test('sèche-serviettes : famille, finition exacte et plafond HT sur la même référence',()=>{
 const {query,limit}=split('sèche-serviettes noir mat 500 € max');
 const {filters}=bath.parse(query);
 assert.deepEqual(filters,{bathFamily:['Sèche-serviettes'],bathColor:['Noir'],bathSurface:['Mat']});
 const model={reference:'83304979-33',manufacturer:'Dornbracht',category:'Autres',designation:'Sèche-serviettes',finish:'Noir mat',price:500};
 assert.ok(bath.matches(model,filters)&&eligible(model,limit,r=>r.price));
 for(const patch of [{finish:'Chrome'},{finish:'Noir brillant'},{finish:'Noir mat / Blanc'},{finish:'Noir'},{designation:'Kit pour sèche-serviettes'},{designation:'Radiateur décoratif'}])
   assert.ok(!bath.matches({...model,...patch},filters));
 assert.ok(!eligible({...model,price:501},limit,r=>r.price));
 assert.ok(bath.matchesFinish({finish:'Black matt'},filters));
});

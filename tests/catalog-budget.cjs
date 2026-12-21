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
test('électricité, puissance et budget de la recherche réelle de Julien',()=>{
 const {query,limit}=split('seche serviette electrique 1000 watts bleu a moins de 1500 euros');
 const {filters}=bath.parse(query);
 assert.deepEqual(filters,{bathFamily:['Sèche-serviettes'],bathColor:['Bleu'],bathEnergy:['Électrique'],bathPower:['1000 W']});
 for(const watts of ['1000W','1 000 watts','1 000 W','1 kW','1,0 kilowatt'])
   assert.deepEqual(bath.parse('sèche-serviettes bleu électrique '+watts).filters,filters);
 for(const term of ['autour de 1000 watts','1000 ou 900 watts','1000 watts 900 watts','0 W','1,5 W'])
   assert.equal(bath.parse('sèche-serviettes électrique '+term).valid,false);
 const row={reference:'QA-TEST',manufacturer:'IRSAP',category:'Sèche-serviettes',designation:'Sèche-serviettes',energy:'electrique',powerW:1000,finish:'Bleu colombe mat RAL 5014',price:1499.99};
 assert.ok(bath.matches(row,filters)&&eligible(row,limit,r=>r.price));
 for(const patch of [{powerW:950},{powerW:null},{energy:'eau-chaude'},{energy:'mixte'},{finish:'Noir mat'}])
   assert.ok(!bath.matches({...row,...patch},filters));
 assert.ok(!eligible({...row,price:1500},limit,r=>r.price));
});
test('le catalogue IRSAP filtre les watts exacts avant la pagination et les finitions',()=>{
 const {browseCatalogue}=require('../irsap-catalogue-server');
 const common={kind:'seche-serviettes',range:'Test',designation:'Sèche-serviettes',tariffDate:'2026-01-01',status:'A',price4:14000000,eco4:0};
 const data=new Map();
 for(let i=0;i<60;i++)data.set('TEST-'+i,{
    ...common,reference:'TEST-'+i,finish:{label:i>=58?'Bleu colombe':'Noir mat'},
    powerW:i<58?950:1000,energy:i===58?'eau-chaude':'electrique'
 });
 const c={byRef:data,studioEffective:'2026-01-01'};
 const result=browseCatalogue(c,{category:'Sèche-serviettes',productType:'Électrique',powerW:1000,page:0},'2026-12-21');
 assert.equal(result.total,1);
 assert.deepEqual(result.facets.finish,['Bleu colombe']);
 assert.deepEqual(result.rows.map(r=>r.reference),['TEST-59']);
});

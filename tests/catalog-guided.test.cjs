const test=require('node:test');
const assert=require('node:assert/strict');
const api=require('../public/catalog-guided');
const p=(finish,more={})=>({manufacturer:'Coalbrook',collection:'Bank',designation:'Mitigeur lavabo mural',category:'Lavabo',finish,...more});
test('les finitions et le style doivent correspondre sur la même référence',()=>{
	const {valid,filters}=api.parse('Un mitigeur mural rétro, doré mais pas brillant');
	assert.equal(valid,true);
	assert.deepEqual(filters,{installation:['Mural'],type:['Mitigeur'],tone:['Doré'],surface:['Brossé','Mat'],style:['Rétro']});
	assert.ok(api.matches(p('Laiton brossé'),filters));
	assert.ok(!api.matches(p('Laiton poli'),filters));
	assert.ok(!api.matches(p('Nickel brossé'),filters));
	assert.ok(!api.matches(p('Laiton brossé',{collection:'Non classée'}),filters));
	assert.ok(!api.matches(p('Laiton brossé',{designation:'Corps d’encastrement pour mitigeur lavabo mural'}),filters));
});
test('prix absent exclu avec plafond ; pas de déduction sur les données non renseignées',()=>{
	const {filters}=api.parse('Robinet lavabo noir mat moins de 350 €');
	assert.ok(api.matches(p('Noir mat'),filters,()=>349));
	assert.ok(!api.matches(p('Noir mat'),filters,()=>null));
	assert.ok(!api.matches(p('Noir mat'),filters,()=>351));
	assert.ok(!api.matches(p('Noir'),filters,()=>1));
	assert.equal(api.parse('paroi noire').valid,false);
	assert.equal(api.parse('mitigeur avec bec 20 cm').unsupported,true);
	assert.equal(api.parse('robinet pas noir').valid,false);
});
test('la recherche pilote s’appuie sur des variantes du catalogue réel',()=>{
	const {filters}=api.parse('mitigeur lavabo mural doré pas brillant');
	const hits=require('../public/catalog_coalbrook.json').filter(p=>api.matches(p,filters));
	assert.ok(hits.length>0);
	assert.ok(hits.every(x=>x.reference&&x.finish));
});
test('percements et sorties sont deux critères indépendants, documentés sur la référence',()=>{
 const {valid,filters}=api.parse('robinet industriel en laiton 3 trous');
 assert.ok(valid);
 assert.deepEqual(filters.holes,['3 trous']);
 const bank=require('../public/catalog_coalbrook.json').find(p=>p.reference==='BA1005BB');
 assert.ok(api.matches(bank,filters));
 assert.ok(!api.matches(p('laiton brossé',{designation:'Robinet lavabo 3 sorties'}),filters));
 assert.ok(!api.matches(p('laiton brossé',{designation:'Robinet lavabo 1 trou compatible avec support 3 trous'}),filters));
 assert.equal(api.parse('mitigeur 2 ou 3 trous').unsupported,true);
 assert.equal(api.parse('mitigeur pas 3 trous').unsupported,true);
 assert.equal(api.parse('mélangeur lavabo trois trous').filters.holes[0],'3 trous');
 assert.equal(api.parse('mitigeur douche 2 sorties').filters.outlets[0],'2 sorties');
 const bad={manufacturer:'Zucchetti',collection:'INCASSI_BUILT-IN PARTS',designation:'Encastré part pour 3 trous mitigeur bain-douche avec 2 way inverseur'};
 assert.ok(!api.matches(bad,{holes:['3 trous']}));
});
test('les détails et styles sourcés ne sont pas assimilés à la finition',()=>{
 assert.deepEqual(api.parse('robinet transitionnel noir').filters.style,['Transitionnel']);
 assert.deepEqual(api.parse('robinet moleté').filters.detail,['Moleté']);
 assert.equal(api.parse('mitigeur laiton massif').unsupported,true);
});

test('Ten Ten TH1044: « mélangeur » en français sans déduire le percement',()=>{
 const rows=['AG','CP','NK','PB'].map(suffix=>({manufacturer:'Lefroy Brooks',collection:'Ten Ten',reference:'TH1044'+suffix,category:'Bath and Shower',designation:'Ten Ten bath shower mixer with handwheels on standpipes',finish:suffix==='CP'?'Chrome':suffix}));
 const api=require('../public/catalog-guided');
 const count=q=>rows.filter(r=>api.matches(r,api.parse(q).filters,()=>0)).length;
 const q='mélangeur bain douche industriel Lefroy Brooks';
 assert.equal(count(q),4);
 assert.equal(count(q+' chromé'),1);
 assert.equal(count(q+' 3 trous'),0);
 assert.equal(count(q.replace('mélangeur','mitigeur')),0);
});


test('requête réelle : les deux Ten Ten lavabo laiton poli passent, pas les variantes chromées ni les 1044',()=>{
 const api=require('../public/catalog-guided');
 const {filters,valid}=api.parse('je veux un mélangeur style industriel 3 trous en laiton');
 assert.equal(valid,true);
 const catalogue=require('../public/catalog_lefroy_brooks.json');
 for(const ref of ['TH1233PB','TL1233PB','TH1233CP','TL1233NK','TH1044PB','TH1188PB']){
  const p=catalogue.find(x=>x.reference===ref);
  assert.ok(p,ref);
  assert.equal(api.matches(p,filters),ref.endsWith('1233PB'),ref);
 }
});

test('un critère négatif non pris en charge ne devient jamais un filtre positif',()=>{
 for(const term of ['robinet pas rétro','robinet sans croisillon','robinet pas industriel','robinet hors Gessi','robinet pas noir et pas brillant']){
  const parsed=api.parse(term);
  assert.equal(parsed.valid,false,term);
  assert.equal(parsed.unsupported,true,term);
  assert.equal(api.canSend(term),false,term);
 }
 assert.deepEqual(api.parse('mitigeur doré mais pas trop brillant').filters.surface,['Brossé','Mat']);
});

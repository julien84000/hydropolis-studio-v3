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

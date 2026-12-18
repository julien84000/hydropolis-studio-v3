const {test}=require('node:test');
const assert=require('node:assert/strict');
const api=require('../public/catalog-guided.js');
const fake={...Object.fromEntries(Object.keys(api.labels).map(k=>[k,null])),status:'ok',style:['Industriel']};
test('Groq simulé : schéma fermé et classement industriel',()=>{
 const result=api.validateInterpretation(fake);
 assert.deepEqual(result,{status:'ok',filters:{style:['Industriel']}});
 assert.equal(api.validateInterpretation({...fake,reference:'INVENTEE'}),null);
 assert.equal(api.validateInterpretation({...fake,style:['Imaginaire']}),null);
 for(const reference of ['TH1233PB','TL1233PB','TH1044CP','AUD-CLASSIC']){
  const classic=reference==='AUD-CLASSIC';
  const row={reference,manufacturer:'Lefroy Brooks',category:'Lavabo',collection:classic?'Classic':'Ten Ten',designation:'Basin mixer'};
  assert.equal(api.matches(row,result.filters),!classic);
 }
});

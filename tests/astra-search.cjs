const {test}=require('node:test');
const assert=require('node:assert/strict');
const tiles=require('../public/catalog-guided-tiles.js');
const bath=require('../public/catalog-guided-bath.js');
const taps=require('../public/catalog-guided.js');
const queries=[
  "carrelage marbre bleu 120 cm",
  "marbre vert 120 × 120 R10",
  "vasque bleue",
  "robinetterie industrielle",
  "meuble lavabo en noyer",
  "WC blanc mat",
  "receveur blanc mat",
  "baignoire îlot blanche",
  "bidet suspendu blanc",
  "sèche-serviettes noir mat",
  "carrelage marbre bleu 119,97 × 119,97 cm R10",
  "marbre vert Marazzi 120 × 120 R10"
];
module.exports=queries;
if(require.main===module){
 const parsed=q=>[tiles,bath,taps].map(a=>a.parse(q)).find(p=>p?.valid)?.filters;
 for(const [i,expected] of [
  [0,{tileSide:'120 cm',tileEffect:'marbre',tileTone:'Bleu'}],
  [1,{tileFormat:'120 × 120 cm',tileR:'R10',tileTone:'Vert',tileEffect:'marbre'}],
  [2,{bathFamily:'Vasque',bathColor:'Bleu'}],[3,{style:'Industriel'}],
  [4,{bathFamily:'Meuble lavabo',bathMaterial:'Noyer'}],
  [5,{bathFamily:'WC',bathColor:'Blanc',bathSurface:'Mat'}],
  [6,{bathFamily:'Receveur',bathColor:'Blanc',bathSurface:'Mat'}],
  [10,{tileFormat:'119.97 × 119.97 cm',tileTone:'Bleu',tileEffect:'marbre',tileR:'R10'}],
  [11,{tileMaker:'Marazzi',tileTone:'Vert',tileEffect:'marbre',tileR:'R10',tileFormat:'120 × 120 cm'}]
 ])test(queries[i],()=>{
  const f=parsed(queries[i]);assert.ok(f);
  for(const [key,value] of Object.entries(expected))assert.deepEqual(f[key],[value]);
  if(i===0)assert.equal(f.tileFormat,undefined);
 });
 for(const q of queries.slice(7,10))test(q,()=>assert.ok(parsed(q),'aucune interprétation locale'));
 for(const [i,reference,category,attrs,want] of [
  [4,'AUD-N','Meuble lavabo',{finish:'effet noyer'},false],
  [4,'AUD-P','Meuble lavabo',{material:'placage noyer'},true],
  [2,'AUD-B','Vasque',{finish:'Blanc',variantName:'Bleu'},false],
  [2,'AUD-V','Vasque',{finish:'Bleu'},true],
  [2,'AUD-S','Siphon pour vasque',{finish:'Bleu'},false],
  [2,'AUD-R','Robinet pour vasque',{finish:'Bleu'},false]
 ])test(reference+' '+queries[i],()=>assert.equal(bath.matches({reference,category,designation:category,...attrs},parsed(queries[i])),want));
}

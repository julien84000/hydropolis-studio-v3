'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'../public');
const js=fs.readFileSync(path.join(dir,'brand-configurators.js'),'utf8');
const css=fs.readFileSync(path.join(dir,'bette-showcase.css'),'utf8');
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');

test('Bette launches a prominent manufacturer photo-led, keyboard-accessible catalog with all six categories',()=>{
 for(const category of ['baths','showers','basins','equipment','design','news']){
   assert.match(js,new RegExp('\\b'+category+':\\{image:'));
 }
 assert.match(js,/bette-category-card/);
 assert.match(js,/bettePhotoHtml\(x\.id\)/);
 assert.match(js,/data-bette-family/);
 assert.match(js,/bette-showcase-hero/);
 assert.match(js,/bette-section-heading/);
 assert.match(js,/betteGroupCard\(g\)/);
 assert.match(css,/\.bette-category-grid/);
 assert.match(css,/@media\(max-width:580px\)/);
 assert.match(html,/bette-showcase\.css\?v=__APP_VERSION__/);
});
test('Bette stays within Hydropolis and imports a manufacturer image without redirecting the client',()=>{
 assert.match(js,/fetchExactBetteImage\(g,visualVariant\)/);
 assert.match(js,/officialBettePreview\(g,visualVariant\)/);
 assert.match(js,/exactRender\?\.image/);
 assert.match(js,/exactRender\?\.scope/);
 assert.doesNotMatch(js,/<a class="bette-3d-link"/);
 assert.match(js,/Visuel constructeur importé automatiquement/);
});
test('Illustrative category images do not masquerade as exact configured SKU photographs',()=>{
 assert.match(js,/representativeScope:categoryRepresentative\?'category'/);
 assert.match(js,/Illustration Bette de catégorie · non contractuelle/);
 assert.match(js,/Illustration de catégorie Bette · non contractuelle/);
 assert.match(js,/exactRender\?\.image\?'Capture vérifiée du configurateur 3D Bette/);
 assert.match(js,/verifiedPublicPrice\('Bette',selected\)/);
 assert.match(js,/commitConfigured\(configured,roomId,'betteConfiguration'/);
});
test('Model and colour visual choices keep actual select controls and tariff reference',()=>{
 assert.match(js,/choiceTiles\('bcModel',models,draft\.model\)/);
 assert.match(js,/betteColorChoices\(\[\.\.\.byColor\.values\(\)\],draft\.color\)/);
 assert.match(js,/wireChoices\(overlay\)/);
 assert.match(js,/const refs=rows\.map\(v=>v\.reference\)/);
});

const ctx=vm.createContext({window:{}});
vm.runInContext(js,ctx);
const {betteColorChoice,betteColorChoices,betteOrderReference,composeBetteOrderReference}=ctx.window.HydroBetteConfigurator;
test('Colour swatches follow the tariff code, including similarly named whites and unknown colours',()=>{
 const white=betteColorChoice({reference:'5931-000AE,T1',color:'mal importé'}),snow=betteColorChoice({reference:'5931-440AE,T1',color:'Blanc'});
 assert.equal(white.title,'Blanc · 000 · brillant');
 assert.equal(snow.title,'Snow · 440 · mat');
 assert.notEqual(white.key,snow.key);
 assert.equal(white.value,'#ffffff');
 assert.equal(snow.value,'#ffffff');
 assert.equal(betteColorChoice({reference:'5931-999',color:'Finition spéciale'}).value,'');
 const markup=betteColorChoices([white,snow],snow.key);
 assert.match(markup,/data-brand-value="code:440" aria-pressed="true"/);
 assert.match(markup,/data-brand-value="code:000" aria-pressed="false"/);
 assert.match(markup,/Nuancier fabricant/);
});
test('Bette order format preserves real tariff SKU or validated components without guessing suffixes',()=>{
 const examples=[
  ['5930','001','Z71',['PLUS'],'5930-001Z71,PLUS'],
  ['5931','000','AE',['T1'],'5931-000AE,T1'],
  ['2680','000','CFXXK',['AS'],'2680-000CFXXK,AS'],
  ['Q050','807','FH814',[],'Q050-807FH814'],
  ['2680','000','AJETP',['DES'],'2680-000AJETP,DES'],
  ['B350','000','',[],'B350-000'],
  ['B480','000','',[],'B480-000']
 ];
 for(const [articleReference,colorCode,characteristicCode,orderedOptionCodes,expected] of examples){
  const orderParts={articleReference,colorCode,characteristicCode,orderedOptionCodes};
  assert.equal(composeBetteOrderReference(orderParts),expected);
  assert.equal(betteOrderReference({orderParts}),expected);
  assert.equal(betteOrderReference({reference:expected,orderParts:{...orderParts,colorCode:'999'}}),expected);
 }
 assert.equal(betteOrderReference({reference:'A217-000mUeL'}),'A217-000mUeL');
 assert.equal(composeBetteOrderReference({articleReference:'1700 × 750',colorCode:'000'}),'');
 assert.equal(composeBetteOrderReference({articleReference:'5931',colorCode:'0'}),'');
 assert.equal(composeBetteOrderReference({articleReference:'5931',colorCode:'000',orderedOptionCodes:['Option libre']}),'');
 assert.equal(betteOrderReference({reference:'5931-000AE,T1',bespoke:true}),'');
 assert.equal(betteOrderReference({reference:'5931-000AE, T1'}),'');
 assert.match(js,/reference:orderReference,base:orderReference/);
});

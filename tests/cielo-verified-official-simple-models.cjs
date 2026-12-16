'use strict';
const assert = require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const Cielo=require('../public/cielo-configurator');
const r=name=>fs.readFileSync(path.join(__dirname,'..','public',name));
const j=name=>JSON.parse(r(name));
const b=JSON.parse(zlib.gunzipSync(r('cielo-public-prices.json.gz')));
const a=Cielo.joinPrices(Cielo.visualSeed(j('cielo-evidence-seed.json'),j('cielo-cards-by-type.json'),j('cielo-model-codes-extra.json')),b,j('cielo-pdf-model-photos.json'));
const m=Cielo.browseModels(a,j('cielo-official-configurator-catalogue.json'));
assert.equal(m.officialCount, 752, 'preserve complete native browse');
const models = [
  [251,"8","Le Giare",["LGLA60"],"Le Giare"],
  [180,"42","Enjoy",["EJLASIT"],"Enjoy"],
  [181,"44","Enjoy",["EJLASIQ"],"Enjoy"],
  [185,"45","Enjoy",["EJLASPT"],"Enjoy"],
  [186,"46","Enjoy",["EJLASPO"],"Enjoy"],
  [73,"132","Le Bacinelle",["BAECO","BAECON"],"Le Bacinelle"],
  [75,"133","Le Bacinelle",["BAERA","BAERAN"],"Le Bacinelle"],
  [72,"136","Le Bacinelle",["BATA","BATAN"],"Le Bacinelle"],
  [64,"154","Arcadia",["POSPL"],"Arcadia"],
  [58,"178","Arcadia",["SPEOML"],"Arcadia"],
  [56,"180","Arcadia",["SPSB"],"Arcadia"],
  [317,"181","Arcadia",["SPSTB"],"Arcadia"],
  [122,"214","Shui",["SHBA40","SHBA40N"],"Le Bacinelle"],
  [123,"215","Shui",["SHBA45","SHBA45N"],"Le Bacinelle"],
  [121,"216","Shui",["SHBA","SHBAN"],"Le Bacinelle"],
  [74,"224","Le Bacinelle",["BAECO58","BAECO58N"],"Le Bacinelle"],
  [76,"225","Le Bacinelle",["BAERA40","BAERA40N"],"Le Bacinelle"],
  [77,"236","Le Bacinelle",["HALAT45","HALAT45N"],"Le Bacinelle"],
  [682,"264","I Catini",["CALAO55"],"I Catini"],
  [681,"265","I Catini",["CALAT45","CALAT45N"],"I Catini"],
  [683,"266","I Catini",["CALAO65","CALAO65N"],"I Catini"],
  [723,"268","Mare",["MRLAT"],"Mare"],
  [722,"269","Mare",["MRLAO"],"Mare"],
  [721,"270","Mare",["MRLAR"],"Mare"],
  [717,"318","Arcadia",["SPALX"],"Arcadia"],
  [795,"324","Le Bacinelle",["BATO30"],"Le Bacinelle"]
];
for(const [id,n,tariff,refs,official] of models){
 const card=m.rows.find(p=>p.id==='official-'+id);
 assert.equal(card.studioProductId,n);
 assert.ok(card.tariffs.length>0);
 assert.ok(card.tariffs.every(t=>t.collection===tariff&&refs.includes(t.reference)));
 assert.ok(card.docs.some(d=>d.endsWith('/'+refs[0]+'.pdf')));
 const input={id,collection:official};
 const other=official==='I Catini'?'Le Bacinelle':'Fake Collection';
 assert.equal(Cielo.officialTariffCard({...input,collection:other},a.rows),null);
 assert.ok(!m.rows.some(p=>p.id===n),'canonical duplicate suppressed only when exact official complete variant covers it');
}
assert.ok(!m.rows.find(p=>p.id==='official-811').tariffs.length,'adjacent alternate viewer not inferred');
assert.ok(!m.rows.find(p=>p.id==='official-696').tariffs.length,'Theo furniture not priced via similar standalone sink');
console.log(models.length+' official Cielo models safely carry their exact public tariff.');

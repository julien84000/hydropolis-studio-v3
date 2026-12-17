const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),z=require('node:zlib');
const {configuration}=require('../public/ritmonio-configurator');
const rows=JSON.parse(z.gunzipSync(fs.readFileSync(require('path').resolve(__dirname,'../public/catalog_ritmonio.json.gz'))));
test('Tarif et corps obligatoire : DOT316 exact',()=>{
 const v=configuration(rows,'PR50AL201INOX');
 assert.equal(v.p.reference,'PR50AL201INOX');assert.equal(v.body.reference,'PM0000B');assert.equal(v.body.price,283.5);
 assert.equal(v.total,v.p.price+283.5);
 const absent=configuration(rows.filter(p=>p.reference!=='PM0000B'),'PR50AL201INOX');
 assert.match(absent.error,/obligatoire/);
 assert.equal(configuration(rows,'PR50AA201INOX').body,null);
});
test('Deux corps documentés : aucun choix implicite',()=>{
 const row=rows.find(p=>p.base==='PR50JB201');
 const result=configuration(rows,row.reference);
 assert.match(result.error,/Choisissez/);
 for(const body of result.bodies)assert.equal(configuration(rows,row.reference,body.reference).body.reference,body.reference);
 assert.match(configuration(rows,row.reference,'PM0000B').error,/Choisissez/);
});

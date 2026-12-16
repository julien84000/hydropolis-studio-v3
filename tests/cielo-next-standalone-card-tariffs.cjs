'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const Cielo=require('../public/cielo-configurator');
const r=name=>fs.readFileSync(path.join(__dirname,'..','public',name));
const j=name=>JSON.parse(r(name));
const b=JSON.parse(zlib.gunzipSync(r('cielo-public-prices.json.gz')));
const a=Cielo.joinPrices(Cielo.visualSeed(j('cielo-evidence-seed.json'),j('cielo-cards-by-type.json'),j('cielo-model-codes-extra.json')),b,j('cielo-pdf-model-photos.json'));
const rows=[[["311"],"Theo","THSPDX","","Miroir Theo droit",null,[21]],[["312"],"Theo","THSPSX","","Miroir Theo gauche",null,[21]],[["313"],"Theo","THSPR","","Miroir rectangulaire Theo",null,[21]],[["190"],"I Catini","CASPO","","Miroir ovale Catino",null,[22]],[["209"],"I Narcisi","NASC","","Sac à linge Narciso en cuir",null,[25]],[["339"],"Filo","FISPCGLDXS","","Miroir-armoire Filo LED, côtés miroir, droite",null,[21],"FISPCGLDXS-FISPCGLSXS"],[["340"],"Filo","FISPCGLSXS","","Miroir-armoire Filo LED, côtés miroir, gauche",null,[21],"FISPCGLDXS-FISPCGLSXS"],[["341"],"Filo","FISPCGLDXL","","Miroir-armoire Filo LED, côtés laqués, droite",null,[21],"FISPCGLDXL-FISPCGLSXL"],[["342"],"Filo","FISPCGLSXL","","Miroir-armoire Filo LED, côtés laqués, gauche",null,[21],"FISPCGLDXL-FISPCGLSXL"]], opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true}, seen=new Set();
for(const [[id],col,ref,n,label,bc,type,doc=ref] of rows){
 const card=a.rows.find(x=>x.id===id);assert.deepEqual(card.refs,[ref],id);assert.equal(card.label,label);
 assert.ok(card.docs.some(d=>d.endsWith('/'+doc+'.pdf')));
 assert.deepEqual(card.tariffs,b.rows.filter(x=>x.reference===ref&&x.collection===col));
 for(const row of card.tariffs){const q=Cielo.quoteSelection(card,row,opts);assert.ok(q);assert.equal(q.price,row.publicPriceCents/100);seen.add(q.reference);}
}
assert.equal(seen.size,51);
assert.equal(a.rows.find(p=>p.id==='325').tariffs.length,0,'Theo Doppio is not its centre container alone');
assert.equal(a.rows.find(p=>p.id==='402').tariffs.length,0,'Pan with cabinet stays a compound configuration');
console.log('Nine additional Cielo native cards: 51 exact, quoted references.');

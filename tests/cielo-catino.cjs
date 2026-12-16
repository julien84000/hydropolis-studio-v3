'use strict';
const fs=require('node:fs'),zlib=require('node:zlib'),assert=require('node:assert/strict'),test=require('node:test');
const C=require('../public/cielo-configurator'),json=x=>require('../public/'+x+'.json');
const b=JSON.parse(zlib.gunzipSync(fs.readFileSync(require.resolve('../public/cielo-public-prices.json.gz'))));
const a=C.joinPrices(C.visualSeed(json('cielo-evidence-seed'),json('cielo-cards-by-type'),json('cielo-model-codes-extra')),b);
const model=id=>a.rows.find(p=>p.id===id),opts={onAdd(){},priceBasis:'HT',verifiedAddRefs:true};
const select=(id,bowl,frame,shelf,o=opts,book=b)=>C.catinoSelection(model(id),book,{bowl,frame,shelf},o);
const lines=p=>[p,...p.cieloComponents].map(r=>[r.reference,r.price]);
test('Catino maps only verified Tondo and Ovale shelf compositions',()=>{
 const browse=C.browseModels(a,json('cielo-official-configurator-catalogue'));
 for(const [id,officialId] of [['138',24],['139',25]]){
  const cards=browse.rows.filter(p=>p.officialConfigId===officialId);
  assert.equal(cards.length,1);assert.equal(cards[0].id,id);
 }
 assert.equal(browse.rows.find(p=>p.officialConfigId===27).catinoOfficialId,undefined);
 assert.equal(browse.officialCount,json('cielo-official-configurator-catalogue').collections.flatMap(c=>c[3]).length);
});
test('Catino exact three components, verified link and pricing',()=>{
 const tondo=select('138','CALAT','CASTT NM','CAPIT'),ovale=select('139','CALAO','CASTO NM','CAPIO');
 assert.deepEqual(lines(tondo),[['CALAT',646],['CASTT NM',933],['CAPIT',218]]);
 assert.deepEqual(lines(ovale),[['CALAO',774],['CASTO NM',1103],['CAPIO',244]]);
 assert.deepEqual(lines(select('138','CALAT TL','CASTT BZ','CAPITM MN')),[['CALAT TL',832],['CASTT BZ',1256],['CAPITM MN',600]]);
 assert.equal(ovale.image,'');assert.equal(C.isVerifiedCieloComponents(ovale),true);
 assert.equal(C.isVerifiedCieloComponents({...ovale}),false);
 assert.match(ovale.designation,/mobilier seul, hors fixation au sol, pose et raccordement/);
 assert.deepEqual(['138','139'].map(id=>{const x=C.catinoTariffs(model(id),b);return [x.bowls.length,x.frames.length,x.shelves.length]}),[[25,11,27],[25,11,21]]);
});
test('Catino rejects missing or incompatible refs, ambiguous price and no permission',()=>{
 for(const r of ['', 'CAPIO AV','CAPIO AN','CAPIO CM','CAPIO CN','CAPIO FU','CAPIO TP','CAPIOM MB','CAPIT SM','CACOL TL'])assert.equal(select('139','CALAO','CASTO NM',r),null,r);
 assert.equal(select('139','CALAOF','CASTO NM','CAPIO'),null);
 assert.equal(select('139','CALAO','CASTT NM','CAPIO'),null);
 assert.equal(select('139','CALAO','CASTO NM','CAPIO',{...opts,priceBasis:'TTC'}),null);
 assert.equal(select('139','CALAO','CASTO NM','CAPIO',{...opts,verifiedAddRefs:['CALAO|i catini']}),null);
 const row=b.rows.find(r=>r.reference==='CAPIO'&&!r.finishCode);
 assert.equal(select('139','CALAO','CASTO NM','CAPIO',opts,{...b,rows:[...b.rows,row]}),null);
 assert.equal(select('139','CALAO','CASTO NM','CAPIO',opts,{...b,rows:b.rows.map(r=>r===row?{...r,publicPriceCents:100}:r)}),null);
});

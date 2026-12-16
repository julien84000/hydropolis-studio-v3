'use strict';
// Ares hydraulic archive p. 266: compatible shapes and codes only.
// IRSAP FAB-DIS 3.0 edition 04/01/2027: B01_COMMERCE unit prices, status A; B04_REGLEMENTAIRE contributions; C05_ARRET none for these eight SKUs.
// Ares Mixte manufacturer data sheet p. 5: central 50 mm, factory digital IR resistor, and IR remote.
const edition='2027-01-04';
const rows=[
 ['VALKITSQUCU01','standard','robinetterie','Kit robinet et coude équerre','Blanc standard',1358400,200],
 ['VALKITSQUCU50','standard','robinetterie','Kit robinet et coude équerre','Chrome',1358400,200],
 ['VALKIT50SQUCU01','central','robinetterie','Kit robinet et coude équerre 50 mm','Blanc standard',2006400,200],
 ['VALKIT50SQUCU50','central','robinetterie','Kit robinet et coude équerre 50 mm','Chrome',2006400,200],
 ['VALKITCOPT16001','standard','cache-tubes','Kit cache-tubes standard 160 mm','Blanc standard',667400,0],
 ['VALKITCOPT16050','standard','cache-tubes','Kit cache-tubes standard 160 mm','Chrome',719300,0],
 ['VALKITCOPT5001','central','cache-tubes','Kit cache-tubes 50 mm','Blanc standard',824200,0],
 ['VALKITCOPT5050','central','cache-tubes','Kit cache-tubes 50 mm','Chrome',902100,0],
 ['REELETTRASM40','ir','telecommande-ir','Télécommande IR avec support mural','',1056700,1400]
].map(([reference,mode,optionType,designation,finish,price4,eco4])=>Object.freeze({reference,mode,optionType,designation,finish,price4,eco4,tariffDate:edition,status:'A'}));
// Verified exact REF/B02 ARTICLE from FAB-DIS; watts from the official French mixed conversion tables for each named family.
const conversionRefs=require('./irsap-mixed-conversion-refs.json');
const conversionRows=['01','50'].flatMap(code=>{
 const finish=code==='01'?'Blanc':'Chrome';
 const row=(reference,optionType,designation,price4,eco4)=>Object.freeze({reference,mode:'conversion',optionType,designation,finish,price4,eco4,tariffDate:edition,status:'A'});
 return [row('VALKITSQMIST'+code,'kit-mixte','Kit robinet thermostatisable équerre pour conversion mixte',2554800,200),
  row('VALKITSQMISTS'+code,'kit-mixte','Kit équerre thermostatisable pour conversion mixte (modèle asymétrique)',2554800,200),
  ...[300,400,500,600,750,800,1000,1200,1500].map(w=>row('ANRE'+String(w).padStart(4,'0')+'GFP'+code,'resistance-ir','Résistance électrique digitale IR '+w+' W',code==='01'?2853200:3015500,9200))];
});
const byRef=new Map([...rows,...conversionRows].map(r=>[r.reference,r]));
function bundleRows(catalogue,p){
 if(catalogue?.manufacturerEffective!==edition||p?.kind!=='seche-serviettes'||p.energy!=='eau-chaude')return [];
 const expected=Object.hasOwn(conversionRefs,p.reference)?conversionRefs[p.reference]:null;
 if(!expected||expected[0]!==p.range||expected[1]!==p.heightMm||expected[2]!==p.widthMm)return [];
 const watts=expected[3], kitPrefix=expected[4]==='side'?'VALKITSQMISTS':'VALKITSQMIST';
 return ['01','50'].map(code=>({id:code,finish:code==='01'?'Blanc':'Chrome',watts,
  rows:[byRef.get(kitPrefix+code),byRef.get('ANRE'+String(watts).padStart(4,'0')+'GFP'+code)]}));
}
function bundles(c,p){
 return bundleRows(c,p).map(({rows,...b})=>({...b,parts:rows.map(publicAccessory)}));
}
function lookup(catalogue,reference){
 return catalogue?.manufacturerEffective===edition?byRef.get(reference):undefined;
}
function aresMode(p){
 if(p?.kind!=='seche-serviettes'||p.energy!=='eau-chaude'||p.range!=='Ares')return '';
 const m=String(p.reference||'').match(/^EI[A-Z]\d{3}B(01|50)IR[A-Z0-9]{2}NNN$/);
 return m?m[1]==='50'?'central':'standard':'';
}
function permitted(catalogue,p){
 if(catalogue?.manufacturerEffective!==edition)return [];
 const ref=String(p?.reference||'');
 const mixedIR=p?.kind==='seche-serviettes'&&p.energy==='mixte'&&p.range==='Ares'
   &&/^EI[SMLG]053G[A-Z0-9]{2}A403NNN$/.test(ref)&&!/^EIS053G50/.test(ref);
 if(mixedIR)return rows.filter(row=>row.mode==='central'||row.mode==='ir');
 const mode=aresMode(p);
 return mode?rows.filter(row=>row.mode===mode):[];
}
function publicAccessory(row){
 return {reference:row.reference,optionType:row.optionType,designation:row.designation,finish:row.finish,saleHT:row.price4/10000,ecoHT:row.eco4/10000,status:'price-verified'};
}
function choose(catalogue,p,codes){
 if(!Array.isArray(codes)||codes.length>3)return null;
 if(!codes.length)return [];
 const sets=bundleRows(catalogue,p);
 if(sets.length){
  const found=codes.length===2&&new Set(codes).size===2&&sets.find(b=>b.rows.every(r=>codes.includes(r.reference)));
  return found?found.rows.map(publicAccessory):null;
 }
 const allowed=permitted(catalogue,p),seen=new Set(),out=[];
 for(const code of codes){
  const row=allowed.find(a=>a.reference===code);
  if(!row||seen.has(row.optionType))return null;
  seen.add(row.optionType);out.push(publicAccessory(row));
 }
 return out;
}
module.exports={lookup,permitted,choose,publicAccessory,bundles};

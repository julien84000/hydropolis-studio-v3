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
const byRef=new Map(rows.map(r=>[r.reference,r]));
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
 const allowed=permitted(catalogue,p),seen=new Set(),out=[];
 for(const code of codes){
  const row=allowed.find(a=>a.reference===code);
  if(!row||seen.has(row.optionType))return null;
  seen.add(row.optionType);out.push(publicAccessory(row));
 }
 return out;
}
module.exports={lookup,permitted,choose,publicAccessory};

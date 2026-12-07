'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const {render,paginate,displayDate}=require('../public/devis-hydropolis');
const row=(i,others={})=>({roomId:"a",room:"Salle de bains",spaceLabel:"Espace douche",reference:"REF-"+i,designation:"Paroi "+i,manufacturer:"Fabricant",finish:"Noir brossé",qty:3,unit:99.99,netUnit:96.005,discount:4,...others});

test('paginates without losing commercial rows, with exact cumulative reports',()=>{
  const rows=Array.from({length:44},(_,i)=>row(i));
  const pages=paginate(rows,"Devis valable un mois.");
  assert.ok(pages.length>2);
  assert.ok(pages.every(p=>p.entries.length>0&&p.entries.length<=29));
  assert.deepEqual(pages.flatMap(p=>p.entries.filter(e=>e.priced).map(e=>e.ref)),rows.map(e=>e.reference));
  assert.ok(pages.every(p=>p.entries[0].type==="group"));
  assert.equal(pages.at(-1).report,Math.round(rows.reduce((sum,r)=>sum+r.netUnit*r.qty,0)*100));
  assert.equal(pages.at(-1).entries.at(-1).text,"Devis valable un mois.");
});

test('keeps long titles, product refs and payment notes printable across pages',()=>{
  const r=row(1,{designation:Array.from({length:280},(_,i)=>"Désignation"+i).join(" "),reference:"HYDROPOLIS-REFERENCE-LONGUE-2948"});
  const pages=paginate([r],"Conditions "+Array.from({length:300},(_,i)=>"règlement"+i).join(" "));
  const entries=pages.flatMap(p=>p.entries);
  assert.ok(entries.some(e=>e.text==="RÈGLEMENT299"||e.text.includes("règlement299")));
  assert.ok(entries.some(e=>e.text.includes("DÉSIGNATION279")));
  assert.equal(entries.filter(e=>e.priced).length,1);
  assert.equal(entries.filter(e=>e.text.includes("HYDROPOLIS-REFERENCE-LONGUE-2948")).length,1);
});

test('reuses project totals, escapes input and never displays internal transport or bank data',()=>{
  const html=render({project:{client:"<script>alert(1)</script>",date:"2027-01-05",name:"Bain & bois"},
    meta:{offerNumber:"00000123",clientNumber:"0014",billingAddress:"1 rue Exemple\n84000 Avignon"},
    designer:{name:"Équipe Hydropolis"},
    rows:[row(1)],financials:{discountAmount:11.95,shipping:10,supplierShippingManual:5,recorSupplierShipping:380,negotiatedSupplierShipping:9000,net:683.02,vatRate:20,vat:136.60,ttc:819.62}});
  assert.equal(displayDate("2027-01-05"),"05/01/2027");
  for(const s of ["05/01/2027","00000123","P.U.N","&lt;script&gt;","395,00","683,02","819,62 EUR","Bon pour accord","Espace douche".toUpperCase()])assert.ok(html.includes(s),s);
  assert.doesNotMatch(html,/<script>|9000|IBAN|ARRHES/i);
  assert.equal((html.match(/class="signature"/g)||[]).length,1);
  assert.ok(!render().includes("Invalid Date"));
});

test('both portrait export buttons coexist with the unchanged dossier entry points',()=>{
  const index=fs.readFileSync(require.resolve('../public/index.html'),'utf8');
  for(const id of ['exportsHydropolisDevisBtn','hydropolisDevisExportBtn','exportsPdfBtn','printBtn','exportPdfTopBtn'])assert.equal((index.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
  const app=fs.readFileSync(require.resolve('../public/app.js'),'utf8');
  assert.match(app,/function exportClientPdf\(/);
});

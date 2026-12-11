/* Standalone portrait quote. Uses the same commercial rows as the existing client dossier. */
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  if(root&&root.document)root.HydroDevis=api;
})(typeof globalThis==="undefined"?null:globalThis,function(){
  "use strict";
  const SLOTS=29;
  const NUM=new Intl.NumberFormat("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
  const PCT=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2,useGrouping:false});
  const str=value=>String(value??"").trim();
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const finite=value=>Number.isFinite(Number(value))?Number(value):0;
  const cents=value=>Math.round((finite(value)+Number.EPSILON)*100);
  const number=value=>NUM.format(finite(value));
  const qtyNumber=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:4,useGrouping:false});
  const pct=value=>PCT.format(finite(value));
  const dash=value=>str(value)||"—";
  const wrap=(value,max=41)=>str(value).split(/\r?\n/).flatMap(paragraph=>{
    let line="", lines=[];
    for(const word of paragraph.trim().split(/\s+/).filter(Boolean)){
      const parts=word.match(new RegExp(".{1,"+max+"}","gu"))||[];
      for(const part of parts){
        if(line&&line.length+1+part.length>max){lines.push(line);line="";}
        line+=(line?" ":"")+part;
      }
    }
    if(line)lines.push(line);
    return lines;
  });
  const upper=value=>str(value).toLocaleUpperCase("fr-FR");
  function displayDate(value,today=new Date()){
    const raw=str(value);
    const match=raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(match)return [match[3],match[2],match[1]].join("/");
    return raw||new Intl.DateTimeFormat("fr-FR").format(today);
  }
  function paginate(rows,terms){
    const pages=[];
    let entries=[],running=0, exact=0, previous=null;
    const finish=()=>{pages.push({entries,report:running});entries=[];previous=null;};
    function put(group, lines, price, reference){
      const labels=group.room?wrap(upper(group.room),38).slice(0,2):[];
      const child=group.space&&upper(group.space)!==upper(group.room)?wrap(upper(group.space),38).slice(0,2):[];
      while(lines.length){
        const header=previous===group.key?[]:[...labels,...child].map(text=>({type:"group",text}));
        if(entries.length+header.length+1>SLOTS){finish();continue;}
        entries.push(...header);previous=group.key;
        const room=SLOTS-entries.length;
        const burst=lines.splice(0,room);
        for(const [index,line] of burst.entries()){
          const priced=index===0&&price;
          if(priced)running+=price.amount;
          entries.push({...line,priced:priced||null,ref:index===0?reference:""});
        }
        price=null;reference="";
      }
    }
    for(const row of rows){
      const net=finite(row.netUnit)*finite(row.qty);
      const amount=cents(exact+net)-cents(exact);
      exact+=net;
      const group={key:JSON.stringify([row.roomId||row.room,row.spaceLabel]),room:row.room,space:row.spaceLabel};
      const meta=[row.manual?"":row.manufacturer,row.finish,row.leadTime?"Délai : "+row.leadTime:""].filter(Boolean).join(" · ");
      const labels=wrap(upper(row.designation)||"Article sans désignation");
      const details=[...wrap(row.packing),...wrap(meta)];
      const ref=wrap(row.reference,14);
      // Put a second line of a long reference in the designation (no silent truncation).
      if(ref.length>1)details.unshift(...wrap("Réf. : "+str(row.reference)));
      const lines=[...labels.map(text=>({type:"designation",text})),...details.map(text=>({type:"detail",text}))];
      if(entries.length&&lines.length<=SLOTS-4&&entries.length+(previous===group.key?0:4)+lines.length>SLOTS)finish();
      put(group,lines,{qty:row.qty,hasPacking:!!row.packing,unit:row.unit,netUnit:row.netUnit,discount:row.discount,amount},ref[0]||"");
    }
    if(str(terms)){
      const lines=wrap(terms,100).map(text=>({type:"term",text}));
      if(entries.length&&lines.length<SLOTS&&entries.length+1+lines.length>SLOTS)finish();
      put({key:"terms",room:"Conditions du devis"},lines,null,"");
    }
    if(!entries.length&&!pages.length)entries.push({type:"detail",text:"Aucun article sélectionné."});
    if(entries.length)finish();
    return pages;
  }
  function table(entries,vat){
    const header=["ARTICLE","DÉSIGNATION","QTÉ","P.U.B","% R","P.U.N","MONTANT HT","TVA"];
    const body=entries.concat(Array.from({length:SLOTS-entries.length},()=>({})));
    return `<table class="items"><colgroup><col style="width:14%"><col style="width:38%"><col style="width:7.5%"><col style="width:9%"><col style="width:6%"><col style="width:9%"><col style="width:11%"><col style="width:5.5%"></colgroup>
      <thead><tr>${header.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${body.map(r=>{
        if(r.type==="term")return `<tr class="term"><td></td><td colspan="7">${esc(r.text)}</td></tr>`;
        const p=r.priced;
        const values=p?[p.hasPacking?qtyNumber.format(finite(p.qty)):number(p.qty),number(p.unit),p.discount?pct(p.discount):"",number(p.netUnit),number(p.amount/100),pct(vat)+"%"]:["","","","","",""];
        return `<tr class="${r.type||"blank"}"><td>${esc(r.ref)}</td><td>${esc(r.text)}</td>${values.map(v=>`<td class="numeric">${esc(v)}</td>`).join("")}</tr>`;
      }).join("")}</tbody></table>`;
  }
  function summary(f,last,report){
    // Historical/explicit supplier carriage is billed. Negotiated purchase freight is internal only.
    const freight=cents(f.shipping)+cents(f.supplierShippingManual)+cents(f.recorSupplierShipping);
    const parts=[
      ...(cents(f.discountAmount)>0?[["REMISES INCLUSES", "−"+number(f.discountAmount)]]:[]),
      ...(freight>0?[["PORT HT",number(freight/100)]]:[]),
      ["TOTAL HT",number(f.net)],
      ["TOTAL TVA",number(f.vat)],
      ["NET À PAYER",number(f.ttc)+" EUR"]
    ];
    return `<div class="report">${last?"":`REPORT <b>${number(report/100)}</b>`}</div>
      <div class="totals">
        <table class="vat"><thead><tr><th>TVA</th><th>BASE HT</th><th>TAUX</th><th>MT TVA</th></tr></thead>
          <tbody><tr>${(last?[finite(f.vatRate)>0?"1":"—",number(f.net),pct(f.vatRate)+" %",number(f.vat)]:["","","",""]).map(x=>`<td>${x}</td>`).join("")}</tr></tbody></table>
        <div class="amounts">${(last?parts:[["TOTAL HT",""],["TOTAL TVA",""],["NET À PAYER",""]]).map(([k,v])=>`<div class="${k==="NET À PAYER"?"payable":""}"><span>${k}</span><b>${v}</b></div>`).join("")}</div>
      </div>`;
  }
  function render({project={},meta={},designer={},rows=[],financials={},logo=""}={}){
    const pages=paginate(rows,meta.terms);
    const logoUrl=/^(?:https?:\/\/[^\s]+\/)?devis-hydropolis-logo\.png(?:\?[^\s]*)?$/.test(logo)||/^https?:\/\/[^\s]+\/devis-hydropolis-logo\.png(?:\?[^\s]*)?$/.test(logo)?logo:"";
    const contactRows=[
      ["À L’ATTENTION DE",dash(meta.attention||project.client)],["TÉL.",meta.clientPhone],["EMAIL",meta.clientEmail],
      ["VOTRE CONTACT",dash(designer.name)],["TÉL.",designer.phone],["EMAIL",designer.email],
      ["VOTRE RÉFÉRENCE",dash(meta.reference||project.name)],["RESPONSABLE",meta.manager]
    ];
    const sheet=pages.map((p,i)=>{
      const last=i===pages.length-1;
      return `<section class="sheet" data-quote-page="${i+1}" aria-label="Devis page ${i+1}">
        <header class="mast">
          <div class="brand">${logoUrl?`<img alt="Hydropolis, salle de bains, Agencement + Décoration" src="${esc(logoUrl)}">`:`<div class="wordmark"><span>Hydro</span>polis<small>Salle de bains · Agencement + Décoration</small></div>`}</div>
          <div class="page-no">PAGE : ${i+1} / ${pages.length}</div><h1>DEVIS</h1>
          <table class="identity"><thead><tr><th>DATE</th><th>N° OFFRE</th><th>N° CLIENT</th></tr></thead><tbody><tr><td>${esc(displayDate(project.date))}</td><td>${esc(dash(meta.offerNumber))}</td><td>${esc(dash(meta.clientNumber))}</td></tr></tbody></table>
          <div class="recipient"><span class="recipient-label">ADRESSE DE FACTURATION</span><b>${esc(dash(project.client))}</b><div>${esc(meta.billingAddress||project.location)}</div></div>
          <dl class="contacts">${contactRows.map(([label,value])=>`<dt>${label} :</dt><dd>${esc(value||"")}</dd>`).join("")}</dl>
        </header>
        <div class="table-caption"><b>DÉTAIL DE L’OFFRE</b>${i? `<span>Report de la page précédente <strong>${number(pages[i-1].report/100)} € HT</strong></span>` : ""}</div>
        ${table(p.entries,financials.vatRate)}
        ${last?`<div class="sign"><div>Fait à _____________________, le _____________________<br><i>Signature précédée de la mention « Bon pour accord »</i></div><div class="signature" aria-label="Signature">SIGNATURE DU CLIENT</div></div>`:""}
        ${summary(financials,last,p.report)}
        <footer><span>HYDROPOLIS · Devis commercial</span><span>www.hydropolis.fr</span></footer>
      </section>`;
    }).join("");
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Devis Hydropolis - ${esc(str(project.name)||"Projet")}</title><style>${css}</style></head>
      <body><div class="actions"><b>Devis Hydropolis</b><button type="button" id="devisPrint">Imprimer / Enregistrer en PDF</button></div><main>${sheet}</main></body></html>`;
  }
  const css=`
  @page{size:A4 portrait;margin:0}
  *{box-sizing:border-box}body{margin:0;color:#171c1d;background:#ecf0f0;font:8.2pt Arial,sans-serif}
  main{min-width:210mm}.actions{display:flex;position:sticky;top:0;align-items:center;justify-content:center;gap:14px;padding:12px;background:#1a3b40;color:white;font-size:13px;z-index:2}
  .actions button{cursor:pointer;background:#fff;border:0;border-radius:4px;padding:7px 12px;color:#17424a;font-weight:bold}
  .sheet{width:210mm;height:296.8mm;position:relative;margin:8mm auto;padding:10mm 11mm 10mm;background:#fff;break-after:page;print-color-adjust:exact;-webkit-print-color-adjust:exact;box-shadow:0 2mm 7mm #0002}
  .sheet:last-child{break-after:auto}
  .mast{height:82.5mm;position:relative}
  .brand img{display:block;width:52mm;height:19mm;object-fit:contain;object-position:left top}
  .wordmark{font:700 22pt Arial;color:#243739}.wordmark span{color:#147b87}.wordmark small{display:block;font:7pt Arial}
  .page-no{position:absolute;right:0;top:2mm;font:7.8pt Arial;letter-spacing:1.05px;color:#405c60}
  h1{position:absolute;right:0;top:7mm;margin:0;font:700 26pt/1 Arial;letter-spacing:2.2px;color:#153a40}
  .mast::before{content:"";position:absolute;top:22.5mm;left:0;right:0;border-bottom:.65mm solid #187b87}
  table{border-collapse:collapse;table-layout:fixed;width:100%}th,td{font-variant-numeric:tabular-nums}
  .identity{position:absolute;top:28.5mm;left:0;width:83mm;text-align:center;border:1px solid #afc4c6;font-family:Arial}
  .identity th{background:#187b87;color:#fff;font-size:7.1pt;font-weight:bold;letter-spacing:.65px}.identity th,.identity td{border:1px solid #afc4c6;padding:1.05mm .5mm;overflow-wrap:anywhere}
  .identity td{background:#f7fbfb;font-weight:bold;color:#153a40}
  .recipient{position:absolute;top:28.5mm;right:0;width:88mm;min-height:33mm;padding:4mm 5mm;border:1px solid #afc4c6;border-left:1mm solid #187b87;background:#f2f7f7;font:9.6pt/1.26 Arial;overflow-wrap:anywhere;max-height:51mm;overflow:hidden}
  .recipient-label{display:block;color:#126471;font-size:6.6pt;font-weight:bold;letter-spacing:1px;margin-bottom:2.15mm}
  .recipient b{color:#153a40}.recipient div{white-space:pre-line;margin-top:.85mm}
  .contacts{position:absolute;top:43mm;width:93mm;margin:0;display:grid;grid-template-columns:31mm minmax(0,1fr);gap:.5mm 1mm;font:7.4pt/1.16 Arial}
  .contacts dt{white-space:nowrap;letter-spacing:.3px;color:#405c60;font-weight:bold}.contacts dd{margin:0;overflow-wrap:anywhere}
  .table-caption{height:7mm;display:flex;justify-content:space-between;align-items:center;color:#11606a;font:7.9pt Arial}
  .table-caption b{letter-spacing:1.25px}.table-caption span{color:#405c60}.table-caption strong{margin-left:2mm;color:#153a40}
  .items{height:125mm;border:1px solid #afc1c3;font:7.8pt monospace}
  .items td,.items th{border-right:1px solid #cedcdd}
  .items th{height:5mm;text-align:center;background:#e1ebec;color:#173c42;font:700 7.4pt Arial;white-space:nowrap;padding:0 .25mm;border-bottom:1px solid #aebfc2}
  .items td{height:4.12mm;padding:0 .65mm;white-space:nowrap;line-height:1;overflow:hidden;text-overflow:clip}
  .items .numeric{text-align:right;font-size:7.5pt;letter-spacing:-.3px}.items .designation .numeric:nth-last-child(2){font-weight:bold;color:#173c42}
  .items .group td{background:#eaf3f3;border-top:1px solid #bfd4d5}
  .items .group td:nth-child(2){font-weight:bold;color:#17545c;letter-spacing:.38px}
  .items .detail td:nth-child(2),.items .term td:nth-child(2){color:#36585f}
  .items .designation td,.items .term:last-of-type td{border-top:1px solid #edf2f2}
  .report{margin:.7mm 0 0;text-align:right;font:7.6pt Arial;letter-spacing:.65px;height:7mm;color:#3e5b61}.report b{margin-left:3mm;padding:1mm 1.8mm;background:#f0f6f6;color:#173c42}
  .sign{position:absolute;top:229mm;left:11mm;right:11mm;display:flex;justify-content:space-between;align-items:center;font:7.8pt/1.5 Arial;color:#233c40}
  .signature{width:64mm;height:13mm;padding:1.5mm 2mm;border:1px solid #aebfc1;color:#405c60;font-size:6.7pt;font-weight:bold;letter-spacing:.6px}
  .totals{position:absolute;top:246mm;left:11mm;right:11mm;display:grid;grid-template-columns:1.20fr 1fr;gap:12mm;align-items:start;font:8.2pt Arial}
  .vat{border:1px solid #afc1c3}.vat th,.vat td{border:1px solid #afc1c3;text-align:right;padding:1.45mm}
  .vat th{text-align:center;background:#e1ebec;color:#173c42;font-weight:bold;letter-spacing:.4px}.vat td{height:13mm;vertical-align:top}
  .amounts{padding:2.5mm 3mm 0;border:1px solid #afc1c3;display:grid;gap:1mm;min-height:28mm}
  .amounts div{display:flex;gap:2mm;justify-content:space-between;align-items:center}.amounts span{letter-spacing:.35px}.amounts b{font-weight:normal;white-space:nowrap;font-variant-numeric:tabular-nums}
  .amounts .payable{font-weight:bold;margin:1mm -3mm 0;padding:2mm 3mm;background:#176d77;color:#fff}
  .amounts .payable b{font-weight:bold;font-size:11.5pt}
  footer{position:absolute;left:11mm;right:11mm;bottom:10mm;display:flex;justify-content:space-between;font:7pt Arial;color:#405c60;border-top:1px solid #cedcdd;padding-top:1.25mm}
  footer span:last-child{color:#126b78}
  @media print{body{background:white}.actions{display:none}.sheet{margin:0;box-shadow:none}}
  `;
  return {render,paginate,displayDate};
});

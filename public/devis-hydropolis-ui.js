/* Integration only. Do not alter the dossier print sheet or mutate its commercial state. */
(function(){
  "use strict";
  const dialog=document.querySelector("#hydropolisDevisDialog");
  const form=document.querySelector("#hydropolisDevisForm");
  const fields=["offerNumber","clientNumber","attention","manager","clientPhone","clientEmail","reference","billingAddress","terms"];
  document.querySelector("#hydropolisDevisDetailsBtn")?.addEventListener("click",()=>{
    for(const key of fields)form.elements.namedItem(key).value=state.project.hydropolisDevis?.[key]||"";
    dialog.showModal();
  });
  document.querySelector("#hydropolisDevisCancel")?.addEventListener("click",()=>dialog.close());
  form?.addEventListener("submit",e=>{
    e.preventDefault();
    state.project.hydropolisDevis=Object.fromEntries(fields.map(key=>[key,form.elements.namedItem(key).value.trim()]));
    saveState();
    dialog.close();
  });
  function display(){
    if(!validateRecorFeet(true)){showView("project");return;}
    const rows=quoteRows().map(row=>({...row,reference:state.showSupplierReferences!==false?row.reference:""}));
    if(!rows.length){toast("Ajoutez au moins un article au devis avant l’export.");return;}
    const markup=window.HydroDevis.render({
      project:state.project,meta:state.project.hydropolisDevis||{},
      designer:salespersonProfile(),financials:projectFinancials(),rows,
      logo:new URL("devis-hydropolis-logo.png",document.baseURI).href
    });
    const output=window.open("","_blank");
    if(!output){alert("Autorisez les fenêtres contextuelles pour ouvrir le devis Hydropolis.");return;}
    try{
      output.opener=null;
      output.document.open();
      output.document.write(markup);
      output.document.close();
      const trigger=output.document.querySelector("#devisPrint");
      const print=()=>{output.focus();output.print();};
      trigger.addEventListener("click",print);
      const ready=[...output.document.images].map(img=>typeof img.decode==="function"?img.decode().catch(()=>{}):Promise.resolve());
      Promise.race([Promise.all(ready),new Promise(resolve=>setTimeout(resolve,1500))]).then(()=>{
        if(!output.closed)print();
      });
    }catch(error){output.close();throw error;}
  }
  for(const id of ["hydropolisDevisExportBtn","exportsHydropolisDevisBtn"]){
    document.getElementById(id)?.addEventListener("click",()=>{
      try{display()}catch(e){alert("Export Devis Hydropolis impossible : "+e.message);}
    });
  }
})();

(function (root) {
  "use strict";
  const allowed = { drawings: ["sanycces.es"], documents: ["sanycces.es","links.sanycces.es","drive.google.com"], product: ["sanycces.es"] };
  function safeLink(raw, kind = "product") {
    try { const u = new URL(raw); return u.protocol === "https:" && !u.username && !u.password && !u.port && allowed[kind]?.includes(u.hostname) ? u.href : ""; }
    catch { return ""; }
  }
  const normalized = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const familiesIndex=[
    {label:"Accessoires de salle de bains",types:["Accessoires"],sample:"Duna · Gobelet"},
    {label:"Baignoires",types:["Baignoires"],sample:"Duna · baignoire"},
    {label:"Meubles",types:["Mobilier et assises"],sample:""},
    {label:"Parois de douche",types:["Parois de douche"],sample:"Single"},
    {label:"Receveurs",types:["Receveurs de douche"],sample:"Cover"},
    {label:"Robinetteries",types:["Robinetterie"],sample:"Pool · Mitigeur de lavabo mural"},
    {label:"Sanitaires",types:["WC et bidets","Bâtis-supports et accessoires WC"],sample:""},
    {label:"Spas",types:["Spas"],sample:""},
    {label:"Vasques",types:["Vasques","Plans de toilette"],sample:"Tempo · lavabo"}
  ];
  const familyCovers = {
  "Accessoires de salle de bains": "https://sanycces.es/wp-content/uploads/2024/11/1FoX58-AihTg-qeqNvsmyL06Vs5WWbNJc.jpg",
  "Baignoires": "https://sanycces.es/wp-content/uploads/2024/04/10BFJzeO0QYviUlgO2ZChdTZUAKVF7pwz.jpg",
  "Meubles": "https://sanycces.es/wp-content/uploads/2024/04/13zNwvsPyiAgbSppNuaAzcvW2O7ini8nl.jpg",
  "Parois de douche": "https://sanycces.es/wp-content/uploads/2024/11/SINGLE-RG-FUME.jpg",
  "Receveurs": "https://sanycces.es/wp-content/uploads/2024/11/PLATO-COVER_HOLE.jpg",
  "Robinetteries": "https://sanycces.es/wp-content/uploads/2026/04/SANYCCES_POOL_MONOMANDO-MURAL.png",
  "Sanitaires": "https://sanycces.es/wp-content/uploads/2024/05/18HLmoEUONADehRb06tuZBYGsUMDvDghw.jpg",
  "Spas": "https://sanycces.es/wp-content/uploads/2017/02/MIKONOS_01.jpg",
  "Vasques": "https://sanycces.es/wp-content/uploads/2024/04/12mjXWjrZPrmRYETNsW0BjOH1mAKLqyjD.jpg"
};
  const verifiedViews = {
  "duna-bathtub-freestanding-170": [
    "https://sanycces.es/wp-content/uploads/2024/04/10DNMoDCe22yZMtnnTBYZAIXdSxkv6CBu.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10DgE3gIEmFm78vS3JfARXopRyjmmCdfS.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10Bd9XvUi7wP1WiUtB7RAyZwBy5jEFFUN.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10DWfkBT9oVMDABEuVy1eR7JmZaXERBQQ.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10Cz-UwZNABm1GbBwfG0nR79CyN8drFFE.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10CwhvVPy100brf2ZCIQIOWcqldZCLDxg.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10CgoF865NJ1qtsb16tVKSqR-RGy5D29O.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10CcHQuldOqeGl_Zj0v1TQ9QuYCwUOBET.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10BKs-NxYaJ5zLtzQjczW7EdghDJ74EGb.jpg"
  ],
  "duna-basin": [
    "https://sanycces.es/wp-content/uploads/2024/04/12cQ-MD9TVKKEysbhJkGu03227vf7yqub.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/12dBh0URQYbh_aHkxz6rV5zzD8LiCZscl.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/12ZuX88_b31EyXeVjkM_2x_HYHkU0ITPz.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/12Z3zU23bNhOkoy8j7cprc-YiRJ_4T_H8.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/12_Xv28qX9Ku3QWX13xDvWyTkdln-v9cz.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/12gQ_XoNXGRfq_0j4eMNnsJb-wco5SOBh.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/12emEZpygFS3Qw7InYXNHv9a0qX3n6gVN.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/12gcyI8PHenOXDb1lT7hk-x24Beo1awaV.jpg"
  ],
  "tempo-2": [
    "https://sanycces.es/wp-content/uploads/2024/12/LV-TEMPO_3_Lavabo.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES_TEMPO_1.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES_TEMPO_5.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES_TEMPO_3.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_1.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_2.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_3.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_4.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_8.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_7.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_5.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_6.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANICCES_LAVABO_TEMPO_9.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANYCCES-LAVABO_TEMPO_3.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANYCCES-LAVABO_TEMPO.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/TEMPO_8.jpg",
    "https://sanycces.es/wp-content/uploads/2024/12/SANYCCES-LAVABO_TEMPO_2.jpg"
  ],
  "oasis-countertop-basin": [
    "https://sanycces.es/wp-content/uploads/2024/10/1L8L3xMOME3e3RSihk3xJlavnUl4yVP32.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1L7LP2d1R6dQ7ifSei05gTFAcbEH5R9nO.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1L5b-i17313vTUogQnYU8m7Xdn_9kCUFA.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1L7KULbK5QhtniWGLCXDtA7YU99bcH4kh.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1L-m1wV3brmH31yxkf2ir9EoBU_AEV2TA.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1LF-ErwvD04zV4UOl-GVgJ1Xc46zNq62c.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1LLJYIpBGEjD_pEUy6eLIbu0GKQMcG2qi.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1LLFiu1W40RFBUnVDwxiYVyarvNcGtS6L.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1-aB8f_ax65Uedkv4BJW803ohBfuosMDV.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1-WylgX8Ctw3VTjvZ82oJgiBNjm69B9qe.jpg",
    "https://sanycces.es/wp-content/uploads/2024/10/1-UEZVab0Rzmu6DyavoeeLt5ch-WDbAPw.jpg"
  ],
  "duna-ofuro": [
    "https://sanycces.es/wp-content/uploads/2024/04/130vQ2st4ZdHiKmaE3cuK0ZalXJKND6vT.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/13-vAkNtMVKuW9VmMRc1S-U72Gt-qM8kN.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/10BSvk61SKP6j6635TBykMo0Jvtaw_DuL.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/133yQFbJf8xUJaKwV6t5O2wm0bVNzShCP.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/131Z95T6Fsietup-6NabSYJrsULvhaGaJ.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/1310dw_IZw2r0h5_3GwiCr3au3KBXS-4-.jpg",
    "https://sanycces.es/wp-content/uploads/2024/04/134D5MpxPQg0qrW1Bj8PCT5g1Ciz78wnF.jpg"
  ],
  "calma": [
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-15.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-1.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-3.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-2.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-6.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-4.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-5.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-7.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/ASF-SANYCCES-Milano-2026-4-_SF_4806.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/ASF-SANYCCES-Milano-2026-4-_SF_4928.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/CALMA_3.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-11.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-14.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-8.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-9.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/CALMA_1.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/CALMA_2.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-10.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-13.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/CALMA_6.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/CALMA_4.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/CALMA_5.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/SANYCCES-Calma-12.jpg",
    "https://sanycces.es/wp-content/uploads/2024/11/CALMA_7.jpg"
  ]
};
  function galleryImages(model){
    return [...new Set([model.image,...(verifiedViews[model.id]||[])].map(x=>safeLink(x,"drawings")).filter(Boolean))];
  }
  function filter(rows, query = "", family = "", collection = "", material = "", finish = "") {
    const words = normalized(query).split(/\s+/).filter(Boolean);
    return rows.filter(r => (!family || (Array.isArray(family)?family.includes(r.family):r.family===family)) && (!collection || r.collection === collection) && (!material || r.materials?.includes(material)) && (!finish || r.finishes?.includes(finish)) &&
      words.every(w => normalized([r.title,r.family,r.collection,r.dimensions,...(r.materials||[]),...(r.finishes||[]),...(r.variants || []).map(x=>x.ref+" "+x.finish)].join(" ")).includes(w)));
  }
  function matchingVariants(rows, selections) {
    return rows.filter(r=>selections.every((value,i)=>!value||r.options?.[i]===value));
  }
  const finishColors=Object.freeze({
    "blanc mat":"#f2f1e9","blanc brillant":"#fff","noir mat":"#242424","noir brillant":"#151515",
    "chrome":"#b9bdbe","inox brossé":"#a6aaa6","laiton brossé":"#ae8b55","or brossé":"#ad8e57","bronze brossé":"#846351"
  });
  // Pool is made from brushed or Raw Metal stainless steel 316L. The NB
  // finish's commercial name remains “Nickel brushed” in Sanycces documentation.
  const poolSamples=Object.freeze({
    "NB Inox brossé":"https://sanycces.es/wp-content/themes/sanycces/images/image_914.jpg",
    "RM Raw Metal":"https://sanycces.es/wp-content/themes/sanycces/images/image_913.jpg"
  });
  function exactFinishPhoto(model, finish, ref){
    const media=model.finishMedia?.[finish];
    return safeLink((ref&&media?.byReference?.[ref])||media?.image,"drawings");
  }
  function finishSwatches(model,onSelect,selectable){
    const labels=[...new Set([...(model.finishes||[]),...(model.variants||[]).map(v=>v.finish)].filter(Boolean))];
    if(!labels.length)return null;
    const block=el("section","","sanycces-swatch-block"), grid=el("div","","sanycces-swatch-grid");
    block.append(el("h4","Finitions"),grid);
    const controls=[];
    for(const label of labels){
      const manufacturer=safeLink(model.finishMedia?.[label]?.swatch||(model.collection==="Pool"?poolSamples[label]:""),"drawings"),color=finishColors[label.toLocaleLowerCase("fr")];
      const item=el(selectable?"button":"span","","sanycces-swatch");
      if(selectable){item.type="button";item.setAttribute("aria-pressed","false");item.setAttribute("aria-label","Choisir "+label);}
      const sample=el("span","","sanycces-swatch-circle");sample.setAttribute("aria-hidden","true");
      if(manufacturer){
        const im=el("img");im.src=manufacturer;im.alt="";im.loading="lazy";sample.append(im);
        im.addEventListener("error",()=>{im.remove();if(color)sample.style.backgroundColor=color;},{once:true});
      }else if(color)sample.style.backgroundColor=color;
      item.append(sample,el("span",label));grid.append(item);controls.push([label,item]);
      if(selectable)item.onclick=()=>onSelect(label);
    }
    block.append(el("small",model.collection==="Pool"&&labels.some(label=>Object.hasOwn(poolSamples,label))?"Pastilles fabricant · inox 316L. NB est appelé « Nickel brushed » par Sanycces.":labels.some(label=>model.finishMedia?.[label]?.swatch)?"Pastilles du fabricant quand elles sont disponibles ; les autres teintes sont indicatives.":"Teintes indicatives ; les pastilles ne sont pas des photos du produit.","sanycces-photo-note"));
    return {element:block,select(label,available){for(const [name,btn] of controls){btn.setAttribute("aria-pressed",String(name===label));if(available&&btn.tagName==="BUTTON")btn.disabled=!available.includes(name);}}};
  }
  const verifiedTechnicalCopies=Object.freeze({
    "vortex-wall-mounted-toilet":"/sanycces-technical/franc-wcm50454.pdf"
  });
  function quoteRecord(models, modelId, ref) {
    const model=models.find(r=>r.id===modelId);
    const matches=model?.variants?.filter(v=>v.ref===ref&&v.taxBasis==="HT"&&v.currency==="EUR"&&v.priceSource?.page>0&&Number.isFinite(v.price)&&v.price>0)||[];
    if(matches.length!==1)return null;
    const v=matches[0];
    const exact=exactFinishPhoto(model,v.finish,v.ref);
    const image=exact||safeLink(model.image,"drawings");
    const doc=(label)=>model.documents?.find(d=>d.label===label&&safeLink(d.href,"documents"))?.href||"";
    const category={"Baignoires":"Bain","Vasques":"Lavabo","WC et bidets":"WC","Accessoires":"Accessoires","Robinetterie":"Robinetterie","Parois de douche":"Douche","Receveurs de douche":"Douche"}[model.family]||null;
    if(!category)return null;
    const options=(v.options||[]).filter(x=>x!==v.finish);
    const title=[model.title,...optionLine(model,v),v.finish].filter(Boolean).join(" · ");
    const drawing=doc("Plan coté"), technical=Object.hasOwn(verifiedTechnicalCopies,modelId)?verifiedTechnicalCopies[modelId]:doc("Fiche technique");
    return {manufacturer:"Sanycces",reference:v.ref,collection:model.collection,category,productType:model.family,
      designation:title, finish:v.finish,quantity:1,pricingUnit:"piece",price:v.price,totalPrice:v.price,
      pricingStatus:"verified",configuratorType:"sanycces-2026",manufacturerUrl:safeLink(model.source),
      image,images:image?[image]:[],imageSource:exact?"Photo fabricant de la finition choisie":image?"Photo fabricant du modèle · finition illustrative":"",
      imageFinishMatch:exact?"exact":image?"model-only":"missing",sanyccesVariant:{model:model.id,options,priceSource:v.priceSource},
      ...(technical?{technicalSheetUrl:technical,technicalSheetLabel:"Fiche technique fabricant du modèle"}:{}),
      ...(drawing?{drawingUrl:drawing,drawingType:/\.png$/i.test(drawing)?"image":"",drawingLabel:"Plan coté fabricant du modèle"}:{})};
  }
  // Standard panels: manufacturer price list pp. 69, 77, 90 and 91.
  const showerSideGroups={
    slim:[[70,67.5,69,303,312,440],[80,77.5,79,349,358,505],[90,87.5,89,373,382,541],[100,97.5,99,396,405,574]],
    style:[[70,67,69,328,328,344],[75,73,75,339,339,356],[80,77,79,346,346,363],[90,87,89,368,368,387],[100,97,99,450,450,472]],
    inline:[[30,28,30,289,289,303],[40,38,40,303,303,318],[50,48,50,346,346,363]]
  };
  const decimal=n=>n.toLocaleString("fr-FR");
  const widthLabel=(lo,hi)=>decimal(lo)+"–"+decimal(hi)+" cm";
  function standardShowerGroups(id,ref,profile){
    if(id==="single-fixed-panel")return [{key:"wing",kind:"wing",title:"Aile pivotante",required:false}];
    if(["slim-pivot-door","slim-sliding-door"].includes(id)){
      if(id==="slim-sliding-door"&&!/^MP152/.test(ref))return [];
      return [{key:"side",kind:"slim",title:"Panneau de retour",required:/^MP152/.test(ref)}];
    }
    if(["style-pivot-door","style-sliding-door"].includes(id)&&["NB","MG"].includes(profile)){
      const groups=[{key:"side",kind:"style",title:"Panneau de retour",required:false}];
      if(id==="style-pivot-door")groups.unshift({key:"inline",kind:"inline",title:"Panneau fixe en ligne",required:false});
      return groups;
    }
    return [];
  }
  function standardShowerChoices(group,profile){
    if(group.kind==="wing")return [{reference:"MP90530P"+profile,width:"30 cm",price:profile==="CR"?221:profile==="BM"?342:468,page:26}];
    return showerSideGroups[group.kind].map(([n,lo,hi,a,b,c])=>{
      const code=group.kind==="inline"?"MP102"+n:(group.kind==="slim"?"MP150":"MP100")+String(n).padStart(3,"0")+"L";
      return {reference:code+profile,width:widthLabel(lo,hi),price:group.kind==="slim"?(profile==="CR"?a:profile==="BM"?b:c):(profile==="NB"?a:c),
        page:group.kind==="inline"?90:group.kind==="style"?91:69};
    });
  }
  function standardShowerOptions(id,profile){
    if(id==="style-sliding-door")return [
      {ref:profile==="NB"?"MPACC014":"MPACC024",price:profile==="NB"?122:129,page:85,label:"Profilé d’extension coulissante +2 cm (2 × 200 cm)"},
      {ref:"MPACC009",price:89,page:85,label:"Fermeture amortie"}
    ];
    if(id==="style-pivot-door")return [{ref:profile==="NB"?"MPACC015":"MPACC025",price:profile==="NB"?117:122,page:88,label:"Profilé d’extension pivotante +2 cm (2 × 200 cm)"}];
    return [];
  }
  function showerPart(main,fields){
    return {manufacturer:"Sanycces",collection:main.collection,category:"Douche",productType:"Parois de douche",finish:main.finish,
      quantity:1,pricingUnit:"piece",pricingStatus:"verified",configuratorType:"sanycces-2026",manufacturerUrl:main.manufacturerUrl,
      image:"",images:[],imageFinishMatch:"missing",...(main.technicalSheetUrl?{technicalSheetUrl:main.technicalSheetUrl,technicalSheetLabel:"Fiche technique de l’ensemble"}:{}),
      ...fields,totalPrice:fields.price};
  }
  // Keep the manufacturer's main reference and each priced accessory separate.
  function quoteBundle(models,id,ref,selection={}){
    const variant=models.find(m=>m.id===id)?.variants?.find(v=>v.ref===ref);
    const main=quoteRecord(models,id,ref);
    if(!main||!variant)return null;
    const records=[main];
    if(variant.ral){
      const shade=String(selection.shade||'').trim().toUpperCase();
      if(!/^(RAL [0-9]{4}|NCS (?:S )?\d{4}-(?:N|[YRGB](?:\d{2}[YRGB])?))$/.test(shade))return null;
      main.designation+=' · '+shade;main.finish+=' · '+shade;
    }
    function append(code){
      const matches=models.filter(m=>m.variants?.some(v=>v.ref===code));
      const child=matches.length===1&&quoteRecord(models,matches[0].id,code);
      if(!child)return false;
      records.push(child);return true;
    }
    if(variant.body){
      if(!append(variant.body))return null;
      records[1].sanyccesRequiredBody=true;
    }
    if(selection.accessory&&(!variant.accessory||!append(variant.accessory)))return null;
    for(const [key,label] of [['reverseHT','Commande à gauche'],['cutHT','Découpe sur mesure · plan à fournir']]){
      if(!selection[key])continue;
      if(!(variant[key]>0))return null;
      main.designation+=' · '+label+' (+'+variant[key]+' € HT)';
      main.sanyccesVariant[key]=variant[key];
      main.price+=variant[key];main.totalPrice=main.price;
    }
    const profile=String(variant.finish||"").slice(0,2);
    const groups=standardShowerGroups(id,ref,profile), allowed=standardShowerOptions(id,profile);
    if(groups.length||allowed.length){
      main.standardShower={};
      const hasSide=Boolean(selection.shower?.side);
      const n=Number(ref.match(/^(?:MP100|MP101|MP151)(\d{3})/)?.[1]);
      if(hasSide&&Number.isFinite(n)){
        const bounds=id==="style-sliding-door"?[n-4,n-2]:id==="style-pivot-door"?[n-4.2,n-2.2]:[n-2,n-1];
        main.designation+=" · Porte avec retour : cote de pose A1 "+widthLabel(...bounds)+" (voir plan)";
      }
      for(const group of groups){
        const picked=String(selection.shower?.[group.key]||"");
        if(!picked){if(group.required)return null;continue;}
        const verified=standardShowerChoices(group,profile).find(x=>x.reference===picked);
        if(!verified)return null;
        main.standardShower[group.key]=picked;
        records.push(showerPart(main,{reference:picked,designation:group.title+" · Largeur "+verified.width+" · H 200 cm · Verre transparent · "+main.finish,
          price:verified.price,sanyccesVariant:{model:id,priceSource:{pdf:"SHOWER ENCLOSURES_E_2026.pdf",page:verified.page}}}));
      }
      const extras=[...new Set(selection.shower?.options||[])];
      for(const ref of extras){
        const item=allowed.find(row=>row.ref===ref);
        if(!item)return null;
        records.push(showerPart(main,{reference:ref,designation:item.label,price:item.price,
          sanyccesVariant:{model:id,priceSource:{pdf:"SHOWER ENCLOSURES_E_2026.pdf",page:item.page}}}));
      }
      if(extras.length)main.standardShower.options=extras;
    }
    return records;
  }
  function validBundle(models,records){
    if(!Array.isArray(records)||records.length<2)return false;
    const main=records[0],x=main.sanyccesVariant;
    if(!x)return false;
    if(main.sanyccesCustom?.tariffKey){
      const c=customAssembly(main.sanyccesCustom.tariffKey,main.sanyccesCustom);
      if(!c||!([x.model,x.model==="single-combi-door-shower-enclosure"?"single-combi-to-wall":""].includes(main.sanyccesCustom.tariffKey)))return false;
      const want=[[c.main.ref,c.main.total],...(c.addOn?[[c.addOn.ref,c.addOn.total]]:[]),...c.options.map(o=>[o.ref,o.price*o.qty])];
      return want.length===records.length&&want.every(([ref,price],i)=>records[i].reference===ref&&records[i].price===price);
    }
    const expected=quoteBundle(models,x.model,main.reference,{
      reverseHT:!!x.reverseHT,accessory:records.some(r=>r.reference==='RAC00012SS'),shower:main.standardShower
    });
    return expected?.length===records.length&&expected.every((r,i)=>r.reference===records[i].reference&&r.price===records[i].price);
  }
  function priceText(x) {
    const print=Number.isFinite(x.price)?x.price.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})+" HT":"Tarif non vérifié";
    return [x.ref,x.finish,print].filter(Boolean).join(" · ");
  }
  const handleLabels=Object.freeze({
    "555":{title:"Commande Dedal",detail:"Moletée diamant",handle:"diamond"},
    "055":{title:"Commande Dedal Plissé",detail:"Stries verticales",handle:"fluted"},
    "005":{title:"Commande Dedal Pin",detail:"Levier à tige",handle:"pin"}
  });
  const dedalShowerFamilies=Object.freeze({
    "horizontal-wall-mounted-thermostatic-2-ways-shower-mixer":/^TH5(555|055|005)(K)?$/,
    "wall-mounted-shower-mixer-2-ways":/^MH2D(555|055|005)(K)?$/,
    "dedal-wall-mounted-shower-mixer-o":/^MH2D(555|055|005)O(K)?$/
  });
  function dedalHandleVisual(handle){
    const view=el("span","","sanycces-dedal-handle");
    view.dataset.handle=handle;view.setAttribute("aria-hidden","true");
    const img=el("img");img.alt="";img.src="/sanycces-ui/dedal-manettes.png";
    view.append(img);return view;
  }
  const mountingLabel=k=>k==="R"?"Rosaces séparées":"Plaque unique";
  function optionDescription(product,axis,raw){
    const value=String(raw||"").trim(),code=value.replace(/^Kit\s*·\s*/i,""),details=[];
    const kit=code!==value;
    if(axis==="Version / dimension"){
      // Only decode the specific code families documented in Sanycces drawings.
      const dedalWall=product.id==="dedal-wall-mounted-basin-mixer-o"&&code.match(/^MEN(555|055|005)(R|S)19$/);
      if(dedalWall){
        const h=handleLabels[dedalWall[1]];
        return {...h,detail:[h.detail,"Bec 19 cm",mountingLabel(dedalWall[2])].join(" · "),code:value};
      }
      const dedal=product.collection==="Dedal"&&code.match(/^(?:MNO|MOA|MEX|MBD|BNBB|BNEX)(555|055|005)$/);
      if(dedal)return {...handleLabels[dedal[1]],code:value};
      const shower=product.collection==="Dedal"&&Object.hasOwn(dedalShowerFamilies,product.id)&&code.match(dedalShowerFamilies[product.id]);
      if(shower){
        const h=handleLabels[shower[1]];
        return {...h,detail:h.detail+" · "+(shower[2]?"Version avec kit":"Version de base"),code:value};
      }
      const poolWall=(product.id==="pool-2"||product.id==="loop-9")&&code.match(/^MEN006(R|S)(14|18)SS$/);
      if(poolWall)return {title:"Bec "+poolWall[2]+" cm",detail:mountingLabel(poolWall[1]),icon:"ruler",code:value};
      const loopWall=(product.id==="loop-wall-mounted-basin-mixer"||product.id==="loop-wall-mounted-mixer")&&code.match(/^MEN(001|011)(R|S)(14|18)$/);
      if(loopWall)return {title:(loopWall[1]==="011"?"Commande Loop K":"Commande Loop"),
        detail:"Bec "+loopWall[3]+" cm · "+mountingLabel(loopWall[2]),icon:loopWall[1]==="011"?"fluted":"pin",code:value};
      const loop=product.collection==="Loop · Loop K"&&code.match(/^(COMO|COTE|TDB|TDU|ME[12]|TEHV|TH2D|TE3|T13|MDB|MH2D|MDU|MEX|BNBB|MOA|BNEX|MBD|MNO|WCSH)(001|011)(KS|K|S)?$/);
      function kitLabel(suffix){
        return suffix==="KS"?"Kit douchette · flexible silicone":suffix==="K"?"Kit douchette · flexible PVC":"Sans kit douchette";
      }
      if(loop){
        const [,family,control,suffix]=loop;
        if(family==="TDU"||family==="TDB")details.push(kitLabel(suffix));
        else if((family==="MH2D"||family==="TH2D")&&(!suffix||suffix==="S"))
          details.push("Douchette incluse · flexible "+(suffix==="S"?"silicone":"PVC")+" 1,5 m");
        else if(kit)details.push("Version avec kit");
        else if(suffix)details.push("Équipement : voir fiche fabricant");
        return {title:control==="011"?"Commande Loop K":"Commande Loop",detail:details.join(" · "),icon:"pin",code:value};
      }
      const cubo=product.collection==="Cubo"&&code.match(/^(?:MDU|MDB|TDU|TDB)002(KS|K)?$/);
      if(cubo)return {title:kitLabel(cubo[1]),detail:"",icon:"kit",code};
      const fixed=product.id==="single-fixed-panel"&&code.match(/^(MP905(070|080|090|100|110|120|130|140)) · transparent$/);
      if(fixed)return {title:"Largeur "+(Number(fixed[2])-1)+"–"+Number(fixed[2])+" cm · hauteur 200 cm",detail:"Verre transparent",icon:"ruler",code:fixed[1]};
      const pivot=product.id==="style-pivot-door"&&code.match(/^(MP101(070|080|090|100)) · transparent$/);
      if(pivot){
        const n=Number(pivot[2]), passage=({70:43,80:53,90:60,100:67})[n];
        return {title:"Largeur nominale "+n+" cm",detail:"Verre transparent · pose "+widthLabel(n-4,n)+" · H 200 cm · avec retour "+widthLabel(n-4.2,n-2.2)+" · passage "+passage+" cm",icon:"ruler",code:pivot[1]};
      }
      const styleSliding=product.id==="style-sliding-door"&&code.match(/^(MP100(1[0-8]0)) · transparent$/);
      if(styleSliding){
        const n=Number(styleSliding[2]);
        return {title:"Largeur "+widthLabel(n-3.5,n+.5)+" · hauteur 200 cm",detail:"Verre transparent · avec retour "+widthLabel(n-4,n-2),icon:"ruler",code:styleSliding[1]};
      }
      const slimLateral=product.id==="slim-sliding-door"&&code.match(/^(MP152(09[2468]|1[0-7][02468]|180)) · pour latéral$/);
      if(slimLateral){
        const n=Number(slimLateral[2]);
        return {title:"Pour retour · largeur porte "+widthLabel(n-2.5,n-.5)+" · hauteur 200 cm",
          detail:"Verre transparent · choisir aussi le panneau de retour",icon:"ruler",code:slimLateral[1]};
      }
      const slimPivot=product.id==="slim-pivot-door"&&code.match(/^(MP151(09[2468]|1[0-3][02468]|140)) · transparent$/);
      if(slimPivot){
        const max=Number(slimPivot[2]);
        return {title:"Largeur "+(max-2)+"–"+max+" cm · hauteur 200 cm",
          detail:"Verre transparent · cote A1 : "+(max-2)+"–"+(max-1)+" cm (voir plan)",icon:"ruler",code:slimPivot[1]};
      }
      const slim=product.id==="slim-sliding-door"&&code.match(/^(MP150(09[2468]|1[0-7][02468]|180)) · transparent$/);
      if(slim)return {title:"Largeur "+(Number(slim[2])-2)+"–"+Number(slim[2])+" cm · hauteur 200 cm",detail:"Verre transparent",icon:"ruler",code:slim[1]};
      const glass=code.match(/^([A-Z0-9]+) · (transparent|pour latéral)$/i);
      if(glass)return {title:glass[2]==="transparent"?"Verre transparent":"Version pour panneau latéral",detail:"",icon:"panel",code:glass[1]};
      if(kit)return {title:"Version avec kit",detail:"Composition : voir fiche fabricant",icon:"kit",code};
    }
    const descriptive=/\d\s*(?:×|x|cm|mm)\b/i.test(value)||!(/^[A-Z0-9._/-]{4,}$/.test(value));
    const icon=/côté|position/i.test(axis)?"side":/dimension|diamètre/i.test(axis)&&descriptive?"ruler":/hydromassage/i.test(axis)?"waves":/tablier|tablette/i.test(axis)?"panel":"variant";
    return {title:value,detail:"",icon,code:""};
  }
  const optionIcons={
    diamond:"M4 8h13v9H4z M7 8v9 M10 8v9 M13 8v9 M16 8v9 M5 10l10 5 M5 15l10-5 M17 12h3",
    fluted:"M4 7h13v10H4z M7 7v10 M10 7v10 M13 7v10 M17 12h4",
    pin:"M5 8h11v9H5z M16 12h5 M19 12v8",
    ruler:"M3 9h18v7H3z M6 9v4 M9 9v2 M12 9v4 M15 9v2 M18 9v4",
    side:"M3 12h18 M3 12l4-4 M3 12l4 4 M21 12l-4-4 M21 12l-4 4",
    waves:"M3 8c2-3 4 3 6 0s4 3 6 0 4 3 6 0 M3 15c2-3 4 3 6 0s4 3 6 0 4 3 6 0",
    panel:"M5 5h14v14H5z M9 5v14 M12 11h4",
    kit:"M5 5h6v6H5z M13 5h6v6h-6z M5 13h6v6H5z M13 13h6v6h-6z",
    variant:"M5 8h14 M5 12h14 M5 16h14 M9 6v4 M16 10v4 M11 14v4"
  };
  function choiceIcon(kind){
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
    svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true");svg.setAttribute("focusable","false");
    path.setAttribute("d",optionIcons[kind]||optionIcons.variant);svg.append(path);return svg;
  }
  const visibleAxis=axis=>axis==="Version / dimension"?"Choisir la version":axis;
  function optionLine(product,v){
    return (v.options||[]).flatMap((value,i)=>{
      if(!value||value===v.finish)return [];
      const d=optionDescription(product,product.choiceAxes?.[i],value);
      return [[d.title,d.detail].filter(Boolean).join(" · ")];
    });
  }
  // Sanycces SHOWER ENCLOSURES_E_2026.pdf pp. 29/33/35/37/48/50/71/79: custom pricing
  // is a separate price formula, never a surcharge on the standard references.
  const singleCustomGlasses=["Transparent","Fumé","Coffee","Ice","Ice Fume","Ice Coffee","Miroir","Flute","Decor"];
  const singlePlainGlasses=singleCustomGlasses.filter(label=>label!=="Flute");
  const singleCustomProfiles=["CR Chromé","BM Noir mat","MG Metal gun","RM Métal brut","NB Nickel brossé","BG Doré brossé","RG Doré rose brossé"];
  const slimCustomGlasses=singlePlainGlasses.filter(label=>!["Miroir","Decor"].includes(label));
  const singleCustomTariffs=Object.freeze({
    "custom-MP920L-low":{"page":46,"heights":[150],"minH":0,"profiles":[111,144,222,222,222,222,222],"glass":["Transparent","Fumé","Coffee","Ice","Ice Fume","Ice Coffee","Miroir","Decor"],"rows":[[30,40,[265],[0,133,133,133,318,318,318,212]],[40,50,[314],[0,157,157,157,377,377,377,251]],[50,60,[334],[0,167,167,167,401,401,401,267]],[60,70,[385],[0,193,193,193,462,462,462,308]],[70,80,[424],[0,212,212,212,509,509,509,339]],[80,90,[444],[0,222,222,222,533,533,533,355]],[90,100,[492],[0,246,246,246,590,590,590,394]],[100,110,[531],[0,266,266,266,637,637,637,425]],[110,120,[559],[0,280,280,280,671,671,671,447]],[120,130,[598],[0,299,299,299,718,718,718,478]],[130,140,[645],[0,323,323,323,774,774,774,516]]],"ref":"MP920L"},
    "single-shower-enclosure-for-bathtubs":{"page":52,"heights":[150],"minH":100,"profiles":[128,150,194,194,194,194,194],"glass":["Transparent","Decor","Fumé","Coffee","Ice","Ice Fume","Ice Coffee","Miroir","Flute"],"rows":[[70,85,[397],[0,199,199,199,476,476,476,476,318]],[85,100,[450],[0,225,225,225,540,540,540,540,360]]],"ref":"MP910"},
    "single-combi-to-wall":{"page":39,"heights":[200],"minH":150,"profiles":[333,416,749,749,749,749,749],"glass":["Transparent","Fumé","Coffee","Ice","Ice Fume","Ice Coffee","Miroir","Decor"],"rows":[[100,110,[643],[0,268,268,268,643,643,643,429]],[110,120,[666],[0,278,278,278,666,666,666,444]],[120,130,[712],[0,297,297,297,712,712,712,474]],[130,140,[755],[0,315,315,315,755,755,755,503]],[140,150,[776],[0,324,324,324,776,776,776,518]],[150,160,[830],[0,346,346,346,830,830,830,554]],[160,170,[874],[0,364,364,364,874,874,874,582]],[170,180,[900],[0,375,375,375,900,900,900,600]]],"ref":"MP926","barIncluded":true},
    "custom-MP905L":{"page":42,"heights":[200,240,300],"minH":150,"profiles":[89,111,139,139,139,139,139],"glass":["Transparent","Fumé","Coffee","Ice","Ice Fume","Ice Coffee","Miroir","Flute","Decor"],"rows":[[30,40,[318,424,477],[0,133,133,133,318,318,318,318,212]],[40,50,[377,502,565],[0,157,157,157,377,377,377,377,251]],[50,60,[401,534,601],[0,167,167,167,401,401,401,401,267]],[60,70,[462,616,693],[0,193,193,193,462,462,462,462,308]],[70,80,[509,678,763],[0,212,212,212,509,509,509,509,339]],[80,90,[533,710,799],[0,222,222,222,533,533,533,533,355]],[90,100,[590,787,886],[0,246,246,246,590,590,590,590,394]],[100,110,[637,850,956],[0,266,266,266,637,637,637,637,425]],[110,120,[671,894,1006],[0,280,280,280,671,671,671,671,447]],[120,130,[718,957,1076],[0,299,299,299,718,718,718,718,478]],[130,140,[774,1032,1161],[0,323,323,323,774,774,774,774,516]]],"ref":"MP905L"},
    "custom-MP920L":{"page":46,"heights":[200],"minH":150,"profiles":[111,144,222,222,222,222,222],"glass":["Transparent","Fumé","Coffee","Ice","Ice Fume","Ice Coffee","Miroir","Decor"],"rows":[[30,40,[318],[0,133,133,133,318,318,318,212]],[40,50,[377],[0,157,157,157,377,377,377,251]],[50,60,[401],[0,167,167,167,401,401,401,267]],[60,70,[462],[0,193,193,193,462,462,462,308]],[70,80,[509],[0,212,212,212,509,509,509,339]],[80,90,[533],[0,222,222,222,533,533,533,355]],[90,100,[590],[0,246,246,246,590,590,590,394]],[100,110,[637],[0,266,266,266,637,637,637,425]],[110,120,[671],[0,280,280,280,671,671,671,447]],[120,130,[718],[0,299,299,299,718,718,718,478]],[130,140,[774],[0,323,323,323,774,774,774,516]]],"ref":"MP920L"},
    "custom-MP905P":{"page":31,"heights":[200],"minH":150,"profiles":[117,139,183,183,183,183,183],"glass":["Transparent","Fumé","Coffee","Ice","Ice Fume","Ice Coffee","Miroir","Flute","Decor"],"rows":[[30,45,[300],[0,125,125,125,300,300,300,300,200]]],"ref":"MP905P","inclusiveMinimum":true},
    "slim-pivot-door":{ref:"MP151",page:79,heights:[200],minH:150,glass:slimCustomGlasses,profiles:[472,500,583,583,583,583,583],rows:[[90,100,[764],[0,319,319,319,764,764]],[100,110,[776],[0,324,324,324,776,776]],[110,120,[802],[0,334,334,334,802,802]],[120,130,[848],[0,354,354,354,848,848]],[130,140,[937],[0,391,391,391,937,937]]]},
    "slim-sliding-door":{ref:"MP150",page:71,heights:[200],minH:150,glass:slimCustomGlasses,profiles:[416,444,527,527,527,527,527],rows:[[90,100,[715],[0,298,298,298,715,715]],[100,110,[742],[0,309,309,309,742,742]],[110,120,[791],[0,330,330,330,791,791]],[120,130,[816],[0,340,340,340,816,816]],[130,140,[907],[0,378,378,378,907,907]],[140,150,[956],[0,399,399,399,956,956]],[150,160,[980],[0,409,409,409,980,980]],[160,170,[1032],[0,430,430,430,1032,1032]],[170,180,[1081],[0,451,451,451,1081,1081]]]},

    "single-swing-door-shower-enclosure":{ref:"MP920",page:33,heights:[200],minH:150,glass:singlePlainGlasses,profiles:[139,222,444,444,444,444,444],rows:[
      [60,70,[540],[0,225,225,225,540,540,540,360]],
      [70,80,[564],[0,235,235,235,564,564,564,376]],
      [80,90,[611],[0,255,255,255,611,611,611,407]],
      [90,100,[661],[0,276,276,276,661,661,661,441]]
    ]},
    "single-double-swing-door":{ref:"MP930",page:35,heights:[200],minH:150,glass:singlePlainGlasses,profiles:[222,305,611,611,611,611,611],rows:[
      [60,70,[517],[0,216,216,216,517,517,517,345]],
      [70,80,[566],[0,236,236,236,566,566,566,378]],
      [80,90,[614],[0,256,256,256,614,614,614,410]],
      [90,100,[638],[0,266,266,266,638,638,638,426]]
    ]},
    "single-combi-door-shower-enclosure":{ref:"MP925",page:37,barIncluded:true,heights:[200],minH:150,glass:singlePlainGlasses,profiles:[333,416,749,749,749,749,749],rows:[[100,110,[643],[0,268,268,268,643,643,643,429]],[110,120,[666],[0,278,278,278,666,666,666,444]],[120,130,[712],[0,297,297,297,712,712,712,474]],[130,140,[755],[0,315,315,315,755,755,755,503]],[140,150,[776],[0,324,324,324,776,776,776,518]],[150,160,[830],[0,346,346,346,830,830,830,554]],[160,170,[874],[0,364,364,364,874,874,874,582]],[170,180,[900],[0,375,375,375,900,900,900,600]]]},

    "single-fixed-panel":{ref:"MP905",page:29,heights:[150,200,240,300],minH:30,glass:singleCustomGlasses,profiles:[89,111,139,139,139,139,139],rows:[[30,40,[265,318,424,477],[0,133,133,133,318,318,318,318,212]],[40,50,[314,377,502,565],[0,157,157,157,377,377,377,377,251]],[50,60,[334,401,534,601],[0,167,167,167,401,401,401,401,267]],[60,70,[385,462,616,693],[0,193,193,193,462,462,462,462,308]],[70,80,[424,509,678,763],[0,212,212,212,509,509,509,509,339]],[80,90,[444,533,710,799],[0,222,222,222,533,533,533,533,355]],[90,100,[492,590,787,886],[0,246,246,246,590,590,590,590,394]],[100,110,[531,637,850,956],[0,266,266,266,637,637,637,637,425]],[110,120,[559,671,894,1006],[0,280,280,280,671,671,671,671,447]],[120,130,[598,718,957,1076],[0,299,299,299,718,718,718,718,478]],[130,140,[645,774,1032,1161],[0,323,323,323,774,774,774,774,516]],[140,150,[676,811,1082,1217],[0,338,338,338,811,811,811,811,541]],[150,160,[726,871,1162,1307],[0,363,363,363,871,871,871,871,581]],[160,170,[794,953,1270,1429],[0,397,397,397,953,953,953,953,635]],[170,180,[826,991,1322,1487],[0,413,413,413,991,991,991,991,661]],[180,190,[866,1039,1386,1559],[0,433,433,433,1039,1039,1039,1039,693]],[190,200,[934,1121,1494,1681],[0,467,467,467,1121,1121,1121,1121,747]]]},
    "single-central-swing-door":{ref:"MP935",page:48,heights:[200],minH:150,glass:singlePlainGlasses,profiles:[527,666,916,916,916,916,916],rows:[[140,150,[960],[0,400,400,400,960,960,960,640]],[150,160,[1014],[0,423,423,423,1014,1014,1014,676]],[160,170,[1064],[0,444,444,444,1064,1064,1064,710]],[170,180,[1090],[0,454,454,454,1090,1090,1090,726]],[180,190,[1115],[0,465,465,465,1115,1115,1115,743]],[190,200,[1166],[0,486,486,486,1166,1166,1166,778]],[200,210,[1258],[0,524,524,524,1258,1258,1258,838]],[210,220,[1309],[0,546,546,546,1309,1309,1309,873]],[220,230,[1360],[0,567,567,567,1360,1360,1360,906]],[230,240,[1385],[0,577,577,577,1385,1385,1385,923]]]},
    "double-swing-door-with-fixed-panels":{ref:"MP940",page:50,heights:[200],minH:150,glass:singlePlainGlasses,profiles:[611,777,1104,1104,1104,1104,1104],rows:[[140,150,[1032],[0,430,430,430,1032,1032,1032,688]],[150,160,[1087],[0,453,453,453,1087,1087,1087,725]],[160,170,[1112],[0,464,464,464,1112,1112,1112,742]],[170,180,[1138],[0,474,474,474,1138,1138,1138,758]],[180,190,[1192],[0,497,497,497,1192,1192,1192,794]],[190,200,[1259],[0,525,525,525,1259,1259,1259,839]],[200,210,[1313],[0,547,547,547,1313,1313,1313,875]],[210,220,[1364],[0,569,569,569,1364,1364,1364,910]],[220,230,[1388],[0,579,579,579,1388,1388,1388,926]],[230,240,[1441],[0,601,601,601,1441,1441,1441,961]]]}
  });
  const singleFixations=[
    {label:"Barre articulée · 100 cm max.",refs:singleCustomProfiles.map(x=>"MPACC034"+x.slice(0,2)),prices:[122,167,178,178,178,178,178]},
    {label:"Barre articulée · 150 cm max.",refs:singleCustomProfiles.map(x=>"MPACC035"+x.slice(0,2)),prices:[144,189,216,216,216,216,216]},
    {label:"Barre parallèle · paroi de 100 cm max.",maxWidth:100,refs:["MPACC006","MPACC010","MPACC016","MPACC026","MPACC017","MPACC018","MPACC019"],prices:[122,167,178,178,178,178,178]},
    {label:"Profilé pour plafond",refs:singleCustomProfiles.map(x=>"MPACC033"+x.slice(0,2)),prices:[89,111,139,139,139,139,139]}
  ];
  const slimReturnRows=[[318,133],[377,157],[401,167],[462,193],[509,212],[533,222],[590,246],[637,266],[671,280]];
  const customSlimReturn={ref:"MP150L",page:72,heights:[200],minH:150,profiles:[111,139,167,167,167,167,167],glass:slimCustomGlasses,
    rows:slimReturnRows.map(([b,g],i)=>[30+i*10,40+i*10,[b],[0,g,g,g,b,b]])};
  const customTariff=id=>id==="custom-MP150L"?customSlimReturn:singleCustomTariffs[id];
  const customMounts={
    "single-fixed-panel":[["custom-MP905P","Avec aile pivotante MP905P"],["custom-MP905L","Avec panneau de retour MP905L"]],
    "single-swing-door-shower-enclosure":[["custom-MP920L","Avec panneau de retour MP920L"],["custom-MP920L-low","Avec retour sur muret MP920L"]],
    "single-combi-door-shower-enclosure":[["custom-MP905L","Avec panneau de retour MP905L"]],
    "single-combi-to-wall":[["custom-MP920L","Avec panneau de retour MP920L"],["custom-MP920L-low","Avec retour sur muret MP920L"]],
    "slim-sliding-door":[["custom-MP150L","Avec panneau de retour MP150L"]],
    "slim-pivot-door":[["custom-MP150L","Avec panneau de retour MP150L"]]
  };
  function widthBounds(t,index,withSide=false){
    const row=t.rows[index];
    if(withSide&&t.ref==="MP150")return [row[0]-.5,row[1]-.5];
    if(withSide&&t.ref==="MP151")return [index===0?90:row[0]-1,row[1]-1];
    return row.slice(0,2);
  }
  function customWidthRow(t,width,withSide=false){
    return t.rows.findIndex((_,i)=>{const [lo,hi]=widthBounds(t,i,withSide);return (width>lo||i===0&&t.inclusiveMinimum&&width===lo)&&width<=hi;});
  }
  function singleCustomPrice(id,{width,height,glass,profile,fixation=null,withSide=false}){
    if(id!=="custom-MP150L"&&!Object.hasOwn(singleCustomTariffs,id))return null;
    const t=customTariff(id);
    if(!Number.isFinite(width)||!Number.isFinite(height)||height<=0||height<t.minH)return null;
    const row=t.rows[customWidthRow(t,width,withSide)];
    const h=t.heights.findIndex(max=>height<=max), g=t.glass.indexOf(glass), p=singleCustomProfiles.indexOf(profile);
    if(!row||h<0||g<0||p<0||(glass==="Flute"&&height>=240))return null;
    const fixing=Number.isInteger(fixation)?singleFixations[fixation]:null;
    if(t.ref==="MP905"&&(!fixing||width>(fixing.maxWidth??Infinity)))return null;
    // The Decor column is footnoted on MP940. Do not construct or price a
    // decorated double-door order until the two required drillings are confirmed.
    if(t.ref==="MP940"&&glass==="Decor")return null;
    const [,,base,glasses]=row;
    const parts={base:base[h],glass:glasses[g],profile:t.profiles[p],fixing:t.ref==="MP905"?fixing.prices[p]:0};
    return {ref:t.ref,page:t.page,parts,total:Object.values(parts).reduce((sum,value)=>sum+value,0),
      fixingRef:t.ref==="MP905"?fixing.refs[p]:"",fixingLabel:t.ref==="MP905"?fixing.label:t.ref==="MP935"||t.ref==="MP940"?fixingForCentral(width):t.barIncluded?"Barre de fixation incluse":""};
  }
  function fixingForCentral(width){
    if(!Number.isFinite(width))return "";
    return width<=200?"Barre de fixation 200 cm incluse":"Barres articulées de 100 cm max. incluses";
  }
  function customDimensionText(t){
    const from=t.rows[0][0],to=t.rows.at(-1)[1];
    return "Largeur A : plus de "+from+" cm, jusqu’à "+to+" cm · hauteur H : "+t.minH+" à "+t.heights.at(-1)+" cm.";
  }
  function customShowerOptions(ref,side){
    const map={
      MP905:[[0],false,["ESCOTEREC"]],
      MP920:[[1],true,side?[]:["ESCOTEANG"]],
      MP930:[[2],false,[]],
      MP925:[[1],true,side?[]:["ESCOTEREC","ESCOTEANG"]],
      MP926:[[1],true,["ESCOTEREC"]],
      MP935:[[1],true,["ESCOTEREC","ESCOTEANG"]],
      MP940:[[2],false,["ESCOTEREC","ESCOTEANG"]],
      MP910:[[0],false,["ESCOTEANG","ESCOTECUR"]],
      MP150:[[1],false,[]],MP151:[[1],false,[]]
    };
    const [hole,opening,cuts]=map[ref]||[[0],false,[]], menu=[];
    if(hole[0])menu.push(["drilling","Perçage du verre",[{key:"GLASSHOLE",ref:"GLASSHOLE",qty:hole[0],price:56,label:hole[0]===2?"Deux perçages · plan à fournir":"Un perçage · plan à fournir"}]]);
    if(opening&&side!=="custom-MP920L-low"){
      const ids=["MP925","MP935"].includes(ref)?["MPACC040","MPACC043"]:side?["MPACC039","MPACC042"]:["MPACC038","MPACC041"];
      menu.push(["opening","Ouverture à 180°",ids.map((x,i)=>({key:x,ref:x,qty:1,price:28,label:(i===0?"Transparent":"Noir")}))]);
    }
    const cutNames={ESCOTEREC:"Droite",ESCOTEANG:"D’angle",ESCOTECUR:"Courbe"};
    if(cuts.length)menu.push(["cut","Découpe du verre",cuts.map(x=>({key:x,ref:x,qty:1,price:67,label:cutNames[x]+" · plan à fournir"}))]);
    return menu;
  }
  function customAssembly(id,selection){
    const side=selection.side||"";
    if(side&&!(customMounts[id]||[]).some(([key])=>key===side))return null;
    const lowWall=side==="custom-MP920L-low";
    const main=singleCustomPrice(id,{...selection,withSide:!!side});
    if(!main)return null;
    const options=[];
    for(const [key,value] of Object.entries(selection.extras||{})){
      if(!value)continue;
      const verified=customShowerOptions(main.ref,side).find(x=>x[0]===key)?.[2].find(x=>x.key===value);
      if(!verified)return null;
      options.push(verified);
    }
    let addOn=null;
    if(side){
      if(id==="single-fixed-panel"&&![0,1].includes(selection.fixation))return null;
      addOn=singleCustomPrice(side,{...selection,width:selection.sideWidth,height:lowWall?selection.sideHeight:selection.height});
      if(lowWall&&!(selection.sideHeight<selection.height))return null;
      if(!addOn)return null;
      const profile=singleCustomProfiles.indexOf(selection.profile);
      const fixing=main.ref==="MP905"&&addOn.ref==="MP905L"?singleFixations[2]:main.ref==="MP920"?singleFixations[0]:null;
      addOn.fixingRef=fixing?.refs[profile]||"";
      addOn.fixingLabel=fixing?.label||"";
      if(fixing){addOn.parts.fixing=fixing.prices[profile];addOn.total+=fixing.prices[profile];}
    }
    return {main,addOn,options,total:main.total+(addOn?.total||0)+options.reduce((sum,o)=>sum+o.price*o.qty,0)};
  }
  function renderSingleCustom(host,model,onAdd,id=model.id){
    const t=customTariff(id), fixed=t.ref==="MP905";
    const details=el("details","","sanycces-single-custom");
    details.open=!model.variants?.length;
    details.append(el("summary","Sur mesure · choix du verre"),el("p","Tarif public HT du fabricant. Les options tarifées s’ajoutent uniquement si tu les sélectionnes."));
    const controls=el("div","","sanycces-choice-fields");
    const dimensions=el("div","","sanycces-custom-dimensions");
    function number(label,min,max){
      const wrap=el("label",label), input=el("input");
      input.type="number";input.step="any";input.min=min;input.max=max;input.placeholder=min+" à "+max;
      wrap.append(input);dimensions.append(wrap);return input;
    }
    const minW=t.rows[0][0],maxW=t.rows.at(-1)[1],maxH=t.heights.at(-1);
    const width=number("Largeur de pose A (cm)",minW,maxW),height=number("Hauteur H (cm)",t.minH,maxH);
    const central=t.ref==="MP935"||t.ref==="MP940";
    const mounts=customMounts[id]||[], hasMounts=mounts.length>0;
    const mount=el("select");mount.setAttribute("aria-label","Montage");
    mount.add(new Option("Sans panneau ou aile supplémentaire",""));
    mounts.forEach(([key,label])=>mount.add(new Option(label,key)));
    const mountLabel=el("label","Montage");mountLabel.append(mount);
    if(hasMounts)controls.append(mountLabel);
    const sideBox=el("label","Largeur du panneau ou de l’aile (cm)"),sideInput=el("input");
    sideInput.type="number";sideInput.step="any";sideInput.setAttribute("aria-label","Largeur du panneau ou de l’aile (cm)");
    sideBox.hidden=true;sideBox.append(sideInput);
    const sideHeightBox=el("label","Hauteur du verre sur le muret (cm)"),sideHeightInput=el("input");
    sideHeightInput.type="number";sideHeightInput.step="any";sideHeightInput.max=150;sideHeightInput.setAttribute("aria-label","Hauteur du verre sur le muret (cm)");
    sideHeightBox.hidden=true;sideHeightBox.append(sideHeightInput);
    const lowWallNote=el("p","Sur muret : joint ballon à la place du joint magnétique, fermeture non totalement étanche. Mesures et plan à valider avant commande.","sanycces-photo-note");
    lowWallNote.hidden=true;
    const rangeWrap=el("label","Tranches de largeur du fabricant","sanycces-custom-range");
    const range=el("select");range.setAttribute("aria-label","Tranches de largeur du fabricant");
    function fillRanges(){
      range.replaceChildren(new Option("Toutes les tranches",""));
      t.rows.forEach((_,i)=>{const [lo,hi]=widthBounds(t,i,!!mount.value);
        range.add(new Option(widthLabel(lo,hi)+(central?(hi<=200?" · fixation jusqu’à 200 cm":" · barres articulées"):""),String(i)));
      });
    }
    fillRanges();
    rangeWrap.append(range);
    const dimensionsHelp=el("p",customDimensionText(t),"sanycces-photo-note");
    const fittingHelp=el("p",central?"Jusqu’à 200 cm : barre de fixation. Au-delà : barres articulées de 100 cm max.":"","sanycces-photo-note");
    controls.append(rangeWrap,dimensions,sideBox,sideHeightBox,lowWallNote,dimensionsHelp);
    if(central)controls.append(fittingHelp);
    if(t.ref==="MP940"||t.ref==="MP930")controls.append(el("small","La fiche et le tarif divergent sur le passage utile de la porte. Cote à confirmer avant commande.","sanycces-photo-note"));
    const variants=el("details","","sanycces-shower-tech-variants");
    const matrix=el("table"),head=el("thead"),body=el("tbody"),header=el("tr");
    for(const text of ["Largeur de pose","Hauteur","Montage"]){const th=el("th",text);th.scope="col";header.append(th);}
    head.append(header);matrix.append(head,body);variants.append(el("summary","Voir toutes les tranches du fabricant"),matrix);controls.append(variants);
    function fillMatrix(){
      body.replaceChildren();
      t.rows.forEach((_,i)=>{
        const [lo,hi]=widthBounds(t,i,!!mount.value),line=el("tr");
        const button=el("button",widthLabel(lo,hi));button.type="button";button.onclick=()=>{range.value=String(i);range.onchange();};
        const cell=el("td");cell.append(button);line.append(cell,el("td",t.minH+"–"+maxH+" cm"),
          el("td",central?fixingForCentral(hi):mount.value?"Porte / paroi avec complément":"Selon configuration"));
        body.append(line);
      });
    }
    fillMatrix();
    range.onchange=()=>{
      if(range.value!==""){
        const [lo,hi]=widthBounds(t,Number(range.value),!!mount.value);
        if(!(width.valueAsNumber>lo&&width.valueAsNumber<=hi))width.value="";
        width.placeholder="Plus de "+lo+" à "+hi+" cm";
        width.focus();
      }else width.placeholder="Plus de "+minW+" à "+maxW+" cm";
      refresh();
    };
    let glass="",profile="";
    function palette(title,labels,choose){
      const group=el("fieldset","","sanycces-choice-field");
      group.append(el("legend",title));
      const swatches=finishSwatches({...model,finishes:labels,variants:[]},choose,true);
      group.append(swatches.element);controls.append(group);return swatches;
    }
    const glassUI=palette("Finition du verre",t.glass,label=>{glass=label;refresh();});
    const profileUI=palette("Finition du profil",singleCustomProfiles,label=>{profile=label;refresh();});
    let fix;
    if(fixed){
      const wrap=el("label","Fixation"),select=el("select");
      select.setAttribute("aria-label","Fixation");
      select.add(new Option("Choisir une fixation",""));
      singleFixations.forEach((f,i)=>select.add(new Option(f.label,String(i))));
      wrap.append(select);controls.append(wrap);fix=select;
    }
    const extrasUI=el("div","","sanycces-choice-fields"),extrasState={};
    function fillExtras(){
      extrasUI.replaceChildren();
      for(const key of Object.keys(extrasState))delete extrasState[key];
      for(const [key,label,options] of customShowerOptions(t.ref,mount.value)){
        const wrap=el("label",label), select=el("select");select.setAttribute("aria-label",label);select.add(new Option("Sans option",""));
        options.forEach(x=>select.add(new Option(x.label+" · "+x.ref+" · +"+x.price*x.qty+" € HT",x.key)));
        select.onchange=()=>{extrasState[key]=select.value;refresh();};
        wrap.append(select);extrasUI.append(wrap);
      }
    }
    fillExtras();controls.append(extrasUI);
    mount.onchange=()=>{
      sideBox.hidden=!mount.value;sideInput.value="";sideHeightInput.value="";sideHeightBox.hidden=lowWallNote.hidden=mount.value!=="custom-MP920L-low";
      const side=mount.value&&customTariff(mount.value);
      if(side){
        sideInput.min=side.rows[0][0];sideInput.max=side.rows.at(-1)[1];
        sideInput.placeholder=sideInput.min+" à "+sideInput.max;
      }
      const [lo]=widthBounds(t,0,!!mount.value),[,hi]=widthBounds(t,t.rows.length-1,!!mount.value);
      width.min=lo;width.max=hi;width.placeholder=lo+" à "+hi;
      width.parentElement.firstChild.textContent=mount.value&&t.ref.startsWith("MP15")?"Largeur de pose A1 (cm)":"Largeur de pose A (cm)";
      dimensionsHelp.textContent=mount.value&&t.ref.startsWith("MP15")?"Cote A1 avec retour : plus de "+decimal(lo)+" à "+decimal(hi)+" cm. Hauteur commune de "+t.minH+" à "+maxH+" cm.":customDimensionText(t);
      fillRanges();fillMatrix();fillExtras();refresh();
    };
    const output=el("p","","sanycces-choice-price");output.setAttribute("aria-live","polite");
    const btn=el("button","Ajouter la paroi au devis","sanycces-add");btn.type="button";btn.hidden=!onAdd;btn.disabled=true;
    const result=el("div","","sanycces-custom-result");
    result.append(output,btn);details.append(controls,result);host.append(details);
    const money=v=>v.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
    function refresh(){
      glassUI.select(glass);profileUI.select(profile);
      const w=width.valueAsNumber,h=height.valueAsNumber;
      const row=customWidthRow(t,w,!!mount.value);
      if(Number.isFinite(w))range.value=row<0?"":String(row);
      if(central)fittingHelp.textContent=row>=0?fixingForCentral(w):"Jusqu’à 200 cm : barre de fixation. Au-delà : barres articulées de 100 cm max.";
      const invalidWidth=Number.isFinite(w)&&row<0;
      const invalidHeight=Number.isFinite(h)&&(h<t.minH||h>maxH);
      width.setAttribute("aria-invalid",String(invalidWidth));height.setAttribute("aria-invalid",String(invalidHeight));
      const selection={width:w,height:h,glass,profile,fixation:fix?.value?Number(fix.value):null,
        side:mount.value,sideWidth:sideInput.valueAsNumber,sideHeight:sideHeightInput.valueAsNumber,extras:{...extrasState}};
      const assembly=customAssembly(id,selection),price=assembly?.main;
      btn.disabled=!price;btn.onclick=null;
      if(!price){
        output.textContent=invalidWidth||invalidHeight?[
            invalidWidth?"Largeur "+w+" cm hors tarif : plus de "+minW+" à "+maxW+" cm.":"",
            invalidHeight?"Hauteur "+h+" cm hors tarif : "+t.minH+" à "+maxH+" cm.":""
          ].filter(Boolean).join(" ")
          :glass==="Flute"&&h>=240?"Flute non disponible à cette hauteur."
          :t.ref==="MP940"&&glass==="Decor"?"Decor sur double porte : perçages à confirmer avant chiffrage."
          :mount.value&&fixed&&fix?.value&&!["0","1"].includes(fix.value)?"Avec un retour ou une aile, choisir une barre de fixation articulée."
          :fix?.value==="2"&&w>100?"La barre parallèle est limitée à une largeur de 100 cm."
          :mount.value==="custom-MP920L-low"?"Renseigne la largeur et la hauteur du retour sur muret, dans sa plage de 150 cm maximum.":mount.value?"Vérifie la largeur du panneau et la hauteur commune selon la fiche."
          :Number.isFinite(w)&&Number.isFinite(h)&&glass&&profile&&(!fixed||fix?.value)?"Dimensions hors plage tarifée."
          :"Renseigne les dimensions, le vitrage, le profil"+(fixed?" et la fixation.":".");
        return;
      }
      const {parts,total}=price;
      output.textContent=price.ref+" · "+money(total)+" HT (base "+money(parts.base)+" + verre "+money(parts.glass)+" + profil "+money(parts.profile)+(fixed?" + fixation "+money(parts.fixing):price.fixingLabel?" · "+price.fixingLabel:"")+")"+
        (assembly.addOn?" + "+assembly.addOn.ref+" "+money(assembly.addOn.total):"")+
        (assembly.options.length?" + options "+money(assembly.options.reduce((sum,o)=>sum+o.price*o.qty,0)):"")+
        (assembly.total!==total?" · Total "+money(assembly.total)+" HT":"");
      btn.onclick=async()=>{
        btn.disabled=true;
        const image=safeLink(model.image,"drawings"), technical=model.documents?.find(d=>d.label==="Fiche technique"&&safeLink(d.href,"documents"))?.href;
        const finish=glass+" · "+profile;
        const designation=[id==="single-combi-to-wall"?"Single · Porte Combi murale":model.title,"Sur mesure",w+" × "+h+" cm","Verre "+glass,"Profil "+profile,price.fixingRef?price.fixingLabel+" ("+price.fixingRef+")":price.fixingLabel].filter(Boolean).join(" · ");
        const product={manufacturer:"Sanycces",reference:price.ref,collection:model.collection,category:"Douche",productType:model.family,
          designation,finish,quantity:1,pricingUnit:"piece",price:total,totalPrice:total,pricingStatus:"verified",configuratorType:"sanycces-2026",
          manufacturerUrl:safeLink(model.source),image,images:image?[image]:[],imageSource:image?"Photo fabricant du modèle · finition illustrative":"",
          imageFinishMatch:image?"model-only":"missing",sanyccesVariant:{model:model.id,priceSource:{pdf:"SHOWER ENCLOSURES_E_2026.pdf",page:price.page}},
          sanyccesCustom:{...selection,tariffKey:id,parts,fixingRef:price.fixingRef},...(technical?{technicalSheetUrl:technical,technicalSheetLabel:"Fiche technique fabricant du modèle"}:{})};
        const children=[];
        if(assembly.addOn){
          const a=assembly.addOn,sideH=selection.side==="custom-MP920L-low"?selection.sideHeight:h;
          children.push(showerPart(product,{reference:a.ref,designation:[a.ref==="MP905P"?"Aile pivotante":selection.side==="custom-MP920L-low"?"Panneau de retour sur muret":"Panneau de retour",decimal(selection.sideWidth)+" × "+decimal(sideH)+" cm",finish,
            a.fixingRef? a.fixingLabel+" ("+a.fixingRef+")":""].filter(Boolean).join(" · "),price:a.total,
            sanyccesVariant:{model:model.id,priceSource:{pdf:"SHOWER ENCLOSURES_E_2026.pdf",page:a.page}},
            sanyccesCustom:{width:selection.sideWidth,height:sideH,glass,profile,parts:a.parts,fixingRef:a.fixingRef}}));
        }
        for(const o of assembly.options)children.push(showerPart(product,{reference:o.ref,designation:o.qty>1?o.label+" ("+o.qty+" × "+o.price+" € HT)":o.label,price:o.price*o.qty,
          sanyccesVariant:{model:model.id,priceSource:{pdf:"SHOWER ENCLOSURES_E_2026.pdf",page:price.page}}}));
        try{await onAdd?.(children.length?[product,...children]:product);}catch(error){output.textContent=error.message||"Impossible d’ajouter la paroi.";}finally{btn.disabled=false;}
      };
    }
    width.oninput=height.oninput=sideInput.oninput=sideHeightInput.oninput=refresh;if(fix)fix.onchange=refresh;refresh();
    return details;
  }
  function slimPricingTabs(info,custom,standard){
    const row=el("div","","sanycces-slim-modes sanycces-row");
    row.setAttribute("role","group");row.setAttribute("aria-label","Type de vitrage et dimensions");
    const standardButton=el("button","Standard · verre transparent"), customButton=el("button","Sur mesure · choix du verre");
    for(const button of [standardButton,customButton])button.type="button";
    row.append(standardButton,customButton);info.insertBefore(row,custom);
    function show(useCustom){
      standardButton.setAttribute("aria-pressed",String(!useCustom));customButton.setAttribute("aria-pressed",String(useCustom));
      standard.hidden=useCustom;custom.hidden=!useCustom;
      (useCustom?custom:standard).open=true;
    }
    standardButton.onclick=()=>show(false);customButton.onclick=()=>show(true);show(false);
  }
  function renderChoices(card, product, requestQuote, canQuote, onFinish,models) {
    const details=el("details"), summary=el("summary",product.choiceAxes?.length?"Configurer ce modèle":"Références et finitions du tarif");
    details.append(summary);
    if(!product.choiceAxes?.length) {
      let swatches;
      if(onFinish){
        const selectable=product.variants.some(v=>exactFinishPhoto(product,v.finish,v.ref));
        swatches=finishSwatches(product,label=>{
          const refs=product.variants.filter(v=>v.finish===label);
          onFinish(label,refs.length===1?refs[0].ref:undefined);
          swatches?.select(label);
        },selectable);
        if(swatches)details.append(swatches.element);
      }
      product.variants.forEach(x=>{
        const row=el("div","","sanycces-row");
        row.append(el("span",priceText(x)));
        if(canQuote(product.id,x.ref)) {
          const btn=el("button","Ajouter au devis","sanycces-add");btn.type="button";btn.setAttribute("aria-label","Ajouter "+x.ref+" au devis");
          btn.onclick=()=>requestQuote(product.id,x.ref,btn);row.append(btn);
        }
        details.append(row);
      });
    } else {
      const row=el("div","","sanycces-choice-fields"), selections=product.choiceAxes.map(()=>""), output=el("p","Choisissez les options pour voir la référence.","sanycces-choice-price");
      output.setAttribute("aria-live","polite");const add=el("button","Ajouter au devis","sanycces-add");add.type="button";add.hidden=true;
      details.append(row,output,add);
      const finishAxis=product.choiceAxes.indexOf("Finition");
      function choose(i,value,restoreFocus){
        if(!value||value!==selections[i]){
          selections[i]=value;selections.fill("",i+1);update();
          if(restoreFocus)tiles[i]?.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
        }
      }
      const swatches=finishAxis>=0?finishSwatches({...product,finishes:[]},
        label=>choose(finishAxis,label,false),true):null;
      const tiles=[];
      const selects=product.choiceAxes.map((axis,i)=>{
        const field=el("fieldset","","sanycces-choice-field"),legend=el("legend",axis==="Finition"&&product.family==="Parois de douche"?"Finition du profil":axis==="Version / dimension"&&product.id==="slim-pivot-door"?"Dimensions de la paroi":visibleAxis(axis));
        const select=el("select");select.setAttribute("aria-label",axis);
        const tileGroup=el("div","","sanycces-variant-grid");
        field.append(legend,tileGroup,select);row.append(field);tiles.push(tileGroup);
        if(i===finishAxis&&swatches)field.insertBefore(swatches.element,select);
        select.onchange=()=>choose(i,select.value,false);
        return select;
      });
      const extras=el("div","",product.family==="Parois de douche"?"sanycces-shower-extras":""),values={};
      row.after(extras);
      function update(){
        selects.forEach((select,i)=>{
          const available=matchingVariants(product.variants,selections.slice(0,i));
          const choices=[...new Set(available.map(r=>r.options?.[i]).filter(Boolean))];
          const axis=product.choiceAxes[i];
          select.replaceChildren(new Option(i===0&&product.id==="slim-pivot-door"?"Choisir la largeur de pose (hauteur 200 cm)":axis,""));
          choices.forEach(value=>{
            const d=optionDescription(product,axis,value);
            select.add(new Option([d.title,d.detail,d.code].filter(Boolean).join(" · "),value));
          });
          if(!selections[i]&&i!==finishAxis&&choices.length===1&&(!i||selections[i-1]))
            selections[i]=choices[0];
          select.value=selections[i];select.disabled=i>0&&!selections[i-1];
          const target=tiles[i];target.replaceChildren();
          const showTiles=i!==finishAxis&&choices.length>1&&choices.length<=8&&!select.disabled;
          target.hidden=!showTiles;
          if(showTiles)choices.forEach(value=>{
            const d=optionDescription(product,axis,value),b=el("button","","sanycces-variant-card");
            b.type="button";b.setAttribute("aria-pressed",String(selections[i]===value));b.dataset.optionValue=value;
            const text=el("span");text.append(el("strong",d.title));
            if(d.detail)text.append(el("small",d.detail));
            if(d.code)text.append(el("small",d.code,"sanycces-variant-code"));
            if(d.handle)b.classList.add("sanycces-variant-card--dedal");
            b.append(d.handle?dedalHandleVisual(d.handle):choiceIcon(d.icon),text);target.append(b);
            b.onclick=()=>choose(i,value,true);
          });
        });
        const rows=matchingVariants(product.variants,selections);
        const chosen=selections.every(Boolean)&&rows.length===1?rows[0]:null;
        extras.replaceChildren();
        for(const key of Object.keys(values))delete values[key];
        function refreshPrice(){
          const bundle=chosen&&quoteBundle(models,product.id,chosen.ref,values);
          const total=bundle?.reduce((sum,x)=>sum+x.price,0);
          const needsSide=chosen&&/^MP152/.test(chosen.ref)&&!values.shower?.side;
          output.textContent=!chosen?"Choisissez les options pour voir la référence.":!bundle?(needsSide?"Choisir aussi le panneau de retour pour chiffrer l’ensemble.":"Référence ou option à confirmer"):
            (optionLine(product,chosen).length?optionLine(product,chosen).join(" · ")+" — ":"")+priceText(chosen)+bundle.slice(1).map(x=>" + "+x.reference+" · "+x.price+" € HT").join("")+
            (total!==chosen.price?" — Total "+total.toLocaleString("fr-FR")+" € HT":"");
          add.hidden=!bundle||!canQuote(product.id,chosen.ref);
          add.onclick=bundle?()=>requestQuote(product.id,chosen.ref,add,values):null;
        }
        if(chosen){
          for(const group of standardShowerGroups(product.id,chosen.ref,chosen.finish?.slice(0,2))){
            const label=el("label",group.title),select=el("select");
            select.setAttribute("aria-label",group.title);
            select.add(new Option(group.required?"Choisir un panneau de retour":"Sans "+group.title.toLowerCase(),""));
            standardShowerChoices(group,chosen.finish?.slice(0,2)).forEach(x=>select.add(new Option("Largeur "+x.width+" · H 200 cm · "+x.price+" € HT · "+x.reference,x.reference)));
            select.onchange=()=>{(values.shower??={})[group.key]=select.value;refreshPrice();};
            label.append(select);extras.append(label);
          }
          for(const option of standardShowerOptions(product.id,chosen.finish?.slice(0,2))){
            const label=el("label"),input=el("input");input.type="checkbox";
            label.append(input,document.createTextNode(option.label+" · "+option.ref+" · +"+option.price+" € HT"));
            input.onchange=()=>{
              const selections=values.shower??={};
              selections.options=(selections.options||[]).filter(ref=>ref!==option.ref);
              if(input.checked)selections.options.push(option.ref);refreshPrice();
            };extras.append(label);
          }
          for(const [key,label] of [['reverseHT','Commande à gauche'],['cutHT','Découpe sur mesure · joindre le plan'],['accessory','Raccord inox']]){
            if(!chosen[key])continue;
            const input=el("input"),wrap=el("label");input.type="checkbox";
            input.onchange=()=>{values[key]=input.checked;refreshPrice()};
            wrap.append(input,document.createTextNode(label+(key==="accessory"?" · "+chosen[key]:" + "+chosen[key]+" € HT")));
            extras.append(wrap);
          }
          if(chosen.ral){
            const input=el("input");input.placeholder="RAL 1234 ou NCS S 0500-N";
            input.setAttribute("aria-label","Couleur Colormateria");
            input.oninput=()=>{values.shade=input.value;refreshPrice()};extras.append(input);
          }
        }
        refreshPrice();
        swatches?.select(chosen?.finish,finishAxis>=0?(selects[finishAxis].disabled?[]:[...selects[finishAxis].options].map(option=>option.value)):undefined);
        onFinish?.(chosen?.finish||selections[finishAxis],chosen?.ref);
      }
      update();
    }
    card.append(details);return details;
  }
  function el(tag, label, cls) { const e=document.createElement(tag); if (label) e.textContent=label; if (cls) e.className=cls; return e; }
  function addLink(parent, url, label, kind) { const href=safeLink(url,kind); if (!href) return; const a=el("a",label); a.href=href; a.target="_blank"; a.rel="noopener noreferrer"; parent.append(a); }
  let source,groupSource;
  function loadTapGroups(){
    if(!groupSource)groupSource=fetch("/sanycces-tap-groups.json").then(r=>r.ok?r.json():null).then(x=>{
      if(!Array.isArray(x?.groups))return [];
      return x.groups.filter(g=>typeof g.id==="string"&&typeof g.label==="string"&&safeLink(g.image,"drawings")&&Array.isArray(g.modelIds))
       .map(g=>({...g,modelIds:new Set(g.modelIds)}));
    }).catch(()=>{groupSource=null;return [];});
    return groupSource;
  }
  let finishSource;
  function loadFinishMedia(){
    if(!finishSource)finishSource=fetch("/sanycces-finish-media.json").then(r=>r.ok?r.json():[]).then(rows=>Array.isArray(rows)?rows:[]).catch(()=>{finishSource=null;return [];});
    return finishSource;
  }
  function applyFinishMedia(models,records){
    const byId=new Map(records.filter(r=>safeLink(r.source)&&r.photos&&typeof r.photos==="object").map(r=>[r.modelId,r.photos]));
    for(const model of models){
      const record=byId.get(model.id);if(!record)continue;
      const labels=[...new Set([...(model.finishes||[]),...(model.variants||[]).map(v=>v.finish)].filter(Boolean))];
      const verified=Object.fromEntries(labels.flatMap(label=>{
        const item=record[label],image=safeLink(item?.image,"drawings"),swatch=safeLink(item?.swatch,"drawings");
        const byReference=Object.fromEntries((model.variants||[]).filter(v=>v.finish===label).flatMap(v=>{
          const url=safeLink(item?.byReference?.[v.ref],"drawings");
          return url?[[v.ref,url]]:[];
        }));
        return image||swatch||Object.keys(byReference).length?[[label,{...(image?{image}:{}),...(swatch?{swatch}:{}),byReference}]]:[];
      }));
      if(Object.keys(verified).length){
        const previous=model.finishMedia||{};
        // A swatch-only record must not replace an exact embedded product photo.
        model.finishMedia={...previous,...Object.fromEntries(Object.entries(verified).map(([label,entry])=>[label,{
          ...previous[label],...entry,byReference:{...previous[label]?.byReference,...entry.byReference}
        }]))};
      }
    }
  }
  let loadedModels;
  function load() {
    if (!source) source=fetch("/sanycces-catalogue.json").then(r=>{if(!r.ok)throw Error("catalogue");return r.json();}).then(async payload=>{try{applyDunaCatalog(payload.models,await loadIllustratedOptions("duna-basin"));}catch{}return payload;}).catch(error=>{source=null;throw error;});
    return source;
  }
  const dunaPedestals={"duna-pedestal-a-pared":"PILV301U","duna-free-standing-pedestal":"PILV301O"};
  function dunaOptionTable(modelId,table){
    const supportPrefix=dunaPedestals[modelId];
    if(!supportPrefix||table?.modelId!=="duna-basin")return table;
    const supportCodes=table.rows.filter(row=>row.group==="piedestal"&&row.reference.startsWith(supportPrefix)).map(row=>row.reference);
    return {...table,modelId,supportRequired:true,dunaFixedSupport:true,rows:table.rows.flatMap(row=>{
      if(row.group==="piedestal")return supportCodes.includes(row.reference)?[row]:[];
      if(!row.requiresPedestalAnyOf)return [row];
      const allowed=row.requiresPedestalAnyOf.filter(ref=>supportCodes.includes(ref));
      return allowed.length?[{...row,requiresPedestalAnyOf:allowed}]:[];
    })};
  }
  function applyDunaCatalog(models,table){
    if(table?.modelId!=="duna-basin"||table.source?.document!=="BASINS_E_2026.pdf"||table.source.page!==55)return;
    for(const model of models){
      const onPedestal=dunaPedestals[model.id];
      if(!onPedestal&&model.id!=="duna-basin")continue;
      model.variants=table.rows.filter(r=>onPedestal?r.group==="piedestal"&&r.reference.startsWith(onPedestal):r.group==="vasque").map(r=>({
        ref:r.reference,price:r.priceHT,finish:onPedestal?r.label.split(" · ").at(-1).replace(/^./,x=>x.toUpperCase()):r.label,
        currency:"EUR",taxBasis:"HT",priceSource:{pdf:table.source.document,page:table.source.page,printedPages:table.source.printedPages},...(r.requiredInput?{ral:true}:{})
      }));
      if(onPedestal)model.title=model.id==="duna-pedestal-a-pared"?"Duna · vasque sur piédestal mural":"Duna · vasque sur piédestal autoportant";
    }
  }
  const illustratedOptions={"duna-basin":"/sanycces-options/duna-basin-options.json","duna-pedestal-a-pared":"/sanycces-options/duna-basin-options.json","duna-free-standing-pedestal":"/sanycces-options/duna-basin-options.json",oasis:"/sanycces-options/oasis-bath-170-options.json","oasis-free-standing-semi-pedestal":"/sanycces-options/oasis-semitotem-options.json","oasis-free-standing-pedestal-for-basin":"/sanycces-options/oasis-totem-options.json",calma:"/sanycces-options/calma-options.json","duna-bathtub-freestanding-170":"/sanycces-options/duna-bath-options.json","duna-ofuro":"/sanycces-options/duna-ofuro-options.json","tempo-2":"/sanycces-options/tempo-basin-options.json"};
  const optionLoads=new Map();
  function loadIllustratedOptions(modelId){
    const path=illustratedOptions[modelId];
    if(!path)return Promise.resolve(null);
    if(!optionLoads.has(path))optionLoads.set(path,fetch(path).then(resp=>{
      if(!resp.ok)throw Error("Fichier indisponible");
      return resp.json();
    }).catch(error=>{optionLoads.delete(path);throw error;}));
    return optionLoads.get(path);
  }
  let browseIndex;
  function indexModels(models){
    return models.map(model=>{
      const category={"Baignoires":"Bain","Vasques":"Lavabo","WC et bidets":"WC","Parois de douche":"Douche","Receveurs de douche":"Douche"}[model.family]||model.family;
      const base={modelId:model.id,designation:model.title,collection:model.collection,category,productType:model.family,
        manufacturerUrl:safeLink(model.source),image:safeLink(model.image,"drawings"),
        technicalSheetUrl:verifiedTechnicalCopies[model.id]||model.documents?.find(d=>d.label==="Fiche technique"&&safeLink(d.href,"documents"))?.href};
      const refs=(model.variants||[]).map(v=>{
        const priced=v.taxBasis==="HT"&&v.currency==="EUR"&&v.priceSource?.page>0&&Number.isFinite(v.price)&&v.price>0;
        const exact=exactFinishPhoto(model,v.finish,v.ref);
        return {...base,reference:v.ref,finish:v.finish,image:exact||base.image,imageFinishMatch:exact?"exact":base.image?"model-only":"missing",
          ...(priced?{price:v.price,pricingStatus:"verified"}:{})};
      });
      return {base,refs,finishes:model.finishes||[]};
    });
  }
  function browseRows(index,filters={}){
    const limit=32,normalize=x=>String(x||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
    const q=normalize(filters.q),refKey=x=>normalize(x).replace(/\s+/g,"");
    const keys=["collection","category","productType","finish"];
    const facets=Object.fromEntries(keys.map(key=>[key,new Set()]));
    const hits=[];
    for(const {base,refs,finishes} of index){
      const specific=q?refs.filter(r=>refKey(r.reference)===refKey(q)):[];
      if(filters.exact==="1"&&!specific.length)continue;
      if(q&&!specific.length&&!q.split(/\s+/).every(word=>normalize([base.designation,base.collection,base.productType,...finishes,...refs.map(r=>r.reference)].join(" ")).includes(word)))continue;
      const choices=(specific.length?specific:refs).filter(r=>!filters.finish||r.finish===filters.finish);
      const values={...base,finish:[...new Set([...finishes,...(specific.length?specific:refs).map(r=>r.finish)].filter(Boolean))]};
      for(const key of keys){
        if(keys.some(other=>other!==key&&filters[other]&&(other==="finish"?!values.finish.includes(filters[other]):values[other]!==filters[other])))continue;
        for(const v of (key==="finish"?values.finish:[values[key]]))if(v)facets[key].add(v);
      }
      if(keys.some(key=>filters[key]&&(key==="finish"?!values.finish.includes(filters[key]):values[key]!==filters[key])))continue;
      if(specific.length){hits.push(...choices);continue;}
      const prices=choices.filter(r=>r.pricingStatus==="verified").map(r=>r.price);
      hits.push({...base,reference:choices.length===1?choices[0].reference:"",...(prices.length?{price:prices.reduce((a,b)=>Math.min(a,b),Infinity),pricingStatus:"verified",fromPrice:choices.length>1}:{}),finish:filters.finish||""});
    }
    const page=Math.min(Math.max(0,Number.parseInt(filters.page)||0),Math.max(0,Math.ceil(hits.length/limit)-1));
    return {rows:hits.slice(page*limit,(page+1)*limit),total:hits.length,page,limit,facets:Object.fromEntries(keys.map(k=>[k,[...facets[k]]]))};
  }
  async function browseCatalogue(filters){
    if(!browseIndex){
      browseIndex=Promise.all([load(),loadFinishMedia()]).then(([{models},media])=>{applyFinishMedia(models,media);return indexModels(models);}).catch(error=>{browseIndex=null;throw error;});
    }
    return browseRows(await browseIndex,filters);
  }
  async function open(query="", {roomName="",onAdd,modelId}={}) {
    document.getElementById("sanycces-configurator")?.close();
    const d=el("dialog","","sanycces-config");d.id="sanycces-configurator";d.setAttribute("aria-labelledby","sanycces-title");
    const top=el("header","","sanycces-row"), title=el("h2","Sanycces"), close=el("button","Fermer");
    title.id="sanycces-title";close.type="button";close.onclick=()=>d.close();top.append(title,close);
    const status=el("p","Chargement des modèles…");status.setAttribute("aria-live","polite");d.append(top,status);if(roomName)d.append(el("p","Pièce de destination : "+roomName));
    d.addEventListener("close",()=>d.remove(),{once:true});document.body.append(d);d.showModal();
    try {
      const [{models},tapGroups,finishMedia]=await Promise.all([load(),loadTapGroups(),loadFinishMedia()]); if(!d.isConnected)return;
      applyFinishMedia(models,finishMedia);loadedModels=models;
      const canQuote=(id,ref)=>typeof onAdd==="function"&&!!quoteRecord(models,id,ref);
      async function requestQuote(id,ref,btn,values){
        const bundle=quoteBundle(models,id,ref,values);
        const record=bundle?.length===1?bundle[0]:bundle;
        if(!record||typeof onAdd!=="function")return;
        btn.disabled=true;
        try {
          if(!await onAdd(record))throw Error("L’article n’a pas été ajouté.");
          d.close();
        } catch(e) { status.textContent=e.message||"Impossible d’ajouter cet article.";btn.disabled=false; }
      }
      top.className="sanycces-header";
      title.textContent="Catalogue Sanycces";
      const grid=el("div","","sanycces-grid"), browse=el("section","","sanycces-browse");
      const shelves=el("div","","sanycces-shelves"),subShelves=el("div","","sanycces-tap-shelves");
      subShelves.setAttribute("role","group");subShelves.setAttribute("aria-label","Groupes de robinetterie");subShelves.hidden=true;
      const browseTitle=el("h3","Choisir une famille");
      const controls=el("div","","sanycces-filters"), search=el("input"), collections=el("select"), materials=el("select"), finishes=el("select");
      let active=-1,tapGroup=null, limit=24, detail=null, returnFocus=null, browseScroll=0;
      search.value=String(query).replace(/^sanycces\s*/i,"");search.type="search";search.placeholder="Modèle, référence ou finition";
      search.setAttribute("aria-label","Rechercher un modèle Sanycces");collections.setAttribute("aria-label","Collection");
      materials.setAttribute("aria-label","Matière");finishes.setAttribute("aria-label","Finition");
      const all=el("button","Toutes les familles"), reset=el("button","Réinitialiser"), more=el("button","Voir plus de modèles"), count=el("p","","sanycces-count");
      for(const btn of [all,reset,more])btn.type="button";
      count.setAttribute("aria-live","polite");shelves.setAttribute("role","group");shelves.setAttribute("aria-label","Familles de produits");
      const caption=el("div","","sanycces-catalogue-caption");caption.append(all,count);
      controls.append(collections,materials,finishes,reset);
      top.insertBefore(search,close);
      browse.append(browseTitle,shelves,subShelves,controls,caption,grid,more);
      d.append(browse);
      function options(select, label, rows, key) {
        const previous=select.value;select.replaceChildren(new Option(label,""));
        [...new Set(rows.flatMap(r=>r[key]||[]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr")).forEach(x=>select.add(new Option(x,x)));
        if ([...select.options].some(o=>o.value===previous))select.value=previous;
      }
      function familyScope(){return active<0?"":familiesIndex[active].types;}
      function isTapFamily(){return familiesIndex[active]?.label==="Robinetteries";}
      function scopedModels(){return isTapFamily()&&tapGroup?models.filter(m=>tapGroup.modelIds.has(m.id)):models;}
      function updateFilters() {
        const scope=filter(scopedModels(),"",familyScope());
        options(collections,"Toutes les collections",scope,"collection");
        const selected=filter(scope,"","",collections.value);
        options(materials,"Toutes les matières",selected,"materials");
        options(finishes,"Toutes les finitions",filter(selected,"","","",materials.value),"finishes");
      }
      function visual(holder,url,alt="",priority=false){
        holder.replaceChildren();
        const src=safeLink(url,"drawings");
        if(!src){holder.append(el("span","Visuel à confirmer","sanycces-no-image"));return;}
        const img=el("img");img.src=src;img.alt=alt;img.loading=priority?"eager":"lazy";img.decoding="async";
        img.classList.toggle("sanycces-cutout",/\.png(?:$|[?#])/i.test(src));
        img.addEventListener("error",()=>{img.replaceWith(el("span","Visuel à confirmer","sanycces-no-image"));},{once:true});holder.append(img);
      }
      const buttons=familiesIndex.map((group,i)=>{
        const rs=filter(models,"",group.types);
        if(!rs.length)return null;
        const btn=el("button","","sanycces-family");btn.type="button";btn.setAttribute("aria-pressed","false");
        const holder=el("span","","sanycces-family-photo");
        const sampled=(group.sample&&rs.find(r=>normalized(r.title).includes(normalized(group.sample))&&r.image))
          ||rs.find(r=>safeLink(r.image,"drawings")&&r.variants?.length)||rs.find(r=>safeLink(r.image,"drawings"));
        visual(holder,familyCovers[group.label]||sampled?.image);
        btn.append(holder,el("span",group.label));btn.onclick=()=>chooseFamily(i);shelves.append(btn);
        return btn;
      });
      const tapButtons=tapGroups.map(g=>{
        const b=el("button","","sanycces-family");b.type="button";b.setAttribute("aria-pressed","false");
        const holder=el("span","","sanycces-family-photo");visual(holder,g.image);
        b.append(holder,el("span",g.label));
        b.onclick=()=>{tapGroup=tapGroup===g?null:g;limit=24;updateGroupView();updateFilters();render();};
        subShelves.append(b);return b;
      });
      function updateGroupView(){
        const drill=isTapFamily()&&tapGroups.length>0;
        shelves.hidden=drill;subShelves.hidden=!drill;
        browseTitle.textContent=drill?"Robinetteries":"Choisir une famille";
        tapButtons.forEach((b,k)=>b.setAttribute("aria-pressed",String(tapGroups[k]===tapGroup)));
        all.setAttribute("aria-pressed",String(active<0));
        all.textContent=drill?"← Toutes les familles":"Toutes les familles";
      }
      function chooseFamily(i){
        active=i;tapGroup=null;limit=24;status.textContent="";
        collections.value=materials.value=finishes.value="";
        buttons.forEach((b,k)=>b?.setAttribute("aria-pressed",String(k===active)));
        updateGroupView();updateFilters();render();
      }
      function removeDetail(){
        detail?.remove();detail=null;browse.hidden=false;search.hidden=false;d.scrollTop=browseScroll;
        if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
      }
      function showProduct(r, origin){
        detail?.remove();returnFocus=origin;browseScroll=d.scrollTop;browse.hidden=true;search.hidden=true;status.textContent="";
        detail=el("section","","sanycces-detail");
        const back=el("button","← Retour aux modèles","sanycces-back");back.type="button";back.onclick=removeDetail;
        const columns=el("div","","sanycces-detail-columns"), gallery=el("div","","sanycces-detail-photos");
        const pictures=galleryImages(r);
        const focusPhoto=el("div","","sanycces-main-photo");
        const thumbs=el("div","","sanycces-thumbs");
        gallery.append(focusPhoto);
        const thumbButtons=[];
        const defaultPhotoNote="Photos du modèle. La finition affichée n’est pas nécessairement celle de la référence choisie.";
        function selectPhoto(i){
          visual(focusPhoto,pictures[i],r.title+(pictures.length>1?" · vue "+(i+1):""),true);
          thumbButtons.forEach((b,n)=>b.setAttribute("aria-pressed",String(i===n)));
        }
        if(pictures.length>1){
          pictures.forEach((url,i)=>{
            const b=el("button","","sanycces-thumb");b.type="button";b.setAttribute("aria-label","Afficher la vue "+(i+1));
            visual(b,url);b.onclick=()=>{selectPhoto(i);photoNote.textContent=defaultPhotoNote;};thumbs.append(b);thumbButtons.push(b);
          });
          gallery.append(thumbs);
        }
        selectPhoto(0);
        const photoNote=el("small",defaultPhotoNote,"sanycces-photo-note");
        gallery.append(photoNote);
        function showFinishPhoto(finish,ref){
          const exact=exactFinishPhoto(r,finish,ref);
          if(exact){
            visual(focusPhoto,exact,r.title+" · "+finish,true);
            thumbButtons.forEach(b=>b.setAttribute("aria-pressed","false"));
            photoNote.textContent="Photo fabricant · "+finish;
          }else if(finish){
            selectPhoto(0);
            photoNote.textContent="Photo de cette finition non vérifiée · visuel du modèle à titre indicatif.";
          }
        }
        const info=el("div","","sanycces-info");
        info.append(el("p",[r.collection,r.family].filter(Boolean).join(" · "),"sanycces-eyebrow"),el("h3",r.title));
        if(r.dimensions||r.installation)info.append(el("p",[r.dimensions,r.installation].filter(Boolean).join(" · ")));
        if(r.finishes?.length&&!Object.hasOwn(singleCustomTariffs,r.id))info.append(el("p","Finitions au catalogue : "+r.finishes.join(", ")));
        if(r.collection==="Style"&&r.family==="Parois de douche")info.append(el("p","Verre transparent uniquement · hauteur 200 cm. Dimensions de la porte et des panneaux indiquées séparément.","sanycces-photo-note"));
        let custom;
        if(Object.hasOwn(singleCustomTariffs,r.id)){
          const addCustom=typeof onAdd==="function"?async record=>{
            if(!await onAdd(record))throw Error("La paroi n’a pas été ajoutée.");
            d.close();
          }:null;
          if(r.id==="single-combi-door-shower-enclosure"){
            const wrap=el("label","Type de pose"),select=el("select");
            select.setAttribute("aria-label","Type de pose");
            select.add(new Option("Combi MP925",""));select.add(new Option("Combi mural MP926","wall"));
            wrap.append(select);info.append(wrap);
            custom=renderSingleCustom(info,r,addCustom);
            const wall=renderSingleCustom(info,r,addCustom,"single-combi-to-wall");wall.hidden=true;
            select.onchange=()=>{custom.hidden=!!select.value;wall.hidden=!select.value;};
          }else custom=renderSingleCustom(info,r,addCustom);
        }
        if(illustratedOptions[r.id]){
          const host=el("div"), indicator=el("p","Chargement des options illustrées…");host.append(indicator);info.append(host);
          loadIllustratedOptions(r.id).then(table=>{
            if(!host.isConnected)return;
            host.replaceChildren();
            const mounted=window.SanyccesOptions?.mount(host,r,dunaOptionTable(r.id,table),{
              canAdd:typeof onAdd==="function",
              baseFor:(id,ref)=>quoteRecord(models,dunaPedestals[id]&&/^LV/.test(ref)?"duna-basin":id,ref),
              onError:err=>{status.textContent=err.message||"Impossible d’ajouter la configuration.";},
              onAdd:async records=>{
                if(typeof onAdd!=="function")return false;
                const added=await onAdd(records);
                if(added)d.close();
                return added;
              }
            });
            if(!mounted)throw Error("Options non vérifiées.");
          }).catch(()=>{
            if(host.isConnected)host.replaceChildren(el("p","Options illustrées indisponibles. Fermez puis rouvrez le configurateur."));
          });
        } else if(r.variants?.length){
          const standard=renderChoices(info,r,requestQuote,canQuote,showFinishPhoto,models);
          standard.open=true;
          if(custom&&(r.collection==="Slim"||r.id==="single-fixed-panel"))slimPricingTabs(info,custom,standard);
        }
        else if(r.id==="single-side-panel-for-a-shower-door"){
          info.append(el("h4","Le retour se configure avec la porte"),el("p","MP920L avec MP920 ou MP926 · MP905L avec MP925 ou MP905. Porte et retour ont la même hauteur en pleine hauteur. Pour un muret bas, sélectionne le montage prévu dans le configurateur de la porte ; joint non totalement étanche et plan à confirmer."));
          const links=el("div","","sanycces-row");
          for(const [id,label] of [["single-swing-door-shower-enclosure","Configurer avec la porte en niche"],["single-combi-door-shower-enclosure","Configurer avec la Combi ou la Combi murale"],["single-fixed-panel","Configurer avec la paroi fixe"]]){
            const parent=models.find(x=>x.id===id);if(!parent)continue;
            const button=el("button",label);button.type="button";button.onclick=()=>{detail?.remove();detail=null;showProduct(parent,origin);};links.append(button);
          }
          info.append(links);
        }
        else if(!Object.hasOwn(singleCustomTariffs,r.id)){
          const hasPhotos=(r.finishes||[]).some(finish=>exactFinishPhoto(r,finish));
          let palette;
          palette=finishSwatches(r,finish=>{palette.select(finish);showFinishPhoto(finish);},hasPhotos);
          if(palette)info.append(palette.element);
          info.append(el("p","Tarif non vérifié · consultation uniquement"));
        }
        for(const note of r.observations||[])info.append(el("p",(r.id==="duna-basin"||dunaPedestals[r.id])?note.replace("Tarif vasque à rapprocher.","Prix publics HT issus du tarif BASINS 2026."):note));
        const links=el("div","","sanycces-links");addLink(links,r.source,"Fiche fabricant","product");
        addLink(links,r.officialConfigurator,"Configurer en 3D chez Sanycces","product");
        const docs=(r.documents||[]).filter(doc=>safeLink(doc.href,"documents"));
        docs.forEach(doc=>addLink(links,doc.href,doc.label,"documents"));
        if(!docs.length)links.append(el("small","Document technique non vérifié"));
        info.append(links);columns.append(gallery,info);detail.append(back,columns);d.append(detail);d.scrollTop=0;back.focus({preventScroll:true});
      }
      function render(){
        const list=filter(scopedModels(),search.value,familyScope(),collections.value,materials.value,finishes.value);
        grid.replaceChildren();
        count.textContent=list.length+" modèle"+(list.length!==1?"s":"");
        if(!list.length)grid.append(el("p","Aucun modèle ne correspond à ces filtres."));
        list.slice(0,limit).forEach(r=>{
          const tile=el("button","","sanycces-product");tile.type="button";
          const figure=el("span","","sanycces-product-photo");
          visual(figure,r.image);
          const title=el("strong",r.title), type=el("small",r.family);
          const tax=r.variants?.some(v=>v.taxBasis==="HT"&&v.priceSource?.page>0)?"Tarifs HT disponibles":"Consultation uniquement";
          tile.append(figure,title,type);if(r.dimensions)tile.append(el("small",r.dimensions));tile.append(el("small",tax,"sanycces-price-hint"));
          tile.onclick=()=>showProduct(r,tile);grid.append(tile);
        });
        more.hidden=limit>=list.length;
      }
      all.onclick=()=>chooseFamily(-1);reset.onclick=()=>{search.value="";chooseFamily(-1);};
      function refresh(){limit=24;updateFilters();render();}
      collections.onchange=materials.onchange=refresh;finishes.onchange=search.oninput=()=>{limit=24;render();};
      more.onclick=()=>{const former=limit;limit+=24;render();grid.querySelectorAll(".sanycces-product")[former]?.focus();};
      d.addEventListener("cancel",e=>{if(detail){e.preventDefault();removeDetail();}});
      chooseFamily(-1);
      const target=modelId&&models.find(model=>model.id===modelId);
      if(target)showProduct(target);
      close.focus({preventScroll:true});
    } catch { status.textContent="Le catalogue Sanycces n’a pas pu être chargé. Fermez puis rouvrez le configurateur."; }
  }
  const api={open,browseCatalogue,browseRows,indexModels,applyFinishMedia,optionDescription,dunaOptionTable,applyDunaCatalog,filter,safeLink,matchingVariants,quoteRecord,quoteBundle,singleCustomPrice,customAssembly,validBundle,validateSelection:records=>!!loadedModels&&validBundle(loadedModels,records)};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.SanyccesConfigurator=api;
})(typeof window==="undefined"?null:window);

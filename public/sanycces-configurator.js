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
  function exactFinishPhoto(model, finish){
    return safeLink(model.finishMedia?.[finish]?.image,"drawings");
  }
  function finishSwatches(model,onSelect,selectable){
    const labels=[...new Set([...(model.finishes||[]),...(model.variants||[]).map(v=>v.finish)].filter(Boolean))];
    if(!labels.length)return null;
    const block=el("section","","sanycces-swatch-block"), grid=el("div","","sanycces-swatch-grid");
    block.append(el("h4","Finitions"),grid);
    const controls=[];
    for(const label of labels){
      const manufacturer=safeLink(model.finishMedia?.[label]?.swatch,"drawings"),color=finishColors[label.toLocaleLowerCase("fr")];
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
    block.append(el("small",model.finishMedia?"Pastilles fabricant.":"Teintes indicatives ; les pastilles ne sont pas des photos du produit.","sanycces-photo-note"));
    return {element:block,select(label){for(const [name,btn] of controls)btn.setAttribute("aria-pressed",String(name===label));}};
  }
  const verifiedTechnicalCopies=Object.freeze({
    "modern-bathtub":"/sanycces-technical/modern-bathtub.pdf",
    "trento":"/sanycces-technical/trento.pdf",
    "bathtub_rondo":"/sanycces-technical/bathtub_rondo.pdf",
    "rondo-2":"/sanycces-technical/rondo-2.pdf",
    "serena":"/sanycces-technical/serena.pdf",
    "cube":"/sanycces-technical/cube.pdf",
    "duna-bathtub-freestanding-170":"/sanycces-technical/duna-bathtub-freestanding-170.pdf",
    "calma":"/sanycces-technical/calma.pdf",
    "duna-pedestal-a-pared":"/sanycces-technical/duna-pedestal-a-pared.pdf",
    "duna-free-standing-pedestal":"/sanycces-technical/duna-free-standing-pedestal.pdf",
    "arc_bathtub_freestanding":"/sanycces-technical/arc_bathtub_freestanding.pdf",
    "cuadra-joy":"/sanycces-technical/cuadra-joy.pdf",
    "ture":"/sanycces-technical/ture.pdf",
    "vistabella":"/sanycces-technical/vistabella.pdf",
    "mantua":"/sanycces-technical/mantua.pdf",
    "roma":"/sanycces-technical/roma.pdf",
    "vortex-wall-mounted-toilet":"/sanycces-technical/franc-wcm50454.pdf",
    "franc-wall-hung-bidet":"/sanycces-technical/franc-bdm50454.pdf"
  });
  function quoteRecord(models, modelId, ref) {
    const model=models.find(r=>r.id===modelId);
    const matches=model?.variants?.filter(v=>v.ref===ref&&v.taxBasis==="HT"&&v.currency==="EUR"&&v.priceSource?.page>0&&Number.isFinite(v.price)&&v.price>0)||[];
    if(matches.length!==1)return null;
    const v=matches[0];
    const exact=exactFinishPhoto(model,v.finish);
    const image=exact||safeLink(model.image,"drawings");
    const doc=(label)=>model.documents?.find(d=>d.label===label&&safeLink(d.href,"documents"))?.href||"";
    const category={"Baignoires":"Bain","Vasques":"Lavabo","WC et bidets":"WC","Accessoires":"Accessoires"}[model.family]||null;
    if(!category)return null;
    const options=(v.options||[]).filter(x=>x!==v.finish);
    const title=[model.title,...options,v.finish].filter(Boolean).join(" · ");
    const drawing=({oasis:"/sanycces-technical/oasis-plan.pdf","oasis-bathutb-freestanding-d130":"/sanycces-technical/oasis-bathutb-freestanding-d130-plan.pdf"})[modelId]||doc("Plan coté"), technical=Object.hasOwn(verifiedTechnicalCopies,modelId)?verifiedTechnicalCopies[modelId]:doc("Fiche technique");
    return {manufacturer:"Sanycces",reference:v.ref,collection:model.collection,category,productType:model.family,
      designation:title, finish:v.finish,quantity:1,pricingUnit:"piece",price:v.price,totalPrice:v.price,
      pricingStatus:"verified",configuratorType:"sanycces-2026",manufacturerUrl:safeLink(model.source),
      image,images:image?[image]:[],imageSource:exact?"Photo fabricant de la finition choisie":image?"Photo fabricant du modèle · finition illustrative":"",
      imageFinishMatch:exact?"exact":image?"model-only":"missing",sanyccesVariant:{model:model.id,options,priceSource:v.priceSource},
      ...(technical?{technicalSheetUrl:technical,technicalSheetLabel:"Fiche technique fabricant du modèle"}:{}),
      ...(drawing?{drawingUrl:drawing,drawingType:drawing.endsWith(".pdf")?"pdf":/\.png$/i.test(drawing)?"image":"",drawingLabel:"Plan coté fabricant du modèle"}:{})};
  }
  function priceText(x) {
    const print=Number.isFinite(x.price)?x.price.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})+" HT":"Tarif non vérifié";
    return [x.ref,x.finish,print].filter(Boolean).join(" · ");
  }
  function renderChoices(card, product, requestQuote, canQuote, onFinish) {
    const details=el("details"), summary=el("summary",product.choiceAxes?.length?"Configurer ce modèle":"Références et finitions du tarif");
    details.append(summary);
    if(!product.choiceAxes?.length) {
      product.variants.forEach(x=>{
        const row=el("div","","sanycces-row");
        row.append(el("span",priceText(x)));
        if(canQuote(product.id,x.ref)) {
          const btn=el("button","Ajouter au devis");btn.type="button";btn.setAttribute("aria-label","Ajouter "+x.ref+" au devis");
          btn.onclick=()=>requestQuote(product.id,x.ref,btn);row.append(btn);
        }
        details.append(row);
      });
    } else {
      const row=el("div","","sanycces-row"), selections=product.choiceAxes.map(()=>""), output=el("p","Choisissez les options pour voir la référence.");
      output.setAttribute("aria-live","polite");const add=el("button","Ajouter au devis");add.type="button";add.hidden=true;
      details.append(row,output,add);
      const swatches=product.choiceAxes.length===1&&product.choiceAxes[0]==="Finition"
       ?finishSwatches({...product,finishes:[]},label=>{selections[0]=label;update();},true):null;
      if(swatches)row.before(swatches.element);
      const selects=product.choiceAxes.map((axis,i)=>{
        const select=el("select");select.setAttribute("aria-label",axis);row.append(select);
        select.onchange=()=>{selections[i]=select.value;selections.fill("",i+1);update();};
        return select;
      });
      function update(){
        selects.forEach((select,i)=>{
          const available=matchingVariants(product.variants,selections.slice(0,i));
          select.replaceChildren(new Option(product.choiceAxes[i],""));
          [...new Set(available.map(r=>r.options?.[i]).filter(Boolean))].forEach(value=>select.add(new Option(value,value)));
          select.value=selections[i];select.disabled=i>0&&!selections[i-1];
        });
        const rows=matchingVariants(product.variants,selections);
        const chosen=selections.every(Boolean)&&rows.length===1?rows[0]:null;
        output.textContent=chosen?priceText(chosen):"Choisissez les options pour voir la référence.";
        add.hidden=!chosen||!canQuote(product.id,chosen.ref);
        add.onclick=chosen?()=>requestQuote(product.id,chosen.ref,add):null;
        swatches?.select(chosen?.finish);
        onFinish?.(chosen?.finish);
      }
      update();
    }
    card.append(details);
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
  let finishCohorts;
  function loadFinishCohorts(){
    if(!finishCohorts)finishCohorts=fetch("/sanycces-media-cohorts.json").then(r=>r.ok?r.json():[]).then(rows=>Array.isArray(rows)?rows:[]).catch(()=>{finishCohorts=null;return [];});
    return finishCohorts;
  }
  function variantsForPreview(model,records){
    if(model.variants?.length)return [];
    const source=records.find(r=>r.modelId===model.id&&safeLink(r.source));
    return (source?.variants||[]).filter(v=>typeof v.label==="string"&&v.label.trim()&&v.photos&&typeof v.photos==="object");
  }
  function applyFinishMedia(models,records){
    const byId=new Map(records.filter(r=>safeLink(r.source)&&r.photos&&typeof r.photos==="object").map(r=>[r.modelId,r.photos]));
    for(const model of models){
      const record=byId.get(model.id);if(!record)continue;
      const verified=Object.fromEntries((model.finishes||[]).flatMap(label=>{
        const item=record[label],image=safeLink(item?.image,"drawings"),swatch=safeLink(item?.swatch,"drawings");
        return image?[[label,{image,...(swatch?{swatch}:{})}]]:[];
      }));
      model.finishMedia={...model.finishMedia,...verified};
    }
  }
  function load() {
    if (!source) source=fetch("/sanycces-catalogue.json").then(r=>{if(!r.ok)throw Error("catalogue");return r.json();}).catch(error=>{source=null;throw error;});
    return source;
  }
  const illustratedOptions={"franc-wall-hung-bidet":"/sanycces-options/franc-bidet-options.json",oasis:"/sanycces-options/oasis-bath-170-options.json","oasis-free-standing-semi-pedestal":"/sanycces-options/oasis-semitotem-options.json","oasis-free-standing-pedestal-for-basin":"/sanycces-options/oasis-totem-options.json",calma:"/sanycces-options/calma-options.json","duna-bathtub-freestanding-170":"/sanycces-options/duna-bath-options.json","duna-ofuro":"/sanycces-options/duna-ofuro-options.json","tempo-2":"/sanycces-options/tempo-basin-options.json","oasis-bathutb-freestanding-d130":"/sanycces-options/oasis-bath-130-options.json",tempo:"/sanycces-options/tempo-bath-options.json"};
  Object.assign(illustratedOptions,{"modern-bathtub":"/sanycces-options/modern-bath-options.json","bathtub_rondo":"/sanycces-options/rondo-bath-options.json","trento":"/sanycces-options/trento-bath-options.json","cube":"/sanycces-options/cube-bath-options.json","serena":"/sanycces-options/serena-bath-options.json"});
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
  async function open(query="", {roomName="",onAdd}={}) {
    document.getElementById("sanycces-configurator")?.close();
    const d=el("dialog","","sanycces-config");d.id="sanycces-configurator";d.setAttribute("aria-labelledby","sanycces-title");
    const top=el("header","","sanycces-row"), title=el("h2","Sanycces"), close=el("button","Fermer");
    title.id="sanycces-title";close.type="button";close.onclick=()=>d.close();top.append(title,close);
    const status=el("p","Chargement des modèles…");status.setAttribute("aria-live","polite");d.append(top,status);if(roomName)d.append(el("p","Pièce de destination : "+roomName));
    d.addEventListener("close",()=>d.remove(),{once:true});document.body.append(d);d.showModal();
    try {
      const [{models},tapGroups,finishMedia,cohorts]=await Promise.all([load(),loadTapGroups(),loadFinishMedia(),loadFinishCohorts()]); if(!d.isConnected)return;
      applyFinishMedia(models,finishMedia);
      const canQuote=(id,ref)=>typeof onAdd==="function"&&!!quoteRecord(models,id,ref);
      async function requestQuote(id,ref,btn){
        const record=quoteRecord(models,id,ref);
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
        function showFinishPhoto(finish,model=r){
          const exact=exactFinishPhoto(model,finish);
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
        if(r.finishes?.length)info.append(el("p","Finitions au catalogue : "+r.finishes.join(", ")));
        if(illustratedOptions[r.id]){
          const host=el("div"), indicator=el("p","Chargement des options illustrées…");host.append(indicator);info.append(host);
          loadIllustratedOptions(r.id).then(table=>{
            if(!host.isConnected)return;
            host.replaceChildren();
            const mounted=window.SanyccesOptions?.mount(host,r,table,{
              canAdd:typeof onAdd==="function",
              onMainSelected:row=>showFinishPhoto(row.label),
              baseFor:(id,ref)=>quoteRecord(models,id,ref)||(Object.hasOwn(verifiedTechnicalCopies,id)?{technicalSheetUrl:verifiedTechnicalCopies[id],technicalSheetLabel:"Fiche technique fabricant du modèle"}:null),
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
        } else if(r.variants?.length){ renderChoices(info,r,requestQuote,canQuote,showFinishPhoto);info.querySelector("details").open=true; }
        else{
          const modelVariants=variantsForPreview(r,cohorts);
          const paletteHost=el("div","","sanycces-palette-host");
          const showPalette=(model,onChoose)=>{
            paletteHost.replaceChildren();
            const hasPhotos=(model.finishes||[]).some(finish=>exactFinishPhoto(model,finish));
            let palette;palette=finishSwatches(model,finish=>{palette.select(finish);showFinishPhoto(finish,model);onChoose(finish);},hasPhotos);
            if(palette)paletteHost.append(palette.element);
            return palette;
          };
          if(modelVariants.length){
            let retainedFinish="";
            const label=el("label","Variante du produit"),choose=el("select");
            choose.setAttribute("aria-label","Variante du produit");
            modelVariants.forEach((v,i)=>{const o=el("option",v.label);o.value=String(i);choose.append(o);});
            function changeVariant(){
              const v=modelVariants[Number(choose.value)||0];
              const model={...r,title:v.label,finishes:Object.keys(v.photos),finishMedia:v.photos};
              const finish=model.finishes.includes(retainedFinish)?retainedFinish:model.finishes.find(x=>/^CR\s/.test(x))||model.finishes[0];
              const pal=showPalette(model,value=>{retainedFinish=value;});
              if(finish){retainedFinish=finish;pal.select(finish);showFinishPhoto(finish,model);}
            }
            choose.onchange=changeVariant;label.append(choose);info.append(label,paletteHost);changeVariant();
          }else{showPalette(r,()=>{});info.append(paletteHost);}
          info.append(el("p","Tarif non vérifié · consultation uniquement"));
        }
        for(const note of r.observations||[])info.append(el("p",note));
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
          const tile=el("button","","sanycces-product");tile.type="button";tile.dataset.modelId=r.id;
          const figure=el("span","","sanycces-product-photo");
          visual(figure,r.image);
          const title=el("strong",r.title), type=el("small",r.family);
          const tax=(illustratedOptions[r.id]||r.variants?.some(v=>v.taxBasis==="HT"&&v.priceSource?.page>0))?"Tarifs HT disponibles":"Consultation uniquement";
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
      chooseFamily(-1);close.focus({preventScroll:true});
    } catch { status.textContent="Le catalogue Sanycces n’a pas pu être chargé. Fermez puis rouvrez le configurateur."; }
  }
  const api={open,filter,safeLink,matchingVariants,quoteRecord};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.SanyccesConfigurator=api;
})(typeof window==="undefined"?null:window);

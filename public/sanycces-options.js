(function(root){
"use strict";
const rules={bidet:"Bidet",vasque:"Vasque",semiPiédestal:"Semi-piédestal",piedestal:"Piédestal",baignoire:"Baignoire",support:"Support",accessoire:"Accessoire"};
const config=table=>table?.primaryGroup==="bidet"?{primary:"bidet",support:"support",category:"WC"}:table?.primaryGroup==="baignoire"?{primary:"baignoire",support:"support",category:"Bain"}:{primary:"vasque",support:table?.supportGroup==="piedestal"?"piedestal":"semiPiédestal",category:"Lavabo"};
const formatHT=n=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})+" HT";
function thumbnail(x){
  const value=typeof x==="string"?x:"";
  return /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(value)&&value.length<=16000?value:"";
}
function color(raw){
 const value=String(raw||"").toUpperCase().trim().replace(/\s+/g," ");
 return /^(?:RAL (?:[0-9]{4}|(?:DESIGN )?[0-9]{3} [0-9]{2} [0-9]{2})|NCS (?:S )?[0-9]{4}-(?:N|[YRGB](?:[0-9]{2}[YRGB])?))$/.test(value)?value:"";
}
function validateTable(model,table){
 if(!model||table?.modelId!==model.id||!Array.isArray(table.rows)||!/^(?:BASINS|BATHTUBS|SANITARY WARE )_E_2026\.pdf$/.test(table.source?.document||"")||!Number.isInteger(table.source?.page)||table.source.page<1)return false;
 const spec=config(table), seen=new Set(), pedestal=new Set(table.rows.filter(r=>r.group===spec.support).map(r=>r.reference)), primary=new Set(table.rows.filter(r=>r.group===spec.primary).map(r=>r.reference));
 return table.rows.some(r=>r.group===spec.primary)&&table.rows.every(r=>{
  if(![spec.primary,spec.support,"accessoire"].includes(r.group)||!/^[-A-Z0-9]{3,30}$/.test(r.reference)||seen.has(r.reference)||!Number.isFinite(r.priceHT)||r.priceHT<=0||!thumbnail(r.thumbnail)||typeof r.label!=="string"||!r.label.trim())return false;
  if(r.pricePage!==undefined&&(!Number.isInteger(r.pricePage)||r.pricePage<1))return false;
  if(r.requiresPrimaryAnyOf&&!(r.group==="accessoire"&&Array.isArray(r.requiresPrimaryAnyOf)&&r.requiresPrimaryAnyOf.length&&r.requiresPrimaryAnyOf.every(x=>primary.has(x))))return false;
  seen.add(r.reference);
  return (!r.requiredInput||r.requiredInput==="RAL / NCS")&&(!r.requiredSecondaryColor||r.group===spec.primary&&r.requiredInput==="RAL / NCS"&&(r.includesPlinth===true||table.modelId==="tempo"&&r.reference==="BN152170075CMB"))&&(!r.requiresPedestalAnyOf||(r.group==="accessoire"&&Array.isArray(r.requiresPedestalAnyOf)&&r.requiresPedestalAnyOf.length>0&&r.requiresPedestalAnyOf.every(x=>pedestal.has(x))));
 });
}
function composition(model,table,{basin="",pedestal="",accessories=[],colors={},secondaryColors={}}={},baseFor=()=>null){
 if(!validateTable(model,table))throw Error("Options Sanycces non vérifiées.");
 if(!Array.isArray(accessories)||new Set(accessories).size!==accessories.length)throw Error("Un accessoire a été sélectionné deux fois.");
 const get=(ref,group)=>table.rows.find(x=>x.reference===ref&&x.group===group);
 const spec=config(table), main=get(basin,spec.primary);
 if(!main)throw Error("Choisissez le modèle et sa finition.");
 const foot=pedestal?get(pedestal,spec.support):null;
 if(pedestal&&!foot)throw Error("Support incompatible.");
 if(main.includesPlinth&&foot)throw Error("La finition bicolore inclut déjà un socle.");
 if(table.supportRequired&&!foot)throw Error(table.supportLabel==="Corde et fixation"?"Choisissez la corde et sa fixation obligatoires.":"Choisissez le socle ou les pieds obligatoires.");
 const parts=[main,...(foot?[foot]:[]),...accessories.map(x=>{
  const r=get(x,"accessoire");
  if(!r||(r.requiresPedestalAnyOf&&!r.requiresPedestalAnyOf.includes(pedestal)))throw Error("Un accessoire n’est pas compatible avec le semi-piédestal choisi.");
  if(r.requiresPrimaryAnyOf&&!r.requiresPrimaryAnyOf.includes(basin))throw Error("Un accessoire n’est pas compatible avec la dimension choisie.");
  return r;
 })];
 if(accessories.includes("ACCLV018")&&accessories.includes("ACCLV003"))throw Error("Choisissez un seul siphon.");
 const slots=new Set();for(const r of parts){if(!r.exclusiveGroup)continue;if(slots.has(r.exclusiveGroup))throw Error("Choisissez une seule option pour "+r.exclusiveGroup+".");slots.add(r.exclusiveGroup);}
 return parts.map((r,i)=>{
  const custom=r.requiredInput?color(colors?.[r.reference]):"";
  if(r.requiredInput&&!custom)throw Error("Précisez le RAL ou NCS pour "+r.label+" ("+r.reference+").");
  const secondary=r.requiredSecondaryColor?color(secondaryColors?.[r.reference]):"";
  const tempoBicolour=table.modelId==="tempo"&&r.reference==="BN152170075CMB";
  if(r.requiredSecondaryColor&&!secondary)throw Error(tempoBicolour?"Précisez le RAL ou NCS du dessus et de l’intérieur.":"Précisez le RAL ou NCS du socle inclus.");
  const colorLabel=secondary?(tempoBicolour?"Fond "+custom+" · dessus et intérieur "+secondary:"Baignoire "+custom+" · socle "+secondary):custom;
  const existing=i===0?(baseFor(model.id,r.reference)||{}):{};
  const official=model.documents?.find(x=>x.label==="Fiche technique"&&/^https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+\/view$/.test(x.href))?.href;
  const mainDocs=i===0&&!existing.technicalSheetUrl&&official?{technicalSheetUrl:official,technicalSheetLabel:"Fiche technique fabricant du modèle"}:{};
  const source={pdf:table.source.document,page:r.pricePage||table.source.page,printedPages:r.pricePage?[2*r.pricePage-2,2*r.pricePage-1]:table.source.printedPages};
  const image=thumbnail(r.thumbnail);
  const optionDocs=i>0&&model.id==="cube"&&r.reference==="FAL121190120"?{technicalSheetUrl:"/sanycces-technical/cube-tablier-fal121190120.pdf",technicalSheetLabel:"Tableau fabricant des tabliers acryliques Cube (extrait)"}:{};
  return {...existing,...mainDocs,...optionDocs,manufacturer:"Sanycces",reference:r.reference,collection:model.collection,category:i===0?spec.category:"Accessoires",productType:rules[r.group],
   ...(i===0&&/^https:\/\/sanycces\.es\/(?:en\/product|producto|fr\/producto)\/[a-zA-Z0-9_-]+\/$/.test(model.source||"")?{manufacturerUrl:model.source}:{}),
   designation:[model.title,i===0?"":rules[r.group],r.label,colorLabel].filter(Boolean).join(" · "),
   finish:[r.label,colorLabel].filter(Boolean).join(" · "),quantity:1,pricingUnit:"piece",price:r.priceHT,totalPrice:r.priceHT,pricingStatus:"verified",
   configuratorType:"sanycces-2026",image,images:[image],imageFinishMatch:custom||r.thumbnailSource||r.thumbnailNote?"model-only":"exact",
   imageSource:r.thumbnailNote||(r.thumbnailSource?(custom?"Miniature fabricant · couleur personnalisée non simulée":"Miniature fabricant · support/finition selon le libellé"):(custom?"Miniature du tarif fabricant · couleur personnalisée non simulée":"Miniature du tarif fabricant")),
   sanyccesVariant:{model:model.id,group:r.group,options:[r.label,...(colorLabel?[colorLabel]:[])],priceSource:source},
   sanyccesComposition:{model:model.id,role:i===0?"main":"option",thumbnail:image,thumbnailSource:r.thumbnailSource||source,...(r.secondaryThumbnailSource?{secondaryThumbnailSource:r.secondaryThumbnailSource}:{})}
  };
 });
}
function make(tag, label, cls){const e=document.createElement(tag);if(label)e.textContent=label;if(cls)e.className=cls;return e;}
function mount(host,model,table,{canAdd,onAdd,baseFor,onError,onMainSelected}){
 if(!validateTable(model,table))return false;
 const box=make("section","","sanycces-option-box");
 const group=(title)=>{const g=make("fieldset","","sanycces-option-group");g.append(make("legend",title));box.append(g);return g;};
 const pick={basin:"",pedestal:"",accessories:[],colors:{},secondaryColors:{}};
 const controlRows=[];
 box.append(make("h4","Configurer avec les options illustrées"),make("p","Chaque option sélectionnée reste une ligne tarifée distincte au devis."));
 if(table.supportRequired)box.append(make("p",table.supportLabel==="Corde et fixation"?"Le fabricant exige une corde ; choisissez la couleur, puis la finition de sa fixation.":"Le fabricant exige un socle ou des pieds pour cette baignoire ; le support doit être sélectionné."));
 const spec=config(table);
 const supportLabel=["Pieds","Socle","Corde et fixation"].includes(table.supportLabel)?table.supportLabel:rules[spec.support];
 const groups=[[spec.primary,"basin",rules[spec.primary]+" et finition"],[spec.support,"pedestal",supportLabel+(table.supportRequired?(supportLabel==="Corde et fixation"?" (obligatoires)":" (socle ou pieds obligatoires)"):" (facultatif)")],["accessoire","accessories","Accessoires (facultatifs)"]]
  .filter(([kind])=>table.rows.some(row=>row.group===kind));
 let supportFamily="",primaryFamily="";
 for(const [index,[kind,key,title]] of groups.entries()){
  const grid=make("div","","sanycces-option-grid"), fieldset=group((index+1)+". "+title);
  if(supportLabel==="Corde et fixation"&&key==="pedestal"){
   const label=make("label","Couleur de la corde ");
   const choice=make("select");choice.setAttribute("aria-label","Couleur de la corde");
   choice.add(new Option("Sélectionnez la couleur de la corde",""));
   const tones=[...new Set(table.rows.filter(x=>x.group===spec.support&&x.supportFamily).map(x=>x.supportFamily))];
   tones.forEach(tone=>choice.add(new Option(tone,tone)));
   choice.onchange=()=>{supportFamily=choice.value;pick.pedestal="";refresh();};
   label.append(choice);fieldset.append(label);
  }
  const sizes=[...new Set(table.rows.filter(x=>x.group===spec.primary&&x.primaryFamily).map(x=>x.primaryFamily))];
  if(key==="basin"&&sizes.length>1){
   const label=make("label","Dimensions ");
   const choice=make("select");choice.setAttribute("aria-label","Dimensions de la baignoire");
   choice.add(new Option("Choisir les dimensions",""));
   sizes.forEach(size=>choice.add(new Option(size,size)));
   choice.onchange=()=>{primaryFamily=choice.value;pick.basin="";refresh();};
   label.append(choice);fieldset.append(label);
  }else if(key==="basin"&&sizes.length===1)primaryFamily=sizes[0];
  fieldset.append(grid);
  if(key==="pedestal"&&!table.supportRequired){
   const label=make("label","","sanycces-option-tile");
   const none=make("input");none.type="radio";none.name="sanycces-option-pedestal";none.checked=true;
   none.onchange=()=>{pick.pedestal="";refresh();};
   label.append(none,make("span","Sans "+supportLabel.toLowerCase()));grid.append(label);
  }
  for(const row of table.rows.filter(r=>r.group===kind)){
   const tile=make("label","","sanycces-option-tile"), select=make("input");
   select.type=kind==="accessoire"?"checkbox":"radio";select.name="sanycces-option-"+key;select.value=row.reference;
   select.setAttribute("aria-label",row.label+" "+row.reference);
   const img=make("img");img.src=thumbnail(row.thumbnail);img.alt="";img.width=85;img.height=68;img.loading="lazy";
   select.onchange=()=>{
    if(kind==="accessoire")pick.accessories=select.checked?[...pick.accessories,row.reference]:pick.accessories.filter(x=>x!==row.reference);
    else {pick[key]=row.reference;if(key==="basin")onMainSelected?.(row);}
    refresh();
   };
   tile.append(select,img,make("strong",row.label),make("small",row.reference),make("small",formatHT(row.priceHT)));
   if(row.thumbnailNote)tile.append(make("small",row.thumbnailNote));
   const hint=make("small","","sanycces-option-hint");
   hint.hidden=true;
   tile.append(hint);
   if(row.requiresPedestalAnyOf)select.setAttribute("aria-describedby","sanycces-option-hint-"+row.reference);
   hint.id="sanycces-option-hint-"+row.reference;
   grid.append(tile);
   let action=null;
   if(model.id==="calma"&&row.reference==="BNACC154"&&row.requiresPedestalAnyOf?.join()=== "PIBN154170080BM"){
    const feet=table.rows.find(x=>x.reference==="PIBN154170080BM");
    if(feet){
     action=make("button","Choisir les pieds noirs · "+formatHT(feet.priceHT),"sanycces-option-compat-action");
     action.type="button";action.hidden=true;
     action.onclick=()=>{
      const support=controlRows.find(([x])=>x.reference===feet.reference)?.[1];
      if(!support)return;
      support.checked=true;pick.pedestal=feet.reference;
      refresh();select.focus({preventScroll:true});
     };
     grid.after(action);
    }
   }
   controlRows.push([row,select,tile,hint,action]);
  }
 }
 const colorsBox=make("div","","sanycces-custom-colors");
 const fields=new Map();
 for(const r of table.rows.filter(x=>x.requiredInput)){
  const tempoBicolour=table.modelId==="tempo"&&r.reference==="BN152170075CMB";
  const label=make("label",(tempoBicolour?"RAL / NCS du fond":"RAL / NCS")+" · "+r.label+" ("+r.reference+")");
  const input=make("input");input.type="text";input.maxLength=35;input.placeholder="Ex. RAL 9016 ou NCS S 0500-N";
  input.oninput=()=>{pick.colors[r.reference]=input.value;refresh();};
  label.append(input);
  const fieldsGroup=make("div");fieldsGroup.append(label);
  if(r.requiredSecondaryColor){
   const label2=make("label",(tempoBicolour?"RAL / NCS du dessus et de l’intérieur":"RAL / NCS du socle inclus")+" · "+r.label);
   const input2=make("input");input2.type="text";input2.maxLength=35;input2.placeholder=input.placeholder;
   input2.oninput=()=>{pick.secondaryColors[r.reference]=input2.value;refresh();};
   label2.append(input2);fieldsGroup.append(label2);
  }
  colorsBox.append(fieldsGroup);fields.set(r.reference,fieldsGroup);
 }
 box.append(colorsBox);
 const footer=make("div","","sanycces-option-footer");
 const total=make("p","","sanycces-option-total"), add=make("button","Ajouter la configuration au devis","sanycces-option-cta");
 total.id="sanycces-option-total";add.setAttribute("aria-describedby",total.id);
 add.type="button";add.hidden=!canAdd;total.setAttribute("aria-live","polite");
 footer.append(total,add);box.append(footer);
 let ready=[],busy=false;
 function refresh(){
  for(const [r,select,tile,hint,action] of controlRows){
   const supportOk=!r.requiresPedestalAnyOf||r.requiresPedestalAnyOf.includes(pick.pedestal);
   const builtIn=r.group===spec.support&&table.rows.some(main=>main.reference===pick.basin&&main.includesPlinth);
   if(builtIn&&pick.pedestal===r.reference)pick.pedestal="";
   const familyOk=!r.supportFamily||r.supportFamily===supportFamily;
   if(r.supportFamily){tile.hidden=!familyOk;tile.style.display=familyOk?"":"none";}
   const primaryOk=!r.requiresPrimaryAnyOf||r.requiresPrimaryAnyOf.includes(pick.basin);
   const sizeOk=!r.primaryFamily||r.primaryFamily===primaryFamily;
   if(r.primaryFamily){tile.hidden=!sizeOk;tile.style.display=sizeOk?"":"none";}
   const compatible=supportOk&&!builtIn&&familyOk&&primaryOk&&sizeOk&&
    !(r.exclusiveGroup&&table.rows.some(other=>other.reference!==r.reference&&other.exclusiveGroup===r.exclusiveGroup&&pick.accessories.includes(other.reference)))&&
    !(r.reference==="ACCLV018"&&pick.accessories.includes("ACCLV003"))&&!(r.reference==="ACCLV003"&&pick.accessories.includes("ACCLV018"));
   if(!compatible){select.checked=false;pick.accessories=pick.accessories.filter(x=>x!==r.reference);}
   select.disabled=!compatible;tile.dataset.disabled=String(!compatible);tile.dataset.chosen=String(select.checked);
   if(!primaryOk)hint.textContent="Réservé aux dimensions compatibles du modèle.";
   else if(builtIn)hint.textContent="Socle déjà inclus dans la finition bicolore.";
   else if(!supportOk){
    const labels=r.requiresPedestalAnyOf.map(ref=>table.rows.find(x=>x.reference===ref)?.label||ref);
    hint.textContent=model.id==="calma"&&r.reference==="BNACC154"?"Disponible uniquement avec les pieds en métal noir mat.":"Compatible seulement avec : "+labels.join(" ou ")+".";
   }else if(!compatible)hint.textContent="Désélectionnez l’autre option de la même famille.";
   else hint.textContent="";
   hint.hidden=!hint.textContent;
   if(action)action.hidden=supportOk;
  }
  for(const [ref,label] of fields)label.hidden=![pick.basin,pick.pedestal,...pick.accessories].includes(ref);
  try{
   ready=composition(model,table,pick,baseFor);
   const value=ready.reduce((sum,r)=>sum+Math.round(r.price*100),0)/100;
   total.textContent="Total de la configuration : "+formatHT(value)+" · "+ready.length+" article"+(ready.length>1?"s":"");
  }catch(error){ready=[];total.textContent=error.message;}
  add.disabled=busy||!ready.length;
 }
 add.onclick=async()=>{
  if(busy||!ready.length)return;
  busy=true;add.disabled=true;
  try{if(!await onAdd(ready))throw Error("La configuration n’a pas été ajoutée.");}
  catch(error){onError(error);busy=false;refresh();}
 };
 host.append(box);refresh();return true;
}
const api={composition,mount,thumbnail,validateTable,color};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(root)root.SanyccesOptions=api;
})(typeof window==="undefined"?null:window);

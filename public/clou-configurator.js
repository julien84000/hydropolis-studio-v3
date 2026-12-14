(function (root) {
"use strict";
const groups=[{"label":"Nouveaux produits","photo":"https://clou.nl/wp-content/uploads/2023/06/Vale-38cm-Aluite-on-stone-shelf-01A-e1686569519475-1920x1920.jpg"},{"label":"Lavabos","photo":"https://clou.nl/wp-content/uploads/2020/08/FIrst-washbasin-01A-1.jpeg"},{"label":"Lave-mains","photo":"https://clou.nl/wp-content/uploads/2024/03/Vale-28cm-Black-B-crop-voor-Beleef-mobiel-1920x1920.jpg"},{"label":"Toilettes et bidets","photo":"https://clou.nl/wp-content/uploads/2026/06/Beleef-InBe-1-A-mobile-1920x3905.jpg"},{"label":"Baignoires","photo":"https://clou.nl/wp-content/uploads/2020/12/Hammock-bathtub-dark-floor-with-Red-Dot-Award-logo-1-e1614182229942-3840x3091.jpg"},{"label":"Robinets, bondes et siphons","photo":"https://clou.nl/wp-content/uploads/2024/05/PitP-Kaldur-bathtub-mixer-Concept-p.6-for-website-profile-with-logo-1-with-hand-showers-crop-for-mobile-1920x1920.jpg"},{"label":"Meubles","photo":"https://clou.nl/wp-content/uploads/2022/12/PitP-Bathroom-Furniture-Concept-p.6-breder-concept-tekeningen-3840x1990.jpg"},{"label":"Miroirs","photo":"https://clou.nl/wp-content/uploads/2021/08/Vale-22cm-round-with-CL_08.11.028.04-1920x1920.jpg"},{"label":"Accessoires","photo":"https://clou.nl/wp-content/uploads/2024/09/Kaldur-accessories_beige-walls-A1-PVD-bronze-1920x2009.jpg"},{"label":"Pièces détachées","photo":""}];
const normalized=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
function filter(rows,group,series,q,finish){
  const words=normalized(q).split(/\s+/).filter(Boolean);
  return rows.filter(p=>(group===groups[0].label?p.clouNew:!group||p.category===group)&&(!series||p.collection===series)&&(!finish||p.finish===finish)&&words.every(w=>normalized([p.reference,p.designation,p.collection,p.finish].join(" ")).includes(w)));
}
const photoUrl=ref=>typeof ref==="string"&&/^(?:CL|IB|HI)\/[A-Z0-9][A-Z0-9.-]{2,36}$/i.test(ref)?"/api/clou/photo?ref="+encodeURIComponent(ref):"";
function open(rows,add,verify,roomTitle="") {
 const dialog=document.createElement("dialog");dialog.className="clou-dialog";
 const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
 const h=el("header");const title=el("h2","Clou · Configurateur");const close=el("button","Fermer","btn ghost");close.type="button";close.onclick=()=>dialog.close();h.append(title,close);dialog.append(h);
 const area=el("section");if(roomTitle)dialog.append(el("p","Ajouter dans : "+roomTitle,"clou-target"));dialog.append(area);let group="",series="",finish="",q="",page=1;
 const visible=el("div");visible.className="clou-cards";const tools=el("div");tools.className="clou-filters";const counts=el("p");counts.setAttribute("role","status");
 const showGroups=()=>{group="";area.replaceChildren();const info=el("p","Choisir une famille. Les photos d’accueil illustrent les familles, pas une finition.");area.append(info);const grid=el("div","","clou-cards");area.append(grid);for(const g of groups){const btn=el("button","","clou-tile");btn.type="button";if(g.photo){const im=el("img");im.src=g.photo;im.alt="";im.loading="lazy";btn.append(im);}btn.append(el("strong",g.label));btn.onclick=()=>{group=g.label;series=finish=q="";page=1;showFamily();};grid.append(btn);}};
 const select=(label,items,current,cb)=>{const wrap=el("label",label);const field=el("select");for(const v of ["",...items]){const opt=el("option",v||"Tous");opt.value=v;field.append(opt);}field.value=current;field.onchange=()=>cb(field.value);wrap.append(field);return wrap;};
 const showFamily=()=>{const back=el("button","Toutes les familles","btn ghost");back.type="button";back.onclick=showGroups;area.replaceChildren(back,el("h3",group),tools,counts,visible);const base=filter(rows,group,"","","");const search=el("input");search.type="search";search.value=q;search.placeholder="Référence, désignation, matière…";search.setAttribute("aria-label","Rechercher une référence Clou");search.oninput=()=>{q=search.value;page=1;showRows();};const vals=(rs,key)=>[...new Set(rs.map(x=>x[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr"));
 tools.replaceChildren(search,select("Collection",vals(base,"collection"),series,v=>{series=v;finish="";page=1;showFamily();}),select("Finition / matière citée",vals(filter(base,group,series,"",""),"finish"),finish,v=>{finish=v;page=1;showRows();}));showRows();};
 const link=(title,url)=>{const n=el("a",title);n.href=url;n.target="_blank";n.rel="noopener noreferrer";return n;};
 const showRows=()=>{const matching=filter(rows,group,series,q,finish);counts.textContent=matching.length+" références";visible.replaceChildren();for(const p of matching.slice(0,page*36)){const article=el("article","","clou-tile");if(p.image){const img=el("img");img.src=photoUrl(p.reference)||p.image;img.alt=p.reference;img.loading="lazy";
 img.onerror=()=>{if(img.getAttribute("src")!==p.image){img.src=p.image;return;}img.replaceWith(el("small","Visuel fabricant indisponible"));};article.append(img);}else article.append(el("small","Visuel non vérifié"));article.append(el("small",p.collection+" · "+p.reference),el("strong",p.designation));const d=p.clouDimensions||{};const dd=[["L",d.length],["l",d.width],["P",d.depth],["H",d.height],["Ø",d.diameter]].filter(([,v])=>v).map(([k,v])=>k+" "+v).join(" · ");if(dd)article.append(el("small",dd+" "+d.unit));
 if(p.clouStatus)article.append(el("small","Statut du tarif : "+p.clouStatus+" · disponibilité à confirmer"));
 if(p.clouCheck)article.append(el("small",p.clouCheck,"text-warning"));
 if(p.technicalSheetUrl)article.append(link("Dessin technique",p.technicalSheetUrl));if(p.installationGuideUrl)article.append(link("Notice de montage",p.installationGuideUrl));if(p.manufacturerUrl)article.append(link("Page Clou",p.manufacturerUrl));
 if(verify&&(!p.image||!p.technicalSheetUrl)){const b=el("button","Vérifier sur Clou","btn ghost");b.type="button";b.onclick=async()=>{b.disabled=true;b.textContent="Vérification…";
  try{const x=await verify(p.reference);if(x.reference!==p.reference)throw Error();
   let updated=false;
   for(const k of ["manufacturerUrl","image","technicalSheetUrl","installationGuideUrl"]){if(!p[k]&&x[k]&&/^https:\/\/clou\.nl\//.test(x[k])){p[k]=x[k];updated=true;}}
   if(x.image&&p.image===x.image){p.imageSource="Photo fabricant, code exact vérifié";p.imageFinishMatch="exact";}
   if(x.technicalSheetUrl&&p.technicalSheetUrl===x.technicalSheetUrl){p.technicalSheetLabel="Dessin technique fabricant";p.technicalSheetType=x.technicalSheetUrl.endsWith(".pdf")?"pdf":"image";}
   if(updated){showRows();return;}b.textContent="Aucun nouveau média confirmé";
  }catch{b.textContent="Vérification indisponible";}finally{b.disabled=false;}};article.append(b);}
 article.append(el("span",new Intl.NumberFormat("fr-FR",{style:"currency",currency:"EUR"}).format(p.price)+" HT"));const btn=el("button","Ajouter au projet","btn");btn.type="button";const status=el("small","","text-warning");status.setAttribute("role","alert");status.hidden=true;
 btn.onclick=async()=>{if(btn.disabled)return;btn.disabled=true;status.hidden=true;
  try{if(!await add(p))throw Error("L’article Clou n’a pas été ajouté.");dialog.close();}
  catch(e){status.textContent=e?.message||"Impossible d’ajouter cet article Clou.";status.hidden=false;}
  finally{if(dialog.open)btn.disabled=false;}
 };article.append(btn,status);visible.append(article);}
 if(matching.length>page*36){const b=el("button","Afficher plus","btn ghost");b.type="button";b.onclick=()=>{page++;showRows();};visible.append(b);}};
 dialog.addEventListener("close",()=>dialog.remove(),{once:true});document.body.append(dialog);showGroups();dialog.showModal();
}
const api={groups,filter,open,photoUrl};if(typeof module==="object"&&module.exports)module.exports=api;else root.HydroClouConfigurator=api;
})(typeof window==="undefined"?globalThis:window);

(function (root) {
  "use strict";
  const allowed = { drawings: ["sanycces.es"], documents: ["sanycces.es","links.sanycces.es","drive.google.com"], product: ["sanycces.es"] };
  function safeLink(raw, kind = "product") {
    try { const u = new URL(raw); return u.protocol === "https:" && !u.username && !u.password && !u.port && allowed[kind]?.includes(u.hostname) ? u.href : ""; }
    catch { return ""; }
  }
  const normalized = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  function filter(rows, query = "", family = "", collection = "", material = "", finish = "") {
    const words = normalized(query).split(/\s+/).filter(Boolean);
    return rows.filter(r => (!family || r.family === family) && (!collection || r.collection === collection) && (!material || r.materials?.includes(material)) && (!finish || r.finishes?.includes(finish)) &&
      words.every(w => normalized([r.title,r.family,r.collection,r.dimensions,...(r.materials||[]),...(r.finishes||[]),...(r.variants || []).map(x=>x.ref+" "+x.finish)].join(" ")).includes(w)));
  }
  function el(tag, label, cls) { const e=document.createElement(tag); if (label) e.textContent=label; if (cls) e.className=cls; return e; }
  function addLink(parent, url, label, kind) { const href=safeLink(url,kind); if (!href) return; const a=el("a",label); a.href=href; a.target="_blank"; a.rel="noopener noreferrer"; parent.append(a); }
  let source;
  function load() {
    if (!source) source=fetch("/sanycces-catalogue.json").then(r=>{if(!r.ok)throw Error("catalogue");return r.json();}).catch(error=>{source=null;throw error;});
    return source;
  }
  async function open(query="") {
    document.getElementById("sanycces-configurator")?.close();
    const d=el("dialog","","sanycces-config");d.id="sanycces-configurator";d.setAttribute("aria-labelledby","sanycces-title");
    const top=el("header","","sanycces-row"), title=el("h2","Sanycces"), close=el("button","Fermer");
    title.id="sanycces-title";close.type="button";close.onclick=()=>d.close();top.append(title,close);
    const status=el("p","Chargement des modèles…");status.setAttribute("aria-live","polite");d.append(top,status);
    d.addEventListener("close",()=>d.remove(),{once:true});document.body.append(d);d.showModal();
    try {
      const {models}=await load(); if(!d.isConnected)return;
      const controls=el("div","","sanycces-row"), search=el("input"), families=el("select"), collections=el("select"), materials=el("select"), finishes=el("select");
      search.value=String(query).replace(/^sanycces\s*/i,"");search.type="search";search.placeholder="Modèle, référence ou finition";
      search.setAttribute("aria-label","Rechercher un modèle Sanycces");families.setAttribute("aria-label","Famille");collections.setAttribute("aria-label","Collection");
      materials.setAttribute("aria-label","Matière");finishes.setAttribute("aria-label","Finition");
      controls.append(search,families,collections,materials,finishes);const grid=el("div","","sanycces-grid");d.append(controls,grid);
      function options(select, label, rows, key) {
        const previous=select.value;select.replaceChildren(new Option(label,""));
        [...new Set(rows.flatMap(r=>r[key]||[]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"fr")).forEach(x=>select.add(new Option(x,x)));
        if ([...select.options].some(o=>o.value===previous))select.value=previous;
      }
      options(families,"Toutes les familles",models,"family");
      function updateFilters() {
        const scope=filter(models,"",families.value);
        options(collections,"Toutes les collections",scope,"collection");
        const selected=filter(scope,"","",collections.value);
        options(materials,"Toutes les matières",selected,"materials");
        options(finishes,"Toutes les finitions",filter(selected,"","","",materials.value),"finishes");
      }
      function render() {
        const list=filter(models,search.value,families.value,collections.value,materials.value,finishes.value);grid.replaceChildren();
        status.textContent=list.length+" modèle"+(list.length!==1?"s":"");
        for (const r of list) {
          const card=el("article","","sanycces-card");
          const href=safeLink(r.image,"drawings");
          if (href) { const img=el("img"); img.src=href;img.loading="lazy";img.alt="";img.width=280;img.height=180;img.addEventListener("error",()=>{img.replaceWith(el("p","Visuel à confirmer"));},{once:true});card.append(img); }
          else card.append(el("p","Visuel à confirmer"));
          card.append(el("h3",r.title),el("small",r.family));
          if(r.dimensions)card.append(el("p",r.dimensions));
          if(r.finishes?.length)card.append(el("small","Finitions au catalogue : "+r.finishes.join(", ")+" (photo du modèle)"));
          if(r.variants?.length) {
            const details=el("details"), summary=el("summary","Références et finitions du tarif");details.append(summary);
            for(const x of r.variants) details.append(el("p",[x.ref,x.finish,Number.isFinite(x.price)?x.price.toLocaleString("fr-FR",{style:"currency",currency:"EUR"})+" · tarif imprimé (HT/TTC à confirmer)":"Tarif non vérifié"].filter(Boolean).join(" · ")));
            card.append(details);
          }
          const links=el("div","","sanycces-links");addLink(links,r.source,"Fiche fabricant","product");
          const activeDocs=(r.documents||[]).filter(doc=>safeLink(doc.href,"documents"));
          activeDocs.forEach(doc=>addLink(links,doc.href,doc.label,"documents"));
          if(!activeDocs.length)links.append(el("small","Document technique non vérifié"));
          card.append(links);grid.append(card);
        }
      }
      families.onchange=collections.onchange=materials.onchange=()=>{updateFilters();render();};finishes.onchange=search.oninput=render;updateFilters();render();search.focus();
    } catch { status.textContent="Le catalogue Sanycces n’a pas pu être chargé. Fermez puis rouvrez le configurateur."; }
  }
  const api={open,filter,safeLink};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.SanyccesConfigurator=api;
})(typeof window==="undefined"?null:window);

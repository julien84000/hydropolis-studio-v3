/* Alpi guided configurator — price rows stay local; media and compatibility are optional enrichments. */
(() => {
  'use strict';

  const norm = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => `${Number(value || 0).toLocaleString('fr-FR', {minimumFractionDigits:2, maximumFractionDigits:2})} €`;
  const sourceHost = 'alpirubinetterie.com';
  const trustedUrl = value => {
    try {
      const url = new URL(String(value || ''));
      return url.protocol === 'https:' && (url.hostname === sourceHost || url.hostname.endsWith(`.${sourceHost}`)) ? url.href : '';
    } catch { return ''; }
  };

  const FINISHES = Object.freeze({
    CR:['Chromé','#b9bec5'], BI:['Blanc mat','#f6f4ee'], NE:['Noir mat','#272727'],
    NK:['Nickel brossé','#ac9b88'], BR:['Vieux bronze','#685045'],
    PGS:['Gun métal brossé PVD','#64646a'], POI:['Or anglais PVD','#c0a466'],
    POR:['Doré PVD','#cfac54'], ACS:['Acier inoxydable brossé','#afb0af'], EBA:['Ébène','#493c34'], SAB:['Sable','#c9b392'], TRA:['Terre','#98624c'], POS:['Or brossé PVD','#bba067'], PRS:['Perlé PVD','#bbb2aa']
  });
  const HANDLE_LABELS = Object.freeze({MPR:'Verre pur',MPL:'Verre pulegoso',MAM:'Verre ambré',MBO:'Marbre blanc de Carrare',MNO:'Marbre noir Marquinia',MTL:'Laiton ciselé'});
  const COLLECTIONS = Object.freeze({
    VERO:['Vero','vero'], PORTOFINO:['Portofino','portofino'], LEGRAND:['Le Grand','legrand'],
    ALLEN:['Allen','allen'], NU:['Nu','nu'], NU24:['Nu 24','nu'], LONDON:['London','london'], GUM:['Gum','gum'],
    GINGER:['Ginger','ginger'], BLUE:['Blue','blue'], UNA:['Una18','una18'], FRED:['Fred','fred'],
    GROOVE:['Groove','groove'], FADE:['Fade','fade'], LOUD:['Loud','loud'], AURA:['Aura','aura'],
    UP:['Up','up'], TRACK:['Track','track'], FREDOUTDOOR:['Fred Outdoor','fred-outdoor'],
    SWING:['Swing','swing'], SANTA:['Santa','santa-2'], PREMIUM:['Accessoires Premium','accessori-premium'], LEGRANDOUTDOOR:['Le Grand Outdoor','le-grand-outdoor'], STEELE:['Steel’e','steele'],
    HYDROTHERAPIE:['Hydrothérapie','pommeaux-de-douche-et-accessoires'], WELLNESS:['Wellness','pommeaux-de-douche-de-tete']
  });
  const finishLabel = row => FINISHES[row?.finishCode]?.[0] || row?.finish || 'Standard';
  const displayCollection = name => COLLECTIONS[norm(name)]?.[0] || name;
  const compoundCode = value => String(value || '').match(/^(.+?)(PGS|POR|POI|POS|PRS|CR|NK|BI|NE|BR)(MBO|MNO|MTL)$/);
  const compound = row => {
    const m=compoundCode(row?.reference);
    return m&&m[2]===row.finishCode ? m : null;
  };
  const groupBase = row => row?.sourceYear===2026&&row.alpiTariffStatus==='confirmed-2026' ? (row.base||row.reference) : (compound(row)?.[1] || row.base || row.reference);
  const modelLabel = row => {
    let title=String(row?.designation||'').trim();
    // Only remove the exact finishing words declared for this tariff row.
    const extra=String(row?.finish||'').trim();
    if(extra){
      const offset=title.toLocaleLowerCase('fr').lastIndexOf(' '+extra.toLocaleLowerCase('fr'));
      if(offset>=0&&(compound(row)||offset+extra.length+1===title.length))title=title.slice(0,offset).trim();
    }
    return title ? title[0].toLocaleUpperCase('fr')+title.slice(1) : groupBase(row);
  };

  let photoPromise = null;
  let photoIndex = null;
  let modelIndex = new Map();
  let gallery = {collections:{},exact:{}};
  let productMedia = {exact:{},models:{}};
  let officialSections = [];
  let pdfMedia = {};
  let photoStatus = 'idle';
  let relationPromise = null;
  let relations = null, tariffRelations={};
  let includedBodies = {};
  let facadeCrosswalk = {};
  let facadePromise = null;
  let docPromise=null, documentIndex={}, catalogueDrawings={}, updatedDrawings={};
  function loadDocuments(){
    const read=url=>fetch(url,{cache:'no-cache'}).then(response=>{
      if(!response.ok)throw Error('HTTP '+response.status);
      return response.json();
    });
    if(!docPromise)docPromise=Promise.allSettled([
      read('/alpi-technical-documents.json'),read('/alpi-catalogue-drawings.json'),read('/alpi-2026-drawings.json')
    ]).then(([site,catalogue,updated])=>{
      if(site.status==='fulfilled')documentIndex=site.value.references||{};
      if(catalogue.status==='fulfilled'&&catalogue.value.schema===1)catalogueDrawings=catalogue.value.references||{};
      if(updated.status==='fulfilled'&&updated.value.schema===1)updatedDrawings=updated.value.references||{};
      return documentIndex;
    });
    return docPromise;
  }
  function documentFields(row){
    if(row?.manufacturer!=='Alpi')return {};
    const doc=documentIndex[row.reference];
    const fields={};
    const safe=(entry,type)=>entry?.type===type &&
      ['exact','same-model'].includes(entry.match) &&
      /^https:\/\/alpirubinetterie\.com\/wp-content\/uploads\//i.test(String(entry.url||''))
      ? trustedUrl(entry.url):'';
    const drawing=safe(doc?.drawing,'image')||safe(doc?.drawing,'pdf');
    if(drawing){fields.drawingUrl=drawing;fields.drawingType=doc.drawing.type;fields.drawingLabel='Dessin coté officiel Alpi';}
    if(drawing && /^\/alpi-drawings\/[0-9a-f]{16}\.webp$/.test(doc?.drawing?.localPreview||''))
      fields.alpiDrawingPreview=doc.drawing.localPreview;
    if(!fields.drawingUrl){
      const book=updatedDrawings[row.reference]||catalogueDrawings[row.reference];
      if(book?.base===row.base&&book.collection===row.collection&&/^[a-f0-9]{16}$/.test(book.id||'')&&
        Number.isSafeInteger(book.printedPage)&&book.printedPage>0){
        fields.drawingUrl='/alpi-catalogue-drawings/'+book.id+'.webp';
        fields.drawingType='image';
        fields.drawingLabel=book.edition?'Plan coté Alpi · 06-2026, p. '+book.printedPage:'Plan coté Alpi · catalogue p. '+book.printedPage;
      }
    }
    const sheet=safe(doc?.technicalSheet,'pdf');
    if(sheet&&sheet!==drawing){fields.technicalSheetUrl=sheet;fields.technicalSheetType='pdf';fields.technicalSheetLabel='Fiche technique officielle Alpi';}
    return fields;
  }
  async function findDocuments(row){
    await loadDocuments();
    const indexed=documentFields(row);
    if(indexed.drawingUrl||indexed.technicalSheetUrl)return indexed;
    const q=new URLSearchParams({reference:row.reference,finishCode:row.finishCode||''});
    const response=await fetch('/api/alpi-assets?'+q,{cache:'no-store',signal:AbortSignal.timeout(14000)});
    if(!response.ok)throw Error('La fiche Alpi ne répond pas.');
    const d=await response.json();
    if(d.documentError)throw Error('Le site Alpi ne répond pas. Réessayez plus tard.');
    const exact=norm(d.officialReference)===norm(row.reference);
    const base=norm(groupBase(row));
    let drawing='';
    const u=trustedUrl(d.drawingUrl);
    const stem=u?norm(decodeURIComponent(new URL(u).pathname.split('/').pop()).replace(/[_-]D\.(?:png|jpe?g|pdf)$/i,'')):'';
    if(u && (exact||stem===base))drawing=u;
    const sheet=exact&&/\.pdf(?:\?|$)/i.test(d.technicalSheetUrl||'')?trustedUrl(d.technicalSheetUrl):'';
    const old=documentIndex[row.reference]||{};
    if(drawing)old.drawing={url:drawing,type:/\.pdf(?:\?|$)/i.test(drawing)?'pdf':'image',match:exact?'exact':'same-model'};
    if(sheet&&sheet!==drawing)old.technicalSheet={url:sheet,type:'pdf',match:'exact'};
    documentIndex[row.reference]=old;
    return documentFields(row);
  }
  function loadFacades(){
    if(!facadePromise)facadePromise=fetch('/alpi-facade-crosswalk.json',{cache:'no-cache'}).then(response=>{
      if(!response.ok)throw Error('HTTP '+response.status);
      return response.json();
    }).then(data=>{facadeCrosswalk=data;return data;}).catch(()=>{facadePromise=null;return {};});
    return facadePromise;
  }

  function loadPhotos() {
    if (photoPromise) return photoPromise;
    photoStatus = 'loading';
    const load=async path=>{
      const response=await fetch(path,{cache:'no-cache'});
      if(!response.ok)throw Error('HTTP '+response.status);
      return response.json();
    };
    photoPromise = Promise.allSettled([load('/alpi_official_products.json'),load('/alpi-gallery-media.json'),load('/alpi-product-media.json'),load('/alpi-official-sections.json'),loadFacades(),load('/alpi-pdf-media.json')])
      .then(([official,supplement,products,sections,,pdf]) => {
        if(pdf.status==='fulfilled')pdfMedia=pdf.value.models||{};
        if(sections.status==='fulfilled'&&Array.isArray(sections.value))officialSections=sections.value;
        if(products.status==='fulfilled')productMedia=products.value;
        if(supplement.status==='fulfilled')gallery=supplement.value;
        const index = new Map(), models = new Map();
        const add=(map,key,record)=>{
          if(!key)return;
          if(!map.has(key))map.set(key,[]);
          const bucket=map.get(key);
          if(!bucket.some(x=>x.id===record.id&&x.image===record.image&&norm(x.reference)===norm(record.reference)))bucket.push(record);
        };
        for (const product of official.value?.products || []) {
          const key = norm(product.reference);
          const image = trustedUrl(product.image);
          if (!key || !image) continue;
          const record={id:String(product.id||''), image, reference:product.reference};
          add(index,key,record);
          const parts=compoundCode(key), withFinish=key.match(/^(.+?\d[A-Z0-9/]*?)(PGS|POR|POI|POS|PRS|CR|NK|BI|NE|BR)$/);
          add(models,key,record);
          if(parts)add(models,parts[1],record);
          else if(withFinish)add(models,withFinish[1],record);
        }
        photoIndex = index; modelIndex=models;
        photoStatus = official.status==='fulfilled'||supplement.status==='fulfilled'||products.status==='fulfilled'?'ready':'unavailable';
        if(photoStatus==='unavailable')photoPromise=null;
        return index;
      });
    return photoPromise;
  }

  function exactPhoto(row) {
    if (!row) return null;
    const supplement=gallery.exact?.[row.reference];
    const verified=trustedUrl(supplement?.image);
    if(verified&&supplement.finish===row.finishCode)return {image:verified,match:'official-finish-file',kind:'exact',reference:row.reference};
    const records = photoIndex?.get(norm(row.reference)) || [];
    if (!records.length) return catalogExactPhoto(row);
    const byId = row.officialProductId
      ? records.filter(product => product.id === String(row.officialProductId))
      : [];
    const candidates = byId.length ? byId : records;
    const urls = [...new Set(candidates.map(product => product.image))];
    if (urls.length !== 1) return catalogExactPhoto(row);
    return {image:urls[0], match:byId.length ? 'reference+officialProductId' : 'unique-reference',kind:'exact',reference:row.reference};
  }

  function catalogExactPhoto(row) {
    const record=productMedia.exact?.[row.reference];
    const image=trustedUrl(record?.image);
    return image&&record.kind==='photo'&&norm(record.reference)===norm(row.reference)&&record.finish===(row.finishCode||'')
      ? {image,match:'official-collection-card',kind:'exact',reference:row.reference} : null;
  }

  function displayPhoto(row,group,{sameModelOnly=false}={}) {
    const exact=exactPhoto(row);
    if(exact)return exact;
    // A reference/shape may be official with no picture of this finish.
    // These are illustrative only; they must never be treated as an exact finish.
    const handle=compound(row)?.[3];
    const verified=(group?.variants||[]).filter(v=>v.reference!==row?.reference&&(!sameModelOnly||!handle||compound(v)?.[3]===handle))
      .sort((a,b)=>Number(b.finishCode==='CR')-Number(a.finishCode==='CR'))
      .map(exactPhoto).find(Boolean);
    if(verified)return {...verified,kind:'model',match:'same-model-other-variant'};
    const facade=facadeCrosswalk[row?.reference];
    const facadeImage=trustedUrl(facade?.photo);
    if(facadeImage&&!sameModelOnly)return {image:facadeImage,reference:facade.published,kind:'model',match:'official-facade-preview'};
    const preview=row&&productMedia.models?.[norm(row.base)];
    const image=trustedUrl(preview?.image);
    if(image&&preview.kind==='photo')return {...preview,image,kind:'model',match:'official-collection-preview'};
    const candidates = row&&(!sameModelOnly||!handle) ? modelIndex.get(norm(groupBase(row))) || [] : [];
    const byId=row?.officialProductId?candidates.filter(v=>v.id===String(row.officialProductId)):[];
    const records=byId.length?byId:candidates;
    if(new Set(records.map(x=>x.image)).size===1)return {...records[0],kind:'model',match:'official-model-only'};
    const packet=pdfMedia[norm(row?.base)];
    if(packet?.quality==='model-only' && /^\/alpi-pdf-media\/[a-z0-9]+\.webp$/.test(packet.image||'') && norm(packet.reference)===norm(row?.base))
      return {...packet,kind:'model',match:'supplier-pdf-model'};
    return image&&preview.kind==='drawing' ? {...preview,image,kind:'drawing',match:'official-collection-drawing'} : null;
  }

  function projectPhoto(row,group){
    return window.HydroAlpiProjectVisual?.photoFields(displayPhoto(row,group,{sameModelOnly:true}))||{};
  }

  function loadRelations() {
    if (relationPromise) return relationPromise;
    const load=async path=>{
      const response=await fetch(path,{cache:'no-cache'});
      if (!response.ok) throw new Error('HTTP '+response.status);
      return response.json();
    };
    relationPromise = Promise.all([load('/alpi_rough_in_sources.json'),
        loadFacades(),load('/alpi-included-bodies.json').catch(()=>({})),load('/alpi-2026-rough-in.json').catch(()=>({}))])
      .then(([data,crosswalk,included,updated])=>{relations=data;facadeCrosswalk=crosswalk;includedBodies=included.includedBodies||{};tariffRelations=updated;return data;})
      .catch(error=>{relationPromise=null;throw error;});
    return relationPromise;
  }

  function skuRowsForBase(items, value) {
    const key = norm(value);
    return items.filter(row => norm(row.base || row.reference) === key || norm(row.reference) === key);
  }

  function compatibleItems(selected, items) {
    const tables = relations?.tables || [];
    const selectedRef = norm(selected.reference), selectedBase = norm(selected.base || selected.reference);
    const found = [];
    if(selected.alpiTariffStatus==='confirmed-2026'){
      const official=tariffRelations.included?.[selected.reference]?.[0];
      if(official)return [{kind:'included',reference:selected.reference,rows:[],page:official.printedPage,edition:'06-2026'}];
      if(selected.internalReference){
        const body=items.find(r=>r.reference===selected.internalReference && r.alpiTariffStatus==='confirmed-2026');
        const table=(tariffRelations.tables||[]).find(t=>t.body===selected.internalReference);
        return [{kind:'body',reference:selected.internalReference,rows:body?[body]:[],required:true,page:table?.page,edition:'06-2026'}];
      }
      const table=(tariffRelations.tables||[]).find(t=>t.body===selected.reference);
      if(table){
        const parts=new Set(table.parts);
        for(const part of parts){
          const rows=items.filter(r=>r.internalReference===selected.reference && r.alpiTariffStatus==='confirmed-2026' &&
            (r.base===part || /^\d{2}$/.test(r.base?.slice(part.length)) && r.base.startsWith(part)));
          if(rows.length)found.push({kind:'face',reference:part,rows,page:table.page,edition:'06-2026'});
        }
        return found;
      }
    }
    const model=norm(groupBase(selected));
    const legacyModel=selected.reference?.match(/^(FD93L(?:163|863)D)(?:PGS|POR|POI|POS|CR|NK)NE$/)?.[1] ||
      selected.reference?.match(/^(GN99876)(?:PGS|POS|BI|NE|CR|NK)\/18$/)?.[1] || '';
    const provided=selected.alpiTariffStatus==='confirmed-2026' ? null : (includedBodies[selectedRef]?.[0]||includedBodies[model]?.[0]||
      (legacyModel?includedBodies[legacyModel]?.[0]:null));
    if(provided)return [{kind:'included',reference:selected.reference,rows:[],page:provided.printedPage,volume:provided.volume}];
    const recorded=selected.internalReference && norm(selected.internalReference);
    if(recorded){
      const body=items.find(item=>norm(item.reference)===recorded);
      const table=tables.find(t=>norm(t.body)===recorded && t.parts.some(p=>norm(p)===selectedBase||norm(p)===selectedRef));
      return [{kind:'body',reference:selected.internalReference,rows:body?[body]:[],required:true,
        source:trustedUrl(table?.source),page:table?.page,priced:!!body}];
    }
    const facade = facadeCrosswalk[selected.reference];
    for (const table of tables) {
      const bodyKey = norm(table.body);
      const parts = table.parts || [];
      const direct=selected.alpiTariffStatus!=='confirmed-2026' && parts.some(part=>norm(part)===selectedBase||norm(part)===selectedRef);
      const bridged=!direct&&facade?.part&&parts.some(part=>norm(part)===facade.part);
      if (direct || bridged) {
        const row = items.find(item => norm(item.reference) === bodyKey);
        found.push({kind:'body', reference:table.body, rows:direct&&row ? [row] : [],
          required:direct, advisory:!!bridged, facade:bridged?facade.published:'', priced:!!row,
          source:trustedUrl(table.source), page:table.page});
      }
      if (bodyKey === selectedRef || bodyKey === selectedBase) {
        for (const part of parts) {
          const rows = skuRowsForBase(items, part);
          found.push({kind:'face', reference:part, rows, source:trustedUrl(table.source), page:table.page});
        }
      }
    }
    const unique = new Map();
    for (const item of found) {
      const key = `${item.kind}|${norm(item.reference)}`;
      if (!unique.has(key)) unique.set(key, item);
    }
    return [...unique.values()];
  }

  function labelFinish(row) {
    return [row.finish, row.finishCode && `(${row.finishCode})`, row.reference].filter(Boolean).join(' · ') || row.reference;
  }

  function makeGroups(items) {
    const map = new Map();
    for (const row of items) {
      const base=groupBase(row);
      const key = [row.collection || 'Sans collection', row.category || 'Autres', base].join('|');
      if (!map.has(key)) map.set(key, {key, collection:row.collection || 'Sans collection', category:row.category || 'Autres', base, variants:[]});
      const group = map.get(key);
      if (!group.variants.some(item => item.reference === row.reference)) group.variants.push(row);
    }
    return [...map.values()].map(group => {
      group.variants.sort((a,b) => String(a.finish || '').localeCompare(String(b.finish || ''), 'fr') || String(a.reference).localeCompare(String(b.reference), 'fr'));
      return group;
    }).sort((a,b) => String(a.collection).localeCompare(String(b.collection), 'fr') || String(a.category).localeCompare(String(b.category), 'fr') || String(a.base).localeCompare(String(b.base), 'fr'));
  }

  async function open(initial, roomId, inputRows, onCommit) {
    const docsReady=loadDocuments();
    const allItems = (inputRows || []).filter(row => row?.manufacturer === 'Alpi' && row.reference && Number.isFinite(Number(row.price)) && Number(row.price) > 0);
    const currentEdition=allItems.some(r=>r.alpiTariffStatus==='confirmed-2026');
    const items=currentEdition?allItems.filter(r=>r.alpiTariffStatus==='confirmed-2026'||r.reference===initial?.reference):allItems;
    if (!items.length) throw new Error('Le tarif Alpi n’est pas chargé. Relancez le catalogue puis réessayez.');
    if (typeof onCommit !== 'function') throw new Error('Le parcours d’ajout Alpi n’est pas disponible.');
    document.getElementById('alpiConfigurator')?.remove();

    const isCurrentTariff=items.some(row=>row.alpiTariffStatus?.startsWith("confirmed"));
    const groups = makeGroups(items);
    const byRef = new Map(items.map(row => [row.reference, row]));
    const groupsByRef = new Map(groups.flatMap(group=>group.variants.map(row=>[row.reference,group])));
    const collections = [...new Set(groups.map(group => group.collection))].sort((a,b) => a.localeCompare(b, 'fr'));
    const categories = [...new Set(groups.map(group => group.category))].sort((a,b) => a.localeCompare(b, 'fr'));
    const initialGroup = initial ? groups.find(group => group.variants.some(row => row.reference === initial.reference)) : null;
    const state = {
      view: initialGroup ? 'detail' : 'collections', groupKey:initialGroup?.key || '', selectedRef:initial?.reference || '',
      collection:initialGroup?.collection || '', family:'', category:'', query:'', checked:false, related:[], error:'', busy:false,
      relatedSelected:new Set(), relatedRefs:new Map(), manualAck:false, checkFailed:false, simulatedRef:'', simulating:false
    };

    const overlay = document.createElement('div');
    overlay.id = 'alpiConfigurator';
    overlay.className = 'alpi-config-overlay';
    overlay.innerHTML = `<section class="alpi-config-modal" role="dialog" aria-modal="true" aria-labelledby="alpiConfigTitle">
      <header class="alpi-config-header"><div><span class="alpi-eyebrow">ALPI · ${isCurrentTariff?"TARIF FOURNISSEUR":"TARIF HISTORIQUE"}</span><h2 id="alpiConfigTitle">Configurer un produit</h2><p>Collection → catégorie → modèle → finition et référence exacte</p></div><button type="button" class="alpi-close" aria-label="Fermer">×</button></header>
      <main class="alpi-config-content"></main><div class="alpi-config-error" aria-live="polite"></div>
      <footer class="alpi-config-footer"><span class="alpi-source-label">Prix public HT · ${currentEdition?"France · édition 06-2026":(isCurrentTariff?"tarif fournisseur actualisé":"tarif antérieur à confirmer")}</span><button type="button" class="btn ghost alpi-cancel">Annuler</button><button type="button" class="btn primary alpi-add" disabled>Ajouter au projet</button></footer>
    </section>`;
    document.body.appendChild(overlay);

    const close = () => overlay.remove();
    const content = overlay.querySelector('.alpi-config-content');
    const addButton = overlay.querySelector('.alpi-add');
    const errorBox = overlay.querySelector('.alpi-config-error');
    overlay.querySelector('.alpi-close').onclick = close;
    overlay.querySelector('.alpi-cancel').onclick = close;
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    overlay.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });

    const groupByKey = key => groups.find(group => group.key === key);
    const currentGroup = () => groupByKey(state.groupKey);
    const selectedRow = () => byRef.get(state.selectedRef);
    const fallbackVariant = group => group?.variants.find(row => row.finishCode === 'CR' && exactPhoto(row)) ||
      group?.variants.find(row=>exactPhoto(row)) || group?.variants.find(row=>row.finishCode==='CR') || group?.variants[0];
    const collectionCover = name => gallery.collections?.[COLLECTIONS[norm(name)]?.[1]] || {};
    const displaySource=src=>window.HydroAlpiProjectVisual?.displaySource?.(src)||src;
    function retryOfficialImages(){
      for(const img of content.querySelectorAll('img[data-alpi-remote]:not([data-alpi-wired])')){
        img.dataset.alpiWired='1';
        const onError=()=>{
          const path=trustedUrl(img.dataset.alpiRemote);
          if(path && img.getAttribute('src')!==path && !img.dataset.proxied){img.src=path;return;}
          if(path&&!img.dataset.proxied){img.dataset.proxied='1';img.src='/api/image-proxy?url='+encodeURIComponent(path);return;}
          if(img.closest('.alpi-collection-card')){img.hidden=true;return;}
          const parent=img.parentElement;
          img.remove();
          if(parent)parent.insertAdjacentText('afterbegin','Photo fabricant indisponible · référence conservée');
        };
        img.addEventListener('error',onError);
        if(img.complete&&!img.naturalWidth)onError();
      }
    }
    const renderCollections = () => {
      state.view='collections';
      clearAccessoryCheck();
      const names=[...collections].sort((a,b)=>Number(!!COLLECTIONS[norm(b)])-Number(!!COLLECTIONS[norm(a)])||
        displayCollection(a).localeCompare(displayCollection(b),'fr'));
      const counts=new Map();
      for(const group of groups)counts.set(group.collection,(counts.get(group.collection)||0)+1);
      content.innerHTML='<header class="alpi-step"><b>01 / COLLECTION</b><h3>Choisir une collection</h3>'+
        '<p>Parcourez les gammes illustrées ou cherchez directement un modèle par son nom ou sa référence.</p>'+
        '<button type="button" class="btn ghost" data-all-models>Tous les modèles / recherche</button></header>'+
        '<div class="alpi-collections">'+names.map(name=>{
          const cover=trustedUrl(collectionCover(name).image);
          return '<button type="button" data-open-collection="'+esc(name)+'" class="alpi-collection-card">'+
            (cover?'<img loading="lazy" decoding="async" data-alpi-remote="'+esc(cover)+'" alt="Visuel de collection '+esc(displayCollection(name))+'" src="'+esc(displaySource(cover))+'">':
             '<span class="alpi-collection-placeholder">'+esc(displayCollection(name).slice(0,2).toUpperCase())+'</span>')+
            '<span class="alpi-collection-title"><strong>'+esc(displayCollection(name))+'</strong><small>'+counts.get(name)+' modèle(s)</small></span></button>';
        }).join('')+'</div>';
      retryOfficialImages();
    };
    const exactPhotoNode = (row, mode='card') => {
      const statusText = photoStatus === 'loading' || photoStatus === 'idle' ? 'Chargement des visuels exacts…' : photoStatus === 'unavailable' ? 'Index photo indisponible · tarif accessible' : 'Aucune photo officielle exacte pour cette référence';
      return `<div class="alpi-photo alpi-photo-${mode}" data-photo-ref="${esc(row?.reference || '')}" data-photo-mode="${mode}"><span>${esc(statusText)}</span></div>`;
    };
    const getFamilies = () => {
      if(!state.collection)return [];
      const slug=COLLECTIONS[norm(state.collection)]?.[1];
      const entries=new Map();
      for(const section of officialSections){
        if(slug&&section.collection!==slug)continue;
        const id=norm(section.label);
        const keys=section.references.map(ref=>groupsByRef.get(ref))
          .filter(g=>g?.collection===state.collection).map(g=>g.key);
        if(!keys.length)continue;
        if(!entries.has(id))entries.set(id,{id,label:section.label,keys:new Set(),source:section.source});
        for(const key of keys)entries.get(id).keys.add(key);
      }
      return [...entries.values()];
    };
    const getFilteredGroups = (family) => {
      const query = norm(state.query);
      return groups.filter(group => {
        if (state.collection && group.collection !== state.collection) return false;
        if (state.category && group.category !== state.category) return false;
        if (family && !family.keys.has(group.key))return false;
        if (!query) return true;
        const haystack = norm([group.collection,group.category,group.base,...group.variants.map(row => `${row.reference} ${row.finish} ${row.finishCode} ${row.designation}`)].join(' '));
        return haystack.includes(query);
      });
    };

    const gridCards = () => {
      const families=getFamilies();
      const family=families.find(entry=>entry.id===state.family);
      const visible = getFilteredGroups(family);
      if(family){const order=new Map([...family.keys].map((key,i)=>[key,i]));visible.sort((a,b)=>order.get(a.key)-order.get(b.key));}
      // Keep short collections together, notably London (48 models).
      const pageSize = state.collection ? 60 : 30;
      const navFamilies=content.querySelector('.alpi-official-families');
      const familyButtons=families.length ? '<b>Familles du site Alpi</b><div role="group" aria-label="Familles du site Alpi">'+
        ['<button type="button" class="btn ghost" data-alpi-family="" aria-pressed="'+(!family)+'">Toutes</button>',
        ...families.map(entry=>'<button type="button" class="btn ghost" data-alpi-family="'+esc(entry.id)+'" aria-pressed="'+(entry.id===family?.id)+'">'+esc(entry.label)+' <small>('+entry.keys.size+')</small></button>')].join('')+'</div>' : '';
      if(navFamilies.dataset.markup!==familyButtons){
        navFamilies.innerHTML=familyButtons;
        navFamilies.dataset.markup=familyButtons;
      }

      const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
      state.page = Math.min(state.page || 0, pageCount - 1);
      const page = visible.slice(state.page * pageSize, (state.page + 1) * pageSize);
      const html = page.map(group => {
        const preview = fallbackVariant(group);
        return `<article class="alpi-model-card">
          ${exactPhotoNode(preview)}
          <div class="alpi-model-info"><span class="alpi-card-path">${esc(displayCollection(group.collection))} · ${esc(group.category)}</span><h3>${esc(modelLabel(preview))}</h3>
          <small>Réf. ${esc(group.base)} · ${new Set(group.variants.map(row=>finishLabel(row))).size} finition(s)</small>
          <small>Dès ${money(Math.min(...group.variants.map(row=>Number(row.price))))} HT</small><button type="button" class="btn primary" data-open-model="${esc(group.key)}">Choisir ce modèle</button></div>
        </article>`;
      }).join('');
      content.querySelector('.alpi-results-count').textContent = `${visible.length.toLocaleString('fr-FR')} modèles · ${items.length.toLocaleString('fr-FR')} références tarifées${visible.length > pageSize ? ` · page ${state.page+1}/${pageCount}` : ''}`;
      content.querySelector('.alpi-model-grid').innerHTML = html || '<p class="alpi-empty">Aucun modèle ne correspond à ces filtres.</p>';
      const nav = content.querySelector('.alpi-pagination');
      nav.innerHTML = visible.length > pageSize ? `<button type="button" class="btn ghost" data-page="prev" ${state.page===0?'disabled':''}>Précédent</button><button type="button" class="btn ghost" data-page="next" ${state.page+1>=pageCount?'disabled':''}>Suivant</button>` : '';
      updatePhotoNodes();
    };

    const renderGrid = () => {
      state.view = 'grid';
      state.checked = false;
      state.related = [];
      state.relatedSelected.clear();
      state.manualAck = false;
      state.checkFailed = false;
      addButton.disabled = true;
      content.innerHTML = `<div class="alpi-breadcrumb"><button type="button" class="alpi-back" data-back-collections>← Collections</button><span> / </span><b>${esc(displayCollection(state.collection)||'Tous les modèles')}</b></div>
      <header class="alpi-step"><b>02 / MODÈLE</b><h3>Choisir un modèle</h3></header>
      <div class="alpi-filter-row">
        <label>Collection<select class="alpi-filter-collection"><option value="">Toutes</option>${collections.map(value => `<option value="${esc(value)}" ${state.collection===value?'selected':''}>${esc(displayCollection(value))}</option>`).join('')}</select></label>
        <label>Catégorie<select class="alpi-filter-category"><option value="">Toutes</option>${categories.map(value => `<option value="${esc(value)}" ${state.category===value?'selected':''}>${esc(value)}</option>`).join('')}</select></label>
        <label class="alpi-search-label">Recherche<input class="alpi-search" type="search" value="${esc(state.query)}" placeholder="Collection, modèle ou référence"></label>
      </div>
      <p class="alpi-source-note">Les anciens prix non vérifiés sont signalés. Les filtres et les prix proviennent du tarif importé ; la navigation reste disponible même si les photos officielles ne chargent pas.</p>
      <div class="alpi-official-families"></div><div class="alpi-results-count" aria-live="polite"></div><div class="alpi-model-grid"></div><nav class="alpi-pagination" aria-label="Pages de modèles"></nav>`;
      gridCards();
    };

    const historical = row => typeof row?.alpiTariffStatus==='string' && !row.alpiTariffStatus.startsWith('confirmed');
    const included = () => state.related[0]?.kind==='included';
    const needsAck = () => historical(selectedRow()) || (!included() &&
      (!state.related.length || state.related.some(entry=>!entry.rows.length || entry.rows.some(historical))));
    const checkRequired = () => state.related.every((entry,index)=>!entry.required||!entry.rows.length||state.relatedSelected.has(index));
    const syncAdd = () => { addButton.disabled=!state.checked||state.busy||state.simulating||!checkRequired()||(needsAck()&&!state.manualAck); };
    const manualControl = text => `<label class="alpi-manual-check"><input type="checkbox" class="alpi-manual-ack" ${state.manualAck?'checked':''}> ${esc(text)}</label>`;
    const relatedMarkup = () => {
      if (!state.checked) return '<div class="alpi-accessory-check"><p>Contrôlez les corps et façades compatibles avant l’ajout. Les relations affichées sont celles des tableaux Alpi importés.</p><button type="button" class="btn ghost alpi-check-accessories">Vérifier les corps et façades</button></div>';
      if (included()) return `<div class="alpi-accessory-check"><b>Corps d’encastrement fourni</b><p>Inclus dans le prix du produit. Tarif Alpi, ${state.related[0].edition?'édition '+esc(state.related[0].edition):'volume '+esc(state.related[0].volume)} · p. ${esc(state.related[0].page)}.</p>${needsAck()?manualControl('J’ai vérifié le prix avant d’ajouter cet article.'):''}</div>`;
      if (!state.related.length) return `<div class="alpi-accessory-check alpi-no-links"><p>${state.checkFailed?'Le tableau de compatibilité Alpi est indisponible.':'Aucune relation de corps/façade n’est confirmée dans les tableaux importés pour cette référence.'} Cela ne signifie pas qu’aucun accessoire n’est nécessaire : vérifiez la fiche Alpi avant l’ajout.</p><small>Contrôle à confirmer manuellement.</small><label class="alpi-manual-check"><input type="checkbox" class="alpi-manual-ack" ${state.manualAck?'checked':''}> J’ai vérifié manuellement les accessoires requis.</label></div>`;
      return `<div class="alpi-accessory-check"><p>Relations relevées dans les tableaux Alpi. Sélectionnez uniquement les composants à ajouter ; ils ne sont pas ajoutés automatiquement.</p>
        <div class="alpi-related-list">${state.related.map((entry,index) => {
          const defaultRow = entry.rows.find(row => row.finishCode && row.finishCode === selectedRow()?.finishCode) || entry.rows.find(row => row.finishCode === 'CR') || entry.rows[0];
          if (!state.relatedRefs.has(index)) state.relatedRefs.set(index, defaultRow?.reference || '');
          const selectedRelated = entry.rows.find(row => row.reference === state.relatedRefs.get(index)) || defaultRow;
          const checked = state.relatedSelected.has(index);
          const advisory=entry.advisory?'Compatible avec la façade Alpi '+esc(entry.facade)+
            '. Vérifier si le corps est déjà inclus dans la référence tarifée.'+(entry.priced?'':' Corps hors tarif importé.'):
            'Référence absente du tarif importé : vérifier manuellement';
          return `<div class="alpi-related-item"><label class="alpi-related-toggle"><input type="checkbox" data-related-toggle="${index}" ${checked?'checked':''} ${entry.rows.length?'':'disabled'}><span><b>${entry.required?'Corps à commander séparément':entry.kind==='body'?'Corps compatible':'Façade / composant compatible'} · ${esc(entry.reference)}</b><small>${esc((entry.edition||entry.source) ? `Table Alpi · p. ${entry.page || '—'}` : 'Table Alpi importée')}</small></span></label>
            ${entry.rows.length > 1 ? `<label class="alpi-related-select">Référence / finition<select data-related-ref="${index}">${entry.rows.map(row => `<option value="${esc(row.reference)}" ${row.reference===selectedRelated?.reference?'selected':''}>${esc(labelFinish(row))} · ${money(row.price)} HT</option>`).join('')}</select></label>` : selectedRelated ? `<span class="alpi-related-price">${esc(selectedRelated.reference)} · ${money(selectedRelated.price)} HT${historical(selectedRelated)?' · ancien prix à confirmer':''}</span>` : '<span class="alpi-related-price">'+advisory+'</span>'}
            ${entry.source ? `<a href="${esc(entry.source)}#page=${Number(entry.page)||1}" target="_blank" rel="noopener noreferrer">Source Alpi · page ${esc(entry.page || '—')}</a>` : ''}
          </div>`;
        }).join('')}</div>${needsAck()?manualControl('J’ai vérifié les prix à confirmer et les composants à commander.'):''}</div>`;
    };

    const variantControls = (group,row) => {
      const current=row.finishCode||'';
      const finishRows = new Map();
      for(const variant of group.variants){
        const code=variant.finishCode||'';
        if(!finishRows.has(code))finishRows.set(code,[]);
        finishRows.get(code).push(variant);
      }
      const variants=finishRows.get(current)||[row];
      return '<div class="alpi-finish-options"><b>Finition</b><div class="alpi-finish-tiles" role="group" aria-label="Finitions">'+
        [...finishRows].map(([code,opts])=>{
          const ink=FINISHES[code]?.[1];
          return '<button type="button" data-alpi-finish="'+esc(code)+'" aria-pressed="'+(code===current)+'">'+
            '<i aria-hidden="true"'+(ink?' style="--alpi-swatch:'+ink+'"':'')+'></i><span>'+esc(finishLabel(opts[0]))+'</span></button>';
        }).join('')+'</div></div>'+
        (variants.length>1?'<label>Poignée / variante exacte<select class="alpi-finish-select">'+
          variants.map(variant=>'<option value="'+esc(variant.reference)+'"'+(variant.reference===row.reference?' selected':'')+'>'+
            esc([HANDLE_LABELS[variant.alpiHandleCode||compound(variant)?.[3]],variant.reference].filter(Boolean).join(' · '))+' · '+esc(money(variant.price))+' HT</option>').join('')+
          '</select></label>':'');
    };
    const renderDetail = () => {
      const group = currentGroup();
      if (!group) return renderGrid();
      state.view = 'detail';
      const row = selectedRow() || fallbackVariant(group);
      state.selectedRef = row.reference;
      syncAdd();
      const docs=documentFields(row);
      const manufacturerUrl = trustedUrl(row.manufacturerUrl) || 'https://alpirubinetterie.com/fr/produits/';
      content.innerHTML = `<button type="button" class="alpi-back">← Retour aux modèles</button>
        <div class="alpi-detail-grid"><div class="alpi-detail-media">${exactPhotoNode(row,'detail')}<div class="alpi-detail-visual-mode"></div><small class="alpi-media-note">La photo du modèle est conservée ; les autres finitions et les simulations restent indicatives.</small></div>
          <section class="alpi-detail-info"><div class="alpi-card-path">03 / FINITION · ${esc(displayCollection(group.collection))} · ${esc(group.category)}</div><h3>${esc(modelLabel(row))}</h3>
            ${variantControls(group,row)}
            <p class="alpi-designation">${esc(row.designation || group.base)}</p><div class="alpi-price-panel"><span>Prix public HT</span><strong>${money(row.price)}</strong><small>Réf. ${esc(row.reference)} · ${esc(historical(row)?'Ancien tarif, non confirmé dans le nouveau PDF':row.source || 'Tarif Alpi')} · p. ${esc(row.alpiTariffSource?.printedPage || row.sourcePage || '—')}</small></div>
            <div class="alpi-doc-links">${docs.drawingUrl?`<a href="${esc(docs.drawingUrl)}" target="_blank" rel="noopener noreferrer">${esc(docs.drawingLabel||'Plan coté Alpi')} ↗</a>`:''}
              ${docs.technicalSheetUrl?`<a href="${esc(docs.technicalSheetUrl)}" target="_blank" rel="noopener noreferrer">Fiche technique Alpi ↗</a>`:''}
              ${docs.drawingUrl||docs.technicalSheetUrl?'':`<button type="button" class="btn ghost alpi-find-docs">Chercher le document officiel</button>`}</div>
            <a class="alpi-maker-link" href="${esc(manufacturerUrl)}" target="_blank" rel="noopener noreferrer">Ouvrir les produits sur le site Alpi</a>
          </section></div>
        <section class="alpi-accessory-section"><h4>Corps d’encastrement et composants compatibles</h4>${relatedMarkup()}</section>`;
      updatePhotoNodes();
      if(!state.checked)checkAccessories(true);
    };

    function updatePhotoNodes() {
      for (const node of content.querySelectorAll('.alpi-photo[data-photo-ref]')) {
        const row = byRef.get(node.dataset.photoRef);
        const group=row&&groupsByRef.get(row.reference);
        const api=window.HydroAlpiProjectVisual;
        const isDetail=node.dataset.photoMode==='detail';
        const candidate={...row,...projectPhoto(row,group),alpiVisualMode:row?.reference===state.simulatedRef?'simulation':'photo'};
        const visual=isDetail?api?.view(candidate):null;
        const picture=displayPhoto(row,group);
        const photo=visual?.scope==='simulation'?{image:visual.src,kind:'simulation',reference:row.reference}:
          isDetail&&visual?.src&&picture&&['exact','model'].includes(picture.kind)&&picture.match!=='official-facade-preview'?{...picture,image:visual.src, original:visual.original}:picture;
        if(isDetail){
          const box=content.querySelector('.alpi-detail-visual-mode');
          if(box)box.innerHTML=api?.supports(candidate)?`<div class="hotbath-photo-tabs" role="group" aria-label="Visuel du modèle Alpi">
            <button type="button" class="hotbath-photo-mode" data-alpi-visual="photo" aria-pressed="${visual.scope!=='simulation'}">Photo</button>
            <button type="button" class="hotbath-photo-mode" data-alpi-visual="simulation" aria-pressed="${visual.scope==='simulation'}" ${state.simulating?'disabled':''}>Simuler finition</button>
            </div>`:'';
        }
        if (photo) {
          const key=photo.kind+'|'+photo.image+'|'+photo.reference;
          if (node.dataset.loadedImage === key) continue;
          node.dataset.loadedImage = key;
          const note=photo.kind==='simulation'?'Simulation de finition · rendu indicatif non contractuel':
            photo.kind==='exact'?'Photo officielle · '+row.reference:
            photo.match==='official-facade-preview'?'Photo de la façade compatible · ensemble non représenté':
            photo.match==='supplier-pdf-model'?'Catalogue Alpi · finition illustrative (p. '+photo.printedPage+')':
            photo.kind==='drawing'?'Dessin fabricant · aperçu indicatif ('+photo.reference+')':
            'Visuel fabricant · finition ou variante indicative ('+photo.reference+')';
          node.innerHTML = `<img src="${esc(displaySource(photo.image))}" data-alpi-remote="${esc(photo.original||photo.image)}" alt="${esc(note)}" ${node.dataset.photoMode==='detail'?'fetchpriority="high"':'loading="lazy"'} decoding="async"><small>${esc(note)}</small>`;
        } else {
          node.dataset.loadedImage = '';
          node.innerHTML = `<span>${photoStatus==='loading'||photoStatus==='idle'?'Chargement du visuel exact…':photoStatus==='unavailable'?'Index photo indisponible · prix et finition conservés':'Pas de photo officielle non ambiguë pour '+esc(row?.reference || 'cette référence')}</span>`;
        }
      }
      retryOfficialImages();
    }

    function clearAccessoryCheck() {
      state.checked = false;
      state.related = [];
      state.relatedSelected.clear();
      state.relatedRefs.clear();
      state.manualAck = false;
      state.checkFailed = false;
      addButton.disabled = true;
    }

    async function checkAccessories(automatic=false) {
      const ref = state.selectedRef;
      const button = content.querySelector('.alpi-check-accessories');
      if (button && !automatic) { button.disabled = true; button.textContent = 'Vérification des tableaux…'; }
      errorBox.textContent = '';
      try {
        await loadRelations();
        if (overlay.isConnected && state.view === 'detail' && state.selectedRef === ref && (!automatic||!state.checked)) {
          const related=compatibleItems(selectedRow(),items);
          if(automatic&&!related.length)return;
          state.related=related;
          state.checked = true;
          for(const [index,entry] of related.entries())if(entry.edition && entry.required && entry.rows.length===1){
            state.relatedSelected.add(index);
            state.relatedRefs.set(index,entry.rows[0].reference);
          }
          state.checkFailed = false;
          state.manualAck = false;
          renderDetail();
        }
      } catch (error) {
        if (automatic || !overlay.isConnected || state.selectedRef !== ref) return;
        state.checked = true;
        state.related = [];
        state.checkFailed = true;
        state.manualAck = false;
        renderDetail();
        errorBox.textContent = 'Le tableau de compatibilité Alpi est indisponible. Contrôlez manuellement les accessoires avant l’ajout.';
      }
    }

    content.addEventListener('input', event => {
      if (!event.target.matches('.alpi-search')) return;
      state.query = event.target.value;
      state.page = 0;
      gridCards();
    });
    content.addEventListener('change', event => {
      if (event.target.matches('.alpi-filter-collection')) { state.collection = event.target.value; state.family=''; state.page=0; gridCards(); }
      if (event.target.matches('.alpi-filter-category')) { state.category = event.target.value; state.page=0; gridCards(); }
      if (event.target.matches('.alpi-finish-select')) { state.selectedRef = event.target.value; clearAccessoryCheck(); renderDetail(); }
      if (event.target.matches('[data-related-toggle]')) {
        const index = Number(event.target.dataset.relatedToggle);
        if (event.target.checked) state.relatedSelected.add(index); else state.relatedSelected.delete(index);
        syncAdd();
      }
      if (event.target.matches('[data-related-ref]')) state.relatedRefs.set(Number(event.target.dataset.relatedRef), event.target.value);
      if (event.target.matches('.alpi-manual-ack')) {
        state.manualAck = event.target.checked;
        syncAdd();
      }
    });
    content.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if(button.matches('[data-open-collection],[data-all-models]')){
        state.collection=button.dataset.openCollection||'';
        state.family='';state.category='';state.query='';state.page=0;renderGrid();
      } else if(button.matches('[data-alpi-family]')){
        state.family=button.dataset.alpiFamily||'';state.category='';state.page=0;
        content.querySelector('.alpi-filter-category').value='';
        gridCards();
        content.querySelectorAll('[data-alpi-family]').forEach(el=>{if(el.dataset.alpiFamily===state.family)el.focus({preventScroll:true});});
      } else if(button.matches('[data-back-collections]')){
        renderCollections();
      } else if(button.matches('[data-alpi-finish]')){
        const options=(currentGroup()?.variants||[]).filter(row=>(row.finishCode||'')===button.dataset.alpiFinish);
        const old=selectedRow();
        const chosen=options.find(row=>row.reference===old?.reference)||
          options.find(row=>compound(row)?.[3]===compound(old)?.[3])||options[0];
        if(chosen&&chosen.reference!==old?.reference){state.selectedRef=chosen.reference;clearAccessoryCheck();renderDetail();}
      } else if (button.matches('[data-open-model]')) {
        state.groupKey = button.dataset.openModel;
        const group = currentGroup();
        state.selectedRef = fallbackVariant(group)?.reference || '';
        clearAccessoryCheck();
        renderDetail();
      } else if (button.matches('.alpi-back')) {
        state.groupKey = '';
        renderGrid();
      } else if (button.matches('[data-alpi-visual]')) {
        const row=selectedRow(), api=window.HydroAlpiProjectVisual;
        if(!row||!api||state.simulating)return;
        if(button.dataset.alpiVisual==='photo'){state.simulatedRef='';updatePhotoNodes();return;}
        const url=api.urlFor({...row,...projectPhoto(row,currentGroup())});
        if(!url)return;
        state.simulating=true;syncAdd();button.disabled=true;button.textContent='Simulation en cours…';
        void fetch(url,{signal:AbortSignal.timeout(18000)}).then(async response=>{
          if(!response.ok||!/^image\//i.test(response.headers.get('content-type')||''))throw Error('Simulation indisponible · photo originale conservée.');
          await response.blob();
          if(overlay.isConnected&&state.selectedRef===row.reference&&state.view==='detail'){state.simulatedRef=row.reference;errorBox.textContent='';}
        }).catch(e=>{if(overlay.isConnected&&state.selectedRef===row.reference)errorBox.textContent=e.message;})
          .finally(()=>{state.simulating=false;if(overlay.isConnected){syncAdd();updatePhotoNodes();}});
      } else if (button.matches('.alpi-find-docs')) {
        const row=selectedRow();if(!row)return;
        button.disabled=true;button.textContent='Recherche chez Alpi…';
        void findDocuments(row).then(fields=>{
          if(!overlay.isConnected||state.selectedRef!==row.reference||state.view!=='detail')return;
          if(fields.drawingUrl||fields.technicalSheetUrl)renderDetail();
          else{button.textContent='Pas de document confirmé';button.disabled=false;}
        }).catch(e=>{if(button.isConnected){button.textContent='Réessayer la recherche';button.disabled=false;errorBox.textContent=e.message;}});
      } else if (button.matches('.alpi-check-accessories')) {
        checkAccessories();
      } else if (button.matches('[data-page]')) {
        state.page = Math.max(0, (state.page || 0) + (button.dataset.page === 'next' ? 1 : -1));
        gridCards();
      }
    });

    addButton.onclick = async () => {
      const row = selectedRow();
      if (!row || !state.checked || state.busy || state.simulating || !checkRequired() || (needsAck()&&!state.manualAck)) return;
      state.busy = true;
      addButton.disabled = true;
      addButton.textContent = 'Ajout en cours…';
      errorBox.textContent = '';
      try {
        await Promise.all([loadDocuments(),loadPhotos()]);
        const mainPhoto = projectPhoto(row,currentGroup());
        const chosen = {
          ...row,...mainPhoto,alpiVisualMode:state.simulatedRef===row.reference?"simulation":"photo",
          alpiConfiguration:{collection:row.collection,category:row.category,base:row.base,reference:row.reference,finish:row.finish,finishCode:row.finishCode,source:row.source,sourceYear:row.sourceYear,sourcePage:row.alpiTariffSource?.printedPage||row.sourcePage,tariffSource:row.alpiTariffSource,tariffStatus:row.alpiTariffStatus,officialProductId:row.officialProductId || '',photoMatch:mainPhoto.alpiPhotoMatch || 'missing'}
        };
        const selectedAccessories = [...state.relatedSelected].map(index => {
          const entry = state.related[index];
          const reference = state.relatedRefs.get(index) || entry?.rows?.[0]?.reference;
          const item = entry?.rows?.find(candidate => candidate.reference === reference);
          if (!item) throw new Error(`La référence compatible ${entry?.reference || ''} n’est pas tarifée dans l’import Alpi.`);
          const photo = projectPhoto(item,groupsByRef.get(item.reference));
          return {...item,...photo,alpiRelation:{kind:entry.kind,source:entry.source,page:entry.page,required:!!entry.required,relatedTo:row.reference}};
        });
        await onCommit(chosen, roomId, selectedAccessories);
        close();
      } catch (error) {
        state.busy = false;
        addButton.textContent = 'Ajouter au projet';
        syncAdd();
        errorBox.textContent = error?.message || String(error);
      }
    };

    if(initialGroup)renderDetail();else renderCollections();
    void docsReady.then(()=>{const d=documentFields(selectedRow());if(overlay.isConnected&&state.view==='detail'&&(d.drawingUrl||d.technicalSheetUrl)&&!content.querySelector('.alpi-doc-links a'))renderDetail();});
    loadPhotos().then(()=>{
      if(!overlay.isConnected)return;
      if(state.view==='collections')renderCollections();
      else if(state.view==='grid')gridCards();
      else updatePhotoNodes();
    }).catch(error => console.warn('[Alpi configurator] Official photo index unavailable; tariff remains usable.', error));
  }

  window.HydroAlpiConfigurator = {open, loadPhotos, makeGroups, exactPhoto, displayPhoto, projectPhoto, loadRelations, compatibleItems, loadDocuments, documentFields, findDocuments};
})();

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

  let photoPromise = null;
  let photoIndex = null;
  let photoStatus = 'idle';
  let relationPromise = null;
  let relations = null;

  function loadPhotos() {
    if (photoPromise) return photoPromise;
    photoStatus = 'loading';
    photoPromise = fetch('/alpi_official_products.json', {cache:'force-cache'})
      .then(response => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); })
      .then(data => {
        const index = new Map();
        for (const product of data.products || []) {
          const key = norm(product.reference);
          const image = trustedUrl(product.image);
          if (!key || !image) continue;
          if (!index.has(key)) index.set(key, []);
          const bucket = index.get(key);
          if (!bucket.some(item => item.id === String(product.id || '') && item.image === image)) {
            bucket.push({id:String(product.id || ''), image});
          }
        }
        photoIndex = index;
        photoStatus = 'ready';
        return index;
      })
      .catch(error => { photoStatus = 'unavailable'; photoPromise = null; throw error; });
    return photoPromise;
  }

  function exactPhoto(row) {
    if (!photoIndex || !row) return null;
    const records = photoIndex.get(norm(row.reference)) || [];
    if (!records.length) return null;
    const byId = row.officialProductId
      ? records.filter(product => product.id === String(row.officialProductId))
      : [];
    const candidates = byId.length ? byId : records;
    const urls = [...new Set(candidates.map(product => product.image))];
    if (urls.length !== 1) return null;
    return {image:urls[0], match:byId.length ? 'reference+officialProductId' : 'unique-reference'};
  }

  function loadRelations() {
    if (relationPromise) return relationPromise;
    relationPromise = fetch('/alpi_rough_in_sources.json', {cache:'force-cache'})
      .then(response => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); })
      .then(data => { relations = data; return data; })
      .catch(error => { relationPromise = null; throw error; });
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
    for (const table of tables) {
      const bodyKey = norm(table.body);
      const parts = table.parts || [];
      if (parts.some(part => norm(part) === selectedBase || norm(part) === selectedRef)) {
        const row = items.find(item => norm(item.reference) === bodyKey);
        found.push({kind:'body', reference:table.body, rows:row ? [row] : [], source:trustedUrl(table.source), page:table.page});
      }
      if (bodyKey === selectedRef || bodyKey === selectedBase) {
        for (const part of parts) {
          const rows = skuRowsForBase(items, part);
          if (rows.length) found.push({kind:'face', reference:part, rows, source:trustedUrl(table.source), page:table.page});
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
      const key = [row.collection || 'Sans collection', row.category || 'Autres', row.base || row.reference].join('|');
      if (!map.has(key)) map.set(key, {key, collection:row.collection || 'Sans collection', category:row.category || 'Autres', base:row.base || row.reference, variants:[]});
      const group = map.get(key);
      if (!group.variants.some(item => item.reference === row.reference)) group.variants.push(row);
    }
    return [...map.values()].map(group => {
      group.variants.sort((a,b) => String(a.finish || '').localeCompare(String(b.finish || ''), 'fr') || String(a.reference).localeCompare(String(b.reference), 'fr'));
      return group;
    }).sort((a,b) => String(a.collection).localeCompare(String(b.collection), 'fr') || String(a.category).localeCompare(String(b.category), 'fr') || String(a.base).localeCompare(String(b.base), 'fr'));
  }

  function open(initial, roomId, inputRows, onCommit) {
    const items = (inputRows || []).filter(row => row?.manufacturer === 'Alpi' && row.reference && Number.isFinite(Number(row.price)) && Number(row.price) > 0);
    if (!items.length) throw new Error('Le tarif Alpi 2025 n’est pas chargé. Relancez le catalogue puis réessayez.');
    if (typeof onCommit !== 'function') throw new Error('Le parcours d’ajout Alpi n’est pas disponible.');
    document.getElementById('alpiConfigurator')?.remove();

    const groups = makeGroups(items);
    const byRef = new Map(items.map(row => [row.reference, row]));
    const collections = [...new Set(groups.map(group => group.collection))].sort((a,b) => a.localeCompare(b, 'fr'));
    const categories = [...new Set(groups.map(group => group.category))].sort((a,b) => a.localeCompare(b, 'fr'));
    const initialGroup = initial ? groups.find(group => group.variants.some(row => row.reference === initial.reference)) : null;
    const state = {
      view: initialGroup ? 'detail' : 'grid', groupKey:initialGroup?.key || '', selectedRef:initial?.reference || '',
      collection:initialGroup?.collection || '', category:'', query:'', checked:false, related:[], error:'', busy:false,
      relatedSelected:new Set(), relatedRefs:new Map(), manualAck:false, checkFailed:false
    };

    const overlay = document.createElement('div');
    overlay.id = 'alpiConfigurator';
    overlay.className = 'alpi-config-overlay';
    overlay.innerHTML = `<section class="alpi-config-modal" role="dialog" aria-modal="true" aria-labelledby="alpiConfigTitle">
      <header class="alpi-config-header"><div><span class="alpi-eyebrow">ALPI · TARIF FRANCE 2025</span><h2 id="alpiConfigTitle">Configurer un produit</h2><p>Collection → catégorie → modèle → finition et référence exacte</p></div><button type="button" class="alpi-close" aria-label="Fermer">×</button></header>
      <main class="alpi-config-content"></main><div class="alpi-config-error" aria-live="polite"></div>
      <footer class="alpi-config-footer"><span class="alpi-source-label">Prix public HT · tarif au 1er mars 2025</span><button type="button" class="btn ghost alpi-cancel">Annuler</button><button type="button" class="btn primary alpi-add" disabled>Ajouter au projet</button></footer>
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
    const fallbackVariant = group => group?.variants.find(row => row.finishCode === 'CR') || group?.variants[0];
    const exactPhotoNode = (row, mode='card') => {
      const statusText = photoStatus === 'loading' || photoStatus === 'idle' ? 'Chargement des visuels exacts…' : photoStatus === 'unavailable' ? 'Index photo indisponible · tarif accessible' : 'Aucune photo officielle exacte pour cette référence';
      return `<div class="alpi-photo alpi-photo-${mode}" data-photo-ref="${esc(row?.reference || '')}"><span>${esc(statusText)}</span></div>`;
    };
    const getFilteredGroups = () => {
      const query = norm(state.query);
      return groups.filter(group => {
        if (state.collection && group.collection !== state.collection) return false;
        if (state.category && group.category !== state.category) return false;
        if (!query) return true;
        const haystack = norm([group.collection,group.category,group.base,...group.variants.map(row => `${row.reference} ${row.finish} ${row.finishCode} ${row.designation}`)].join(' '));
        return haystack.includes(query);
      });
    };

    const gridCards = () => {
      const visible = getFilteredGroups();
      const pageSize = 30;
      const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
      state.page = Math.min(state.page || 0, pageCount - 1);
      const page = visible.slice(state.page * pageSize, (state.page + 1) * pageSize);
      const html = page.map(group => {
        const preview = fallbackVariant(group);
        return `<article class="alpi-model-card">
          ${exactPhotoNode(preview)}
          <div class="alpi-model-info"><span class="alpi-card-path">${esc(group.collection)} · ${esc(group.category)}</span><h3>${esc(group.base)}</h3><p>${group.variants.length} finition${group.variants.length > 1 ? 's' : ''} au tarif</p>
          <small>Aperçu tarif : ${esc(labelFinish(preview))}</small><button type="button" class="btn primary" data-open-model="${esc(group.key)}">Choisir ce modèle</button></div>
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
      content.innerHTML = `<div class="alpi-filter-row">
        <label>Collection<select class="alpi-filter-collection"><option value="">Toutes</option>${collections.map(value => `<option value="${esc(value)}" ${state.collection===value?'selected':''}>${esc(value)}</option>`).join('')}</select></label>
        <label>Catégorie<select class="alpi-filter-category"><option value="">Toutes</option>${categories.map(value => `<option value="${esc(value)}" ${state.category===value?'selected':''}>${esc(value)}</option>`).join('')}</select></label>
        <label class="alpi-search-label">Recherche<input class="alpi-search" type="search" value="${esc(state.query)}" placeholder="Collection, modèle ou référence"></label>
      </div>
      <p class="alpi-source-note">Catalogue Alpi France · tarif HT du 1er mars 2025. Les filtres et les prix proviennent du tarif importé ; la navigation reste disponible même si les photos officielles ne chargent pas.</p>
      <div class="alpi-results-count" aria-live="polite"></div><div class="alpi-model-grid"></div><nav class="alpi-pagination" aria-label="Pages de modèles"></nav>`;
      gridCards();
    };

    const relatedMarkup = () => {
      if (!state.checked) return '<div class="alpi-accessory-check"><p>Contrôlez les corps et façades compatibles avant l’ajout. Les relations affichées sont celles des tableaux Alpi importés.</p><button type="button" class="btn ghost alpi-check-accessories">Vérifier les corps et façades</button></div>';
      if (!state.related.length) return `<div class="alpi-accessory-check alpi-no-links"><p>${state.checkFailed?'Le tableau de compatibilité Alpi est indisponible.':'Aucune relation de corps/façade n’est confirmée dans les tableaux importés pour cette référence.'} Cela ne signifie pas qu’aucun accessoire n’est nécessaire : vérifiez la fiche Alpi avant l’ajout.</p><small>Contrôle à confirmer manuellement.</small><label class="alpi-manual-check"><input type="checkbox" class="alpi-manual-ack" ${state.manualAck?'checked':''}> J’ai vérifié manuellement les accessoires requis.</label></div>`;
      return `<div class="alpi-accessory-check"><p>Relations relevées dans les tableaux Alpi. Sélectionnez uniquement les composants à ajouter ; ils ne sont pas ajoutés automatiquement.</p>
        <div class="alpi-related-list">${state.related.map((entry,index) => {
          const defaultRow = entry.rows.find(row => row.finishCode && row.finishCode === selectedRow()?.finishCode) || entry.rows.find(row => row.finishCode === 'CR') || entry.rows[0];
          if (!state.relatedRefs.has(index)) state.relatedRefs.set(index, defaultRow?.reference || '');
          const selectedRelated = entry.rows.find(row => row.reference === state.relatedRefs.get(index)) || defaultRow;
          const checked = state.relatedSelected.has(index);
          return `<div class="alpi-related-item"><label class="alpi-related-toggle"><input type="checkbox" data-related-toggle="${index}" ${checked?'checked':''} ${entry.rows.length?'':'disabled'}><span><b>${entry.kind==='body'?'Corps compatible':'Façade / composant compatible'} · ${esc(entry.reference)}</b><small>${esc(entry.source ? `Table Alpi · p. ${entry.page || '—'}` : 'Table Alpi importée')}</small></span></label>
            ${entry.rows.length > 1 ? `<label class="alpi-related-select">Référence / finition<select data-related-ref="${index}">${entry.rows.map(row => `<option value="${esc(row.reference)}" ${row.reference===selectedRelated?.reference?'selected':''}>${esc(labelFinish(row))} · ${money(row.price)} HT</option>`).join('')}</select></label>` : selectedRelated ? `<span class="alpi-related-price">${esc(selectedRelated.reference)} · ${money(selectedRelated.price)} HT</span>` : '<span class="alpi-related-price">Référence absente du tarif importé : vérifier manuellement</span>'}
            ${entry.source ? `<a href="${esc(entry.source)}#page=${Number(entry.page)||1}" target="_blank" rel="noopener noreferrer">Source Alpi · page ${esc(entry.page || '—')}</a>` : ''}
          </div>`;
        }).join('')}</div>${state.related.some(entry => !entry.rows.length) ? `<label class="alpi-manual-check"><input type="checkbox" class="alpi-manual-ack" ${state.manualAck?'checked':''}> Certaines références liées sont absentes du tarif : j’ai vérifié manuellement les accessoires requis.</label>` : ''}</div>`;
    };

    const renderDetail = () => {
      const group = currentGroup();
      if (!group) return renderGrid();
      state.view = 'detail';
      const row = selectedRow() || fallbackVariant(group);
      state.selectedRef = row.reference;
      const needsManualAck = !state.related.length || state.related.some(entry => !entry.rows.length);
      addButton.disabled = !state.checked || state.busy || (needsManualAck && !state.manualAck);
      const manufacturerUrl = trustedUrl(row.manufacturerUrl) || 'https://alpirubinetterie.com/fr/produits/';
      content.innerHTML = `<button type="button" class="alpi-back">← Retour aux modèles</button>
        <div class="alpi-detail-grid"><div class="alpi-detail-media">${exactPhotoNode(row,'detail')}<small class="alpi-media-note">Le visuel n’apparaît que s’il correspond à la référence et à la finition choisies.</small></div>
          <section class="alpi-detail-info"><div class="alpi-card-path">${esc(group.collection)} · ${esc(group.category)}</div><h3>${esc(group.base)}</h3>
            <label>Finition et référence exactes<select class="alpi-finish-select">${group.variants.map(variant => `<option value="${esc(variant.reference)}" ${variant.reference===row.reference?'selected':''}>${esc(labelFinish(variant))} · ${money(variant.price)} HT</option>`).join('')}</select></label>
            <p class="alpi-designation">${esc(row.designation || group.base)}</p><div class="alpi-price-panel"><span>Prix public HT</span><strong>${money(row.price)}</strong><small>Réf. ${esc(row.reference)} · ${esc(row.source || 'Tarif Alpi France 2025')} · p. ${esc(row.sourcePage || '—')}</small></div>
            <p class="alpi-purchase-note">Remise d’achat fournisseur portée par le tarif : ${esc(row.purchaseDiscount ?? 55)} %. Elle reste distincte du prix public affiché.</p>
            <a class="alpi-maker-link" href="${esc(manufacturerUrl)}" target="_blank" rel="noopener noreferrer">Ouvrir les produits sur le site Alpi</a>
          </section></div>
        <section class="alpi-accessory-section"><h4>Corps d’encastrement et composants compatibles</h4>${relatedMarkup()}</section>`;
      updatePhotoNodes();
    };

    function updatePhotoNodes() {
      for (const node of content.querySelectorAll('.alpi-photo[data-photo-ref]')) {
        const row = byRef.get(node.dataset.photoRef);
        const photo = exactPhoto(row);
        if (photo) {
          if (node.dataset.loadedImage === photo.image) continue;
          node.dataset.loadedImage = photo.image;
          node.innerHTML = `<img src="${esc(photo.image)}" alt="Alpi ${esc(row.reference)} · ${esc(row.finish || 'finition non indiquée')}" loading="lazy" decoding="async"><small>Photo exacte · ${esc(row.reference)}</small>`;
          node.querySelector('img').onerror = () => { node.innerHTML = '<span>Photo fabricant indisponible · référence conservée</span>'; };
        } else {
          node.dataset.loadedImage = '';
          node.innerHTML = `<span>${photoStatus==='loading'||photoStatus==='idle'?'Chargement du visuel exact…':photoStatus==='unavailable'?'Index photo indisponible · prix et finition conservés':'Pas de photo officielle non ambiguë pour '+esc(row?.reference || 'cette référence')}</span>`;
        }
      }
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

    async function checkAccessories() {
      const ref = state.selectedRef;
      const button = content.querySelector('.alpi-check-accessories');
      if (button) { button.disabled = true; button.textContent = 'Vérification des tableaux…'; }
      errorBox.textContent = '';
      try {
        await loadRelations();
        if (overlay.isConnected && state.view === 'detail' && state.selectedRef === ref) {
          state.related = compatibleItems(selectedRow(), items);
          state.checked = true;
          state.checkFailed = false;
          state.manualAck = false;
          renderDetail();
        }
      } catch (error) {
        if (!overlay.isConnected || state.selectedRef !== ref) return;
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
      if (event.target.matches('.alpi-filter-collection')) { state.collection = event.target.value; state.page=0; gridCards(); }
      if (event.target.matches('.alpi-filter-category')) { state.category = event.target.value; state.page=0; gridCards(); }
      if (event.target.matches('.alpi-finish-select')) { state.selectedRef = event.target.value; clearAccessoryCheck(); renderDetail(); }
      if (event.target.matches('[data-related-toggle]')) {
        const index = Number(event.target.dataset.relatedToggle);
        if (event.target.checked) state.relatedSelected.add(index); else state.relatedSelected.delete(index);
      }
      if (event.target.matches('[data-related-ref]')) state.relatedRefs.set(Number(event.target.dataset.relatedRef), event.target.value);
      if (event.target.matches('.alpi-manual-ack')) {
        state.manualAck = event.target.checked;
        const needsManualAck = !state.related.length || state.related.some(entry => !entry.rows.length);
        addButton.disabled = !state.checked || (needsManualAck && !state.manualAck);
      }
    });
    content.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.matches('[data-open-model]')) {
        state.groupKey = button.dataset.openModel;
        const group = currentGroup();
        state.selectedRef = fallbackVariant(group)?.reference || '';
        clearAccessoryCheck();
        renderDetail();
      } else if (button.matches('.alpi-back')) {
        state.groupKey = '';
        renderGrid();
      } else if (button.matches('.alpi-check-accessories')) {
        checkAccessories();
      } else if (button.matches('[data-page]')) {
        state.page = Math.max(0, (state.page || 0) + (button.dataset.page === 'next' ? 1 : -1));
        gridCards();
      }
    });

    addButton.onclick = async () => {
      const row = selectedRow();
      if (!row || !state.checked || state.busy) return;
      state.busy = true;
      addButton.disabled = true;
      addButton.textContent = 'Ajout en cours…';
      errorBox.textContent = '';
      try {
        const mainPhoto = exactPhoto(row);
        const chosen = {
          ...row,
          image:mainPhoto?.image || '',
          images:mainPhoto ? [mainPhoto.image] : [],
          imageSource:mainPhoto ? 'Catalogue officiel Alpi · référence et finition exactes' : '',
          imageFinishMatch:mainPhoto ? 'exact' : 'missing',
          alpiConfiguration:{collection:row.collection,category:row.category,base:row.base,reference:row.reference,finish:row.finish,finishCode:row.finishCode,source:row.source,sourceYear:row.sourceYear,sourcePage:row.sourcePage,officialProductId:row.officialProductId || '',photoMatch:mainPhoto?.match || 'missing'}
        };
        const selectedAccessories = [...state.relatedSelected].map(index => {
          const entry = state.related[index];
          const reference = state.relatedRefs.get(index) || entry?.rows?.[0]?.reference;
          const item = entry?.rows?.find(candidate => candidate.reference === reference);
          if (!item) throw new Error(`La référence compatible ${entry?.reference || ''} n’est pas tarifée dans l’import Alpi.`);
          const photo = exactPhoto(item);
          return {...item,image:photo?.image || '',images:photo?[photo.image]:[],imageSource:photo?'Catalogue officiel Alpi · référence et finition exactes':'',imageFinishMatch:photo?'exact':'missing',alpiRelation:{kind:entry.kind,source:entry.source,page:entry.page,relatedTo:row.reference}};
        });
        await onCommit(chosen, roomId, selectedAccessories);
        close();
      } catch (error) {
        state.busy = false;
        addButton.textContent = 'Ajouter au projet';
        addButton.disabled = !state.checked;
        errorBox.textContent = error?.message || String(error);
      }
    };

    renderGrid();
    if (initialGroup) renderDetail();
    loadPhotos().then(updatePhotoNodes).catch(error => console.warn('[Alpi configurator] Official photo index unavailable; tariff remains usable.', error));
  }

  window.HydroAlpiConfigurator = {open, loadPhotos};
})();

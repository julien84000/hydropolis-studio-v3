/* FreightMaster — livraison client, distincte du port fournisseur. */
(function(){
  'use strict';
  const triggers=document.querySelectorAll('[data-freightmaster-open]');
  const dialog=document.getElementById('freightmasterDialog');
  if(!triggers.length||!dialog)return;
  const form=dialog.querySelector('form'), rows=dialog.querySelector('[data-pallets]'), results=dialog.querySelector('[data-results]'), status=dialog.querySelector('[data-status]');
  const field=n=>form.elements.namedItem(n);
  const euro=n=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(n);
  let generation=0, context=null;
  const snapshot=()=>JSON.stringify([state.project,state.selected,state.rooms,state.commercial]);
  const same=()=>context&&context.id===cloud.currentProjectId&&context.token===cloud.token&&context.snapshot===snapshot();
  function invalidate(){generation++;results.replaceChildren();status.textContent='';}
  function addPallet(){
    if(rows.children.length>=6)return;
    const line=document.createElement('div');line.className='fields two';
    line.innerHTML='<label>Nombre identique<input name="quantity" type="number" min="1" max="6" step="1" value="1" required></label><label>Longueur (cm)<input name="length_cm" type="number" min="0.1" max="400" step="any" required></label><label>Largeur (cm)<input name="width_cm" type="number" min="0.1" max="240" step="any" required></label><label>Hauteur (cm)<input name="height_cm" type="number" min="0.1" max="220" step="any" required></label><label>Poids brut par palette (kg)<input name="weight_kg" type="number" min="0.1" max="1500" step="any" required></label><button type="button" class="btn">Retirer cette ligne</button>';
    line.querySelector('button').onclick=()=>{if(rows.children.length>1){line.remove();invalidate()}};
    rows.append(line);invalidate();
  }
  dialog.querySelector('[data-add]').onclick=addPallet;
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  form.addEventListener('input',e=>{if(!results.contains(e.target))invalidate()});
  dialog.addEventListener('close',()=>{generation++;context=null;results.replaceChildren()});
  for(const trigger of triggers)trigger.addEventListener('click',async()=>{
    form.reset();rows.replaceChildren();addPallet();
    const saved=state.project?.freightmasterDelivery;
    const cp=String(state.project?.location||'').match(/(?:^|\D)(\d{5})(?:\D|$)/);
    field('destination').value=saved?.destination||cp?.[1]||'';
    field('origin').value=saved?.origin||'';
    context={id:cloud.currentProjectId,token:cloud.token,snapshot:snapshot()};
    dialog.showModal();
    const run=generation;
    try{
      const config=await apiFetch('/api/freightmaster/config',{cache:'no-store'});
      if(run!==generation||!dialog.open||!same())return;
      if(!field('origin').value)field('origin').value=config.origin||'';
      if(!config.configured)status.textContent='Clé FreightMaster non configurée. Demander son activation à l’administrateur.';
    }catch(e){if(run===generation&&dialog.open)status.textContent=e.message}
  });
  function paragraph(parent,value){const p=document.createElement('p');p.textContent=value;parent.append(p);return p}
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!same()){status.textContent='Le projet a changé. Fermer puis rouvrir le calcul.';return}
    invalidate();const run=generation;
    const input={origin:field('origin').value.trim(),destination:field('destination').value.trim(),
      pallets:[...rows.children].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(i=>[i.name,Number(i.value)]))),
      services:Object.fromEntries(['private_address','delivery_appointment','tail_lift','small_vehicle'].map(k=>[k,field(k).checked]))};
    if(field('insurance').value!=='')input.insurance=Number(field('insurance').value);
    const geodis=field('geodis').value===''?null:Number(field('geodis').value);
    status.textContent='Recherche des offres FreightMaster…';
    try{
      const data=await apiFetch('/api/freightmaster/quotes',{method:'POST',body:JSON.stringify(input)});
      if(run!==generation||!dialog.open||!same())return;
      status.textContent='Cotation valable jusqu’au '+new Date(data.expiresAt).toLocaleString('fr-FR')+'. Vérifier le prix au moment de la commande.';
      if(!data.offers.length)paragraph(results,'Aucune offre. Demander un devis manuel. '+data.unavailable.join(' · '));
      for(const offer of data.offers){
        const box=document.createElement('div');box.className='card';
        paragraph(box,offer.carrier+' — '+offer.product+' : '+euro(offer.price)+' HT');
        for(const line of offer.lines)paragraph(box,line.label+' : '+euro(line.amount)+' HT');
        for(const n of offer.notices)paragraph(box,n.message||n.code);
        const hayon=input.services.tail_lift&&!offer.notices.some(n=>n.code==='tail_lift_included');
        if(hayon)paragraph(box,'Hayon demandé : coût non inclus ou non confirmé. Saisir le supplément confirmé avant application.');
        if(geodis!==null&&!hayon&&offer.bookable)paragraph(box,'Écart avec votre tarif GEODIS saisi : '+euro(geodis-offer.price)+' HT (positif = économie).');
        if(!offer.bookable){paragraph(box,'Offre non réservable avec ces options.');results.append(box);continue}
        const extra=document.createElement('input');extra.type='number';extra.min='0';extra.step='0.01';extra.placeholder='Supplément hayon confirmé HT';extra.setAttribute('aria-label','Supplément hayon confirmé HT');
        if(hayon)box.append(extra);
        const apply=document.createElement('button');apply.type='button';apply.className='btn primary';apply.textContent='Appliquer au devis HT';
        apply.onclick=()=>{
          if(run!==generation||!same()||Date.parse(data.expiresAt)<=Date.now()){status.textContent='Cotation expirée ou projet modifié : relancer le calcul.';return}
          if(hayon&&(extra.value===''||!extra.checkValidity()||!Number.isFinite(Number(extra.value)))){status.textContent='Confirmer le coût du hayon, même s’il est de 0 €.';return}
          const amount=Math.round((offer.price+(hayon?Number(extra.value):0))*100)/100;
          if(!confirm('Remplacer les frais de port client actuels par '+euro(amount)+' HT ? Aucune réservation ne sera effectuée.'))return;
          state.commercial.shippingFee=amount;
          state.project.freightmasterDelivery={origin:input.origin,destination:input.destination,carrier:offer.carrier,quoteId:data.quoteId,expiresAt:data.expiresAt,amount};
          saveState();renderMarginDashboard();dialog.close();
        };
        box.append(apply);results.append(box);
      }
    }catch(e){if(run===generation&&dialog.open)status.textContent=e.message}
  });
})();
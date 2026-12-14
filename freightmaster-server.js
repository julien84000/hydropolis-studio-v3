'use strict';
// Cotation uniquement. Aucun point d'entrée de réservation.
const URL='https://freightmaster.fr/api/v1/quotes';
function validate(body){
  const fail=message=>{throw new Error(message)};
  const postal=(v,label)=>{if(typeof v!=='string'||!/^\d{5}$/.test(v.trim()))fail(label+' : code postal français à 5 chiffres requis.');return v.trim()};
  const origin=postal(body?.origin,'Entrepôt'), destination=postal(body?.destination,'Livraison');
  if(!Array.isArray(body?.pallets)||!body.pallets.length||body.pallets.length>6)fail('Saisir 1 à 6 lignes de palettes.');
  let count=0;
  const pallets=body.pallets.map(p=>{
    if(!p||typeof p!=='object')fail('Palette invalide.');
    const limits={quantity:6,length_cm:400,width_cm:240,height_cm:220,weight_kg:1500};
    const row={};
    for(const [k,max] of Object.entries(limits)){
      const n=p[k];
      if(typeof n!=='number'||!Number.isFinite(n)||n<=0||n>max||(k==='quantity'&&!Number.isInteger(n)))fail('Palette : quantité, dimensions et poids brut réels requis, dans le gabarit autorisé.');
      row[k]=n;
    }
    count+=row.quantity;
    return row;
  });
  if(count>6)fail('Plus de 6 palettes : demander un devis d’affrètement.');
  const services={};
  for(const k of ['private_address','delivery_appointment','tail_lift','small_vehicle']){
    if(typeof body.services?.[k]!=='boolean')fail('Confirmer les options de livraison.');
    services[k]=body.services[k];
  }
  if(body.insurance!==undefined&&body.insurance!==null){
    if(typeof body.insurance!=='number'||!Number.isFinite(body.insurance)||body.insurance<=0||body.insurance>1000000)fail('Valeur d’assurance invalide.');
    services.insurance={declared_value:body.insurance};
  }
  return {origin:{country:'FR',postal_code:origin},destination:{country:'FR',postal_code:destination},pallets,services};
}
function install(app,{requireAuth,limit,request=fetch,env=process.env}){
  app.get('/api/freightmaster/config',requireAuth,(req,res)=>{
    res.set('Cache-Control','no-store');
    res.json({configured:!!String(env.FREIGHTMASTER_API_KEY||'').trim(),origin:/^\d{5}$/.test(env.FREIGHTMASTER_WAREHOUSE_POSTAL_CODE||'')?env.FREIGHTMASTER_WAREHOUSE_POSTAL_CODE:''});
  });
  app.post('/api/freightmaster/quotes',requireAuth,limit,async(req,res)=>{
    res.set('Cache-Control','no-store');
    let body;
    try{body=validate(req.body)}catch(e){return res.status(400).json({error:e.message})}
    const key=String(env.FREIGHTMASTER_API_KEY||'').trim();
    if(!key)return res.status(503).json({error:'FreightMaster : clé API non configurée sur le serveur.'});
    try{
      const response=await request(URL,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Accept':'application/json','Accept-Language':'fr'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
      let data;
      try{data=await response.json()}catch{data=null}
      if(!response.ok){
        const messages={401:'Clé FreightMaster invalide.',403:'Compte FreightMaster non autorisé.',422:'Envoi hors gabarit ou paramètres refusés. Vérifier les dimensions et demander une cotation manuelle si nécessaire.',429:'Quota FreightMaster atteint. Réessayer ultérieurement.'};
        return res.status(response.status===422?422:response.status===429?429:502).json({error:messages[response.status]||'Cotation FreightMaster indisponible.'});
      }
      if(!data||data.currency!=='EUR'||!Array.isArray(data.offers)||!Number.isFinite(Date.parse(data.expires_at)))return res.status(502).json({error:'Réponse FreightMaster incomplète.'});
      // Pas de nom ni d’adresse de rue envoyés. Ne retourner que les champs de cotation.
      const offers=data.offers.filter(o=>typeof o?.price?.total_excl_vat==='number'&&Number.isFinite(o.price.total_excl_vat)&&o.price.total_excl_vat>=0).map(o=>({
        carrier:String(o.carrier?.name||'Transporteur'),product:String(o.product?.name||''),price:o.price.total_excl_vat,
        bookable:o.bookable===true,notices:(Array.isArray(o.notices)?o.notices:[]).map(n=>({code:String(n?.code||''),message:String(n?.message||'')})),
        lines:(Array.isArray(o.price.lines)?o.price.lines:[]).filter(l=>Number.isFinite(l?.amount)).map(l=>({label:String(l.label||l.code||'Supplément'),amount:l.amount}))
      })).sort((a,b)=>a.price-b.price);
      res.json({quoteId:String(data.quote_id||''),expiresAt:data.expires_at,pickupDate:data.pickup_date||null,offers,unavailable:(Array.isArray(data.unavailable)?data.unavailable:[]).map(n=>String(n?.message||n?.reason||n?.code||'Offre indisponible'))});
    }catch{res.status(502).json({error:'FreightMaster ne répond pas. Aucun tarif estimé automatiquement.'})}
  });
}
module.exports={install,validate};

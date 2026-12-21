/* Recherche locale des sanitaires : aucune donnée du projet n'est envoyée. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.HydroCatalogGuidedBath=api;})(typeof window==='undefined'?null:window,function(){
 'use strict';
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[-’']/g,' ').trim();
 const poses={'Îlot':/\b(?:ilot|pose libre|autoportant(?:e|es|s)?|free ?standing)\b/,Suspendu:/\b(?:suspendu[es]*|sospes[oa]|wall (?:hung|mounted))\b/};
 const families={
  'Sèche-serviettes':/\b(?:seche ?serviettes?|towel warmers?|scaldasalviette)\b/,
  Bidet:/\bbidets?\b/,
  'Meuble lavabo':/\b(?:meubles?(?:\s+(?:sous\s+)?(?:lavabos?|vasques?))?|vanity|vanities)\b/,
  'Vasque':/\b(?:vasques?|lavabos?|washbasins?|basins?|lavab[oi])\b/,
  'Baignoire':/\b(?:baignoires?|bathtubs?|bath tubs?|vasca|vasche)\b/,
  'Receveur':/\b(?:receveurs?|shower trays?|piatto doccia)\b/,
  'WC':/\b(?:wc|cuvettes?|toilettes?|toilets?)\b/
 };
 const materials={
  Noyer:/\b(?:noyer|walnut|nogal|noce)\b/,
  Chêne:/\b(?:chene|oak|roble|rovere)\b/,
  Iroko:/\biroko\b/,
  Céramique:/\b(?:ceramique|ceramic[ao]?)\b/,
  'Solid Surface':/\bsolid surface\b/
 };
 const tones={
  Bleu:/\b(?:bleu(?:e|es|s)?|blue|blu|azul)\b/,Vert:/\b(?:vert(?:e|es|s)?|green|verde)\b/,
  Blanc:/\b(?:blanc(?:he|hes|s)?|white|bianc[oa])\b/,Noir:/\b(?:noir(?:e|es|s)?|black|ner[oa])\b/,
  Gris:/\b(?:gris|grey|gray|grigi[oa])\b/,Beige:/\bbeige\b/,Rose:/\b(?:rose|pink|rosa)\b/,
  Rouge:/\b(?:rouge|red|ross[oa])\b/,Jaune:/\b(?:jaune|yellow|giall[oa])\b/,
  Orange:/\b(?:orange|arancione)\b/,Violet:/\b(?:violet(?:te)?|purple|viola)\b/,
  Brun:/\b(?:brun(?:e)?|marron|brown)\b/
 };
 // The variant's documented surface, not a property inferred from its colour.
 const surfaces={
  Mat:/\b(?:mat(?:e|es|s)?|matt|matte|opac[oa])\b/,
  Brillant:/\b(?:brillant(?:e|es|s)?|glossy?|lucid[oa])\b/
 };
 const energies={
  'Électrique':{re:/\b(?:electriques?|electric)\b/,value:'electrique'},
  'Hydraulique':{re:/\b(?:hydrauliques?|eau chaude|chauffage central)\b/,value:'eau-chaude'},
  'Mixte':{re:/\b(?:mixtes?|dual fuel)\b/,value:'mixte'},
  'Ventilé':{re:/\b(?:ventile[es]*|soufflant[es]*)\b/,value:'ventile'}
 };
 const power=/\b((?:[1-9]\d{0,2}(?:\s\d{3})+|\d+)(?:[.,]\d+)?)\s*(watts?|w|kilowatts?|kw)\b/g;
 function parse(raw){
  const q=norm(raw);
  if(/\b(?:mitigeurs?|melangeurs?|robinet\w*|carrelage\w*|thermostati\w*|caniveaux?)\b/.test(q))return null;
  let found=Object.entries(families).filter(([,re])=>re.test(q));
  if(found.some(([k])=>k==='Meuble lavabo'))found=found.filter(([k])=>k!=='Vasque');
  if(!found.length)return null;
  if(found.length!==1||/\b(?:sans|pas|ou|hors|avec|minimum|maximum)\b/.test(q))return {valid:false,unsupported:true};
  const matchRe=(dictionary)=>Object.entries(dictionary).filter(([,re])=>re.test(q));
  const m=matchRe(materials),t=matchRe(tones),f=matchRe(surfaces);
  if(m.length>1||t.length>1||f.length>1)return {valid:false,unsupported:true};
  const pose=matchRe(poses);
  if(pose.length>1||(found[0][0]==='Sèche-serviettes'&&(pose.length||m.length)))return {valid:false,unsupported:true};
  const towel=found[0][0]==='Sèche-serviettes';
  const energy=towel?Object.entries(energies).filter(([,v])=>v.re.test(q)):[];
  const powers=towel?[...q.matchAll(power)]:[];
  if(energy.length>1||powers.length>1)return {valid:false,unsupported:true};
  const watts=powers.length?Math.round(Number(powers[0][1].replace(/\s/g,'').replace(',','.'))*(powers[0][2].startsWith('k')?1000:1)*1e9)/1e9:null;
  if(watts!==null&&(!Number.isSafeInteger(watts)||watts<1||watts>100000))return {valid:false,unsupported:true};
  const baseTail=towel?q.replace(power,' '):q;
  const tail=[...found,...pose,...m,...t,...f,...energy.map(([k,v])=>[k,v.re])].reduce((s,[,re])=>s.replace(new RegExp(re.source,'g'),' '),baseTail)
   .replace(/\b(?:je|veux|voudrais|cherche|recherche|souhaite|un|une|du|de|des|la|le|en|pour|salle|bain|bains|couleur|finition|essence)\b/g,'').replace(/[\s.,!?]+/g,'');
  if(tail)return {valid:false,unsupported:true};
  const filters={bathFamily:[found[0][0]]};
  if(pose.length)filters.bathPose=[pose[0][0]];
  if(m.length)filters.bathMaterial=[m[0][0]];
  if(t.length)filters.bathColor=[t[0][0]];
  if(f.length)filters.bathSurface=[f[0][0]];
  if(energy.length)filters.bathEnergy=[energy[0][0]];
  if(watts!==null)filters.bathPower=[watts+' W'];
  return {valid:true,filters};
 }
 function powerWatts(filters){return filters.bathPower?.length?parseInt(filters.bathPower[0],10):0;}
 function matchesHeat(p,filters){
  const energy=filters.bathEnergy?.[0], watts=powerWatts(filters);
  return (!energy||p.energy===energies[energy]?.value)&&(!watts||p.powerW===watts);
 }
 function matches(p,filters){
  if(!p?.reference||!filters.bathFamily?.[0])return false;
  const category=norm([p.category,p.productType].filter(Boolean).join(' '));
  const name=norm(p.designation),tag=filters.bathFamily[0];
  if(tag==='Bidet'&&(!/^bidet\b/.test(name)||families.WC.test(name)||!/bidet|wc|sanitari|toilet/.test(category)))return false;
  if(tag==='Sèche-serviettes'&&(
    !/^(?:radiateur )?(?:seche ?serviettes?|towel warmer|scaldasalviette)\b/.test(name)||
    !(/\b(?:radiateurs?|chauffage|seche ?serviettes?)\b/.test(category)||
      (p.manufacturer==='Dornbracht'&&category==='autres'))
  ))return false;
  const pose=filters.bathPose?.[0];
  if(pose){
   const evidence=norm([p.collection,p.installation,p.productType,name].join(' '));
   if(!poses[pose]?.test(evidence)||/\b(?:encastr\w*|a poser|au sol|a terra)\b/.test(evidence))return false;
   if(tag==='Baignoire'&&(!/bain|bath|vasc/.test(category)||! /^(baignoire|vasca|bathtub)\b/.test(name)))return false;
  }
  const noAccessory=/\b(?:accessoire\w*|kit|visserie|bonde|vidage|siphon|fixation|caisson lateral|demi colonne|pieces detachees|abattant|seat|complement|plateau seul)\b/;
  // In robinetterie, « Lavabo » is a usage, not the identity of the article.
  const identity=norm([p.category,p.productType,p.designation,p.originalDescription,p.originalDescriptionIT].filter(Boolean).join(' '));
  const tapsAndParts=/\b(?:robinet\w*|robinett\w*|rubinett\w*|taps?|faucets?|mixers?|mitigeur\w*|melangeur\w*|miscelator\w*|batteria|batterie|thermosta\w*|cartucc\w*|cartouche\w*|piastr\w*|placche\w*|flush plates?|soap dispensers?|spouts?|bocca|becs?|sifon\w*|siphon\w*|traps?|plaque de commande|corps d encastrement|raccord\w*)\b/;
  if(tapsAndParts.test(identity))return false;
  // Generic "Article" rows can describe a showroom display or a spare named for
  // its compatible basin. Match the part wording, not the basin it mentions.
  const auxiliary=/^(?:display for|framework for|(?:lateral )?(?:(?:right|left) )?towel rails? for|(?:[a-z0-9]+ )?(?:steel frame(?: mini)? for|double washbasin frame|washbasin painted steel framework))\b|\bdrain with ceramic cap for\b/;
  if(auxiliary.test(name))return false;
  if(noAccessory.test(category)||/^(?:bonde|siphon|kit|jeu|fixation|abattant|compl[eé]ment|demi colonne|plateau)\b/.test(name))return false;
  // Some feeds group bidets and toilets under "WC". The actual item wins
  // over the broad category; WC lavants with a bidet function remain WC.
  const itemName=norm([p.designation,p.productType,p.originalDescription,p.originalDescriptionIT].filter(Boolean).join(' '));
  if(tag==='WC'&&/\b(?:bidets?|bidetsuspendu)\b/.test(itemName)&&!families.WC.test(itemName))return false;
  if(tag==='Vasque'){
   // In the Nicolazzi feed, the exact category "Lavabo" is a plumbing usage.
   if(norm(p.manufacturer)==='nicolazzi'&&!/^vasques?\b/.test(category))return false;
   if(families['Meuble lavabo'].test(category)||/\b(?:bidet|colonne seule|pedestal only|sans lavabo)\b/.test(name))return false;
   if(!families.Vasque.test(name)&&!(p.manufacturer==='Ceramica Cielo'&&/^lavabo\b/.test(category)))return false;
  }
  // The official Galassia tree replaces the French tariff category "WC"
  // with "Sanitari..." and labels certain verified toilet bowls "Vaso ...".
  const galassiaWc=tag==='WC'&&p.manufacturer==='Galassia'&&p.officialStructureVerified===true&&
   /^sanitari\b/.test(norm(p.manufacturerFamily))&&/^vaso\s+(?:sospeso|a terra|con (?:scarico|cassetta))\b/.test(norm(p.manufacturerModel));
  if(!galassiaWc&&!families[tag].test(category)&&!families[tag].test(name))return false;
  const mat=filters.bathMaterial?.[0];
  if(mat&&!materials[mat]?.test(norm([p.naWood,p.material,p.finish].filter(Boolean).join(' '))))return false;
  return matchesHeat(p,filters)&&matchesFinish(p,filters);
 }
 function matchesFinish(p,filters){
  const tone=filters.bathColor?.[0];
  const finish=norm([p.finish,p.color,p.colour,p.variantName].filter(Boolean).join(' '));
  const surface=filters.bathSurface?.[0];
  if(surface){
   const exact=Object.keys(surfaces).filter(k=>surfaces[k].test(finish));
   if(exact.length!==1||exact[0]!==surface)return false;
  }
  // Cielo's own Le Acque swatch: Oltremare is dark blue (e.g. SHCOLAR60 technical sheet).
  const isCieloBlue=p.manufacturer==='Ceramica Cielo'&&/\boltremare\b/.test(finish);
  if(!tone)return true;
  const colors=Object.keys(tones).filter(k=>tones[k].test(finish));
  if(isCieloBlue&&!colors.includes('Bleu'))colors.push('Bleu');
  return colors.length===1&&colors[0]===tone;
 }
 return {parse,matches,matchesFinish,matchesHeat,powerWatts,labels:{bathPose:"Pose",bathFamily:'Famille',bathMaterial:'Matière',bathColor:'Couleur',bathSurface:'Aspect',bathEnergy:'Énergie',bathPower:'Puissance'}};
});

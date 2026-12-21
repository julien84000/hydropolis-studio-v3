"use strict";
const assert=require("node:assert/strict");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const catalogue=require("../public/sanycces-catalogue.json");
const media=require("../public/sanycces-finish-media.json");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try{for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:900}});
  await p.route("**/*",route=>{
   const u=new URL(route.request().url());
   if(u.pathname==="/sanycces-catalogue.json")return route.fulfill({json:catalogue});
   if(u.pathname==="/sanycces-finish-media.json")return route.fulfill({json:media});
   if(u.pathname==="/sanycces-ui/dedal-manettes.png")return route.fulfill({path:require.resolve("../public/sanycces-ui/dedal-manettes.png")});
   if(u.pathname.endsWith(".json"))return route.fulfill({json:[]});
   if(u.origin==="https://studio.test")return route.fulfill({contentType:"text/html; charset=utf-8",body:"<meta charset='utf-8'>"});
   return route.fulfill({contentType:"image/svg+xml",body:"<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'/>"});
  });
  await p.goto("https://studio.test/");
  // Tabler's Reboot floats legends and clears only the immediate sibling.
  // On the finish axis that sibling is a hidden options grid.
  await p.addStyleTag({content:"legend{float:inline-start;width:100%;padding:0}legend+*{clear:left}"});
  await p.addStyleTag({path:require.resolve("../public/sanycces-configurator.css")});
  await p.addStyleTag({path:require.resolve("../public/configurator-visual-rollout-2.css")});
  await p.addScriptTag({path:require.resolve("../public/sanycces-configurator.js")});
  const open=id=>p.evaluate(modelId=>SanyccesConfigurator.open("",{modelId,onAdd:r=>{window.saved=r;return true;}}),id);
  const info=p.locator(".sanycces-info");
  const cards=info.locator(".sanycces-variant-card");
  await open("dedal-basin-mixer");
  await cards.filter({hasText:"MNO555"}).click();
  const swatch=p.getByRole("button",{name:"Choisir BM Noir mat",exact:true});
  await swatch.waitFor();
  const layout=await swatch.evaluate(button=>{
    const field=button.closest("fieldset");
    const box=el=>el.getBoundingClientRect();
    const legend=box(field.querySelector("legend")), grid=box(button.parentElement), bounds=box(field);
    return {
      below:grid.top>=legend.bottom-1,
      aligned:Math.abs(grid.left-legend.left)<=1,
      inside:[...button.parentElement.querySelectorAll("button:not([hidden])")].every(el=>box(el).left>=bounds.left-1&&box(el).right<=bounds.right+1)
    };
  });
  assert.deepEqual(layout,{below:true,aligned:true,inside:true},"Les pastilles Dedal doivent rester sous Finition, sans découpe ("+width+" px)");
  await swatch.click();
  assert.match(await info.locator(".sanycces-choice-price").innerText(),/MNO555BM.*305/);
  await open("dedal-wall-mounted-basin-mixer-o");
  await cards.first().waitFor();
  assert.equal(await cards.count(),6);
  assert.equal(await cards.locator(".sanycces-dedal-handle img").count(),6);
  const labels=await cards.allTextContents();
  for(const label of labels)assert.match(label,/Bec 19 cm/);
  assert.match(labels.join(" "),/Moletée diamant.*Rosaces.*Stries verticales.*Levier à tige.*Plaque unique/s);
  await cards.filter({hasText:"MEN055S19"}).click();
  assert.equal(await cards.filter({hasText:"MEN055S19"}).getAttribute("aria-pressed"),"true");
  await p.getByRole("button",{name:"Choisir RG Doré rose brossé",exact:true}).click();
  await p.getByRole("button",{name:"Ajouter au devis",exact:true}).click();
  const saved=await p.evaluate(()=>window.saved);
  assert.deepEqual(saved.map(r=>[r.reference,r.price]),[["MEN055S19RG",389],["MEN000",169]]);
  assert.deepEqual(saved[0].sanyccesVariant.options,["MEN055S19"]);
  assert.match(saved[0].designation,/Plissé.*Bec 19 cm.*Plaque unique/);
  for(const [model,base] of [["horizontal-wall-mounted-thermostatic-2-ways-shower-mixer","TH5"],["wall-mounted-shower-mixer-2-ways","MH2D"],["dedal-wall-mounted-shower-mixer-o","MH2D"]]){
   await open(model);
   await cards.first().waitFor();
   assert.equal(await cards.count(),6);
   const suffix=model==="dedal-wall-mounted-shower-mixer-o"?"O":"";
   for(const [code,marker,label] of [["555","diamond","Moletée diamant"],["055","fluted","Stries verticales"],["005","pin","Levier à tige"]]){
    for(const kit of ["","K"]){
     const key=(kit?"Kit · ":"")+base+code+suffix+kit;
     const card=info.locator('.sanycces-variant-card[data-option-value="'+key+'"]');
     assert.ok((await card.innerText()).includes(label+" · "+(kit?"Version avec kit":"Version de base")));
     const icon=card.locator('[data-handle="'+marker+'"] img');
     const dimensions=await icon.evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight];});
     assert.deepEqual(dimensions,[599,178]);
    }
   }
   if(base==="TH5"){
    await info.locator('.sanycces-variant-card[data-option-value="Kit · TH5005K"]').click();
    await p.getByRole("button",{name:"Choisir CR Chromé",exact:true}).click();
    assert.match(await info.locator(".sanycces-choice-price").innerText(),/TH5005CRK.*1[\s\u202f]?093/);
   }
  }
  await open("loop-exposed-shower-thermostatic-mixer");
  await cards.first().waitFor();
  assert.match(await cards.filter({hasText:"TDU011KS"}).innerText(),/Commande Loop K\s+Kit douchette · flexible silicone/);
  assert.match(await cards.filter({hasText:/TDU001$/}).innerText(),/Sans kit douchette/);
  await open("style-pivot-door");
  await cards.first().waitFor();
  assert.equal(await cards.count(),4);
  assert.match(await cards.first().innerText(),/Largeur nominale 70 cm\s+Verre transparent · pose 66–70 cm.*MP101070/s);
  await open("slim-sliding-door");
  const list=info.getByLabel("Version / dimension",{exact:true});
  await list.waitFor();
  assert.equal(await cards.count(),0);
  assert.match(await list.locator('option[value="MP150092 · transparent"]').innerText(),/Largeur 90–92 cm/);
  assert.match(await list.locator('option[value="MP150180 · transparent"]').innerText(),/Largeur 178–180 cm · hauteur 200 cm/);
  assert.doesNotMatch(await list.locator('option[value="MP152092 · pour latéral"]').innerText(),/90–92 cm/);
  await open("slim-pivot-door");
  const mode=info.getByRole("group",{name:"Type de vitrage et dimensions"});
  const standard=info.getByLabel("Version / dimension",{exact:true});
  await standard.waitFor();
  assert.match(await standard.locator('option[value="MP151100 · transparent"]').innerText(),/Largeur 98–100 cm · hauteur 200 cm.*cote A1 : 98–99 cm/);
  await standard.selectOption("MP151100 · transparent");
  await info.getByRole("button",{name:"Choisir CR Chromé",exact:true}).click();
  assert.match(await info.locator("details:not([hidden]) .sanycces-choice-price").innerText(),/MP151100CR.*641/);
  await mode.getByRole("button",{name:"Sur mesure · choix du verre",exact:true}).click();
  const customSlim=info.locator(".sanycces-single-custom");
  assert.equal(await standard.isVisible(),false);
  await customSlim.getByLabel("Largeur de pose A (cm)",{exact:true}).fill("100");
  await customSlim.getByLabel("Hauteur H (cm)",{exact:true}).fill("200");
  assert.equal(await customSlim.locator('button[aria-label="Choisir Miroir"]').count(),0);
  await customSlim.getByRole("button",{name:"Choisir Ice Fume",exact:true}).click();
  await customSlim.getByRole("button",{name:"Choisir CR Chromé",exact:true}).click();
  await customSlim.getByRole("button",{name:"Ajouter la paroi au devis"}).click();
  const savedSlim=await p.evaluate(()=>window.saved);
  assert.equal(savedSlim.reference,"MP151");assert.equal(savedSlim.price,2000);
  assert.equal(savedSlim.finish,"Ice Fume · CR Chromé");
  for(const [model,ref,w,glass,total] of [
   ["single-fixed-panel","MP905","130","Fumé",1228],
   ["single-swing-door-shower-enclosure","MP920","90","Ice Fume",1361],
   ["single-double-swing-door","MP930","90","Coffee",1092],
   ["single-combi-door-shower-enclosure","MP925","120","Transparent",999],
   ["single-central-swing-door","MP935","200","Transparent",1693],
   ["double-swing-door-with-fixed-panels","MP940","200","Transparent",1870]
  ]){
   await open(model);
   const custom=model==="single-fixed-panel"?info.locator(".sanycces-single-custom"):info.locator(".sanycces-single-custom:not([hidden])");
   const add=custom.getByRole("button",{name:"Ajouter la paroi au devis"});
   if(model==="single-fixed-panel")await info.getByRole("group",{name:"Type de vitrage et dimensions"}).getByRole("button",{name:"Sur mesure · choix du verre",exact:true}).click();
   assert.equal(await add.isDisabled(),true);
   await custom.getByLabel("Largeur de pose A (cm)",{exact:true}).fill(w);
   await custom.getByLabel("Hauteur H (cm)",{exact:true}).fill("200");
   await custom.getByRole("button",{name:"Choisir "+glass,exact:true}).click();
   await custom.getByRole("button",{name:"Choisir CR Chromé",exact:true}).click();
   if(model==="single-fixed-panel")await custom.getByLabel("Fixation",{exact:true}).selectOption("0");
   assert.equal(await add.isEnabled(),true);
   await add.click();
   const saved=await p.evaluate(()=>window.saved);
   assert.equal(saved.reference,ref);assert.equal(saved.price,total);
   assert.equal(saved.sanyccesCustom.width,Number(w));assert.equal(saved.sanyccesCustom.height,200);
   assert.equal(saved.finish,glass+" · CR Chromé");
  }
  await open("double-swing-door-with-fixed-panels");
  const mp940=info.locator(".sanycces-single-custom");
  const range=mp940.getByLabel("Tranches de largeur du fabricant",{exact:true});
  assert.equal(await range.locator("option").count(),11);
  assert.match(await range.locator("option").last().innerText(),/230–240 cm · barres articulées/);
  await mp940.getByLabel("Largeur de pose A (cm)",{exact:true}).fill("250");
  await mp940.getByLabel("Hauteur H (cm)",{exact:true}).fill("210");
  assert.match(await mp940.locator(".sanycces-choice-price").innerText(),/Largeur 250 cm hors tarif.*Hauteur 210 cm hors tarif/);
  assert.equal(await mp940.getByRole("button",{name:"Ajouter la paroi au devis"}).isDisabled(),true);
  await range.selectOption("6");
  assert.equal(await mp940.getByLabel("Largeur de pose A (cm)",{exact:true}).inputValue(),"");
  await mp940.getByLabel("Largeur de pose A (cm)",{exact:true}).fill("205");
  await mp940.getByLabel("Hauteur H (cm)",{exact:true}).fill("200");
  assert.match(await mp940.innerText(),/Barres articulées de 100 cm max. incluses/);
  await open("slim-sliding-door");
  await info.getByLabel("Version / dimension",{exact:true}).selectOption("MP152092 · pour latéral");
  await info.getByRole("button",{name:"Choisir CR Chromé",exact:true}).click();
  assert.equal(await info.getByRole("button",{name:"Ajouter au devis",exact:true}).isVisible(),false);
  await info.getByLabel("Panneau de retour",{exact:true}).selectOption("MP150070LCR");
  await info.getByRole("button",{name:"Ajouter au devis",exact:true}).click();
  const standardAssembly=await p.evaluate(()=>window.saved);
  assert.deepEqual(standardAssembly.map(x=>[x.reference,x.price]),[["MP152092CR",595],["MP150070LCR",303]]);
  await open("slim-pivot-door");
  await info.getByRole("group",{name:"Type de vitrage et dimensions"}).getByRole("button",{name:"Sur mesure · choix du verre",exact:true}).click();
  const pivotCustom=info.locator(".sanycces-single-custom");
  await pivotCustom.getByLabel("Montage",{exact:true}).selectOption("custom-MP150L");
  await pivotCustom.getByLabel("Largeur de pose A1 (cm)",{exact:true}).fill("99");
  await pivotCustom.getByLabel("Largeur du panneau ou de l’aile (cm)",{exact:true}).fill("80");
  await pivotCustom.getByLabel("Hauteur H (cm)",{exact:true}).fill("200");
  await pivotCustom.getByRole("button",{name:"Choisir Ice Fume",exact:true}).click();
  await pivotCustom.getByRole("button",{name:"Choisir CR Chromé",exact:true}).click();
  await pivotCustom.getByRole("button",{name:"Ajouter la paroi au devis",exact:true}).click();
  const customAssembly=await p.evaluate(()=>window.saved);
  assert.deepEqual(customAssembly.map(x=>[x.reference,x.price,x.sanyccesCustom.height]),[["MP151",2000,200],["MP150L",1129,200]]);
  await p.close();
 }}finally{await browser.close();}
 console.log("Libellés, pictogrammes, choix exact et prix inchangés : Dedal, Loop et parois sur mobile et ordinateur.");
})().catch(err=>{console.error(err);process.exitCode=1;});

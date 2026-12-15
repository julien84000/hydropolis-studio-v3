"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const js=fs.readFileSync(path.resolve(__dirname,"../public/app.js"),"utf8");
const scoped=js.slice(js.indexOf("const manufacturerGridFilters="),js.indexOf("function renderCatalog("));
const data=require("../public/sanycces-catalogue.json"),duna=require("../public/sanycces-options/duna-basin-options.json");
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});
 try{for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:900}});
   await p.route("**/*",route=>route.fulfill({json:route.request().url().endsWith("sanycces-catalogue.json")?data:route.request().url().endsWith("duna-basin-options.json")?duna:[]}));
   await p.goto("https://studio.test/");
   await p.setContent("<select id='targetRoom'><option value='r'>r</option></select><div id='results'></div><div id='resultCount'></div>");
   await p.addScriptTag({path:path.resolve(__dirname,"../public/sanycces-options.js")});
   await p.addScriptTag({path:path.resolve(__dirname,"../public/sanycces-configurator.js")});
   await p.evaluate(code=>{
    const cloud={token:"",currentProjectId:null};
    const $=s=>document.querySelector(s),esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;"),euro=x=>x+" €";
    const roomById=()=>({id:"r",title:"Pièce test"}),normalizedRoomId=x=>x,manufacturerGridState={page:0,request:0},fillSelect=()=>{},toast=()=>{};
    const addSanyccesToProject=items=>{window.savedDuna=items;return true;};
    window.draw=q=>manufacturerGridPage("Sanycces",q,$("#results"),$("#resultCount"));
    function renderCatalog(){window.draw("");}
    eval(code+"\nwindow.draw('');");
   },scoped);
   await p.locator("article").nth(31).waitFor();
   assert.equal(await p.locator("article").count(),32);
   assert.match(await p.locator("#resultCount").innerText(),/262/);
   await p.getByRole("button",{name:"Suivant",exact:true}).click();
   await p.getByText("Page 2 / 9").waitFor();
   await p.evaluate(()=>window.draw("LV301D43WM"));
   const card=p.locator('article[data-reference="LV301D43WM"]');
   await card.waitFor();assert.match(await card.innerText(),/435 € HT/);
   await card.getByRole("button",{name:"Voir le modèle"}).click();
   await p.getByRole("heading",{name:"Duna · vasque",exact:true}).waitFor();
   await p.getByRole("button",{name:"Fermer",exact:true}).click();
   for(const [code,other,title,basin,support,expected] of [
     ["PILV301UWM","PILV301ORB","mural","LV401D43CA","PILV301UCMA",3575],
     ["PILV301ORB","PILV301UWM","autoportant","LV301D43WM","PILV301ORB",2800],
   ]){
    await p.evaluate(q=>window.draw(q),code);
    await p.locator('article[data-reference="'+code+'"]').getByRole("button",{name:"Voir le modèle"}).click();
    await p.getByRole("heading",{name:"Duna · vasque sur piédestal "+title,exact:true}).waitFor();
    await p.getByRole("radio",{name:new RegExp(basin+"$")}).check();
    assert.equal(await p.getByRole("radio",{name:new RegExp(other+"$")}).count(),0);
    const add=p.getByRole("button",{name:"Ajouter la configuration au devis"});
    assert.equal(await add.isDisabled(),true);
    await p.getByRole("radio",{name:new RegExp(support+"$")}).check();
    if(support.endsWith("CMA")){
     assert.equal(await add.isDisabled(),true);
     await p.getByLabel(new RegExp("RAL / NCS.*"+support)).fill("RAL 9016");
    }
    await p.getByRole("checkbox",{name:/Étagère Duna · marbre de Carrare/}).check();
    await add.click();
    const records=await p.evaluate(()=>window.savedDuna);
    assert.deepEqual(records.map(x=>x.reference),[basin,support,"ACLV40102CA"]);
    assert.equal(records.reduce((sum,x)=>sum+x.price,0),expected);
    assert.ok(records[0].technicalSheetUrl&&records[1].technicalSheetUrl&&records[0].technicalSheetUrl!==records[1].technicalSheetUrl);
   }
   await p.setContent("<section class='galassia-launcher' data-scoped-manufacturer><button class='btn ghost' data-open-scoped>Configurer IRSAP</button></section>");
   const theme=fs.readFileSync(path.resolve(__dirname,"../public/index.html"),"utf8");
   for(const [,file] of theme.matchAll(/<link rel="stylesheet" href="([^"]+\.css)[^"]*">/g)){
     if(!file.startsWith("http"))await p.addStyleTag({path:path.resolve(__dirname,"../public",file)});
   }
   await p.waitForFunction(()=>getComputedStyle(document.querySelector("[data-open-scoped]")).backgroundColor==="rgb(41, 76, 57)");
   const styles=await p.getByRole("button",{name:"Configurer IRSAP"}).evaluate(el=>({bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el).color,h:el.offsetHeight}));
   assert.equal(styles.bg,"rgb(41, 76, 57)");
   assert.equal(styles.fg,"rgb(255, 255, 255)");
   assert.ok(styles.h>=44);
   await p.close();
 }}finally{await b.close();}
 console.log("Sanycces : liste standard 262 modèles, pagination, référence à 435 € HT, ouverture de la fiche en bureau/mobile.");
})().catch(err=>{console.error(err);process.exitCode=1;});

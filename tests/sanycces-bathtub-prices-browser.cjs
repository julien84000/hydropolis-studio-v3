"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const js=fs.readFileSync(path.resolve(__dirname,"../public/app.js"),"utf8");
const scoped=js.slice(js.indexOf("const manufacturerGridFilters="),js.indexOf("function renderCatalog("));
const data=require("../public/sanycces-catalogue.json");
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]});
 try{for(const width of [390,1440]){
   const p=await b.newPage({viewport:{width,height:900}});
   await p.route("**/*",route=>route.fulfill({json:route.request().url().endsWith("sanycces-catalogue.json")?data:[]}));
   await p.goto("https://studio.test/");
   await p.setContent("<select id='targetRoom'><option value='r'>r</option></select><div id='results'></div><div id='resultCount'></div>");
   await p.addScriptTag({path:path.resolve(__dirname,"../public/sanycces-configurator.js")});
   await p.evaluate(code=>{
    const cloud={token:"",currentProjectId:null};
    const $=s=>document.querySelector(s),esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;"),euro=x=>x+" €";
    const roomById=()=>null,normalizedRoomId=x=>x,manufacturerGridState={page:0,request:0},fillSelect=()=>{},toast=()=>{};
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
   await p.evaluate(()=>window.draw("BN125150075WG"));
   const bathtub=p.locator('article[data-reference="BN125150075WG"]');
   await bathtub.waitFor();assert.match(await bathtub.innerText(),/1595 € HT/);
   await bathtub.getByRole("button",{name:"Voir le modèle"}).click();
   await p.getByRole("heading",{name:"Trento · baignoire",exact:true}).waitFor();
   await p.getByRole("combobox",{name:"Dimensions",exact:true}).selectOption("150 × 75 cm");
   await p.getByRole("combobox",{name:"Finition",exact:true}).selectOption("Blanc brillant");
   assert.match(await p.locator(".sanycces-info details").innerText(),/BN125150075WG.*1\s?595,00/);
   await p.close();
 }
 }finally{await b.close();}
 console.log("Baignoires Sanycces : recherche par référence depuis la liste et choix exact dans le configurateur, 390/1440.");
})().catch(err=>{console.error(err);process.exitCode=1;});

const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const root=path.join(__dirname,"../public");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]});
 try {
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}});
  page.setDefaultTimeout(7500);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{
   const u=new URL(route.request().url()), filename=path.join(root,u.pathname);
   if(u.origin==="https://studio.test" && /\.(css|js|json)$/.test(filename) && fs.existsSync(filename))return route.fulfill({path:filename,...(filename.endsWith(".js")?{contentType:"application/javascript; charset=utf-8"}:{})});
   if(u.origin==="https://studio.test")return route.fulfill({contentType:"text/html",body:[...html.matchAll(/<link rel="stylesheet" href="([^"]+\.css)[^"]*">/g)].filter(m=>!m[1].startsWith('http')).map(m=>'<link rel="stylesheet" href="/'+m[1]+'">').join('')+'<meta charset="utf-8"><button id="sany">Sanycces</button><script src="/sanycces-options.js"></script><script src="/sanycces-configurator.js"></script>'});
   return route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>'});
  });
  await page.goto("https://studio.test/");
  await page.evaluate(()=>document.querySelector("#sany").onclick=()=>SanyccesConfigurator.open("",{roomName:"Test",onAdd:r=>{window.saved=r;return true;}}));
  const open=()=>page.locator("#sany").click();
  const search=async(family,term)=>{await page.getByRole("button",{name:family,exact:true}).click();await page.getByRole("searchbox").fill(term);};
  const expectPrice=async n=>assert.match(await page.locator("#sanycces-option-total").innerText(),new RegExp(n));
  const add=()=>page.getByRole("button",{name:"Ajouter la configuration au devis",exact:true});
  await open();await search("Vasques","duna");
  await page.locator(".sanycces-product").filter({hasText:"Duna · vasque"}).first().click();
  await page.getByRole("radio",{name:"Blanc mat LV301D43WM",exact:true}).check();
  assert.ok(await page.getByRole("checkbox",{name:/Étagère Duna · marbre de Carrare/}).isDisabled());
  await page.getByRole("radio",{name:/Piédestal adossé au mur · blanc mat PILV301UWM/}).check();
  await page.getByRole("checkbox",{name:/Étagère Duna · marbre de Carrare/}).check();
  await expectPrice("1\\s?755,00"); await add().click();
  assert.deepEqual(await page.evaluate(()=>window.saved.map(r=>r.reference)),["LV301D43WM","PILV301UWM","ACLV40102CA"]);
  await open();await search("Baignoires","duna");
  await page.locator(".sanycces-product").filter({hasText:"Duna · baignoire"}).first().click();
  await page.getByRole("radio",{name:"Blanc mat BN301160075WM",exact:true}).check();
  await page.getByRole("radio",{name:/Pieds en chêne PIBN301RB/}).check();
  await expectPrice("4\\s?120,00");await add().click();
  await open();await search("Baignoires","duna");
  await page.locator(".sanycces-product").filter({hasText:"Duna Ofuro · baignoire"}).first().click();
  await page.getByRole("radio",{name:"Blanc mat BN301130075WM",exact:true}).check();
  await page.getByRole("checkbox",{name:/Marche d’accès Duna/}).check();
  await expectPrice("3\\s?630,00");await add().click();
  await open();await search("Vasques","cosenza");
  await page.locator(".sanycces-product").filter({hasText:/cosenza/i}).first().click();
  const cta=page.locator("button.sanycces-add").first();
  await page.mouse.move(1,1);
  const css=await cta.evaluate(el=>({bg:getComputedStyle(el).backgroundColor,color:getComputedStyle(el).color,visible:!!el.offsetHeight}));
  assert.deepEqual(css,{bg:"rgb(41, 76, 57)",color:"rgb(255, 255, 255)",visible:true});
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log("Duna vasque, Duna 160, Ofuro et bouton Ajouter contrasté sur 390 et 1440 px.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

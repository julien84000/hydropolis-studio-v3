const {test}=require("node:test");
const assert=require("node:assert/strict");
const clou=require("../public/clou-configurator.js");
const rows=Array.from({length:5},(_,i)=>require("../public/clou/catalog-"+(i+1)+".json")).flat();
const product=ref=>rows.find(p=>p.reference===ref);
test("rattache les sous-familles exactes sur toutes les sections à niveaux",()=>{
 const groups=[
 ["Lavabos","lavabos",71],["Lavabos","meubles-salle-de-bains-fr",43],["Lave-mains","ensembles-lave-mains",28],
 ["Meubles","meubles-toilette",22],["Robinets, bondes et siphons","koudwaterkranen-fr",62],["Accessoires","porte-balais",33]];
 for(const [family,sub,count] of groups)assert.equal(clou.scoped(rows,family,sub).length,count);
 assert.equal(clou.scoped(rows,"Lavabos","meubles-salle-de-bains-fr").some(p=>p.reference==="CL/02.27011"),false);
 assert.equal(clou.scoped(rows,"Lavabos","lavabos").some(p=>p.reference==="CL/02.27011"),true);
});
test("combine les critères sur une référence et exclut une dimension ou un poids inconnu",()=>{
 const criteria={q:"CL/02.27011",series:"First",color:"blanc mat",material:"aluite",widthMin:84,widthMax:84,depthMin:38,depthMax:38,weightMin:9,weightMax:9};
 assert.deepEqual(clou.scoped(rows,"Lavabos","lavabos",criteria).map(p=>p.reference),["CL/02.27011"]);
 assert.deepEqual(clou.scoped(rows,"Lavabos","lavabos",{...criteria,widthMax:83}),[]);
 assert.equal(clou.facet(product("CL/03.13300.055")).weight,undefined);
 assert.equal(clou.scoped([product("CL/03.13300.055")],"Lave-mains","",{weightMin:0}).length,0);
 assert.equal(clou.facet(product("CL/05.60020")).height,55);
 assert.equal(clou.photoUrl("CL/02.27011"),"/api/clou/photo?ref=CL%2F02.27011");
});
class Node {
 constructor(tag){this.tagName=tag;this.textContent="";this.children=[];this.handlers={};this.attributes={};}
 get childElementCount(){return this.children.length;}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 setAttribute(key,value){this.attributes[key]=value;}
 getAttribute(key){return this.attributes[key]??this[key];}
 addEventListener(key,fn){this.handlers[key]=fn;}
 showModal(){this.open=true;}
 close(){this.open=false;this.handlers.close?.();}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
}
const all=n=>[n,...n.children.flatMap(all)];
const find=(n,text,tag)=>all(n).find(e=>(!tag||e.tagName===tag)&&e.textContent===text);
test("parcours visuel : famille > deux tuiles > filtre exact > ajout et fermeture",async()=>{
 const body=new Node("body");globalThis.document={body,createElement:t=>new Node(t)};
 try{
  let added;
  clou.open(rows,p=>{added=p;return true;},null,"Salle d’eau");
  let d=body.children[0];
  find(d,"Lavabos","strong").parent.onclick();
  assert.ok(find(d,"Meubles salle de bains","strong"));
  find(d,"Lavabos","strong").parent.onclick();
  const search=all(d).find(e=>e.type==="search");search.value="CL/02.27011";search.oninput();
  assert.ok(find(d,"1 référence"));
  assert.equal(find(d,"CL/02.27011","strong").parent.children[1].src,"/api/clou/photo?ref=CL%2F02.27011");
  assert.ok(find(d,"l 84 · P 38 · H 9 cm"));
  await find(d,"Ajouter au projet","button").onclick();
  assert.equal(added.reference,"CL/02.27011");
  assert.equal(body.children.length,0);
 }finally{delete globalThis.document;}
});

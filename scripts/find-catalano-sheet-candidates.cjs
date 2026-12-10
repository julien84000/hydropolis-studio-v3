// Official product pages only. Every returned match is a candidate until PDF content confirms the code.
const {execFile}=require('node:child_process'),{promisify}=require('node:util'),fs=require('fs'),c=require('cheerio');
const curl=promisify(execFile),host='https://www.catalano.it/';
async function load(url){try{return c.load((await curl('curl',['-fsSL','--max-time','13','--',url],{maxBuffer:4000000})).stdout)}catch{return null}}
const rows=require('../public/catalog_catalano.json'),refs=new Set(rows.map(r=>r.reference)), urls=new Set(), candidates=new Map();
async function pool(input,callback,at=5){let idx=0;await Promise.all(Array.from({length:at},async()=>{while(idx<input.length){const i=idx++;await callback(input[i]);}}));}
(async()=>{
const seeds=[...new Set(rows.map(x=>x.manufacturerUrl)),'https://www.catalano.it/en/all-products/','https://www.catalano.it/en/all-collections/tonalita/'];
await pool(seeds,async url=>{const $=await load(url);if(!$)return;
 $('a[href]').each((_,e)=>{try{const u=new URL($(e).attr('href'),host);if(u.origin==='https://www.catalano.it'&&/^\/en\/products\/[^/]+\/[^/]+\/$/.test(u.pathname)) urls.add(u.origin+u.pathname);}catch{}});
});
console.log('Pages officielles à parcourir',urls.size);
await pool([...urls],async page=>{
 const $=await load(page);if(!$)return;
 const printed=new Set($('.product-code').map((_,x)=>$(x).text().replace(/\D/g,'')).get());
 $('a[href*="schede-tecniche"]').each((_,a)=>{
  let u;try{u=new URL($(a).attr('href'));}catch{return;}
  if(u.hostname!=='www.ceramicacatalano.it'||!u.pathname.endsWith('.pdf'))return;
  const m=decodeURIComponent(u.pathname).match(/(?:^|[^\d])(\d{2})[ _-]+(\d{4})[ _-]+(\d{4})(?!\d)/);
  if(!m)return;const ref=m.slice(1).join('');
  if(!printed.has(ref)||!refs.has(ref)||candidates.has(ref))return;
  candidates.set(ref,{ref,url:u.href,page});
 });
},6);
fs.writeFileSync(process.argv[2]||'/tmp/catalano-pdf-candidates.json',JSON.stringify([...candidates.values()],null,2));
console.log('Fiches candidates exactes',candidates.size);
})();

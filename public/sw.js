const VERSION='__APP_VERSION__';
const CACHE=`hydropolis-v${VERSION}-shell`;
const CATALOG_CACHE=`hydropolis-v${VERSION}-catalogs`;
const SHELL=["/tda-visual-configurator.css","/tda-visual-configurator.js","/tda-configurator-index.json","/41zero42-configurator.css","/41zero42-configurator.js","/41zero42-collections.json","/","/index.html","/styles.css","/app.js","/local-project-storage.js",`/local-project-storage.js?v=${VERSION}`,"/runtime-config.js","/catalog-index.js","/rough-in.js","/official-media.js","/sbordoni-model.js","/sbordoni-dossier-photos.js","/sbordoni-documents.js","/sbordoni-configurator.js","/sbordoni-wc-configurator.js","/carrodrain-documents.js","/bette-exact-renders.js","/bette-family-gallery.js","/bette-model-media.js","/brand-configurators.js","/hidrobox-neo-plus-2026.js","/hidrobox-official-minis-2026.js","/hidrobox-space-2026.js","/hidrobox-beta-essential-2026.js","/hidrobox-beta-evoque-2026.js","/hidrobox-render.css","/hidrobox-tray-models-2026.js","/hidrobox-line-tariff-bands-2026.js","/hidrobox-shower-tariff-bands-2026.js","/hidrobox-tray-dimensions-2026.js","/hidrobox-tray-cascade-2026.js","/hidrobox-shower-options-2026.js","/hidrobox-scene-plus-colour-2026.js","/hidrobox-official-render.js","/hidrobox-panels-2026.js","/hidrobox-spot-2026.js","/hidrobox-fs-2026.js","/hidrobox-fs-ui.js","/hidrobox-panel-spot-ui.js","/hidrobox-spares-2026.js","/hidrobox-special-parts-2026.js","/hidrobox-additional-options-2026.js","/hidrobox-program-colour-2026.js","/hidrobox-program-colour-ui.js","/hidrobox-program.css","/hidrobox-measured-plans-2026.js","/hidrobox-guided.js","/gessi-area-pro.css","/gessi-area-pro.js","/gessi-area-pro-data.json","/gessi-area-pro-menu.json","/manufacturer-guide.js","/hotbath-official-guide.js","/hotbath-catalogue-2026.js","/hotbath-rough-in.js","/hotbath-galassia-configurator.js","/hotbath-galassia.css","/hotbath-italian-product-media.json","/brand-guide-hotbath-taxonomy.json","/brand-guide-hotbath-media.json","/brand-guide-collections.json","/zucchetti-finish-media.json","/sira-configurator.js","/dossier-editor-v116416.js","/galassia-tree.js","/galassia/official-tree.json","/galassia-accessories.js","/galassia-dossier-photos.js","/galassia/pricelist-core-next-colors.json","/galassia/sanitary-accessory-prices.json","/catalano-configurator.css","/catalano-gallery.js","/catalano-accessories.js","/catalano-product-media.js","/catalano-configurator.js","/galassia-configurator.js","/galassia-configurator.css","/catalog_galassia.json","/galassia/official-index.json","/catalog_manifest.json","/manufacturers_manifest.json","/manifest.webmanifest"];

self.addEventListener("install",event=>event.waitUntil(
  caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())
));
self.addEventListener("activate",event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(
    keys.filter(k=>k.startsWith("hydropolis-")&&![CACHE,CATALOG_CACHE].includes(k)).map(k=>caches.delete(k))
  )).then(()=>self.clients.claim())
));
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;

  if(url.pathname.startsWith("/api/"))return;

  const isCatalog=/\/(?:catalog_.*\.json(?:\.gz)?|(?:amphora|alpi)_catalog(?:_2025)?\.json|catalog_manifest\.json|manufacturers_manifest\.json|sira_models\.json|[^/]+_tariff_\d+\.json)$/.test(url.pathname);
  if(isCatalog){
    event.respondWith(caches.open(CATALOG_CACHE).then(async cache=>{
      // Exact release URL only: reuse the already verified public Vismara tariff.
      // No cross-version cache lookup, so a new release never inherits old prices.
      if(url.pathname==="/vismara_tariff_2027.json" && url.searchParams.get("v")===VERSION){
        const hit=await cache.match(req);
        if(hit)return hit;
      }
      try{
        const fresh=await fetch(req,{cache:"no-store"});
        if(fresh.ok){try{await cache.put(req,fresh.clone());}catch{}return fresh;}
      }catch{}
      const hit=await cache.match(req);
      return hit||new Response("Catalogue indisponible hors connexion",{status:503});
    }));
    return;
  }

  if(req.mode==="navigate"){
    event.respondWith(fetch(req).then(r=>{
      if(r.ok)caches.open(CACHE).then(c=>c.put("/index.html",r.clone())).catch(()=>{});
      return r;
    }).catch(()=>caches.match("/index.html")));
    return;
  }

  event.respondWith(fetch(req).then(r=>{
    if(r.ok)caches.open(CACHE).then(c=>c.put(req,r.clone())).catch(()=>{});
    return r;
  }).catch(()=>caches.match(req)));
});

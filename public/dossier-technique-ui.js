(function(){
  'use strict';
  const engine=window.HydroDossierTechnique;
  const buttons=['projectTechnicalPdfBtn','exportsTechnicalPdfBtn'].map(id=>document.getElementById(id)).filter(Boolean);
  const statuses=['projectTechnicalStatus','exportsTechnicalStatus'].map(id=>document.getElementById(id)).filter(Boolean);
  if(!engine||!buttons.length)return;
  let library,active=false;
  function loadPdfLib(){
    if(window.PDFLib)return Promise.resolve(window.PDFLib);
    if(!library)library=new Promise((ok,no)=>{
      const s=document.createElement('script');
      s.src='/vendor/pdf-lib-1.17.1.min.js';
      s.onload=()=>window.PDFLib?ok(window.PDFLib):no(Error('Moteur PDF indisponible.'));
      s.onerror=()=>no(Error('Moteur PDF indisponible.'));
      document.head.append(s);
    }).catch(e=>{library=null;throw e;});
    return library;
  }
  function status(message){for(const el of statuses)el.textContent=message;}
  function busy(value){active=value;for(const btn of buttons){btn.disabled=value;btn.setAttribute('aria-busy',String(value));}}
  async function boundedBytes(r){
    if(!r.ok||Number(r.headers.get('content-length'))>engine.MAX_BYTES)throw Error('Document indisponible.');
    if(!r.body?.getReader){
      const a=new Uint8Array(await r.arrayBuffer());
      if(a.length>engine.MAX_BYTES)throw Error('Document trop volumineux.');
      return a;
    }
    const reader=r.body.getReader(), chunks=[];let total=0;
    try{
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        total+=value.byteLength;
        if(total>engine.MAX_BYTES){await reader.cancel();throw Error('Document trop volumineux.');}
        chunks.push(value);
      }
    }finally{reader.releaseLock();}
    const a=new Uint8Array(total);let at=0;
    for(const c of chunks){a.set(c,at);at+=c.length;}
    return a;
  }
  function signature(bytes){
    if(String.fromCharCode(...bytes.slice(0,5))==='%PDF-')return 'pdf';
    if(bytes[0]===137&&String.fromCharCode(...bytes.slice(1,4))==='PNG')return 'png';
    if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return 'jpg';
    if(String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP')return 'webp';
    return '';
  }
  async function pngFromWebp(bytes){
    const object=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
    const canvas=document.createElement('canvas'), img=new Image();
    try{
      img.src=object;await img.decode();
      if(!img.naturalWidth||!img.naturalHeight)throw Error('Image vide');
      const scale=Math.min(1,2600/Math.max(img.naturalWidth,img.naturalHeight));
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext('2d',{alpha:false});
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
      if(!blob)throw Error('Conversion du dessin impossible.');
      return new Uint8Array(await blob.arrayBuffer());
    }finally{URL.revokeObjectURL(object);canvas.width=1;canvas.height=1;}
  }
  function safeDocumentUrl(value){
    const raw=String(value||'');
    if(!raw)return null;
    if(/^data:(?:application\/pdf|image\/(?:png|jpeg|webp));base64,/i.test(raw))return {url:raw,local:true,embedded:true};
    try{
      const u=new URL(raw,location.origin);
      if(!/^https?:$/.test(u.protocol)||u.username||u.password)return null;
      if(u.origin===location.origin){
        const api=/^\/api\//.test(u.pathname);
        if(/^\/api\/lefroy-specs\/pdf\/[a-f0-9]{64}$/.test(u.pathname)&&!u.search&&!u.hash)return {url:u.href,local:true,privatePdf:true};
        if(api&&!/^\/api\/(?:project-assets\/|catalog-pdf-page$|nicolazzi-pdf-asset$|hotbath-drawing-image$|image-proxy$|gessi\/technical-pdf\/\d{5}$|bette-)/.test(u.pathname))return null;
        return {url:u.href,local:true};
      }
      return {url:u.href,local:false};
    }catch{return null;}
  }
  async function getBytes(target,auth){
    const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),24000);
    try{
      const res=await fetch(target,{cache:'no-store',signal:abort.signal,referrerPolicy:'no-referrer',
        credentials:'omit',headers:auth?{Authorization:'Bearer '+auth}:{},redirect:auth?'error':'follow'});
      return await boundedBytes(res);
    }finally{clearTimeout(timer);}
  }
  function resolver(projectId, token){
    return async doc=>{
      if(doc.file && (cloud.currentProjectId!==projectId || cloud.token!==token))throw Error('Projet changé.');
      const source=safeDocumentUrl(doc.file?await fetchProjectAssetHref(doc.file):doc.url);
      const preview=!doc.file&&doc.preview&&safeDocumentUrl(doc.preview);
      const pdf=doc.type==='pdf';
      if(!source&&!preview)throw Error('Lien absent.');
      if(doc.type==='dwg'||doc.type==='cad'||doc.type==='link')throw Error('Format non imprimable.');
      async function prepared(){
        const images=[];
        for(const path of doc.fallbackPages){
          const local=safeDocumentUrl(path);
          if(!local?.local||local.embedded)throw Error('Prévisualisation indisponible.');
          const bytes=await getBytes(local.url,''),type=signature(bytes);
          if(type==='png'||type==='jpg')images.push({bytes,type});
          else if(type==='webp')images.push({bytes:await pngFromWebp(bytes),type:'png'});
          else throw Error('Prévisualisation indisponible.');
        }
        return {images};
      }
      // Exact full notices available locally are usable even if the vendor times out.
      // If any page is missing, fall back to the original, never a partial file.
      if(pdf&&doc.preferLocal){
        try{return await prepared();}catch{}
      }
      const candidates=[];
      if(!pdf){
        const local=preview||safeDocumentUrl(doc.fallbackPages?.[0]);
        if(local?.local&&!local.embedded)candidates.push([local.url,'']);
      }
      if(source?.privatePdf){
        if(!token||!pdf)throw Error('Document privé indisponible.');
        candidates.push([source.url,'TOKEN']);
      }else if(source?.local)candidates.push([source.url,'']);
      else if(source&&pdf){
        if(token)candidates.push(['/api/technical-export-pdf?'+new URLSearchParams({url:source.url}),'TOKEN']);
        if(!window.HydroVerifiedManufacturerDocs?.hash(source.url))candidates.push([source.url,'']);
      }else if(source){
        const h=hotbathDrawingProxyUrl({manufacturer:'Hotbath',drawingUrl:source.url,manufacturerUrl:doc.productUrl});
        if(h&&/(^|\.)hotbath\.it$/i.test(new URL(source.url).hostname))candidates.push([h,'']);
        candidates.push(['/api/image-proxy?url='+encodeURIComponent(source.url),'']);
        candidates.push([source.url,'']);
      }
      for(const [url,key] of candidates){
        try{
          const bytes=await getBytes(url,key?token:'');
          const type=signature(bytes);
          if(pdf&&type==='pdf')return {bytes,type};
          if(!pdf&&(type==='png'||type==='jpg'))return {bytes,type};
          if(!pdf&&type==='webp')return {bytes:await pngFromWebp(bytes),type:'png'};
        }catch{}
      }
      if(pdf&&doc.fallbackPages?.length&&!doc.preferLocal)return prepared();
      throw Error('Document indisponible.');
    };
  }
  let printableModule;
  async function renderPrintable(bytes,pages,freePages){
    if(!printableModule)printableModule=import('/vendor/pdfjs-pdf.mjs').catch(e=>{printableModule=null;throw e;});
    const pdfjs=await printableModule;
    pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdfjs-pdf.worker.mjs';
    const loading=pdfjs.getDocument({data:bytes.slice(),password:'',isEvalSupported:false,useSystemFonts:true,
      disableFontFace:false,maxImageSize:16000000,stopAtErrors:true});
    const images=[];let total=0;
    try{
      const pdf=await loading.promise,permissions=await pdf.getPermissions();
      // A PDF requiring an opening password is not available to the export.
      // Empty-password, printable sources can be included as full-page images.
      if(!permissions?.includes(pdfjs.PermissionFlag.PRINT))throw Error('Impression non autorisée');
      const indices=pages||Array.from({length:Math.min(pdf.numPages,601)},(_,i)=>i+1);
      if(!indices.length||indices.length>Math.min(freePages,60)||indices.some(i=>i>pdf.numPages))throw Error('Trop de pages à imprimer');
      const maxSide=permissions.includes(pdfjs.PermissionFlag.PRINT_HIGH_QUALITY)?2060:1300;
      for(const i of indices){
        const pg=await pdf.getPage(i),unit=pg.getViewport({scale:1});
        const viewport=pg.getViewport({scale:Math.min(3,maxSide/Math.max(unit.width,unit.height))});
        const canvas=document.createElement('canvas');
        canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
        try{
          await pg.render({canvas,viewport,intent:'print'}).promise;
          const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
          if(!blob||(total+=blob.size)>42*1024*1024)throw Error('Fiche imprimable trop volumineuse');
          images.push({bytes:new Uint8Array(await blob.arrayBuffer()),type:'png'});
        }finally{canvas.width=1;canvas.height=1;pg.cleanup();}
      }
      return images;
    }finally{await loading.destroy();}
  }
  async function run(){
    if(active)return;
    const project=state.project,projectId=cloud.currentProjectId,token=cloud.token;
    const snapshot={project:{...project},rooms:(state.rooms||[]).map(r=>({...r})),
      selected:[...(state.selected||[]),...(state.rooms||[]).flatMap(manualItemsForDocument)].filter(isRealSelectedProduct).map(p=>({...p}))};
    if(!snapshot.selected.length){
      const message='Aucun article dans le projet.';status(message);toast(message);return;
    }
    busy(true);status('Préparation du dossier technique…');
    try{
      const items=snapshot.selected, catalano=window.HydroCatalanoDrawings, alpi=window.HydroAlpiConfigurator;
      for(const item of items)window.HydroVerifiedManufacturerDocs?.apply(item);
      window.HydroAmphoraTechnicalDocs?.hydrate(items);
      window.HydroBetteTechnicalDocs?.hydrate(items,window.HydroBetteTechnicalIndex);
      window.HydroDornbrachtTechnicalDocs?.hydrate(items);
      if(items.some(p=>p.manufacturer==='Treemme')){
        const treemme=window.HydroTreemmeMedia;
        const documents=await treemme?.load();
        if(documents)for(const p of items)treemme.applyDocuments(p,documents);
      }
      await Promise.allSettled([
        items.some(p=>p.manufacturer==='Catalano')&&catalano?.load().then(ok=>{
          if(ok)items.filter(p=>p.manufacturer==='Catalano').forEach(p=>catalano.apply(p));
        }),
        items.some(p=>p.manufacturer==='Alpi')&&alpi?.loadDocuments().then(()=>{
          for(const p of items.filter(p=>p.manufacturer==='Alpi')){
            const f=alpi.documentFields(p);
            if(!p.drawingUrl&&f.drawingUrl){p.drawingUrl=f.drawingUrl;p.drawingType=f.drawingType;}
            if(p.drawingUrl&&p.drawingUrl===f.drawingUrl&&f.alpiDrawingPreview)p.alpiDrawingPreview=f.alpiDrawingPreview;
            if(!p.customTechnicalSheet&&!p.technicalSheetUrl&&f.technicalSheetUrl){p.technicalSheetUrl=f.technicalSheetUrl;p.technicalSheetType=f.technicalSheetType;}
          }
        })
      ]);
      if(items.some(p=>p.manufacturer==='Lefroy Brooks')){
        const euro=window.HydroLefroyEuroSpecs;
        if(euro)euro.applyToTechnicalSnapshot(items,await euro.load({fresh:true,token}));
      }
      const model=engine.collect(snapshot,{isProduct:isRealSelectedProduct,
        drawingPages:p=>window.HydroAmphoraTechnicalDocs?.pageCount(p,'drawing',p.drawingUrl)||1,
        preferLocal:(p,doc)=>doc.kind==='notice'&&!!window.HydroAmphoraTechnicalDocs?.preparedGuide(p,doc.url).length,
        localPages:(p,doc)=>{
          const amphora=window.HydroAmphoraTechnicalDocs;
          let numbers=doc.pages||[];
          if(doc.kind==='notice'){
            const local=amphora?.preparedGuide(p,doc.url);
            if(local?.length)return local;
          }
          const dornbracht=window.HydroDornbrachtTechnicalDocs;
          const kind={drawing:'drawing',sheet:'technicalSheet',notice:'installationGuide'}[doc.kind];
          const pages=dornbracht?.get(p)?.[kind]?.previews;
          if(!numbers.length&&pages)numbers=Object.keys(pages).map(Number).sort((a,b)=>a-b);
          const previews=numbers.map(n=>amphora?.localPreview(p,doc.url,n)||window.HydroDornbrachtTechnicalDocs?.localPreview(p,doc.url,n)||(numbers.length===1?doc.preview:''));
          return previews.length&&previews.every(Boolean)?previews:[];
        }});
      const result=await engine.build({PDFLib:await loadPdfLib(),model,resolve:resolver(projectId,token),renderPrintable,
        progress:(n,total)=>status('Préparation du document '+n+' sur '+total+'…')});
      if(project!==state.project||projectId!==cloud.currentProjectId){
        status('Le projet a changé. Relance l’export dans le projet voulu.');return;
      }
      const url=URL.createObjectURL(new Blob([result.bytes],{type:'application/pdf'}));
      const a=document.createElement('a');a.href=url;a.download=engine.fileName(model.project);
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
      const incomplete=result.missing.length||result.undocumented;
      const s=incomplete?'PDF téléchargé. Les documents non intégrés ou non associés sont signalés au sommaire.':'Dossier technique téléchargé.';
      status(s);toast(s);
    }catch(e){const s='Export impossible. '+e.message;status(s);toast(s);}
    finally{busy(false);}
  }
  for(const btn of buttons)btn.addEventListener('click',run);
})();

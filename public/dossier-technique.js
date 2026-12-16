/* One-click technical PDF. Document selection and commercial exports are independent. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.HydroDossierTechnique=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  const A4=[595.28,841.89], MAX_BYTES=12*1024*1024;
  const labels={drawing:'Plan coté',sheet:'Fiche technique',notice:'Notice de pose'};
  const clean=(v,n=240)=>String(v??'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
  const pageNumber=n=>Number.isSafeInteger(Number(n))&&Number(n)>0?Number(n):1;
  function collect(state,{isProduct=()=>true,drawingPages=()=>1,localPages=()=>[],preferLocal=()=>false}={}){
    const groups=new Map();
    for(const p of state.selected||[]){
      if(!p||!isProduct(p))continue;
      const drawingPdf=p.drawingType==='pdf',drawCount=pageNumber(drawingPages(p));
      const docs=[];
      if(p.drawingUrl||p.alpiDrawingPreview)docs.push({kind:'drawing',url:clean(p.drawingUrl,4096),type:p.drawingType||'image',
        pages:drawingPdf?(drawCount>1?Array.from({length:Math.min(drawCount,601)},(_,i)=>i+1):[/zucchetti/i.test(p.manufacturer||'')?3:pageNumber(p.drawingPage)]):null,
        preview:clean(p.alpiDrawingPreview,4096),productUrl:clean(p.resolvedManufacturerUrl||p.manufacturerUrl,4096)});
      if(p.technicalSheetUrl||(p.customTechnicalSheet&&p.technicalSheetAsset?.file))docs.push({kind:'sheet',
        label:p.manufacturer==='Gessi'&&!p.customTechnicalSheet&&/^\/api\/gessi\/technical-pdf\/\d{5}$/.test(p.technicalSheetUrl||'')?'Synthèse technique Studio':p.technicalSheetLabel==='Fiche fabricant Gessi'&&!p.customTechnicalSheet?'Fiche fabricant Gessi':undefined,
        url:clean(p.technicalSheetUrl,4096),
        file:clean(p.customTechnicalSheet&&p.technicalSheetAsset?.file||'',255),type:'pdf',pages:null});
      if(p.manufacturer==='Lefroy Brooks'&&Array.isArray(p.lefroyEuroTechnicalSheetUrls)){
        for(const url of [...new Set(p.lefroyEuroTechnicalSheetUrls)].slice(0,4))
          if(typeof url==='string'&&/^\/api\/lefroy-specs\/pdf\/[a-f0-9]{64}$/.test(url))
            docs.push({kind:'sheet',label:'Fiche technique Europe Lefroy Brooks',url,type:'pdf',pages:null});
      }
      if(p.installationGuideUrl||p.installationGuideAsset?.file)docs.push({kind:'notice',url:clean(p.installationGuideUrl,4096),
        file:clean(p.installationGuideAsset?.file,255),type:'pdf',pages:null});
      for(const doc of docs){
        doc.fallbackPages=doc.file?[]:localPages(p,doc);
        doc.preferLocal=!!doc.fallbackPages.length&&preferLocal(p,doc);
      }
      const id=String(p.roomId??'');
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push({designation:clean(p.designation||p.label||'Article'),manufacturer:clean(p.manufacturer,100),
        reference:clean(p.reference||p.labelReference,150),finish:clean([...new Set([clean(p.finish),clean(p.finishCode,50)].filter(Boolean))].join(' · ')),
        quantity:Math.min(999,Math.max(1,Math.trunc(Number(p.quantity)||1))),docs});
    }
    const rooms=[];
    for(const room of state.rooms||[]){
      const id=String(room.id??''),items=groups.get(id);
      if(!items)continue;
      const title=clean(room.title||'Pièce'), sub=clean(room.subtitle);
      rooms.push({title,space:sub&&sub.toLowerCase()!==title.toLowerCase()?sub:'',items});
      groups.delete(id);
    }
    if(groups.size)rooms.push({title:'Pièce non renseignée',space:'',items:[...groups.values()].flat()});
    const items=rooms.flatMap(r=>r.items);
    return {project:clean(state.project?.name||'Projet sans nom'),rooms,itemCount:items.length,documentCount:items.reduce((a,p)=>a+p.docs.length,0)};
  }
  function fileName(name){
    const s=clean(name,90).normalize('NFC').replace(/[<>:"/\\|?*]+/g,' ').replace(/\s+/g,' ').replace(/[. ]+$/g,'').trim();
    return 'Dossier technique - '+(s||'Hydropolis')+'.pdf';
  }
  function makeText(font,value){
    return [...clean(value,500)].map(c=>{try{font.encodeText(c);return c;}catch{return '?';}}).join('');
  }
  function wrap(font,value,size,width){
    const words=makeText(font,value).split(' '), lines=[];let line='';
    for(let w of words){
      const joined=line?line+' '+w:w;
      if(font.widthOfTextAtSize(joined,size)<=width){line=joined;continue;}
      if(line)lines.push(line);line='';
      for(const c of w){
        if(font.widthOfTextAtSize(line+c,size)>width){lines.push(line);line='';}
        line+=c;
      }
    }
    if(line)lines.push(line);
    return lines;
  }
  // Fit the visible whole page on A4 without resampling vector drawings.
  function printablePage(source){
    const crop=source.getCropBox(), media=source.getMediaBox();
    const left=Math.max(crop.x,media.x),bottom=Math.max(crop.y,media.y);
    const right=Math.min(crop.x+crop.width,media.x+media.width),top=Math.min(crop.y+crop.height,media.y+media.height);
    if(![left,bottom,right,top].every(Number.isFinite)||right<=left||top<=bottom)throw Error('Format source invalide');
    const rotation=((source.getRotation().angle%360)+360)%360;
    if(rotation%90!==0)throw Error('Rotation source invalide');
    const width=right-left,height=top-bottom,sideways=rotation%180!==0;
    const visibleWidth=sideways?height:width,visibleHeight=sideways?width:height,margin=18;
    const scale=Math.min((A4[0]-2*margin)/visibleWidth,(A4[1]-2*margin)/visibleHeight);
    const x=(A4[0]-visibleWidth*scale)/2+(rotation===180?width*scale:rotation===270?height*scale:0);
    const y=(A4[1]-visibleHeight*scale)/2+(rotation===90?width*scale:rotation===180?height*scale:0);
    return {box:{left,bottom,right,top},rotation,x,y,scale};
  }
  async function build({PDFLib,model,resolve,renderPrintable,progress=()=>{},date=new Date()}){
    if(!model.itemCount)return {bytes:null,success:0,missing:[],undocumented:0};
    const {PDFDocument,PDFName,StandardFonts,degrees,rgb}=PDFLib;
    const out=await PDFDocument.create();
    const [regular,bold]=await Promise.all([out.embedFont(StandardFonts.Helvetica),out.embedFont(StandardFonts.HelveticaBold)]);
    const ink=rgb(.10,.15,.17), accent=rgb(.02,.38,.38), muted=rgb(.31,.36,.38), line=rgb(.82,.88,.88), amber=rgb(.58,.30,.11);
    const dateLabel=date.toLocaleDateString('fr-FR');
    out.setTitle('Dossier technique - '+model.project);out.setCreator('Hydropolis Studio');
    const text=(pg,value,x,y,options={})=>{
      const {font=regular,size=10,color=ink,width=495}=options;
      for(const s of wrap(font,value,size,width)){pg.drawText(s,{x,y,font,size,color});y-=size+4;}
      return y;
    };
    const meta=p=>[p.manufacturer,p.reference&&'Réf. '+p.reference,p.finish&&'Finition : '+p.finish,'Qté : '+p.quantity].filter(Boolean).join('  ·  ');
    function base(pg,label){
      const {width:w,height:h}=pg.getSize();
      pg.drawRectangle({x:0,y:h-10,width:w,height:10,color:accent});
      text(pg,'HYDROPOLIS STUDIO',44,h-42,{font:bold,size:10,color:accent,width:w-88});
      text(pg,label,44,h-65,{font:bold,size:18,width:w-88});
      pg.drawLine({start:{x:44,y:39},end:{x:w-44,y:39},thickness:.6,color:line});
      text(pg,'Dossier technique  ·  '+dateLabel,44,23,{size:8,color:muted,width:w-88});
    }
    const summary=[];const missing=[], completed=new Map();let success=0,done=0,sourceBytes=0,undocumented=0;
    for(const room of model.rooms){
      for(const item of room.items){
        const records=[];
        if(!item.docs.length)undocumented++;
        for(const doc of item.docs){
          progress(++done,model.documentCount);
          const label=doc.label||labels[doc.kind];
          const key=JSON.stringify([doc.file,doc.url,doc.preview,doc.type,doc.pages,doc.fallbackPages,doc.type==='pdf'&&!doc.fallbackPages.length?'':item.reference||item.designation]);
          if(completed.has(key)){records.push({label,...completed.get(key)});continue;}
          try{
            if(sourceBytes>=96*1024*1024||out.getPageCount()>=600)throw Error('Limite d’export atteinte');
            let raw=await resolve(doc),source=null;
            if(raw?.type==='pdf'&&raw.bytes?.byteLength<=MAX_BYTES){
              try{source=await PDFDocument.load(raw.bytes,{updateMetadata:false});}
              catch(e){
                if(!renderPrintable)throw e;
                // Respect the manufacturer's print permission. Do not copy
                // the encrypted objects or attempt to remove restrictions.
                raw={images:await renderPrintable(raw.bytes,doc.pages,600-out.getPageCount())};
              }
            }
            const parts=Array.isArray(raw?.images)?raw.images:[raw];
            if(!parts.length||parts.some(x=>!x?.bytes?.byteLength||x.bytes.byteLength>MAX_BYTES))throw Error('Fichier absent ou trop volumineux');
            const byteCount=parts.reduce((sum,x)=>sum+x.bytes.byteLength,0);
            if(sourceBytes+byteCount>96*1024*1024)throw Error('Limite de taille du dossier atteinte');
            const start=out.getPageCount()+1;
            if(source){
              const count=source.getPageCount(), indices=doc.pages?doc.pages.map(n=>n-1):Array.from({length:count},(_,i)=>i);
              if(!indices.length||indices.some(n=>n>=count)||out.getPageCount()+indices.length>600)throw Error('Pages du document non disponibles');
              const prepared=indices.map(i=>{
                const page=source.getPage(i);
                for(const key of ['Annots','AA','Dur','Trans','PresSteps'])page.node.delete(PDFName.of(key));
                return {page,hasContent:!!page.node.Contents(),...printablePage(page)};
              });
              const nonblank=prepared.filter(x=>x.hasContent);
              const embedded=await out.embedPages(nonblank.map(x=>x.page),nonblank.map(x=>x.box));
              // Embedding before adding any pages prevents a broken source from
              // leaving a partial document in the dossier.
              for(const embed of embedded)await embed.embed();
              for(const part of prepared){
                const sheet=out.addPage(A4);
                if(part.hasContent)sheet.drawPage(embedded.shift(),{x:part.x,y:part.y,xScale:part.scale,yScale:part.scale,rotate:degrees(-part.rotation)});
              }
            }else{
              if(out.getPageCount()+parts.length>600)throw Error('Limite de pages atteinte');
              const images=[];
              for(const part of parts)images.push(part.type==='jpg'?await out.embedJpg(part.bytes):await out.embedPng(part.bytes));
              for(let i=0;i<images.length;i++){
              const img=images[i];
              const pg=out.addPage(A4);
              const w=pg.getWidth(),h=pg.getHeight();
              base(pg,label+(images.length>1?' · '+(i+1)+'/'+images.length:''));
              let y=text(pg,[room.title,room.space].filter(Boolean).join(' / '),44,h-88,{size:9,color:muted,width:w-88});
              y=text(pg,item.designation,44,y-3,{font:bold,size:13,width:w-88});
              y=text(pg,meta(item),44,y-3,{size:10,width:w-88});
              const maxY=y-13;
              const scale=Math.min((w-88)/img.width,(maxY-62)/img.height);
              const iw=img.width*scale,ih=img.height*scale;
              pg.drawImage(img,{x:(w-iw)/2,y:62+(maxY-62-ih)/2,width:iw,height:ih});
              }
            }
            sourceBytes+=byteCount;
            const range={start,end:out.getPageCount()};
            completed.set(key,range);records.push({label,...range});success++;
          }catch(error){
            console.warn("[Dossier technique]",error?.message);
            missing.push({room:room.title,reference:item.reference,label});
            records.push({label,missing:true});
          }
        }
        summary.push({room,item,records});
      }
    }
    function table(offset){
      const sheets=[];let pg,y,prev=null;
      function newPage(){
        pg=out.addPage(A4);sheets.push(pg);base(pg,sheets.length===1?'Dossier technique':'Sommaire · suite');
        y=text(pg,model.project,44,727,{font:bold,size:22})-14;
        if(sheets.length===1){
          y=text(pg,model.itemCount+' article(s)  ·  '+success+' document(s) intégré(s)'+(missing.length?'  ·  '+missing.length+' document(s) non intégré(s)':'')+(undocumented?'  ·  '+undocumented+' article(s) sans document':''),44,y,{size:10,color:missing.length?amber:muted})-14;
          if(missing.length)y=text(pg,'« Non intégré » concerne uniquement le document indiqué, pas les autres documents de l’article.',44,y,{size:9,color:muted})-12;
        }
        prev=null;
      }
      newPage();
      for(const {room,item,records} of summary){
        const h=wrap(bold,item.designation,11,490).length*15+wrap(regular,meta(item),9,490).length*13+Math.max(records.length,1)*14+14;
        const heading=[room.title,room.space].filter(Boolean).join(' / ');
        if(y-h-(prev!==room?36:0)<57)newPage();
        if(prev!==room){
          y=text(pg,heading,44,y,{font:bold,size:13,color:accent})-1;
          pg.drawLine({start:{x:44,y},end:{x:551,y},thickness:.7,color:line});
          y-=17;prev=room;
        }
        y=text(pg,item.designation,44,y,{font:bold,size:11});
        if(meta(item))y=text(pg,meta(item),44,y,{size:9,color:muted});
        if(!records.length)y=text(pg,'Aucun document technique associé à cet article',55,y,{size:9,color:muted});
        for(const r of records){
          const pages=r.missing?'Non intégré':r.start===r.end?'p. '+(r.start+offset):'p. '+(r.start+offset)+' à '+(r.end+offset);
          const color=r.missing?amber:ink;
          text(pg,r.label,55,y,{size:9,color});
          pg.drawText(pages,{x:551-regular.widthOfTextAtSize(pages,9),y,font:regular,size:9,color});
          y-=14;
        }
        y-=13;
      }
      return sheets;
    }
    const indexStart=out.getPageCount(), draft=table(0), indexCount=draft.length;
    for(let i=0;i<indexCount;i++)out.removePage(indexStart);
    const pages=table(indexCount);
    // Move the generated summary to the front without changing document order or references.
    for(let i=0;i<pages.length;i++){out.removePage(indexStart+i);out.insertPage(i,pages[i]);}
    for(let i=0;i<pages.length;i++){
      const label=String(i+1);pages[i].drawText(label,{x:540,y:23,font:regular,size:8,color:muted});
    }
    return {bytes:await out.save({updateFieldAppearances:false}),success,missing,undocumented};
  }
  return {collect,build,fileName,MAX_BYTES};
});

(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.HydroVerifiedManufacturerDocs=api;
})(typeof window==='object'?window:null,function(){
  'use strict';
  // Restricted Gessi drawings are original links only; do not attach or export.
  const sheet75051='https://cdn.mohd.it/uploads/attachments/product/t/e/technical-sheet-incastri-75051-single-hole-basin-mixer.pdf';
  const sheet75036='https://dwellistore.fr/amfile/file/download/file/2853/product/54441/';
  const noticeIncastri='https://gessistorage.azureedge.net/zsz/GIS018210.pdf';
  const noticeOrigini='https://badfabrik24.de/datasheets/Gessi/ORIEHMM-montage.pdf';
  const hotbathDrawing='https://hotbath.com/files/compano/GL515/GL515_tech.pdf';
  const sources=Object.freeze({
    [sheet75051]:'93e8ebee221b8a1aca04bc3692a96d3347508a2e47f851c4b9ea508f1cecd3b7',
    [sheet75036]:'1c26802ffa2bce60d8ef5a27a8688b6af3680088cef0994917ad4dbd29a13ae8',
    [noticeIncastri]:'b68dbf0ceac20c140056c776a4921768774974a406ea38912114be3fce9c7f6b',
    [noticeOrigini]:'ed3dd246315d7d1d56b0771a3e7119cf8c6ce4fe73c64e1f758a6b4f29f94152',
    [hotbathDrawing]:'f789f087f4e4898973844774eb128f020dd51b23197852a6092ba3afb80678ad'
  });
  const incastri=new Set(['75002','75004','75007','75051','75053','75067','75068']);
  const origini=new Set(['66001','66002','66003','66004','66005','66006','66007']);
  function fields(p,explicitCode){
    const ref=String(p?.reference||p?.labelReference||p?.base||'').trim();
    if(p?.manufacturer==='Hotbath'&&/^GL515(?:\.[A-Z0-9]+)*$/i.test(ref))
      return {drawing:hotbathDrawing};
    if(p?.manufacturer!=='Gessi')return {};
    const code=/^(\d{5})(?:[.#/_-]?\d{3})?$/.exec(String(explicitCode||ref))?.[1];
    if(!code)return {};
    return {
      sheet:code==='75051'?sheet75051:code==='75036'?sheet75036:'',
      notice:incastri.has(code)?noticeIncastri:origini.has(code)?noticeOrigini:'',
      planLink:code==='75051'?'https://gessistorage.azureedge.net/zc4/GPF7505100000G000_1.pdf':
        code==='66001'?'https://laterem.ua/static/files/66001031_d89fd62d6c12f43251edabe4da474cfb16e84788.pdf':''
    };
  }
  function apply(p,explicitCode){
    const f=fields(p,explicitCode);
    if(f.sheet&&!p.customTechnicalSheet&&!p.technicalSheetAsset?.file&&
      (!p.technicalSheetUrl||/^\/api\/gessi\/technical-pdf\/\d{5}$/.test(p.technicalSheetUrl)))
      Object.assign(p,{technicalSheetUrl:f.sheet,technicalSheetType:'pdf',technicalSheetLabel:'Fiche fabricant Gessi'});
    if(f.notice&&!p.installationGuideAsset?.file&&!p.installationGuideUrl)
      Object.assign(p,{installationGuideUrl:f.notice,installationGuideType:'pdf',installationGuideLabel:'Notice de pose Gessi'});
    if(f.drawing&&!p.drawingUrl&&!p.alpiDrawingPreview)
      Object.assign(p,{drawingUrl:f.drawing,drawingType:'pdf'});
    return p;
  }
  function hash(url){return Object.hasOwn(sources,url)?sources[url]:'';}
  return {fields,apply,hash};
});

#!/usr/bin/env python3
"""Build a public WOW catalogue and a separate deploy-time public price payload.
Input: authorized WOW June 2026 workbook and optional verified source snapshots.
Never writes picking price, full-pallet price, EAN, or commercial condition files.
"""
import argparse
import base64
import collections
import decimal
import gzip
import json
import re
from pathlib import Path
from urllib.parse import urlparse
import xlrd

BRAND = "WOW Design"
TITLE = {"3D BARS": "3D Bars", "60º": "60°", "ENSO": "Ensō", "YOKO": "Yōko"}

def slug(name):
    match = {"60º":"60", "AQUA / WELLNESS":"aqua", "SUKABUMI | WELLNESS":"sukabumi", "MARBLE | WELLNESS":"marble"}
    return match.get(name, name.lower().replace(" ", "-"))

def trusted(url, kind):
    p = urlparse(url or "")
    if p.scheme != "https" or p.netloc != "www.wowdesigneu.com":
        return ""
    if kind == "page" and re.fullmatch(r"/collection/[a-z\d-]+/", p.path):
        return url
    if not p.path.startswith("/wp-content/uploads/"):
        return ""
    if kind == "image" and re.search(r"\.(jpg|jpeg|png|webp)$", p.path, re.I):
        return url
    if kind == "pdf" and p.path.lower().endswith(".pdf"):
        return url
    return ""

def fmt(text):
    return " × ".join(format(decimal.Decimal(d.replace(",", ".")).normalize(), "f").replace(".", ",") for d in re.split("[xX×]", text))+" cm"

def classify_finish(text):
    text = text.upper()
    gloss = "GLOSS" in text
    matt = bool(re.search(r"\bMAT(?:T|TE)?\b", text))
    if gloss and matt: return "Mat et brillant"
    if gloss: return "Brillant"
    if matt: return "Mat"
    return ""

def main():
    arg=argparse.ArgumentParser()
    arg.add_argument("workbook",type=Path)
    arg.add_argument("--sources",type=Path,required=True)
    arg.add_argument("--prices",type=Path,required=True,help="Local, untracked output for WOWDESIGN_PUBLIC_2026_06_GZ_B64.")
    arg.add_argument("--public",type=Path,default=Path(__file__).resolve().parents[1]/"public")
    args=arg.parse_args()
    if args.prices.resolve().is_relative_to(Path(__file__).resolve().parents[1]):
        raise SystemExit("Write the price payload outside the checkout.")
    sales=xlrd.open_workbook(args.workbook).sheet_by_name("WOW PRICE LIST 2026")
    assert sales.row_values(4)[:13]==["Item Code","Collection","Description","Size","Sales Unit","Suggested Retail Price","Picking Price","Full Pallet Price","Price Code","Pcs/Box","M2/Box","Kg/Box","Box/ Pallet"]
    idx=args.sources/"official-cover-index.json"
    groups=json.loads(idx.read_text()) if idx.exists() else {}
    for f in args.sources.glob("*.json"):
        obj=json.loads(f.read_text())
        if trusted(obj.get("url"),"page"):
            groups[obj["name"]]={**obj,"cover":groups.get(obj["name"],{}).get("cover") or obj["cover"]}
    official={}
    owners=collections.defaultdict(set)
    for group in groups.values():
        for tile in group["rows"]:
            m=re.fullmatch(r"(\d{5,6})\s*\(([A-Z\d.]+)\)",tile["code"],re.I)
            if m:
                official.setdefault(m[1],[]).append((group,tile,m[2].upper()))
                for u in tile.get("images",[]):
                    if trusted(u,"image"): owners[u].add(m[1])
    def exact_images(tile,ref):
        out=[]
        for u in tile.get("images",[]):
            if not trusted(u,"image"): continue
            path=urlparse(u).path
            if re.search(rf"(?<!\d){ref}(?!\d)",path):
                out.append(u)
            elif not re.search(r"(?<!\d)\d{5,6}(?!\d)",path) and owners[u]=={ref}:
                out.append(u)
        return list(dict.fromkeys(out))
    rows=[]; prices={}; grades={}; notices=collections.Counter(); counts=collections.Counter()
    for i in range(5,sales.nrows):
        ref,group,label,size,su,price,_,__,code,pcs,area,kg,pallet,*_=sales.row_values(i)
        if not ref.strip(): continue
        assert re.fullmatch(r"\d{5,6}",ref) and su in {"M2","PZS"}
        assert all(isinstance(v,float) and v>0 for v in (price,pcs,area,kg,pallet))
        assert pcs.is_integer() and pallet.is_integer()
        key=f"{BRAND}|{ref}"
        assert key not in prices
        prices[key]=int((decimal.Decimal(str(price))*100).quantize(decimal.Decimal(1),rounding=decimal.ROUND_HALF_UP))
        title=TITLE.get(group,group.title().replace(" / Wellness"," / Wellness"))
        counts[group]+=1
        g=groups.get(slug(group),{})
        matches=[(a,b,c) for a,b,c in official.get(ref,[]) if a.get("name")==g.get("name") and b["size"]]
        tile=matches[0][1] if len(matches)==1 else {}
        if matches and matches[0][2]!=code: notices["Écart code tarif site/XLS"]+=1
        finish=classify_finish(tile.get("finish","") or label)
        # A slip grade may only come from affirmative manufacturer data on this SKU.
        grade=re.search(r"\bR(?:9|10|11|12|13)\b",tile.get("finish",""))
        if grade: grades[key]=grade.group(0)
        thick=tile.get("thickness")
        images=exact_images(tile,ref)
        item=dict(manufacturer=BRAND,collection=title,category="Carrelage" if su=="M2" else "Accessoires de carrelage",reference=ref,base=ref,
                  designation=label,variantName=tile.get("name") or label,format=fmt(size),pricingUnit="sqm" if su=="M2" else "piece",
                  finish=finish,florimPackKind="box",pcsPerBox=int(pcs),florimPcsPerPack=int(pcs),
                  kgPerBox=kg,boxesPerPallet=int(pallet),pricingStatus="manufacturer-authenticated",
                  source="Tarif fabricant par référence · juin 2026",sourceYear="2026",catalogDataVersion="2026-06",
                  configuratorType="wowdesign-2026")
        if su=="M2": item.update(sqmPerBox=area,florimPackArea=area)
        if images: item.update(image=images[0],images=images,imageSource="Visuel fabricant · référence exacte",imageFinishMatch="exact")
        if grade: item["slipGrade"]=grade.group(0)
        if isinstance(thick,(int,float)) and thick>0: item["thickness"]=f"{thick:g} mm"
        if g.get("url"): item["manufacturerUrl"]=trusted(g["url"],"page")
        if trusted(tile.get("technicalSheetUrl"),"pdf"):
            item.update(technicalSheetUrl=tile["technicalSheetUrl"],technicalSheetType="pdf",technicalSheetLabel="Fiche technique de la référence")
        rows.append(item)
    known_names={slug(g):g for g in counts}
    for ref,matches in official.items():
        key=f"{BRAND}|{ref}"
        if key in prices or len(matches)!=1: continue
        group,tile,_=matches[0]
        if not tile.get("name") or not tile.get("size"): continue
        group_key=known_names.get(group["name"],group["name"].upper().replace("-"," "))
        counts.setdefault(group_key,0)
        title=TITLE.get(group_key,group_key.title())
        dimensions=re.match(r"^([0-9.,]+(?:[xX×][0-9.,]+){1,2})",tile["size"])
        item=dict(manufacturer=BRAND,collection=title,category="Carrelage",reference=ref,base=ref,
                  designation=tile["name"],variantName=tile["name"],format=fmt(dimensions[1]) if dimensions else "",
                  finish=classify_finish(tile.get("finish","")),pricingStatus="manufacturer-unpriced",
                  source="Catalogue fabricant · non chiffré",configuratorType="wowdesign-2026",
                  manufacturerUrl=group["url"])
        images=exact_images(tile,ref)
        if images: item.update(image=images[0],images=list(dict.fromkeys(images)),imageSource="Visuel fabricant · référence exacte",imageFinishMatch="exact")
        grade=re.search(r"\bR(?:9|10|11|12|13)\b",tile.get("finish",""))
        if grade: grades[key]=grade.group(0);item["slipGrade"]=grade.group(0)
        rows.append(item)
    # Include real official collections even if no tariff/individual models are indexed.
    known_slugs={slug(g) for g in counts}
    for g in groups:
        if g not in known_slugs and g in {"nagare","pure","terra-ignota"}: counts.setdefault(g.upper().replace("-"," "),0)
    collection_rows=[]
    for group,count in sorted(counts.items()):
        g=groups.get(slug(group),{})
        t=TITLE.get(group,group.title())
        urls=[u for u in (trusted(v,"pdf") for v in g.get("pdf",[])) if u]
        docs=[{"label":"Conditionnement fabricant" if "packing" in u.lower() else "Catalogue fabricant de la collection","url":u} for u in urls]
        p={"key":f"{BRAND}|{t}","brand":BRAND,"label":t,"count":count,"image":trusted(g.get("cover"),"image"),
           "url":trusted(g.get("url"),"page"),"effects":[],"documents":docs}
        # Explicit collection-level link (not relabelled as a product technical datasheet).
        if p["url"]: p["catalogUrl"]=p["url"]
        collection_rows.append(p)
    def write(file,data):
        (args.public/file).write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n")
    write("catalog_wowdesign.json",rows)
    write("wowdesign-collections.json",{"collections":collection_rows,"effects":{}})
    write("wowdesign-slip-grades.json",grades)
    assert len({x["reference"] for x in rows})==len(rows)
    args.prices.write_text(base64.b64encode(gzip.compress(json.dumps(prices,separators=(",",":")).encode(),mtime=0)).decode()+"\n")
    args.prices.chmod(0o600)
    print(json.dumps({"articles":len(rows),"articles_tarifes":len(prices),"collections":len(counts),"sqm":sum(x.get("pricingUnit")=="sqm" for x in rows),
                      "images":sum(bool(x.get("image")) for x in rows),
                      "couvertures":sum(bool(x["image"]) for x in collection_rows),
                      "documents_de_collection":sum(bool(x["documents"]) for x in collection_rows),
                      "fiches_techniques_par_reference":sum(bool(x.get("technicalSheetUrl")) for x in rows),
                      "classes":len(grades),"source_flags":notices},ensure_ascii=False))
if __name__=="__main__": main()

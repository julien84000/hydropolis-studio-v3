"""Read-only import of the 18-column Cielo public 2025 workbook.

Prices are kept in EUR without asserting the tax basis independently of the source.
Never infer a commercial suffix or a purchasing rule from a finish name.
"""
from collections import defaultdict, Counter
from decimal import Decimal
from pathlib import Path
import argparse, csv, json, re
from openpyxl import load_workbook
def txt(x):
    return str(x).strip() if x is not None else ""
def dim(x):
    if not isinstance(x,(int,float)) or isinstance(x,bool) or x<=0:
        return None
    return x
def dims(xs):
    a=[dim(x) for x in xs]
    return a if all(x is not None for x in a) else None
def public_cents(x):
    if isinstance(x,bool) or not isinstance(x,(int,float)) or x<=0:
        raise ValueError(f'Prix public invalide : {x!r}')
    y=Decimal(str(x))*100
    if y!=y.to_integral_value():
        raise ValueError('Plus de deux décimales dans le prix')
    return int(y)
def normalize(path):
    book=load_workbook(path,read_only=True,data_only=True)
    sheet=book.active
    it=enumerate(sheet.values,1)
    head=next(it)[1]
    expected={0:"COLLEZIONE",1:"CODICE ARTICOLO",2:"VARIANTE COLORE",3:"FINISH",5:"PRODUCT DESCRIPTION",17:"PRICE"}
    if sheet.max_column!=18 or not all(txt(head[i]).startswith(k) for i,k in expected.items()):
        raise ValueError("Format du tarif Cielo inconnu")
    d=defaultdict(list)
    for i,r in it:
        if not any(x is not None for x in r):continue
        code=txt(r[1]).upper(); color=txt(r[2]).upper()
        if not code or not txt(r[0]): raise ValueError(f'Reference ou collection absente, ligne {i}')
        if not re.fullmatch(r'[A-Z0-9._/-]+',code) or (color and not re.fullmatch(r'[A-Z0-9._/ -]+',color)):
            raise ValueError(f'Code inattendu ligne {i}')
        item={
            "reference":code,"finishCode":color or None,"finish":txt(r[3]) or None,
            "collection":txt(r[0]),"designation":txt(r[5]),"publicPriceCents":public_cents(r[17]),
            "dimensionsCm":dims(r[10:13]),"packageCm":dims(r[6:9]),"grossKg":dim(r[9]),"netKg":dim(r[13]),
            "ean":txt(r[16]) if re.fullmatch(r'\d{13}',txt(r[16])) else None,"workbookRow":i,
            "customsCode":txt(r[4]) if re.fullmatch(r'\d{8}',txt(r[4])) else None
        }
        d[(code,color)].append(item)
    rows=[]
    anomalies=[]
    for key, group in d.items():
        # A description-only duplicate may be collapsed only with the same EAN and all other fields identical.
        signatures={tuple(json.dumps(r[k],sort_keys=True) for k in r if k not in ("designation","workbookRow")) for r in group}
        if len(group)>1:
            same=len(signatures)==1 and bool(group[0]["ean"])
            status="duplicate-same-reference" if same else "blocked-conflicting-options"
            anomalies.append({"code":key[0],"finishCode":key[1] or None,"status":status,"rows":[r["workbookRow"] for r in group]})
            if same:
                row=max(group,key=lambda r:len(r["designation"]))
                rows.append({**row,"sourceRows":[r["workbookRow"] for r in group],"pricingStatus":"public-source"})
                continue
        rows.extend({**r,"pricingStatus":"public-source" if len(group)==1 else "needs-review"} for r in group)
    summary={
        "sourceRows":sum(map(len,d.values())), "baseReferences":len({k[0] for k in d}),"rawKeys":len(d),
        "collections":len({r["collection"] for r in rows}),
        "rowsAfterDedup":len(rows),"quoteBlockedRows":sum(r["pricingStatus"]=="needs-review" for r in rows),
        "variantCodesMissing":sum(r["finishCode"] is None for r in rows),
    }
    return rows,anomalies,summary
if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("workbook",type=Path);cli.add_argument("directory",type=Path)
    opt=cli.parse_args();rows,anomalies,summary=normalize(opt.workbook)
    opt.directory.mkdir(parents=True,exist_ok=True)
    (opt.directory/"cielo-public-prices.json").write_text(json.dumps({"currency":"EUR","edition":"2025 / n°33","taxBasis":"not-stated-in-workbook","rows":rows},ensure_ascii=False,separators=(',',':'))+"\n")
    (opt.directory/"cielo-import-audit.json").write_text(json.dumps({"summary":summary,"ambiguous":anomalies},ensure_ascii=False,indent=2)+"\n")
    print(json.dumps(summary,ensure_ascii=False))

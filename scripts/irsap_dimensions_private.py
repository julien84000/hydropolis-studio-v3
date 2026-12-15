#!/usr/bin/env python3
"""Private IRSAP metadata pack. Never commit the generated transport file."""
import argparse, base64, collections, gzip, hashlib, json, os
import subprocess, openpyxl

parser=argparse.ArgumentParser()
parser.add_argument("workbook")
parser.add_argument("private_tariff")
parser.add_argument("private_transport_output")
args=parser.parse_args()
with gzip.open(args.private_tariff,"rt",encoding="utf-8") as f: price=json.load(f)
allowed={r["reference"] for r in price["rows"]}
wb=openpyxl.load_workbook(args.workbook,read_only=True,data_only=True)
header, card=wb["B00_CARTOUCHE"].values
meta=dict(zip(header,card))
assert meta["FABRICANT"]=="IRSAP" and meta["DATEAPPLI"].isoformat()[:10]==price["manufacturerEffective"]
sheet=iter(wb["B02_LOGISTIQUE"].values)
columns={key:i for i,key in enumerate(next(sheet)) if key}
measures=collections.defaultdict(set)
for row in sheet:
    get=lambda field:row[columns[field]]
    sku=get("REFCIALE")
    if sku not in allowed or get("LTYP")!="ARTICLE" or get("HAUTU")!="MMT" or get("LARGU")!="MMT":
        continue
    h,l=get("HAUT"),get("LARG")
    if all(type(x) in (int,float) and 0<x<=10000 for x in (h,l)):
        normalize=lambda x:round(x,2) if abs(round(x,2)-x)<1e-8 else x
        measures[sku].add((normalize(h),normalize(l)))
rows=[[sku,*next(iter(dims))] for sku,dims in sorted(measures.items()) if len(dims)==1]
print(json.dumps({"matched":len(rows),"without_verified_dimensions":len(allowed)-len(rows),"conflicts":sum(len(x)>1 for x in measures.values())}))
data=json.dumps({"edition":price["manufacturerEffective"],"rows":rows},separators=(",",":")).encode()
compressed=subprocess.run(["node","-e","const z=require('node:zlib');process.stdout.write(z.brotliCompressSync(require('node:fs').readFileSync(0),{params:{[z.constants.BROTLI_PARAM_QUALITY]:9}}));"],input=data,capture_output=True,check=True).stdout
encoded=base64.b64encode(compressed).decode()
chunks=[encoded[i:i+24000] for i in range(0,len(encoded),24000)]
assert 0<len(chunks)<=40
env={"IRSAP_DIMENSIONS_SHA256":hashlib.sha256(encoded.encode()).hexdigest()}
env.update({f"IRSAP_DIMENSIONS_CHUNK_{i:02}":part for i,part in enumerate(chunks)})
with os.fdopen(os.open(args.private_transport_output,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),"w") as f:
    json.dump(env,f,separators=(",",":"))
print(f"{len(chunks)} transport chunks ; do not publish their contents.")

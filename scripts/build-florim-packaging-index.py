"""Match spreadsheet logistics rows to the 1 October 2026 Florim packing schedule."""
import argparse, collections, gzip, json, re
from pathlib import Path
import openpyxl

def build(xlsx):
    s=openpyxl.load_workbook(xlsx,read_only=True,data_only=True).active
    brand='CEDIT' if 'cedit' in xlsx.name.lower() else 'Florim'
    for r in s.values:
        ref,fmt,thick,unit,package=str(r[7]),str(r[4]).upper(),r[9],r[13],str(r[16]).lower()
        if not re.fullmatch(r'\d{6}',ref):
            continue
        t=float(thick) if re.fullmatch(r'\d+\.\d+',str(thick)) else 0
        size=re.match(r'^(\d+X\d+)(?:X?\s|$)',fmt)
        size=size[1] if size else ''
        code=None
        if package=='cassa cm 135x144h65(120x120)' and size=='120X120' and t==6:
            pieces=(r[17] or 0)*(r[21] or 0) or (r[27] or 0)
            code={24:'VOX138',48:'VOX139'}.get(pieces)
        elif size=='120X120' and t==9 and package.startswith(('cassa cm 135x144','pallet cm143x123','pallet 122x122')):
            code='VOX140'
        elif package.startswith('cassa cm 136x263') and size=='120X240' and t in (6,9):
            code='VOX129'
        elif package.startswith('cassa cm 145x292') and size=='120X280' and t==6:
            code='VOX147'
        elif package.startswith('cassa cm 175x340') and size=='160X320' and t==6:
            code='VOX128'
        capacity={'M2':r[28] or r[22], 'PZ':r[27] or (r[17] or 0)*(r[21] or 0),
                  'M':(r[18] or 0)*(r[21] or 0)}.get(unit)
        if code and isinstance(capacity,(int,float)) and capacity>0:
            yield brand+'|'+ref,[code,round(capacity,4)]

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('public',type=Path)
    parser.add_argument('workbooks',type=Path,nargs=2)
    a=parser.parse_args()
    allowed={r['manufacturer']+'|'+r['reference'] for maker in ('florim','cedit')
             for r in json.loads(gzip.decompress((a.public/f'catalog_{maker}.json.gz').read_bytes()))}
    matched={k:v for path in a.workbooks for k,v in build(path) if k in allowed}
    (a.public/'florim-packaging-index.json').write_text(json.dumps(matched,sort_keys=True,separators=(',',':'))+'\n')
    print(len(matched), collections.Counter(v[0] for v in matched.values()))

if __name__=='__main__':
    main()

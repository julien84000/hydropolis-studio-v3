#!/usr/bin/env python3
"""Package reviewed Catalano drawing crops and bind them to validated catalogue SKUs."""
import hashlib,json,re,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1])
rows=json.loads((src/'manifest.json').read_text())
pack_root=root/'catalano-drawing-packs';pack_root.mkdir(exist_ok=True)
for old in pack_root.glob('part-*.bin'):old.unlink()
rdb={x['reference']:x for x in json.loads((root/'public/catalog_catalano.json').read_text())}
entries={};index={};part=0;pack=bytearray()
def flush():
 global pack,part
 if not pack:return
 (pack_root/f'part-{part:02d}.bin').write_bytes(pack)
 pack=bytearray();part+=1
for row in rows:
 ident=row['id'];assert re.fullmatch(r'[a-f0-9]{16}',ident)
 bb=(src/(ident+'.webp')).read_bytes()
 assert bb[:4]==b'RIFF' and bb[8:12]==b'WEBP' and ident not in entries
 if len(pack)+len(bb)>120000:flush()
 entries[ident]=[part,len(pack),len(bb),hashlib.sha256(bb).hexdigest()]
 pack.extend(bb)
 for sku in row['references']:
  assert sku not in index and rdb[sku]['base']==row['model'] and rdb[sku]['collection']==row['collection']
  assert rdb[sku]['reference'][:-4]==row['reference'][:-4],'Do not match another drilling/configuration.'
  index[sku]={k:row[k] for k in ('id','reference','model','collection','pdfPage')}
  index[sku]['page']=row.get('page')
  if row.get('url'):
   assert row['url'].startswith('https://www.ceramicacatalano.it/download-cms/schede-tecniche/')
   index[sku]['source']=row['url']
  else:
   index[sku]['source']='https://www.catalano.it/wp-content/uploads/2025/09/CATALANO-Catalogo-Generale-2024.pdf#page='+str(row['pdfPage'])
flush()
for target,o in [(pack_root/'members.json',entries),(root/'public/catalano-drawings-index.json',{'schema':1,'references':index})]:
 target.write_text(json.dumps(o,separators=(',',':'),ensure_ascii=False)+'\n')
print(f'{len(entries)} plans, {len(index)} références, {part} packs')

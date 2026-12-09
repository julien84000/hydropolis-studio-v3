#!/usr/bin/env python3
"""Package reviewed drawing-only crops. No PDF, surrounding tariff or filename enters Studio."""
import hashlib,json,re,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1])
rows=json.loads((src/'manifest.json').read_text())
packs=root/'alpi-catalogue-packs';packs.mkdir(exist_ok=True)
for old in packs.glob('part-*.bin'):old.unlink()
index={};members={};pack=bytearray();part=0
def flush():
 global pack,part
 if not pack:return
 (packs/f'part-{part:02d}.bin').write_bytes(pack)
 pack=bytearray();part+=1
for row in rows:
 ident=row['id'];assert re.fullmatch(r'[a-f0-9]{16}',ident)
 b=(src/(ident+'.webp')).read_bytes()
 assert b[:4]==b'RIFF' and b[8:12]==b'WEBP' and ident not in members
 if len(pack)+len(b)>180000:flush()
 members[ident]=[part,len(pack),len(b),hashlib.sha256(b).hexdigest()]
 pack.extend(b)
 for ref in row['references']:
  assert ref not in index
  index[ref]={'id':ident,'base':row['base'],'collection':row['collection'],'printedPage':row['printedPage'],'volume':row['volume']}
flush()
(packs/'members.json').write_text(json.dumps(members,separators=(',',':'))+'\n')
(root/'public/alpi-catalogue-drawings.json').write_text(json.dumps({'source':'Alpi · catalogue France 2024–2025, dessins cotés','schema':1,'references':index},ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(members)} plans, {len(index)} références, {part} packs')

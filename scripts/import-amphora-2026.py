#!/usr/bin/env python3
"""Refresh the existing Amphora REEL SKUs from the supplier's 2026 PDF.
Usage: python scripts/import-amphora-2026.py Amphora_PriceList2026.pdf
This is deliberately scoped to the current REEL list, not new accessories or kitchens.
"""
from collections import defaultdict
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

pdf = Path(sys.argv[1])
digest = sha256(pdf.read_bytes()).hexdigest()
if digest != '1facabb65b5706a9b15eadc298cca717006237bb9f31c38c436400c52bf19caf':
    raise SystemExit('PDF différent : vérifier références et doublons avant import.')
pages = subprocess.check_output(['pdftotext','-q','-layout',str(pdf),'-']).decode().split('\f')
prices = defaultdict(list)
code_price = re.compile(r'(?<![A-Z0-9.])((?:RE\d{3}[A-Z]?(?:\.EXT)?\.(?:BS|BB|BC))|INT\.\d{2})\s+(\d[\d. ]*,\d\d)(?=\s|$)')
for page, body in enumerate(pages,1):
    for code, amount in code_price.findall(body):
        if code.startswith('RE008.') and page == 26:
            # Printed p. 49: supplier typo in the RA008 soap-dispenser block.
            # Do not alter the actual RE008 bidet mixer on printed p. 26 (PDF p. 15).
            continue
        prices[code].append((page, Decimal(amount.replace('.','').replace(' ','').replace(',','.'))))

def lookup(code, page=None):
    data = [(p,v) for p,v in prices[code] if page is None or p == page]
    amounts = {v for _,v in data}
    if len(amounts) != 1:
        raise ValueError(f'Prix absent ou contradictoire: {code} {data}')
    return data[0]

root = Path(__file__).resolve().parents[1]
file = root/'public/amphora_catalog.json'
rows = json.loads(file.read_text())
if len(rows)!=171 or len({row['reference'] for row in rows})!=171:
    raise ValueError('Le périmètre historique REEL a changé.')
for row in rows:
    sku = row['reference']
    p, price = lookup(sku)
    body = row.get('internalReference') or {'RE018':'INT.05','RE019':'INT.01'}.get(row['base'])
    internal = Decimal(0)
    if body:
        _,internal = lookup(body,p)
    row.update(price=float(price), internalReference=body, internalPrice=float(internal),
               totalPrice=float(price+internal), source='Amphora · Price List 2026',
               sourceYear=2026, sourcePdfPage=p)
file.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n')

"""Generate the client-safe page previews from the official FR 2027 rev 1.1 PDF.
Usage: python scripts/build-vismara-technical-previews.py <official.pdf> (requires PyMuPDF).
"""
import hashlib
import json
from pathlib import Path
import re
import sys
import fitz

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1])
expected_sha256 = '6805a05b7959d60088f146c406dcc153a3e6e05f5c7d236c07c557cda98fab3b'
if hashlib.sha256(source.read_bytes()).hexdigest() != expected_sha256:
    raise SystemExit('Incorrect Vismaravetro source revision')
data = json.loads((root / 'public/vismara_tariff_2027.json').read_text())
price_pages = {row['pdfPage'] for row in data['pages']}
pages = ({row['modelPage'] for row in data['pages']} | {row['pdfPage'] for row in data['recipes']}) - price_pages
out = root / 'public/vismara-technical'
out.mkdir(exist_ok=True)
with fitz.open(source) as pdf:
    for number in sorted(pages):
        page = pdf[number-1]
        if re.search(r'€|(?<!\w)EUR(?!\w)|prix\s+unitaire', page.get_text(), re.IGNORECASE):
            raise SystemExit(f'Unexpected pricing on page {number}')
        preview = page.get_pixmap(dpi=156, alpha=False)
        (out / f'{number}.jpg').write_bytes(preview.tobytes('jpeg', jpg_quality=86))
print(f'{len(pages)} verified technical pages')

#!/usr/bin/env python3
"""Verify the documented GEODIS layout. Outputs counts, never rates by default."""
import argparse
import json
import re
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument('domestic_txt', type=Path, help='pdftotext -layout input: messagerieplus')
p.add_argument('additions_txt', type=Path, help='pdftotext -layout input: annex')
p.add_argument('--emit-config', action='store_true',
               help='SECRET: stdout becomes private rates; use only with a secure input pipe')
a = p.parse_args()
tar = a.domestic_txt.read_text().split('\f')[0]
add = a.additions_txt.read_text()

def cents(s):
    return int(s.replace(',', ''))

rows = {}
for line in tar.splitlines():
    match = re.match(r'^\s*(Zone\s\d\d|Corse)\s+\d+,\d\d', line)
    if not match:
        continue
    label = match.group(1)
    if label in rows:
        raise SystemExit('A zone appears twice. Do not activate.')
    row = [cents(x) for x in re.findall(r'\b(\d+,\d\d)\s*€', line)]
    if len(row) != 16 or not all(n > 0 for n in row):
        raise SystemExit('Unrecognized tariff layout for a zone. Do not activate.')
    rows[label] = row
labels = [f'Zone {i:02}' for i in range(1,13)] + ['Corse']
if list(rows) != labels:
    raise SystemExit('Unexpected or misordered tariff zones. Do not activate.')
res = re.search(r'(\d+,\d\d)\s*€ par envoi en domestique, hors On Demand', add)
sec = re.search(r'Participation sûreté, sécurité[^\n]*\n[^\n]*\b(\d+,\d\d)\s*€ par envoi\.', add)
if res is None or sec is None:
    raise SystemExit('Unrecognized fixed surcharge layout. Do not activate.')
if a.emit_config:
    print(json.dumps(dict(rates=list(rows.values()), residentialCents=cents(res[1]),
                          securityCents=cents(sec[1]))))
else:
    print('Layout valid: 13 ordered zones, 16 rates per zone, 2 identified annex charges.')

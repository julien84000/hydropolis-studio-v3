"""Normalize the exact 11-column Cielo ISalone 2026 public tariff supplement."""
from collections import Counter
import json
from pathlib import Path
import re
from sys import argv
from openpyxl import load_workbook
from normalize_cielo import txt, dims, dim, public_cents

def normalize(workbook):
    sheet = load_workbook(workbook, read_only=True, data_only=True).active
    source = enumerate(sheet.values, 1)
    _, header = next(source)
    if len(header) != 11 or not all(txt(header[i]).startswith(x) for i, x in
       [(0,'COLLEZIONE'),(1,'CODICE ARTICOLO'),(2,'VARIANTE COLORE'),(3,'FINISH'),(4,'DESCRIPTION PRODUITS'),(10,'PRICE')]):
        raise ValueError('Format inattendu : tarif ISalone 2026')
    rows = []
    for line, r in source:
        if not any(x is not None for x in r):
            continue
        collection, ref, finish_code, finish = (txt(x) for x in r[:4])
        if not collection or not re.fullmatch(r'[A-Z0-9._/-]+', ref) or (finish_code and not re.fullmatch(r'[A-Z0-9._/ -]+', finish_code)):
            raise ValueError(f'Identifiant invalide à la ligne {line}')
        label = ' '.join(txt(r[4]).split())
        if ref == 'CALAR80SF':
            label = 'Vasque Catino Rectangulaire 80 sans trou'
        if ref == 'TEBAT':
            label = 'Baignoire îlot Teti en Solid Surface'
        if ref == 'CALAR80':
            label = 'Vasque Catino Rectangulaire 80 monotrou'
        rows.append([collection, ref, finish_code, finish, label, public_cents(r[10]), dims(r[5:8]), dim(r[8]), line, txt(r[9])])
    keys = [(r[0],r[1],r[2]) for r in rows]
    if len(set(keys)) != len(keys):
        raise ValueError('Référence et finition dupliquées')
    eans = Counter(r[9] for r in rows if re.fullmatch(r'\d{13}',r[9]))
    # Never export conflicting EANs as confirmed product identifiers.
    return {'edition':'ISalone 2026','currency':'EUR','rows':[r[:9]+[bool(r[9] and eans[r[9]]>1)] for r in rows]}

if __name__ == '__main__':
    Path(argv[2]).write_text(json.dumps(normalize(Path(argv[1])),ensure_ascii=False,separators=(',',':'))+'\n')

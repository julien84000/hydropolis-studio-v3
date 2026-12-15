"""Generate the Samo configurator from the supplied 2027 French FAB-DIS workbook.
Usage: python scripts/build-samo-catalog.py path/to/workbook.xlsx
"""
import sys, re, json
from urllib.parse import urlparse
from pathlib import Path
from decimal import Decimal
from collections import defaultdict, Counter
import openpyxl

wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
def source(name):
    rows = iter(wb[name].values)
    hdr = next(rows)
    yield from enumerate((dict(zip(hdr,row)) for row in rows), 2)
_, meta = next(source('B00_CARTOUCHE'))
assert meta['CARMARQUE'] == 'SAMO' and meta['DATEAPPLI'] == '01/02/2027' and meta['DEV'] == 'EUR'
media = defaultdict(dict)
for _, row in source('B03_MEDIA'):
    url = row['MURL']
    u = urlparse(url)
    assert u.scheme == 'https' and u.netloc == 'asset-ildam.samo.it' and re.fullmatch(r'/download/[0-9]+',u.path)
    media[row['REFCIALE']].setdefault(row['MTYP'], []).append({'url': url, 'filename': row['MNOM']})
rules = {
    'NICCHIA_2A_SCO': ('niche','Coulissante'), 'NICCHIA_1A_BAT': ('niche','Battante'),
    'PORTA_BATT_X_NIC': ('niche','Battante'), 'PORTA_BATT_FIS_X_NIC': ('niche','Battante avec fixe'),
    'NICCHIA_1A_PIVOT': ('niche','Pivotante'), 'NICCHIA_2A_SAL': ('niche','Saloon'),
    'NICCHIA_2A_SOF': ('niche','Pliante'), 'WALK_IN_8_MM': ('walkin','Fixe'),
    'VASCA_1A_BAT': ('bain','Battante'), 'TONDO_4A_SCO': ('arrondi','Coulissante'),
    'ANGOLO_2A_BAT': ('angle','Battante'), 'ANGOLO_4A_BAT': ('angle','Battante avec fixe'),
    'ANGOLO_4A_SOF': ('angle','Pliante'), 'ANGOLO_4A_SCO': ('angle','Coulissante'),
    'PARETE_FISSA': ('component','Fixe'), 'PAR_FIX_SALOON_B8490': ('component','Fixe'),
    'P_SAL_X_FIX2': ('component','Saloon'), 'DEFLETTORE_6MM': ('component','Déflecteur'),
}
def cents(src):
    amount = Decimal(str(src).replace(',','.')) * 100
    assert amount == int(amount) and amount>0
    return int(amount)
def cm_mm(src):
    return int(Decimal(src.replace(',','.'))*10)
public=Path(__file__).resolve().parents[1]/'public'
catalogue_photos=json.loads((public/'samo-collection-media/index.json').read_text())
out = []
for number, row in source('B01_COMMERCE'):
    ref, key, family = (row[k] for k in ('REFCIALE','MKT1','GAMME'))
    assert row['MARQUE']=='SAMO' and row['TARIF']==row['TARIFD'] and row['DATETARIF']==meta['DATEAPPLI']
    role = 'spare' if row['FONCTION'].startswith('Pièces') else 'accessory' if key=='KIT' else 'product'
    item = {'ref':ref,'base':row['MKT3'],'collection':family,'kind':key,'role':role,
            'label':row['LIBELLE240'],'cents':cents(row['TARIF']),'active':row['STA']=='A','row':number,
            'photos':media[ref].get('PHOTO',[]),'notices':media[ref].get('NOTICE',[])}
    if role=='product':
        layout,opening=rules[key]
        m=re.fullmatch(r'.*?, H([0-9]+)cm, L([0-9]+(?:,[0-9]+)?)(?:-([0-9]+(?:,[0-9]+)?))?cm, Rev, Panneaux: Verre ([0-9]+)mm (.+?), Cadre: (.+)',row['LIBELLE240'])
        assert m, (number,ref,row['LIBELLE240'])
        h,lo,hi,glass_mm,glass,profile=m.groups()
        # Two truncated FAB-DIS labels for the same B2255 frame. The ULU/TR
        # row in the same French workbook and the Samo HEXA dimensional table agree.
        if ref in {'B2255L96TR','B2255ULUST'} and row['MKT3']=='B2255' and (h,lo,hi)==('200','97','10'):
            hi='101'
            item['label']=item['label'].replace('L97-10cm', 'L97-101cm', 1)
        assert 0<cm_mm(lo)<=cm_mm(hi or lo), (number,ref,lo,hi)
        if family=='ARTICA' and key=='NICCHIA_1A_BAT':
            opening='Pivotante' # primary commercial designation, not family key
        item.update(layout=layout,opening=opening,height=cm_mm(h),lo=cm_mm(lo),hi=cm_mm(hi or lo),glassMm=int(glass_mm),hand='Réversible',
                    profile=profile.strip(),glass=glass.strip().replace('Trasparent','Transparent'))
    if role=='product' and family in {'POLARIS POP','PLAYA BH'} and not item['photos'] and key in catalogue_photos:
        item['photos']=[catalogue_photos[key]]
    out.append(item)
assert len(out)==meta['NRB01']==len({r['ref'] for r in out})
public=Path(__file__).resolve().parents[1]/'public'
def save(name,obj):
    (public/name).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')
save('samo-reference-index.json',{'source':'Samo France · tarif FAB-DIS du 12/11/2026','effectiveDate':'2027-02-01','rows':out})
cards=[]
for family in dict.fromkeys(r['collection'] for r in out if r['role']=='product'):
    r=next((r for r in out if r['collection']==family and r['role']=='product' and r['photos']),None)
    cards.append(dict(manufacturer='Samo',collection=family,category='Paroi de douche',productType='Paroi de douche',reference='SAMO-'+family.replace(' ','-'),designation=family+' · Configurer la paroi',finish='Selon configuration',price=0,totalPrice=0,pricingStatus='quote-required',sourceYear='2027',manufacturerUrl='https://www.samo.it/fr/brand/Samo',image=r['photos'][0]['url'] if r else '',imageSource='Samo · visuel fabricant de la collection, finition illustrative'))
save('catalog_samo_web.json',cards)
print(len(out),len(cards),Counter((r['role'], r.get('layout')) for r in out))

#!/usr/bin/env python3
"""Build a single Vismara collection image from the existing official thumbnails."""
from pathlib import Path
import json
import subprocess
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1]
media = root / 'public/vismara-2027-media'
keys = json.loads(subprocess.check_output(
    ['node', '-e', "console.log(JSON.stringify(Object.keys(require('./public/vismara-official-photos.js').map)))"],
    cwd=root, text=True))
columns, rows, width, height = 5, (len(keys) + 4) // 5, 360, 270
atlas = Image.new('RGB', (columns * width, rows * height), '#eaf0f1')
import re
for i, key in enumerate(keys):
    name = re.sub(r'[^a-z0-9]+', '-', key)
    with Image.open(media / f'{name}.webp') as src:
        tile = ImageOps.fit(src.convert('RGB'), (width, height), method=Image.Resampling.LANCZOS)
    atlas.paste(tile, ((i % columns) * width, (i // columns) * height))
atlas.save(media / 'collections.webp', 'WEBP', quality=82, method=6)
print(f'{len(keys)} collections · {columns} × {rows} tiles')

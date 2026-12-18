"""Bereitet die LGLN-Geodaten der Bremer Schweiz für den Platz-Editor auf.

Liest  geodaten/bremer-schweiz/*.tif   (siehe tools/geodaten-bremer-schweiz.ps1)
Schreibt geodaten/bremer-schweiz/editor/
  meta.json        Ausschnitt in UTM 32 (EPSG:25832), Kachelraster
  uebersicht.jpg   Luftbild 1 m/Pixel für den ganzen Ausschnitt
  kacheln/*.jpg    Luftbild 0,2 m/Pixel in 250-m-Kacheln (lädt der Editor beim Hineinzoomen)
  relief.png       Schummerung aus dem Geländemodell (DGM1)
  baeume.png       Höhe über Boden (DOM1 - DGM1): Bäume, Büsche, Gebäude
  dgm.bin          Geländehöhe in cm, Uint16, 1 m Raster, Zeilen von Nord nach Süd
  birdie/loch_NN.jpg  Seiten aus dem Birdie-Book (nur wenn PyMuPDF installiert ist und das PDF vorliegt)

Aufruf im Projektordner:  python tools/platz-vorbereiten.py
Benötigt Pillow und numpy (pip install pillow numpy), für das Birdie-Book zusätzlich pymupdf.
"""
import json
import os
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.join(ROOT, 'geodaten', 'bremer-schweiz')
OUT = os.path.join(SRC, 'editor')
BIRDIE = os.path.join(ROOT, 'GC Data', 'GC Bremer Schweiz', 'Birdie-Book.pdf')

# Ausschnitt: 2 x 2 km um den Platz, in Metern (UTM 32). Quelle: Kacheln Ost 472-473, Nord 5894-5896.
E0, N0, SIZE = 472000, 5894500, 2000
TILE, DETAIL = 250, 0.2  # Kachelgröße in m, Auflösung der Detailkacheln in m/Pixel


def km_tiles():
    for e in (472, 473):
        for n in (5894, 5895, 5896):
            yield e, n


def load_grid(prefix):
    """DGM1/DOM1 (1 m) für den Ausschnitt; Zeile 0 = Nordrand."""
    full = np.zeros((3000, 2000), np.float32)  # Nord 5897000 .. 5894000, Ost 472000 .. 474000
    for e, n in km_tiles():
        a = np.array(Image.open(os.path.join(SRC, f'{prefix}_32_{e}_{n}_1_ni_2025.tif')), np.float32)
        y = (5896 - n) * 1000
        full[y:y + 1000, (e - 472) * 1000:(e - 472) * 1000 + 1000] = a
    top = 5897000 - (N0 + SIZE)
    return full[top:top + SIZE, E0 - 472000:E0 - 472000 + SIZE]


def dop(e, n):
    return Image.open(os.path.join(SRC, f'dop20rgb_32_{e}_{n}_1_ni_2026-03-04.tif')).convert('RGB')


def main():
    os.makedirs(os.path.join(OUT, 'kacheln'), exist_ok=True)
    print('Luftbild: Detailkacheln und Übersicht ...')
    overview = Image.new('RGB', (SIZE, SIZE))
    tiles = []
    for e, n in km_tiles():
        if n * 1000 + 1000 <= N0 or n * 1000 >= N0 + SIZE:
            continue
        img = dop(e, n)  # 5000 x 5000, 0,2 m
        px = img.width / 1000
        for te in range(0, 1000, TILE):
            for tn in range(0, 1000, TILE):
                ge, gn = e * 1000 + te, n * 1000 + tn  # Südwestecke der Kachel
                if not (E0 <= ge < E0 + SIZE and N0 <= gn < N0 + SIZE):
                    continue
                box = (int(te * px), int((1000 - tn - TILE) * px), int((te + TILE) * px), int((1000 - tn) * px))
                t = img.crop(box)
                name = f'{ge}_{gn}.jpg'
                t.resize((int(TILE / DETAIL), int(TILE / DETAIL)), Image.LANCZOS).save(
                    os.path.join(OUT, 'kacheln', name), quality=82)
                tiles.append(name)
        # Übersicht 1 m
        small = img.resize((1000, 1000), Image.LANCZOS)
        x, y = e * 1000 - E0, (N0 + SIZE) - (n * 1000 + 1000)
        overview.paste(small, (x, y))
    overview.save(os.path.join(OUT, 'uebersicht.jpg'), quality=85)

    print('Gelände, Relief und Baumhöhen ...')
    dgm = load_grid('dgm1')
    dom = load_grid('dom1')
    # Schummerung: Licht aus Nordwest, 45° hoch, Höhen dreifach überhöht (flaches Land)
    gy, gx = np.gradient(dgm * 3.0)
    slope = np.pi / 2 - np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    az, alt = np.radians(315), np.radians(45)
    shade = np.sin(alt) * np.sin(slope) + np.cos(alt) * np.cos(slope) * np.cos(az - aspect)
    Image.fromarray(np.clip(shade * 255, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'relief.png'))
    # Höhe über Boden: ab 1,5 m sichtbar, kräftiger je höher (bis 25 m)
    h = np.clip(dom - dgm, 0, 40)
    a = np.clip((h - 1.5) / 23.5, 0, 1)
    rgba = np.zeros((SIZE, SIZE, 4), np.uint8)
    rgba[..., 0] = (40 + 200 * (1 - a)).astype(np.uint8)
    rgba[..., 1] = 230
    rgba[..., 2] = 40
    rgba[..., 3] = np.where(h > 1.5, 90 + 140 * a, 0).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, 'baeume.png'))
    np.clip(dgm * 100, 0, 65535).astype('<u2').tofile(os.path.join(OUT, 'dgm.bin'))

    birdie = []
    if os.path.exists(BIRDIE):
        try:
            import pymupdf
            print('Birdie-Book ...')
            os.makedirs(os.path.join(OUT, 'birdie'), exist_ok=True)
            doc = pymupdf.open(BIRDIE)
            # Seite 3 = Loch 1 ... Seite 20 = Loch 18, Seite 21 = Loch 18 als Par 5, Seite 23 = Platzübersicht
            for nr in range(1, 19):
                doc[nr + 1].get_pixmap(dpi=150).save(os.path.join(OUT, 'birdie', f'loch_{nr:02d}.jpg'))
                birdie.append(nr)
            doc[22].get_pixmap(dpi=150).save(os.path.join(OUT, 'birdie', 'uebersicht.jpg'))
        except ImportError:
            print('Hinweis: pymupdf fehlt, Birdie-Book wird übersprungen (pip install pymupdf).')

    meta = {
        'crs': 'EPSG:25832', 'e0': E0, 'n0': N0, 'size': SIZE, 'tile': TILE, 'detail': DETAIL,
        'tiles': sorted(tiles), 'birdie': birdie,
        'quelle': 'Geobasisdaten: LGLN, dl-de/by-2.0 (DGM1 2025, DOM1 2025, DOP20 2026)',
        'hoehe': {'min': float(dgm.min()), 'max': float(dgm.max())},
    }
    with open(os.path.join(OUT, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print(f'Fertig: {len(tiles)} Kacheln, Höhen {dgm.min():.1f} bis {dgm.max():.1f} m -> {os.path.normpath(OUT)}')


if __name__ == '__main__':
    sys.exit(main())

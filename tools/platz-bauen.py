"""Baut aus den im Platz-Editor gezeichneten Bahnen und den LGLN-Geodaten den Platz für das Spiel.

Liest  geodaten/bremer-schweiz/bremer-schweiz-bahnen.json   (aus tools/platz-editor.html)
       geodaten/bremer-schweiz/*.tif                         (DGM1, DOM1, Luftbild)
Schreibt js/courses/data/bremer-schweiz.json                 Bahnen, Flächen, Bäume in Spielkoordinaten
         js/courses/data/bremer-schweiz-hoehen.bin           Geländehöhen, Uint16 in cm über "base", 2-m-Raster

Spielkoordinaten: x = Ost - ORIGIN_E, z = ORIGIN_N - Nord (Meter), Spielrichtung ist -z (Norden).
Nur Löcher mit Bahnlinie (Abschlag bis Grün) werden übernommen.

Aufruf im Projektordner:  python tools/platz-bauen.py [bahnen.json]
Benötigt Pillow und numpy.
"""
import importlib.util
import json
import math
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
spec = importlib.util.spec_from_file_location('vorbereiten', os.path.join(HERE, 'platz-vorbereiten.py'))
vb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(vb)

SRC = os.path.join(ROOT, 'geodaten', 'bremer-schweiz', 'bremer-schweiz-bahnen.json')
OUT = os.path.join(ROOT, 'js', 'courses', 'data')
ORIGIN_E, ORIGIN_N = 473000, 5895400
STEP = 2          # Raster der Geländehöhen im Spiel (m)
MARGIN = 70       # Rand um eine Bahn für Bodennetz, Wald und Hänge (m)
TREE_MIN = 4.0    # ab dieser Höhe über Boden zählt etwas als Baum (m)

# Gitter der Geodaten: Zeile 0 = Nordrand, Spalte 0 = Westrand, 1 m
GE0, GN1 = vb.E0, vb.N0 + vb.SIZE


def cell(e, n):
    return int(GN1 - n), int(e - GE0)


def local(p):
    return [round(p[0] - ORIGIN_E, 1), round(ORIGIN_N - p[1], 1)]


def inside(pt, poly):
    x, y, c = pt[0], pt[1], False
    for i in range(len(poly)):
        a, b = poly[i], poly[i - 1]
        if (a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]:
            c = not c
    return c


def poly_mask(poly, e0, n1, w, h):
    """Maske (h x w, 1 m) der Punkte innerhalb des Polygons; Zelle (r,c) hat die Mitte (e0+c+.5, n1-r-.5)."""
    from PIL import ImageDraw
    img = Image.new('L', (w, h), 0)
    ImageDraw.Draw(img).polygon([(p[0] - e0, n1 - p[1]) for p in poly], fill=1)
    return np.array(img, bool)


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else SRC
    course = json.load(open(src, encoding='utf-8'))
    holes = [h for h in course['holes'] if len(h['path']) >= 2]
    if not holes:
        sys.exit('Keine Bahn mit Bahnlinie gefunden.')
    print(f'{len(holes)} Bahnen: ' + ', '.join(str(h['nr']) for h in holes))

    dgm = vb.load_grid('dgm1')
    dom = vb.load_grid('dom1')
    photo = np.array(Image.open(os.path.join(vb.OUT, 'uebersicht.jpg')).convert('RGB'), np.int16)

    # Flächen aller Bahnen (auch die gerade nicht gespielte Nachbarbahn liegt im Bild)
    shapes = [s for h in course['holes'] for s in h['shapes']]

    # Bodennetz je Bahn: Rechteck um Linie und eigene Flächen
    out_holes, boxes = [], []
    for h in holes:
        pts = h['path'] + [p for s in h['shapes'] for p in s['pts']]
        e0, e1 = min(p[0] for p in pts) - MARGIN, max(p[0] for p in pts) + MARGIN
        n0, n1 = min(p[1] for p in pts) - MARGIN, max(p[1] for p in pts) + MARGIN
        boxes.append((e0, e1, n0, n1))
        g = local(((e0 + e1) / 2, (n0 + n1) / 2))
        length = sum(math.dist(h['path'][i], h['path'][i + 1]) for i in range(len(h['path']) - 1))
        out_holes.append({'nr': h['nr'], 'par': h['par'], 'length': round(length),
                          'path': [local(p) for p in h['path']],
                          'ground': {'x': g[0], 'z': g[1], 'width': round(e1 - e0), 'depth': round(n1 - n0)}})
        if h.get('vorlaeufig'):
            out_holes[-1]['vorlaeufig'] = h['vorlaeufig']

    # Höhenraster über alle Bahnen
    e0 = math.floor(min(b[0] for b in boxes) / STEP) * STEP
    e1 = math.ceil(max(b[1] for b in boxes) / STEP) * STEP
    n0 = math.floor(min(b[2] for b in boxes) / STEP) * STEP
    n1 = math.ceil(max(b[3] for b in boxes) / STEP) * STEP
    nx, nz = (e1 - e0) // STEP + 1, (n1 - n0) // STEP + 1
    r0, c0 = cell(e0, n1)
    block = dgm[r0:r0 + (nz - 1) * STEP + 2, c0:c0 + (nx - 1) * STEP + 2]
    # Knoten (i,j) liegt bei Ost e0+i*STEP, Nord n1-j*STEP: Mittel der vier 1-m-Zellen um den Knoten
    hg = np.zeros((nz, nx), np.float32)
    for j in range(nz):
        for i in range(nx):
            r, c = j * STEP, i * STEP
            hg[j, i] = block[max(0, r - 1):r + 1, max(0, c - 1):c + 1].mean()
    base = math.floor(float(hg.min()))
    os.makedirs(OUT, exist_ok=True)
    np.clip((hg - base) * 100, 0, 65535).astype('<u2').tofile(os.path.join(OUT, 'bremer-schweiz-hoehen.bin'))

    # Wasser: Spiegel = untere Höhen im Teich (das Laserscanning misst die Wasserfläche flach oder gar nicht)
    out_shapes = []
    for s in shapes:
        o = {'type': s['type'], 'pts': [local(p) for p in s['pts']]}
        if s['type'] == 'wasser':
            pe0, pn1 = math.floor(min(p[0] for p in s['pts'])), math.ceil(max(p[1] for p in s['pts']))
            w = math.ceil(max(p[0] for p in s['pts'])) - pe0 + 1
            hh = pn1 - math.floor(min(p[1] for p in s['pts'])) + 1
            m = poly_mask(s['pts'], pe0, pn1, w, hh)
            r, c = cell(pe0, pn1)
            vals = dgm[r:r + hh, c:c + w][m]
            o['level'] = round(float(np.percentile(vals, 20)) - base, 2) if vals.size else 0
        out_shapes.append(o)

    # Bäume: Spitzen im Kronenmodell (DOM - DGM), mindestens 4 m hoch und höchster Punkt im Umkreis von 4 m
    chm = np.clip(dom - dgm, 0, 50)
    sm = chm.copy()
    sm[1:-1, 1:-1] = sum(chm[1 + dy:chm.shape[0] - 1 + dy, 1 + dx:chm.shape[1] - 1 + dx]
                         for dy in (-1, 0, 1) for dx in (-1, 0, 1)) / 9
    win = np.lib.stride_tricks.sliding_window_view(np.pad(sm, 4, mode='edge'), (9, 9))
    peak = (sm >= TREE_MIN) & (sm >= win.max(axis=(2, 3)) - 1e-6)
    # Gebäude ausschließen: flache Dächer haben im Umkreis kaum Höhenunterschied
    flat = np.lib.stride_tricks.sliding_window_view(np.pad(chm, 2, mode='edge'), (5, 5)).std(axis=(2, 3)) < .35
    peak &= ~flat
    rows, cols = np.nonzero(peak)
    keep = [s['pts'] for s in shapes if s['type'] in ('green', 'bunker', 'abschlag', 'wasser')]
    trees = []
    for r, c in zip(rows, cols):
        e, n = GE0 + c + .5, GN1 - r - .5
        if not any(b[0] <= e <= b[1] and b[2] <= n <= b[3] for b in boxes):
            continue
        if any(inside((e, n), p) for p in keep):
            continue
        h = float(sm[r, c])
        rad = min(6.0, max(1.5, .22 * h + .8))
        # Nadelbaum, wenn das Luftbild (März, Laubbäume noch kahl) dort dunkelgrün ist
        R, G, B = photo[max(0, r - 1):r + 2, max(0, c - 1):c + 2].reshape(-1, 3).mean(axis=0)
        conifer = int(G > R + 6 and G > B + 4)
        x, z = local((e, n))
        trees.append([x, z, round(h, 1), round(rad, 1), conifer])

    data = {
        'name': course.get('name', 'Bremer Schweiz'), 'quelle': course.get('quelle', ''),
        'origin': [ORIGIN_E, ORIGIN_N], 'base': base,
        'hoehen': {'datei': 'bremer-schweiz-hoehen.bin', 'x0': e0 - ORIGIN_E, 'z0': ORIGIN_N - n1,
                   'step': STEP, 'nx': int(nx), 'nz': int(nz)},
        'holes': out_holes, 'shapes': out_shapes, 'trees': trees,
    }
    with open(os.path.join(OUT, 'bremer-schweiz.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(f'Höhenraster {nx} x {nz} ({STEP} m), Grundhöhe {base} m, {len(out_shapes)} Flächen, {len(trees)} Bäume')
    for h in out_holes:
        print(f"  Loch {h['nr']}: Par {h['par']}, {h['length']} m, Boden {h['ground']['width']} x {h['ground']['depth']} m"
              + (f"  ({h['vorlaeufig']})" if h.get('vorlaeufig') else ''))


if __name__ == '__main__':
    main()

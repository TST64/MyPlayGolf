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
OAK_TRUNK = .35   # eigene Bäume (große Laubbäume): Krone beginnt bei 35 % der Höhe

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


def hedge_bushes(pts, h, w):
    """Hecke als Reihe dicht gesetzter Büsche entlang der Linie (wie hedgeBushes in js/courses/real.js)."""
    out, step = [], max(.8, w * .55)
    for i in range(1, len(pts)):
        a, b = pts[i - 1], pts[i]
        n = max(1, round(math.dist(a, b) / step))
        for k in range(0 if i == 1 else 1, n + 1):
            t = k / n
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, h, w))
    return out


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else SRC
    course = json.load(open(src, encoding='utf-8'))
    # Doppelt geklickte Punkte der Bahnlinie (weniger als 1 m Abstand) weglassen, sonst stünden Zielpfosten am Grün
    for h in course['holes']:
        p = h['path'][:1]
        for q in h['path'][1:]:
            if math.dist(p[-1], q) >= 1:
                p.append(q)
            else:
                p[-1] = q if len(p) > 1 else p[-1]
        h['path'] = p
    holes = [h for h in course['holes'] if len(h['path']) >= 2]
    if not holes:
        sys.exit('Keine Bahn mit Bahnlinie gefunden.')
    print(f'{len(holes)} Bahnen: ' + ', '.join(str(h['nr']) for h in holes))

    dgm = vb.load_grid('dgm1')
    dom = vb.load_grid('dom1')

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
        if 'wellen' in h:
            out_holes[-1]['wellen'] = h['wellen']

    # Höhenraster über alle Bahnen
    e0 = math.floor(min(b[0] for b in boxes) / STEP) * STEP
    e1 = math.ceil(max(b[1] for b in boxes) / STEP) * STEP
    n0 = math.floor(min(b[2] for b in boxes) / STEP) * STEP
    n1 = math.ceil(max(b[3] for b in boxes) / STEP) * STEP
    nx, nz = (e1 - e0) // STEP + 1, (n1 - n0) // STEP + 1
    r0, c0 = cell(e0, n1)
    # Reicht eine Bahn über den Rand der Geländedaten hinaus, wird die Randhöhe dort fortgesetzt
    rows, cols = (nz - 1) * STEP + 2, (nx - 1) * STEP + 2
    pr0, pc0 = max(0, -r0), max(0, -c0)
    block = dgm[max(0, r0):r0 + rows, max(0, c0):c0 + cols]
    pad = ((pr0, rows - pr0 - block.shape[0]), (pc0, cols - pc0 - block.shape[1]))
    if any(x for q in pad for x in q):
        print('Hinweis: Bahnbereich reicht über die Geländedaten hinaus, Randhöhe wird fortgesetzt.')
        block = np.pad(block, pad, mode='edge')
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
        o.update({k: s[k] for k in ('tiefe', 'wellen', 'dh', 'plateau', 'rand', 'geschosse', 'pfahl', 'farbe', 'aus', 'pferde', 'zaun') if k in s})
        if s['type'] == 'wasser':
            pe0, pn1 = math.floor(min(p[0] for p in s['pts'])), math.ceil(max(p[1] for p in s['pts']))
            w = math.ceil(max(p[0] for p in s['pts'])) - pe0 + 1
            hh = pn1 - math.floor(min(p[1] for p in s['pts'])) + 1
            m = poly_mask(s['pts'], pe0, pn1, w, hh)
            r, c = cell(pe0, pn1)
            vals = dgm[r:r + hh, c:c + w][m]
            o['level'] = round(float(np.percentile(vals, 20)) - base, 2) if vals.size else 0
        out_shapes.append(o)

    # Bäume: im Editor gesetzte (Größe = Höhe = Kronendurchmesser) und aus dem Laserscan erkannte.
    # Erkannte fallen weg auf Grün, Bunker, Abschlag und Wasser, unter einer gesetzten Krone
    # und dort, wo im Editor "Baum weg" geklickt wurde.
    own = [t for h in course['holes'] for t in h.get('baeume', [])]
    gone = [w for h in course['holes'] for w in h.get('weg', [])]
    keep = [s['pts'] for s in shapes if s['type'] in ('green', 'bunker', 'abschlag', 'wasser', 'gebaeude', 'terrasse')]
    inbox = lambda e, n: any(b[0] <= e <= b[1] and b[2] <= n <= b[3] for b in boxes)
    trees = []
    for t in own:
        if inbox(t['e'], t['n']):
            x, z = local((t['e'], t['n']))
            trees.append([x, z, t['size'], round(t['size'] / 2, 1), 0, OAK_TRUNK])
    found = vb.detect_trees(dgm, dom)
    for e, n, h, rad, conifer in found:
        if not inbox(e, n) or any(inside((e, n), p) for p in keep):
            continue
        if any(math.dist((e, n), (t['e'], t['n'])) < t['size'] / 2 for t in own):
            continue
        if any(math.dist((e, n), (w[0], w[1])) < w[2] for w in gone):
            continue
        x, z = local((e, n))
        trees.append([x, z, h, rad, conifer])

    bushes = [local((e, n)) + [h, d] for e, n, h, d in
              [(b['e'], b['n'], b['h'], b['d']) for hh in course['holes'] for b in hh.get('buesche', [])]
              + [q for hh in course['holes'] for k in hh.get('hecken', []) for q in hedge_bushes(k['pts'], k['h'], k['w'])]
              if inbox(e, n)]
    data = {
        'name': course.get('name', 'Bremer Schweiz'), 'quelle': course.get('quelle', ''),
        'origin': [ORIGIN_E, ORIGIN_N], 'base': base,
        'hoehen': {'datei': 'bremer-schweiz-hoehen.bin', 'x0': e0 - ORIGIN_E, 'z0': ORIGIN_N - n1,
                   'step': STEP, 'nx': int(nx), 'nz': int(nz)},
        'holes': out_holes, 'shapes': out_shapes, 'trees': trees,
        # Büsche und Hecken (als Büsche): [x, z, Höhe, Durchmesser]
        'bushes': bushes,
        # Steinbrücken: Linie, Breite und Bogenhöhe
        'bridges': [{'pts': [local(p) for p in b['pts']], 'w': b.get('w', 3), 'bogen': b.get('bogen', 1.5)}
                    for hh in course['holes'] for b in hh.get('bruecken', [])],
        # Erdwälle (Höhe, Breite am Fuß), Holzzäune (Höhe) und Schotterwege (Breite)
        'walls': [{'pts': [local(p) for p in k['pts']], 'h': k.get('h', 1.5), 'w': k.get('w', 6)}
                  for hh in course['holes'] for k in hh.get('waelle', [])],
        'fences': [{'pts': [local(p) for p in k['pts']], 'h': k.get('h', 1.6)}
                   for hh in course['holes'] for k in hh.get('zaeune', [])],
        'paths': [{'pts': [local(p) for p in k['pts']], 'w': k.get('w', 2.5)}
                  for hh in course['holes'] for k in hh.get('wege', [])],
        # Kuppen und Mulden aus dem Editor: [x, z, Radius, Höhe]
        'formen': [local((f['e'], f['n'])) + [f['r'], f['dh']] for h in course['holes'] for f in h.get('formen', [])],
    }
    with open(os.path.join(OUT, 'bremer-schweiz.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    print(f'Höhenraster {nx} x {nz} ({STEP} m), Grundhöhe {base} m, {len(out_shapes)} Flächen, {len(trees)} Bäume ('
          f'davon {len(own)} gesetzt, {len(gone)}x Baum weg), {len(bushes)} Büsche (mit Hecken)')
    for h in out_holes:
        print(f"  Loch {h['nr']}: Par {h['par']}, {h['length']} m, Boden {h['ground']['width']} x {h['ground']['depth']} m"
              + (f"  ({h['vorlaeufig']})" if h.get('vorlaeufig') else ''))


if __name__ == '__main__':
    main()

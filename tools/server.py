"""Lokaler Webserver für Spiel, Platz-Editor und 3D-Vorschau, ohne Browser-Cache.

Am einfachsten startet man ihn mit einem Doppelklick auf "Platz-Editor.cmd" im Projektordner.
Wie "python -m http.server 8080", sagt dem Browser aber, dass er nichts zwischenspeichern soll.
Sonst mischt er nach Änderungen alte und neue Dateien (die Vorschau zeigt dann zum Beispiel
ausgefranste statt geglättete Flächen).

Zusätzlich bedient der Server den Platz-Editor (nur vom eigenen Rechner):
  GET  /api/plaetze           Plätze mit aufbereiteten Geodaten (Ordner unter geodaten/ mit editor/meta.json)
  POST /api/neuerplatz       neuer, frei gestalteter Platz ohne Geodaten: legt geodaten/<platz>/editor/meta.json an
                              (Meer mit 1,5 x 1,5 km; das Gelände entsteht im Editor aus gezeichneten Landflächen)
  POST /api/veroeffentlichen  "Im Spiel veröffentlichen": Der Editor baut die Spieldaten selbst (tools/platz-bau.js),
                              der Server schreibt sie nach js/courses/data/<platz>.json und <platz>-hoehen.bin,
                              trägt den Platz in js/courses/data/plaetze.js ein und legt die Platzdatei unter
                              geodaten/<platz>/<platz>-bahnen.json ab (die vorige bleibt als .bak).
Committen und pushen bleibt Handarbeit.

Aufruf im Projektordner:  python tools/server.py [port] [--editor]
  --editor  öffnet den Platz-Editor im Browser (läuft der Server schon, nur das)
"""
import base64
import glob
import http.server
import json
import os
import re
import sys
import threading
import webbrowser

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATA = os.path.join('js', 'courses', 'data')
REGISTRY = os.path.join(DATA, 'plaetze.js')
PLATZ_RE = re.compile(r'^[a-z0-9][a-z0-9-]{0,40}$')
LOCK = threading.Lock()


def write(path, data, mode='w'):
    """Erst in eine Nebendatei, dann umbenennen: eine halb geschriebene Datei gibt es so nie."""
    tmp = path + '.neu'
    with open(tmp, mode, **({} if 'b' in mode else {'encoding': 'utf-8', 'newline': '\n'})) as f:  # Zeilenenden wie im Repo (LF)
        f.write(data)
    os.replace(tmp, path)


def read_registry():
    if not os.path.exists(REGISTRY):
        return []
    text = open(REGISTRY, encoding='utf-8').read()
    return json.loads(text[text.index('['):text.rindex(']') + 1])


def plaetze():
    """Ordner unter geodaten/ mit aufbereiteten Daten, mit Namen aus Platzdatei oder Platzliste."""
    names = {p['datei']: p['name'] for p in read_registry()}
    out = []
    for meta in sorted(glob.glob(os.path.join('geodaten', '*', 'editor', 'meta.json'))):
        ordner = os.path.basename(os.path.dirname(os.path.dirname(meta)))
        if not PLATZ_RE.match(ordner):
            continue
        name = names.get(ordner)
        try:
            name = json.load(open(os.path.join('geodaten', ordner, f'{ordner}-bahnen.json'), encoding='utf-8')).get('name') or name
        except (OSError, ValueError):
            pass
        if not name:
            try:
                name = json.load(open(meta, encoding='utf-8')).get('name')
            except (OSError, ValueError):
                pass
        out.append({'ordner': ordner, 'name': name or ordner})
    return out


def veroeffentlichen(body):
    """Schreibt die im Editor gebauten Spieldaten und die Platzdatei. Gibt (ok, Protokoll) zurück."""
    platz, bahnen, daten = body.get('platz'), body.get('bahnen'), body.get('daten')
    if not isinstance(platz, str) or not PLATZ_RE.match(platz) or not os.path.isdir(os.path.join('geodaten', platz)):
        return False, f'Unbekannter Platz: {platz}'
    if not isinstance(bahnen, dict) or bahnen.get('format') != 'schwungloch-platz-1' or not bahnen.get('holes'):
        return False, 'Das ist keine Platzdatei des Editors (Format schwungloch-platz-1).'
    if not isinstance(daten, dict) or not daten.get('holes') or not isinstance(daten.get('hoehen'), dict):
        return False, 'Die Spieldaten fehlen oder sind unvollständig.'
    hoehen = base64.b64decode(body.get('hoehen') or '')
    hd = daten['hoehen']
    if len(hoehen) != hd.get('nx', 0) * hd.get('nz', 0) * 2 or hd.get('datei') != f'{platz}-hoehen.bin':
        return False, 'Das Höhenraster passt nicht zu den Spieldaten.'
    src = os.path.join('geodaten', platz, f'{platz}-bahnen.json')
    if os.path.exists(src):
        write(src + '.bak', open(src, encoding='utf-8').read())
    write(src, json.dumps(bahnen, ensure_ascii=False, indent=1))
    os.makedirs(DATA, exist_ok=True)
    write(os.path.join(DATA, f'{platz}.json'), json.dumps(daten, ensure_ascii=False, separators=(',', ':')))
    write(os.path.join(DATA, f'{platz}-hoehen.bin'), hoehen, 'wb')
    # Platzliste fürs Spiel: vorhandenen Eintrag (Kennung bleibt, z. B. "bremer") fortschreiben oder neu anlegen
    reg = read_registry()
    entry = next((p for p in reg if p['datei'] == platz), None)
    if not entry:
        entry = {'id': platz, 'datei': platz, 'name': '', 'seed': 18, 'description': ''}
        reg.append(entry)
    entry['name'] = bahnen.get('name') or entry['name'] or platz
    if bahnen.get('beschreibung'):
        entry['description'] = bahnen['beschreibung']
    write(REGISTRY, '// Echte Plätze im Spiel (siehe ../echt.js). Wird vom Platz-Editor beim Veröffentlichen fortgeschrieben.\n'
          'export default ' + json.dumps(reg, ensure_ascii=False, indent=1) + ';\n')
    files = [src, os.path.join(DATA, f'{platz}.json'), os.path.join(DATA, f'{platz}-hoehen.bin'), REGISTRY]
    return True, 'Geschrieben:\n' + '\n'.join('  ' + f.replace(os.sep, '/') for f in files)


def slug(name):
    s = name.lower()
    for a, b in (('ä', 'ae'), ('ö', 'oe'), ('ü', 'ue'), ('ß', 'ss')):
        s = s.replace(a, b)
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]', '-', s)).strip('-')[:40]


def neuer_platz(body):
    """Legt einen frei gestalteten Platz an. Gibt (ok, Protokoll, Ordner) zurück."""
    name = (body.get('name') or '').strip() if isinstance(body.get('name'), str) else ''
    ordner = slug(name)
    if not name or not ordner or not PLATZ_RE.match(ordner):
        return False, 'Bitte einen Namen mit Buchstaben oder Ziffern angeben.', None
    if os.path.exists(os.path.join('geodaten', ordner)):
        return False, f'Den Ordner geodaten/{ordner} gibt es schon. Bitte einen anderen Namen wählen.', None
    size = 1500
    meta = {'name': name, 'frei': True, 'crs': 'frei', 'e0': 0, 'n0': 0, 'size': size, 'origin': [size // 2, size // 2],
            'meer': 20, 'hoehe': {'min': 8, 'max': 90}, 'tiles': [], 'tile': 0, 'birdie': [], 'quelle': 'frei gestaltet'}
    os.makedirs(os.path.join('geodaten', ordner, 'editor'))
    write(os.path.join('geodaten', ordner, 'editor', 'meta.json'), json.dumps(meta, ensure_ascii=False, indent=1))
    return True, f'Angelegt: geodaten/{ordner}/', ordner


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

    def local(self):
        if self.client_address[0] in ('127.0.0.1', '::1', '::ffff:127.0.0.1'):
            return True
        self.send_error(403, 'Nur vom eigenen Rechner')
        return False

    def do_GET(self):
        if self.path.split('?')[0] == '/api/plaetze':
            if self.local():
                self.send_json(plaetze())
            return
        super().do_GET()

    def do_POST(self):
        if self.path not in ('/api/veroeffentlichen', '/api/neuerplatz'):
            return self.send_error(404)
        if not self.local():
            return
        try:
            body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode('utf-8'))
        except (ValueError, UnicodeDecodeError):
            return self.answer(False, 'Die Anfrage war kein gültiges JSON.', 400)
        if not LOCK.acquire(blocking=False):
            return self.answer(False, 'Es wird gerade schon veröffentlicht.', 409)
        if self.path == '/api/neuerplatz':
            try:
                ok, log, ordner = neuer_platz(body)
            except Exception as e:
                ok, log, ordner = False, f'Fehler: {e}', None
            finally:
                LOCK.release()
            print(log)
            return self.send_json({'ok': ok, 'log': log, 'ordner': ordner})
        try:
            ok, log = veroeffentlichen(body)
        except Exception as e:  # Protokoll an den Editor statt stillem Abbruch
            ok, log = False, f'Fehler: {e}'
        finally:
            LOCK.release()
        print(log)
        self.answer(ok, log)

    def answer(self, ok, log, status=200):
        self.send_json({'ok': ok, 'log': log}, status)

    def send_json(self, obj, status=200):
        data = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    port = int(args[0]) if args else 8080
    editor = f'http://localhost:{port}/tools/platz-editor.html'
    os.chdir(ROOT)
    try:
        server = http.server.ThreadingHTTPServer(('', port), NoCache)
    except OSError:
        # Port belegt: meist läuft der Server schon (zweiter Doppelklick)
        print(f'Port {port} ist belegt, vermutlich läuft der Server schon. Öffne {editor}')
        if '--editor' in sys.argv:
            webbrowser.open(editor)
        sys.exit(0)
    print(f'Spiel:        http://localhost:{port}/')
    print(f'Platz-Editor: {editor}')
    print('Dieses Fenster offen lassen, solange der Editor läuft. Strg+C oder Fenster schließen beendet.')
    if '--editor' in sys.argv:
        threading.Timer(.5, webbrowser.open, [editor]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass

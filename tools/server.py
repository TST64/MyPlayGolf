"""Lokaler Webserver für Spiel, Platz-Editor und 3D-Vorschau, ohne Browser-Cache.

Am einfachsten startet man ihn mit einem Doppelklick auf "Platz-Editor.cmd" im Projektordner.
Wie "python -m http.server 8080", sagt dem Browser aber, dass er nichts zwischenspeichern soll.
Sonst mischt er nach Änderungen alte und neue Dateien (die Vorschau zeigt dann zum Beispiel
ausgefranste statt geglättete Flächen).

Zusätzlich nimmt der Server vom Platz-Editor den Knopf "Im Spiel veröffentlichen" an
(POST /api/veroeffentlichen, nur vom eigenen Rechner): Er speichert die Platzdatei nach
geodaten/bremer-schweiz/bremer-schweiz-bahnen.json (die alte bleibt als .bak) und führt
tools/platz-bauen.py aus. Committen und pushen bleibt Handarbeit.

Aufruf im Projektordner:  python tools/server.py [port] [--editor]
  --editor  öffnet den Platz-Editor im Browser (läuft der Server schon, nur das)
"""
import http.server
import json
import os
import shutil
import subprocess
import sys
import threading
import webbrowser

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BAHNEN = os.path.join('geodaten', 'bremer-schweiz', 'bremer-schweiz-bahnen.json')
LOCK = threading.Lock()


def veroeffentlichen(course):
    """Speichert die Platzdatei und baut daraus die Spieldaten. Gibt (ok, Protokoll) zurück."""
    if not isinstance(course, dict) or course.get('format') != 'schwungloch-platz-1' or len(course.get('holes') or []) != 18:
        return False, 'Das ist keine Platzdatei des Editors (Format schwungloch-platz-1 mit 18 Bahnen).'
    os.makedirs(os.path.dirname(BAHNEN), exist_ok=True)
    if os.path.exists(BAHNEN):
        shutil.copyfile(BAHNEN, BAHNEN + '.bak')
    tmp = BAHNEN + '.neu'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(course, f, ensure_ascii=False, indent=1)
    os.replace(tmp, BAHNEN)
    r = subprocess.run([sys.executable, os.path.join('tools', 'platz-bauen.py'), BAHNEN],
                       capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900,
                       env=dict(os.environ, PYTHONIOENCODING='utf-8'))
    log = f'Gespeichert: {BAHNEN}\n' + (r.stdout + r.stderr).strip()
    if r.returncode:
        return False, log + '\nBauen fehlgeschlagen, die Spieldaten sind unverändert.'
    return True, log


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

    def do_POST(self):
        if self.path != '/api/veroeffentlichen':
            return self.send_error(404)
        if self.client_address[0] not in ('127.0.0.1', '::1', '::ffff:127.0.0.1'):
            return self.send_error(403, 'Nur vom eigenen Rechner')
        try:
            body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode('utf-8'))
        except (ValueError, UnicodeDecodeError):
            return self.answer(False, 'Die Anfrage war kein gültiges JSON.', 400)
        if not LOCK.acquire(blocking=False):
            return self.answer(False, 'Es wird gerade schon veröffentlicht.', 409)
        try:
            ok, log = veroeffentlichen(body.get('course'))
        except Exception as e:  # Protokoll an den Editor statt stillem Abbruch
            ok, log = False, f'Fehler: {e}'
        finally:
            LOCK.release()
        print(log)
        self.answer(ok, log)

    def answer(self, ok, log, status=200):
        data = json.dumps({'ok': ok, 'log': log}, ensure_ascii=False).encode('utf-8')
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

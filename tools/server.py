"""Lokaler Webserver für Spiel, Platz-Editor und 3D-Vorschau, ohne Browser-Cache.

Wie "python -m http.server 8080", sagt dem Browser aber, dass er nichts zwischenspeichern soll.
Sonst mischt er nach Änderungen alte und neue Dateien (die Vorschau zeigt dann zum Beispiel
ausgefranste statt geglättete Flächen).

Aufruf im Projektordner:  python tools/server.py [port]
Dann http://localhost:8080/ (Spiel) bzw. http://localhost:8080/tools/platz-editor.html öffnen.

Zusätzlich nimmt der Server vom Platz-Editor den Knopf "Im Spiel veröffentlichen" an
(POST /api/veroeffentlichen, nur vom eigenen Rechner): Er speichert die Platzdatei nach
geodaten/bremer-schweiz/bremer-schweiz-bahnen.json (die alte bleibt als .bak), führt
tools/platz-bauen.py aus und kann die gebauten Spieldaten auf Wunsch committen und pushen.
"""
import http.server
import json
import os
import shutil
import subprocess
import sys
import threading

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
BAHNEN = os.path.join('geodaten', 'bremer-schweiz', 'bremer-schweiz-bahnen.json')
DATEN = ['js/courses/data/bremer-schweiz.json', 'js/courses/data/bremer-schweiz-hoehen.bin']
LOCK = threading.Lock()


def run(cmd, timeout):
    env = dict(os.environ, PYTHONIOENCODING='utf-8')
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout, env=env)
    return r.returncode, (r.stdout + r.stderr).strip()


def veroeffentlichen(course, push):
    """Speichert, baut und committet/pusht auf Wunsch. Gibt (ok, Protokoll) zurück."""
    if not isinstance(course, dict) or course.get('format') != 'schwungloch-platz-1' or len(course.get('holes') or []) != 18:
        return False, 'Das ist keine Platzdatei des Editors (Format schwungloch-platz-1 mit 18 Bahnen).'
    log = []
    os.makedirs(os.path.dirname(BAHNEN), exist_ok=True)
    if os.path.exists(BAHNEN):
        shutil.copyfile(BAHNEN, BAHNEN + '.bak')
    tmp = BAHNEN + '.neu'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(course, f, ensure_ascii=False, indent=1)
    os.replace(tmp, BAHNEN)
    log.append(f'Gespeichert: {BAHNEN}')
    code, out = run([sys.executable, os.path.join('tools', 'platz-bauen.py'), BAHNEN], 900)
    log.append(out)
    if code:
        return False, '\n'.join(log + ['Bauen fehlgeschlagen, die Spieldaten sind unverändert.'])
    if not push:
        return True, '\n'.join(log + ['Gebaut. Im Spiel neu laden, dann ist der Platz da.'])
    code, out = run(['git', 'status', '--porcelain', '--'] + DATEN, 30)
    if code:
        return False, '\n'.join(log + ['git nicht gefunden: ' + out])
    if out:
        code, out = run(['git', 'commit', '-m', 'Platz Bremer Schweiz aus dem Editor veröffentlicht', '--'] + DATEN, 60)
        log.append(out)
        if code:
            return False, '\n'.join(log + ['Commit fehlgeschlagen.'])
    else:
        log.append('Spieldaten unverändert, nichts zu committen.')
    code, out = run(['git', 'push'], 120)
    log.append(out)
    if code:
        return False, '\n'.join(log + ['Gebaut und committet, aber git push hat nicht geklappt. Bitte selbst pushen.'])
    return True, '\n'.join(log + ['Hochgeladen. GitHub Pages zeigt den Platz nach ein bis zwei Minuten.'])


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
            ok, log = veroeffentlichen(body.get('course'), bool(body.get('push')))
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
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    os.chdir(ROOT)
    print(f'http://localhost:{port}/tools/platz-editor.html   (Strg+C beendet)')
    http.server.ThreadingHTTPServer(('', port), NoCache).serve_forever()

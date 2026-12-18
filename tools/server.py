"""Lokaler Webserver für Spiel, Platz-Editor und 3D-Vorschau, ohne Browser-Cache.

Wie "python -m http.server 8080", sagt dem Browser aber, dass er nichts zwischenspeichern soll.
Sonst mischt er nach Änderungen alte und neue Dateien (die Vorschau zeigt dann zum Beispiel
ausgefranste statt geglättete Flächen).

Aufruf im Projektordner:  python tools/server.py [port]
Dann http://localhost:8080/ (Spiel) bzw. http://localhost:8080/tools/platz-editor.html öffnen.
"""
import http.server
import os
import sys


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    print(f'http://localhost:{port}/tools/platz-editor.html   (Strg+C beendet)')
    http.server.ThreadingHTTPServer(('', port), NoCache).serve_forever()

"""Server lokal PilahGizi.

Pakai (dari folder ini):
    python serve.py            → buka http://localhost:8000
    python serve.py 8080       → port lain

Kenapa tidak cukup `python -m http.server`?
Beberapa versi Python (terutama di Windows) mengirim file .mjs/.wasm dengan tipe
yang salah, sehingga mesin pengenal (ONNX Runtime) gagal dimuat. Server ini
menyetel tipe file yang benar dan meniru header keamanan dari vercel.json,
jadi perilakunya sama dengan versi online.

Sama seperti Vercel, hanya file yang diizinkan .vercelignore yang dilayani;
yang lain (CLAUDE.md, docs/, tests/, tools/, *.py, ...) dijawab 404, dan isi
folder tidak pernah ditampilkan sebagai daftar.
"""
import fnmatch
import http.server
import json
import os
import posixpath
import re
import sys
import urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__))
TYPES = {".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm",
         ".onnx": "application/octet-stream", ".json": "application/json", ".css": "text/css",
         ".html": "text/html; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
         ".webmanifest": "application/manifest+json"}

with open(os.path.join(ROOT, "vercel.json"), encoding="utf-8") as f:
    RULES = [(re.compile("^" + r["source"].replace("(.*)", ".*") + "$"), r["headers"]) for r in json.load(f)["headers"]]


def baca_pola(berkas):
    """Pola .vercelignore (subset gitignore: berjangkar '/', '*' dalam satu segmen, '!' = izinkan lagi)."""
    pola = []
    with open(berkas, encoding="utf-8") as f:
        for baris in f:
            b = baris.strip()
            if not b or b.startswith("#"):
                continue
            neg = b.startswith("!")
            if neg:
                b = b[1:]
            pola.append((neg, b.strip("/").split("/")))
    return pola


POLA = baca_pola(os.path.join(ROOT, ".vercelignore"))


def cocok(segmen_pola, segmen_path):
    """Pola cocok bila sama dengan path atau dengan salah satu folder induknya."""
    if len(segmen_pola) > len(segmen_path):
        return False
    return all(fnmatch.fnmatchcase(s, p) for p, s in zip(segmen_pola, segmen_path))


def diabaikan(rel):
    """True bila path relatif (mis. 'docs/ROADMAP.md') TIDAK ikut dideploy. Aturan terakhir yang cocok menang."""
    seg = [s for s in rel.split("/") if s]
    hasil = False
    for neg, p in POLA:
        if cocok(p, seg):
            hasil = not neg
    return hasil


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def _rel(self):
        path = urllib.parse.unquote(self.path.split("?")[0].split("#")[0])
        return posixpath.normpath(path).lstrip("/").replace("\\", "/")

    def send_head(self):
        rel = self._rel()
        if rel in ("", "."):
            rel = "index.html"
            self.path = "/index.html"
        lokal = os.path.join(ROOT, *rel.split("/"))
        if rel.startswith("..") or diabaikan(rel) or os.path.isdir(lokal):
            self.send_error(404, "Tidak ditemukan")
            return None
        return super().send_head()

    def end_headers(self):
        path = self.path.split("?")[0].split("#")[0]
        for pattern, headers in RULES:
            if pattern.match(path):
                for h in headers:
                    self.send_header(h["key"], h["value"])
        super().end_headers()

    def log_message(self, *a):
        if os.environ.get("PILAHGIZI_SENYAP") != "1":
            super().log_message(*a)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"PilahGizi berjalan di http://localhost:{port}  (Ctrl+C untuk berhenti)", flush=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()

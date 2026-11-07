"""Server lokal PilahGizi.

Pakai (dari folder ini):
    python serve.py            → buka http://localhost:8000
    python serve.py 8080       → port lain

Kenapa tidak cukup `python -m http.server`?
Beberapa versi Python (terutama di Windows) mengirim file .mjs/.wasm dengan tipe
yang salah, sehingga mesin pengenal (ONNX Runtime) gagal dimuat. Server ini
menyetel tipe file yang benar dan meniru header keamanan dari vercel.json,
jadi perilakunya sama dengan versi online.
"""
import http.server
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
TYPES = {".mjs": "text/javascript", ".js": "text/javascript", ".wasm": "application/wasm",
         ".onnx": "application/octet-stream", ".json": "application/json", ".css": "text/css",
         ".html": "text/html; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml"}

with open(os.path.join(ROOT, "vercel.json"), encoding="utf-8") as f:
    RULES = [(re.compile("^" + r["source"].replace("(.*)", ".*") + "$"), r["headers"]) for r in json.load(f)["headers"]]


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, **TYPES}

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        path = self.path.split("?")[0].split("#")[0]
        for pattern, headers in RULES:
            if pattern.match(path):
                for h in headers:
                    self.send_header(h["key"], h["value"])
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"PilahGizi berjalan di http://localhost:{port}  (Ctrl+C untuk berhenti)")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()

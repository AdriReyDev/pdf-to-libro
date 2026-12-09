#!/usr/bin/env python3
"""Lee los destinos con nombre de un PDF de Chromium y devuelve {id: página} en JSON.
Uso: destinos.py libro.pdf   (necesita pypdf)"""
import sys, json
from pypdf import PdfReader
r = PdfReader(sys.argv[1]); out = {}
for nombre, d in r.named_destinations.items():
    try: out[str(nombre).lstrip('/')] = r.get_destination_page_number(d) + 1
    except Exception: pass
print(json.dumps(out))

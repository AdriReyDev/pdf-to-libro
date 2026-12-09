#!/usr/bin/env python3
"""Completitud: ¿todo lo concreto del PDF original aparece en el libro?
Extrae del original (a) cifras y fechas, (b) identificadores (camelCase, snake_case, CONSTANTES, nombres con paréntesis,
rutas y archivos) y (c) términos en negrita, y comprueba que cada uno sale en el texto del libro. Es un INFORME para revisar a mano
(un término puede estar reformulado a propósito); solo --estricto hace que falle. También valida inventario.md.
Uso: completitud.py original.pdf libro.pdf [--inventario inventario.md] [--estricto]
Necesita pdftotext y, para las negritas, pdfplumber."""
import argparse, re, subprocess, sys

ap = argparse.ArgumentParser(); ap.add_argument('original'); ap.add_argument('libro')
ap.add_argument('--inventario'); ap.add_argument('--estricto', action='store_true'); a = ap.parse_args()
txt = lambda p: subprocess.run(['pdftotext', '-layout', p, '-'], capture_output=True, text=True).stdout
orig, libro = txt(a.original), txt(a.libro)
norm = lambda s: re.sub(r'\s+', ' ', s).lower()
L, Lc = norm(libro), re.sub(r'\s+', ' ', libro)

cifras = sorted(set(re.findall(r'\b\d{1,3}(?:[.,]\d+)+\b|\b\d{2,}\b|\b\d+\s?%', orig)))
ident = set(re.findall(r'\b[a-z]+[A-Z][A-Za-z0-9]*\b|\b[A-Za-z]+_[A-Za-z0-9_]+\b|\b[A-Z][A-Z0-9_]{2,}\b|\b[A-Za-z_][\w.]*\(\)|\b[\w/-]+\.[a-z]{2,4}\b', orig))
ident = sorted(i for i in ident if not re.fullmatch(r'\d+\.\d+', i))
negritas = set()
try:
    import pdfplumber
    with pdfplumber.open(a.original) as pdf:
        for pg in pdf.pages:
            cur = ''
            for ch in pg.chars:
                if 'bold' in ch.get('fontname', '').lower() or 'black' in ch.get('fontname', '').lower(): cur += ch['text']
                else:
                    if len(cur.strip()) >= 4: negritas.add(re.sub(r'\s+', ' ', cur.strip()))
                    cur = ''
            if len(cur.strip()) >= 4: negritas.add(re.sub(r'\s+', ' ', cur.strip()))
except ImportError:
    print('(pdfplumber no instalado: se omiten las negritas)')
negritas = sorted(n for n in negritas if len(n) < 70)

falta = {
    'cifras': [c for c in cifras if norm(c) not in L],
    'identificadores': [i for i in ident if i not in Lc],
    'negritas': [n for n in negritas if norm(n) not in L],
}
total = 0
for k, v in falta.items():
    print(f'{k}: {len(v)} sin encontrar en el libro' + (' → ' + ', '.join(v[:40]) + (' …' if len(v) > 40 else '') if v else ''))
    total += len(v)
bad_inv = 0
if a.inventario:
    filas = [l for l in open(a.inventario, encoding='utf8') if l.strip().startswith('|') and not re.match(r'^\s*\|[\s:|-]+\|\s*$', l)]
    for l in filas[1:]:
        celdas = [c.strip() for c in l.strip().strip('|').split('|')]
        if len(celdas) < 2 or not celdas[0] or not celdas[1] or celdas[1].upper() in ('TODO', '?', '-'):
            print('inventario sin destino:', l.strip()); bad_inv += 1
    print(f'inventario: {len(filas) - 1} filas, {bad_inv} sin sección del libro')
sys.exit(1 if (a.estricto and (total or bad_inv)) else 0)

#!/usr/bin/env python3
"""Prueba de copia de código: abre el PDF en Okular (Xvfb), selecciona cada listado de src/ con el ratón
(del primer al último token, y otra vez arrastrando más allá del final), copia y compara con el fichero fuente.
Sale con código 1 si algún listado se copia desordenado o incompleto.
Uso: okular_copy_test.py libro.pdf [--src src] [--only subcadena] [--display :99] [--raw]
--raw (o si faltan okular/xdotool/xclip): comprobación de contenido con `pdftotext -raw` (no detecta desorden de Okular)."""
import argparse, glob, os, re, shutil, subprocess, sys, time

ap = argparse.ArgumentParser()
ap.add_argument('pdf'); ap.add_argument('--src', default='src'); ap.add_argument('--only', default='')
ap.add_argument('--display', default=os.environ.get('DISPLAY', ':99')); ap.add_argument('--raw', action='store_true')
a = ap.parse_args()
nos = lambda t: re.sub(r'\s+', '', t)
srcs = sorted(f for f in glob.glob(os.path.join(a.src, '**', '*'), recursive=True) if os.path.isfile(f) and a.only in f)
img = os.path.join(os.path.dirname(os.path.abspath(a.src)), 'img')
def run(c, **k): return subprocess.run(c, capture_output=True, text=True, **k).stdout
info = run(['pdfinfo', a.pdf]); npages = int(re.search(r'Pages:\s+(\d+)', info).group(1))
pw = float(re.search(r'Page size:\s+([\d.]+)', info).group(1))

def cargar_palabras():
    W, T = {}, {}
    for p in range(1, npages + 1):
        out = run(['pdftotext', '-f', str(p), '-l', str(p), '-bbox', a.pdf, '-'])
        W[p] = [(float(x0), float(y0), float(x1), float(y1), re.sub('&(lt|gt|amp|quot|#39);', lambda m: {'lt': '<', 'gt': '>', 'amp': '&', 'quot': '"', '#39': "'"}[m.group(1)], w))
                for x0, y0, x1, y1, w in re.findall(r'xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<', out)]
        T[p] = ' '.join(w[4] for w in W[p])
    return W, T

def con_vista(f):
    stem = os.path.relpath(f, a.src).replace(os.sep, '_'); stem = os.path.splitext(stem)[0]
    return os.path.exists(os.path.join(img, f'prev_{stem}.svg'))

def modo_raw():
    print('MODO RAW (pdftotext -raw): comprueba que cada fuente aparece completa y en orden, NO el orden de copia de Okular.')
    pags = run(['pdftotext', '-raw', a.pdf, '-']).split('\f'); bad = 0
    for f in srcs:
        lines = [l for l in open(f, encoding='utf8').read().split('\n') if l.strip()]
        if len(lines) < 3: continue
        def en_orden(p):   # cada línea (sin espacios) aparece, y en orden; los números de línea intercalados no molestan
            t, pos = nos(p), 0
            for l in lines:
                k = t.find(nos(l), pos)
                if k < 0: return False
                pos = k + len(nos(l))
            return True
        ok = any(en_orden(p) for p in pags)
        print(os.path.relpath(f, a.src), 'OK' if ok else 'FALTA/ALTERADO'); bad += not ok
    print('malos', bad); return bad

usar_okular = not a.raw and all(shutil.which(x) for x in ('okular', 'xdotool', 'xclip'))
if not usar_okular:
    sys.exit(1 if modo_raw() else 0)

from PIL import ImageGrab
env = dict(os.environ, DISPLAY=a.display)
sh = lambda c: subprocess.run(c, shell=True, env=env, capture_output=True, text=True).stdout
W, T = cargar_palabras()
def abrir(p):
    """Abre Okular directamente en la página p (más fiable que ir a la página con ctrl+g)."""
    sh('pkill okular'); time.sleep(1)
    subprocess.Popen(['okular', '--page', str(p), a.pdf], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(8)
    sh('xdotool search --name Okular | head -1 | xargs -I{} xdotool windowsize {} 933 1250'); time.sleep(2)
    sh('xdotool key ctrl+4'); time.sleep(1)   # herramienta de selección de texto

def calib():
    im = ImageGrab.grab(xdisplay=a.display).convert('RGB'); Wd, H = im.size; x, y = 600, 62
    while y < H and sum(im.getpixel((x, y))) < 740: y += 1
    top = min(y, H - 10); xl = x
    while xl > 0 and sum(im.getpixel((xl, top + 4))) >= 740: xl -= 1
    xr = x
    while xr < Wd - 1 and sum(im.getpixel((xr, top + 4))) >= 740: xr += 1
    return top, xl, max(xr - xl, 1)

def copiar(p, A, B):
    for _ in range(2):
        abrir(p)
        top, xl, wd = calib(); s = wd / pw; px = lambda x, y: (int(xl + x * s), int(top + y * s))
        P, Q = px(*A), px(*B)
        sh(f'xdotool mousemove {P[0]} {P[1]} mousedown 1 mousemove {P[0]+40} {P[1]+60} mousemove {Q[0]} {Q[1]} mousemove {Q[0]+2} {Q[1]+1} mouseup 1'); time.sleep(1)
        sh('xdotool key ctrl+c'); time.sleep(1)
        got = [re.sub(r'\s+', ' ', l.strip()) for l in sh('xclip -selection clipboard -o').split('\n') if l.strip()]
        if len(got) >= 3: break
    return got

bad = 0
for f in srcs:
    todo = open(f, encoding='utf8').read().rstrip('\n').split('\n'); lines = [l for l in todo if l.strip()]
    if len(lines) < 3: continue
    nombre = os.path.relpath(f, a.src) + (' (con vista previa)' if con_vista(f) else '')
    best = max(((sum(1 for l in lines if nos(l) in nos(T[p])), p) for p in W), default=(0, 1))
    if best[0] < len(lines): print(nombre, 'NO APARECE ENTERO EN EL PDF', best); bad += 1; continue
    p = best[1]; N = len(todo)
    nums = [w for w in W[p] if w[4].isdigit() and w[0] < 110]; ft = lines[0].split()[0]; first = None
    for n1 in [w for w in nums if w[4] == '1']:
        c = [w for w in W[p] if abs((w[1]+w[3])/2 - (n1[1]+n1[3])/2) < 2 and w[0] > n1[2] + 3 and w[4] == ft]
        if c: first = c[0]; break
    nN = [w for w in nums if w[4] == str(N) and first and w[1] > first[1] - 1]
    if first is None or not nN: print(nombre, 'SIN ANCLA (¿no es una tabla con números de línea?)'); bad += 1; continue
    nN = min(nN, key=lambda w: w[1]); rowN = [w for w in W[p] if abs((w[1]+w[3])/2 - (nN[1]+nN[3])/2) < 2 and w[0] > nN[2] + 3]
    last = max(rowN, key=lambda w: w[2]); yc = lambda w: (w[1] + w[3]) / 2
    exp = [re.sub(r'\s+', ' ', l.strip()) for l in lines]; estado = []
    for nom, A, B in (('exacta', (first[0] + .3, yc(first)), (last[2] + 3, yc(last))),
                      ('ampliada', (first[0] - 6, yc(first) - 3), (last[2] + 60, yc(last) + 9))):
        got = copiar(p, A, B)
        if got != exp:
            d = [(i, x, y) for i, (x, y) in enumerate(zip(got, exp)) if x != y][:2]; estado.append(f'{nom}: MAL {len(got)}/{len(exp)} {d}')
    print(nombre, 'p', p, 'OK' if not estado else 'MAL ' + ' | '.join(estado)); bad += bool(estado)
print('malos', bad); sys.exit(1 if bad else 0)

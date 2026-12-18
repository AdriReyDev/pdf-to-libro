#!/bin/bash
# Uso: setup.sh [carpeta_del_libro]   (por defecto, la carpeta actual)
# Instala/comprueba lo necesario. Cada paso avisa si falla y sigue con el siguiente.
LIBRO="${1:-.}"; mkdir -p "$LIBRO"; cd "$LIBRO" || exit 1
ok(){ echo "  ok   $1"; }; no(){ echo "  FALTA $1"; }
echo "== Node y highlight.js"
command -v node >/dev/null && ok "node $(node -v)" || no "node"
[ -d node_modules/highlight.js ] || npm install --no-save highlight.js >/dev/null 2>&1
[ -d node_modules/highlight.js ] && ok "highlight.js" || no "highlight.js (npm install --no-save highlight.js)"
echo "== Playwright + Chromium"
if node -e "require(require.resolve('playwright',{paths:[process.cwd(),'/opt/node22/lib/node_modules','/opt/node-tools/node_modules']}))" 2>/dev/null; then ok playwright
else npm install -g playwright >/dev/null 2>&1 && npx playwright install chromium >/dev/null 2>&1; node -e "require('playwright')" 2>/dev/null && ok playwright || no "playwright (npm install -g playwright && npx playwright install chromium)"; fi
echo "== poppler (pdftotext, pdffonts, pdftoppm, pdfinfo)"
for t in pdftotext pdffonts pdftoppm pdfinfo; do command -v $t >/dev/null && ok $t || no "$t (apt-get install -y poppler-utils)"; done
echo "== Python: pypdf, pdfplumber, pillow"
pip install --quiet --break-system-packages pypdf pdfplumber pillow >/dev/null 2>&1
for m in pypdf pdfplumber PIL; do python3 -c "import $m" 2>/dev/null && ok $m || no "python $m"; done
echo "== Fuente Inter"
fc-list 2>/dev/null | grep -qi "Inter" && ok "Inter instalada" || echo "  AVISO Inter no instalada: caerá a DejaVu Sans y los pesos 650/750 no se respetarán"
echo "== Prueba de copia en Okular (opcional)"
if ! command -v okular >/dev/null; then (apt-get install -y --no-install-recommends okular xdotool xclip xvfb >/dev/null 2>&1) || true; fi
for t in okular xdotool xclip Xvfb; do command -v $t >/dev/null && ok $t || echo "  (opcional) $t no disponible: okular_copy_test.sh usará la comprobación con pdftotext -raw"; done

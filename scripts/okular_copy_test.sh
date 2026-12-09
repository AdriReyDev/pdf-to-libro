#!/bin/bash
# Uso: okular_copy_test.sh libro.pdf [carpeta_src] [--only texto]
# Arranca un Xvfb si hace falta y lanza okular_copy_test.py. Si Okular no se puede instalar (sin apt, sin red),
# cae a la comprobación con `pdftotext -raw` (contenido completo y en orden, pero sin probar el orden de copia de Okular).
AQUI="$(cd "$(dirname "$0")" && pwd)"; PDF="$1"; SRC="${2:-src}"; shift; [ $# -gt 0 ] && shift
[ -z "$PDF" ] && { echo "uso: $0 libro.pdf [src]"; exit 2; }
if command -v okular >/dev/null && command -v xdotool >/dev/null && command -v xclip >/dev/null; then
  export DISPLAY=:99; pkill Xvfb 2>/dev/null; (Xvfb :99 -screen 0 1500x1400x24 >/dev/null 2>&1 &); sleep 2
  python3 "$AQUI/okular_copy_test.py" "$PDF" --src "$SRC" --display :99 "$@"; RC=$?
  pkill okular 2>/dev/null; pkill Xvfb 2>/dev/null; exit $RC
else
  echo "Okular/xdotool/xclip no disponibles (ver setup.sh). Se hace solo la comprobación con pdftotext -raw."
  python3 "$AQUI/okular_copy_test.py" "$PDF" --src "$SRC" --raw "$@"
fi

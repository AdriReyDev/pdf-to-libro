# pdf-to-libro

Skill de Claude que convierte apuntes, temarios o prácticas (PDF, .docx, .md o texto) en un **libro de texto PDF** maquetado estilo FP: teoría, figuras SVG propias, ejemplos verificados, ejercicios graduados, solucionario y **código copiable en Okular** (sin líneas desplazadas ni números de línea copiados).

## Contenido
- `SKILL.md`: instrucciones de la skill.
- `scripts/`: `build.js` (Chromium/Playwright), `check.js`, `okular_copy_test.*`, `completitud.py`, `destinos.py`, `figuras_check.js`, `svgkit.py`, `setup.sh`.
- `assets/`: `estilo.css`, `book.json`, plantillas de tests y correcciones en JSON, `inventario.md`.

## Uso
Súbela a Claude como skill (zip de esta carpeta, con `SKILL.md` en la raíz) y pídele «maqueta estos apuntes como libro».

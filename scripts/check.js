// Uso: node check.js [salida.pdf]   (desde la carpeta del libro, o con LIBRO_DIR=<carpeta del libro>)
// Comprueba sobre libro.html (lo escribe build.js) y, si se pasa, sobre el PDF final:
//  1) que ningún bloque ATÓMICO (listado corto, figura, fragmento <pre class="frag">, apertura) se parte entre páginas.
//     Los bloques que SÍ pueden partirse (recuadros, ejercicios, resumen, consolas, tablas, listados .partible) solo se cuentan;
//  2) desbordes y recortes (contenido más grande que su caja, p. ej. .apertura de altura fija o un listado con overflow:hidden);
//  3) páginas casi vacías (porcentaje de tinta);
//  4) HUECOS: páginas de texto que terminan muy arriba (el contenido acaba antes del HUECO_MIN de la altura útil, 0,75 por defecto).
//     Se ignoran la portada, las páginas sin cabecera (índice, aperturas) y la última página de cada sección o unidad, donde
//     un final a medias es normal (se listan aparte en `finales`). En el libro de FP de referencia ninguna página queda por debajo.
// Para (1) vuelve a imprimir libro.html con dos marcas diminutas por bloque (arriba y abajo, en posición absoluta,
// no cambian la maquetación) y mira en qué página cae cada una. Ese PDF de control se borra al acabar.
// Para (3) y (4) se usa el PDF final si se pasa como argumento (más fiable: sin marcas); si no, el PDF de control.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const BASE = process.env.LIBRO_DIR ? path.resolve(process.env.LIBRO_DIR) : process.cwd();
const req = m => require(require.resolve(m, { paths: [process.cwd(), __dirname, '/opt/node22/lib/node_modules', '/opt/node-tools/node_modules'] }));
const { chromium } = req('playwright');
const ATOMICOS = '.listado:not(.partible), figure.fig, pre.frag';     // no deben partirse nunca
const PARTIBLES = '.listado.partible, .consola, .ej, .caja, .resumen, table';  // pueden partirse entre líneas/filas
const CAJAS = '.apertura, .listado, .caja, .ej, .consola, figure.fig, .resumen, pre.frag, .portada';
const UMBRAL_TINTA = parseFloat(process.env.TINTA_MIN || '1.5');   // % de píxeles no blancos por debajo del cual la página se considera casi vacía
const HUECO_MIN = parseFloat(process.env.HUECO_MIN || '0.75');     // fracción de la altura útil que debe llenar el contenido de una página de texto
const pgmLeer = f => {   // PGM binario (P5) -> { w, h, px }
  const b = fs.readFileSync(f); let off = 0; const tok = [];
  while (tok.length < 4) { while (/\s/.test(String.fromCharCode(b[off]))) off++; let s = ''; while (!/\s/.test(String.fromCharCode(b[off]))) s += String.fromCharCode(b[off++]); tok.push(s); }
  return { w: +tok[1], h: +tok[2], px: b.subarray(off + 1) };
};
(async () => {
  const br = await chromium.launch(), pg = await br.newPage();
  await pg.goto('file://' + path.join(BASE, 'libro.html'), { waitUntil: 'networkidle' });
  // 2) desbordes (antes de añadir marcas)
  const desbordes = await pg.$$eval(CAJAS, els => els.map(e => ({ c: e.className.toString().split(' ').slice(0, 2).join('.'), t: (e.textContent || '').trim().slice(0, 40),
    h: e.scrollHeight - e.clientHeight, w: e.scrollWidth - e.clientWidth })).filter(o => o.h > 1 || o.w > 1));
  const marcar = async (sel, pref) => pg.$$eval(sel, (els, pref) => {
    const util = els.filter(e => !(e.tagName === 'TABLE' && (e.closest('.listado') || e.classList.contains('respuestas') || e.classList.contains('corr'))));
    return util.map((e, i) => {
      if (getComputedStyle(e).position === 'static') e.style.position = 'relative';
      for (const [k, pos] of [['a', 'top:0'], ['z', 'bottom:0']]) {
        const m = document.createElement('span'); m.textContent = `QQ${pref}${i}${k}QQ`;
        m.style.cssText = `position:absolute;left:0;${pos};font:2px monospace;line-height:2px`; e.appendChild(m);
      }
      return e.tagName.toLowerCase() + '.' + e.className;
    });
  }, pref);
  const atom = await marcar(ATOMICOS, 'A'), part = await marcar(PARTIBLES, 'P');
  const tmp = path.join(BASE, '.check_tmp.pdf');
  await pg.pdf({ path: tmp, preferCSSPageSize: true, printBackground: true }); await br.close();
  const pags = execFileSync('pdftotext', ['-raw', tmp, '-'], { encoding: 'utf8' }).split('\f');
  const donde = {}; pags.forEach((p, n) => { for (const m of p.matchAll(/QQ([AP]\d+[az])QQ/g)) donde[m[1]] = n + 1; });
  const partidos = atom.map((c, i) => [c, donde['A' + i + 'a'], donde['A' + i + 'z']]).filter(([, a, z]) => a !== z);
  const divididos = part.filter((c, i) => donde['P' + i + 'a'] !== donde['P' + i + 'z']).length;
  // 3) y 4) tinta y huecos por página (pdftoppm -> PGM) sobre el PDF final si se ha pasado
  const pdfMedir = process.argv[2] && fs.existsSync(process.argv[2]) ? path.resolve(process.argv[2]) : tmp;
  const vacias = [], huecos = [], finales = [];
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ink'));
  execFileSync('pdftoppm', ['-r', '30', '-gray', pdfMedir, path.join(dir, 'p')]);
  const files = fs.readdirSync(dir).sort();
  // cabecera corrida de cada página: solo se lee la franja superior (los 55 pt de arriba, dentro del margen de 21 mm)
  const cab = execFileSync('pdftotext', ['-layout', '-x', '0', '-y', '0', '-W', '10000', '-H', '55', pdfMedir, '-'], { encoding: 'utf8' }).split('\f')
    .map(p => p.replace(/\s+/g, ' ').trim());
  files.forEach((f, i) => {
    const { w, h, px } = pgmLeer(path.join(dir, f));
    let tinta = 0; for (let k = 0; k < px.length; k++) if (px[k] < 235) tinta++;
    const pct = 100 * tinta / px.length; if (i > 0 && pct < UMBRAL_TINTA) vacias.push([i + 1, +pct.toFixed(2)]);
    // cuerpo = entre la cabecera (7 %) y el pie (93,5 %); fill = hasta dónde llega la última fila con tinta
    const top = Math.floor(h * 0.07), bot = Math.floor(h * 0.935); let ultima = -1;
    for (let y = bot - 1; y >= top; y--) { let n = 0; for (let x = 0; x < w; x++) if (px[y * w + x] < 225) n++; if (n > 1) { ultima = y; break; } }
    const fill = ultima < 0 ? 0 : (ultima + 1 - top) / (bot - top);
    const especial = i === 0 || !cab[i];                                  // portada, índice, aperturas: sin cabecera
    const final = i === files.length - 1 || cab[i + 1] !== cab[i] || !cab[i + 1];   // última página de su sección
    if (especial) return;
    if (fill < HUECO_MIN) (final ? finales : huecos).push([i + 1, +fill.toFixed(2)]);
  });
  fs.rmSync(dir, { recursive: true }); fs.unlinkSync(tmp);
  const npag = pags.filter(p => p.trim()).length;
  console.log('partidos:', JSON.stringify(partidos), '| atómicos:', atom.length, '| partibles:', part.length, '(divididos entre páginas:', divididos + ') | páginas:', npag);
  console.log('desbordes:', JSON.stringify(desbordes));
  console.log('casi_vacias:', JSON.stringify(vacias), `(< ${UMBRAL_TINTA}% de tinta; la portada se ignora)`);
  // para cada hueco, con qué empieza la página siguiente (el bloque que no cupo y saltó): ahí está la causa y la solución
  const sig = ([p, f]) => { let t = ''; try { t = execFileSync('pdftotext', ['-f', String(p + 1), '-l', String(p + 1), '-raw', '-x', '0', '-y', '58', '-W', '10000', '-H', '800', pdfMedir, '-'], { encoding: 'utf8' }); } catch (e) {}
    return [p, f, t.replace(/\s+/g, ' ').trim().slice(0, 60)]; };
  console.log('huecos:', JSON.stringify(huecos.map(sig)), `(páginas de texto cuyo contenido acaba antes del ${Math.round(HUECO_MIN * 100)} % de la altura útil; [página, fracción, «con qué empieza la página siguiente»])`);
  console.log('finales:', JSON.stringify(finales), '(última página de una sección o unidad con final a medias: normal, pero revisa que no sea casi vacía)');
  process.exitCode = partidos.length || huecos.length ? 1 : 0;
})();

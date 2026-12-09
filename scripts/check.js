// Uso: LIBRO_DIR=<carpeta del libro> node check.js   (o desde la carpeta del libro: node ../scripts/check.js)
// Comprueba sobre libro.html (lo escribe build.js):
//  1) que ningún bloque (código, consola, figura, ejercicio, caja, resumen, fragmento, tabla) se parte entre páginas;
//  2) desbordes y recortes (contenido más grande que su caja, p. ej. .apertura de altura fija o un listado con overflow:hidden);
//  3) páginas casi vacías (porcentaje de tinta).
// Para (1) vuelve a imprimir libro.html con dos marcas diminutas por bloque (arriba y abajo, en posición absoluta,
// no cambian la maquetación) y mira en qué página cae cada una. Ese PDF de control se borra al acabar.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const BASE = process.env.LIBRO_DIR ? path.resolve(process.env.LIBRO_DIR) : process.cwd();
const req = m => require(require.resolve(m, { paths: [process.cwd(), __dirname, '/opt/node22/lib/node_modules', '/opt/node-tools/node_modules'] }));
const { chromium } = req('playwright');
const SEL = '.listado, .consola, .ej, .caja, .resumen, figure.fig, pre.frag, table';
const CAJAS = '.apertura, .listado, .caja, .ej, .consola, figure.fig, .resumen, pre.frag, .portada';
const UMBRAL_TINTA = parseFloat(process.env.TINTA_MIN || '1.5');   // % de píxeles no blancos por debajo del cual la página se considera casi vacía
(async () => {
  const br = await chromium.launch(), pg = await br.newPage();
  await pg.goto('file://' + path.join(BASE, 'libro.html'), { waitUntil: 'networkidle' });
  // 2) desbordes (antes de añadir marcas)
  const desbordes = await pg.$$eval(CAJAS, els => els.map(e => ({ c: e.className.toString().split(' ').slice(0, 2).join('.'), t: (e.textContent || '').trim().slice(0, 40),
    h: e.scrollHeight - e.clientHeight, w: e.scrollWidth - e.clientWidth })).filter(o => o.h > 1 || o.w > 1));
  const clases = await pg.$$eval(SEL, els => {
    const util = els.filter(e => !(e.tagName === 'TABLE' && (e.closest('.listado') || e.classList.contains('respuestas') || e.classList.contains('corr'))));
    return util.map((e, i) => {
      if (getComputedStyle(e).position === 'static') e.style.position = 'relative';
      for (const [k, pos] of [['a', 'top:0'], ['z', 'bottom:0']]) {
        const m = document.createElement('span'); m.textContent = `QQ${i}${k}QQ`;
        m.style.cssText = `position:absolute;left:0;${pos};font:2px monospace;line-height:2px`; e.appendChild(m);
      }
      return e.tagName.toLowerCase() + '.' + e.className;
    });
  });
  const tmp = path.join(BASE, '.check_tmp.pdf');
  await pg.pdf({ path: tmp, preferCSSPageSize: true, printBackground: true }); await br.close();
  const pags = execFileSync('pdftotext', ['-raw', tmp, '-'], { encoding: 'utf8' }).split('\f');
  const donde = {}; pags.forEach((p, n) => { for (const m of p.matchAll(/QQ(\d+)([az])QQ/g)) donde[m[1] + m[2]] = n + 1; });
  const partidos = clases.map((c, i) => [c, donde[i + 'a'], donde[i + 'z']]).filter(([, a, z]) => a !== z);
  // 3) tinta por página (pdftoppm -> PGM)
  const vacias = [];
  const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ink'));
  execFileSync('pdftoppm', ['-r', '20', '-gray', tmp, path.join(dir, 'p')]);
  const files = fs.readdirSync(dir).sort();
  files.forEach((f, i) => {
    const b = fs.readFileSync(path.join(dir, f)); let off = 0, tok = [];
    while (tok.length < 4) { while (/\s/.test(String.fromCharCode(b[off]))) off++; let s = ''; while (!/\s/.test(String.fromCharCode(b[off]))) s += String.fromCharCode(b[off++]); tok.push(s); } off++;
    let tinta = 0; const n = b.length - off; for (let k = off; k < b.length; k++) if (b[k] < 235) tinta++;
    const pct = 100 * tinta / n; if (i > 0 && pct < UMBRAL_TINTA) vacias.push([i + 1, +pct.toFixed(2)]);
  });
  fs.rmSync(dir, { recursive: true }); fs.unlinkSync(tmp);
  const npag = pags.filter(p => p.trim()).length;
  console.log('partidos:', JSON.stringify(partidos), 'bloques:', clases.length, 'páginas:', npag);
  console.log('desbordes:', JSON.stringify(desbordes));
  console.log('casi_vacias:', JSON.stringify(vacias), `(< ${UMBRAL_TINTA}% de tinta; la portada se ignora)`);
  process.exitCode = partidos.length ? 1 : 0;
})();

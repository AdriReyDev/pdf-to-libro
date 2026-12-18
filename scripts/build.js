// Uso: node build.js salida.pdf "Título del libro"
// Motor: Chromium (Playwright) imprime el HTML a PDF; highlight.js colorea el código.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const req = m => require(require.resolve(m, { paths: [process.cwd(), __dirname, '/opt/node22/lib/node_modules', '/opt/node-tools/node_modules'] }));
const hljs = req('highlight.js'), { chromium } = req('playwright');
// BASE = carpeta del libro (donde están cap/, src/, img/, book.json y estilo.css). Los scripts viven en scripts/.
const BASE = process.env.LIBRO_DIR ? path.resolve(process.env.LIBRO_DIR) : process.cwd(), CAP = path.join(BASE, 'cap');
const CFG = Object.assign({ titulo: 'Libro de texto', idioma: 'es', acento: '#dd6b20', cabecera_libro: '', listado_partible_desde: 0,
  etiquetas: { listado: 'Listado', figura: 'Figura', vista_previa: 'Vista previa', salida: 'Salida de una ejecución real' } },
  fs.existsSync(path.join(BASE, 'book.json')) ? JSON.parse(fs.readFileSync(path.join(BASE, 'book.json'), 'utf8')) : {});
CFG.etiquetas = Object.assign({ listado: 'Listado', figura: 'Figura', vista_previa: 'Vista previa', salida: 'Salida de una ejecución real' }, CFG.etiquetas);
const SALIDA = path.resolve(process.argv[2] || 'libro.pdf'), TITULO = process.argv[3] || CFG.titulo;
const ORDER = ['portada', 'intro', ...Array.from({ length: 14 }, (_, i) => `u${i + 1}`), 'proyecto', 'soluciones', 'anexo'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const EXT = { java: 'java', ts: 'typescript', js: 'javascript', py: 'python', html: 'xml', xml: 'xml', sql: 'sql', c: 'c', cpp: 'cpp', cs: 'csharp', kt: 'kotlin', kts: 'kotlin', json: 'json', sh: 'bash', css: 'css', php: 'php' };
const st = { unit: '0', list: 0, fig: 0 }, runs = [];

function code(name, note) {
  const src = fs.readFileSync(path.join(BASE, 'src', name), 'utf8').replace(/\s+$/, '');
  const num = `${st.unit}.${++st.list}`, lang = EXT[path.extname(name).slice(1)];
  const body = lang ? hljs.highlight(src, { language: lang, ignoreIllegals: true }).value : esc(src);
  const longest = Math.max(...src.split('\n').map(l => l.length));
  const lines = src.split('\n');
  // Tabla: nº de línea en su columna; sangría visual 2 espacios/nivel (Okular descoloca las `}` de col. 0 con 4)
  const SANGRIA = 0.5; let open = [];
  const filas = body.split('\n').map((l, i) => {
    const pre = open.join(''), tags = l.match(/<span[^>]*>|<\/span>/g) || [];
    for (const t of tags) t.startsWith('</') ? open.pop() : open.push(t);
    l = l.replace(/^ +/, m => ' '.repeat(Math.max(1, Math.round(m.length * SANGRIA))));
    return `<tr${l.trim() === '' ? ' class="v"' : ''}><td class="n">${i + 1}</td><td class="l">${pre + l + '</span>'.repeat(open.length) || ' '}</td></tr>`;
  }).join('');
  // La nota va DEBAJO (nunca a la derecha del encabezado): un texto lateral rompe el orden de copia en Okular
  const nt = note ? `<div class="lpie">${note}</div>` : '';
  // Vista previa: si existe img/prev_<ruta con _ en vez de />.svg, va DEBAJO del código (nunca a su derecha)
  const stem = name.replace(/\//g, '_').replace(/\.[^.]+$/, ''), prev = path.join(BASE, 'img', `prev_${stem}.svg`);
  const vp = fs.existsSync(prev) && lines.length <= 36 ? `<div class="vp"><span class="vpe">${CFG.etiquetas.vista_previa}</span><img src="file://${prev}"/></div>` : '';
  // Listados largos: se pueden partir ENTRE líneas (cada <tr> es atómico) para no dejar huecos de media página.
  // Por defecto (listado_partible_desde = 0) NINGÚN listado se parte: así se copia entero sin cabeceras ni números de página en medio.
  // Si se pone N > 0 en book.json, los listados de más de N líneas pueden partirse entre líneas (menos huecos, copia menos limpia).
  const partible = CFG.listado_partible_desde > 0 && lines.length > CFG.listado_partible_desde;
  return `<div class="listado${lines.length > 44 ? ' largo' : ''}${partible ? ' partible' : ''}"><div class="lcab"><span class="ltag">${CFG.etiquetas.listado} ${num}</span><span class="lfile">${path.basename(name)}</span></div><div class="code"><table>${filas}</table></div>${nt}${vp}</div>`;
}
function out(name, title) {
  const txt = fs.readFileSync(path.join(BASE, 'out', name + '.txt'), 'utf8').replace(/\s+$/, '');
  return `<div class="consola"><div class="ccab"><span class="dots"><i></i><i></i><i></i></span>${title || CFG.etiquetas.salida}</div><pre>${esc(txt)}</pre></div>`;
}
function fig(name, cap) {
  let cls = ''; if (name.includes('@')) [name, cls] = name.split('@');
  return `<figure class="fig ${cls}"><img src="file://${BASE}/img/${name}.svg"/><figcaption><b>${CFG.etiquetas.figura} ${st.unit}.${++st.fig}.</b> ${cap}</figcaption></figure>`;
}

// ---- Tests y solucionario con fuente única: tests/<id>.json -> {{test:id}} y {{respuestas:id}} ----
// Formato: { "preguntas": [ { "enunciado": "...", "opciones": ["A","B","C","D"], "correcta": 2, "explicacion": "..." } ] }
const LETRAS = 'abcd';
function cargarTest(id) { return JSON.parse(fs.readFileSync(path.join(BASE, 'tests', id + '.json'), 'utf8')).preguntas; }
function test(id) {
  const q = cargarTest(id), usadas = q.map(p => LETRAS[p.correcta]);
  if (q.length >= 4 && new Set(usadas).size < 3) console.warn(`AVISO: test ${id}: la letra correcta casi no varía (${usadas.join('')})`);
  return `<div class="test"><ol>${q.map(p => `<li>${p.enunciado}<ol>${p.opciones.map(o => `<li>${o}</li>`).join('')}</ol></li>`).join('')}</ol></div>`;
}
function respuestas(id) {
  const q = cargarTest(id);
  return `<table class="respuestas"><thead><tr><th>Nº</th><th>Respuesta</th><th>Justificación</th></tr></thead><tbody>${q.map((p, i) => `<tr><td>${i + 1}</td><td>${LETRAS[p.correcta].toUpperCase()}</td><td>${p.explicacion}</td></tr>`).join('')}</tbody></table>`;
}
// ---- Correcciones técnicas: correcciones.json -> {{correcciones:todas}} (anexo de validación) ----
// Formato: [ { "id": "c1", "pagina": 3, "original": "...", "correcto": "...", "fuente": "..." } ]
// Cada corrección debe tener además su recuadro: <div class="caja atencion" data-corr="c1">…</div>
function correcciones() {
  const f = path.join(BASE, 'correcciones.json');
  if (!fs.existsSync(f)) return '<p>No se han detectado correcciones.</p>';
  const c = JSON.parse(fs.readFileSync(f, 'utf8')); CORR.push(...c.map(x => x.id));
  return `<table class="corr"><thead><tr><th>Pág. orig.</th><th>El original dice</th><th>Versión correcta</th><th>Fuente</th></tr></thead><tbody>${c.map(x => `<tr><td>${x.pagina}</td><td>${x.original}</td><td>${x.correcto}</td><td>${x.fuente}</td></tr>`).join('')}</tbody></table>`;
}
const CORR = [];
function proc(text) {
  return text.replace(/<section class="unidad[^"]*" data-n="([^"]+)"|\{\{(code|out|fig|test|respuestas|correcciones):([^}|]+)(?:\|([^}]*))?\}\}/g, (m, n, k, a, b) => {
    if (n) { Object.assign(st, { unit: n, list: 0, fig: 0 }); return m; }
    return { code, out, fig, test, respuestas, correcciones }[k](a.trim(), (b || '').trim());
  });
}
// Cabeceras: Chromium no tiene string-set. Cada data-run se convierte en una página con nombre (r0, r1…)
// con su propio @top-left. La unidad entera usa la página de su h1; tras <div class="run"> se envuelve
// el resto del capítulo hasta el siguiente .run.
// Las tablas del autor con la primera fila de <th> (sin <thead>) se convierten: la cabecera se repite si la tabla se parte entre páginas.
function tablas(h) {
  return h.replace(/<table([^>]*)>([\s\S]*?)<\/table>/g, (m, at, inner) => {
    if (/<thead|<tbody/.test(inner)) return m;
    const i = inner.indexOf('</tr>'); if (i < 0) return m;
    const fila = inner.slice(0, i + 5), resto = inner.slice(i + 5);
    return /<th[\s>]/.test(fila) ? `<table${at}><thead>${fila}</thead><tbody>${resto}</tbody></table>` : m;
  });
}
// Cabeceras de página. Cambiar de página con nombre FUERZA un salto de página, así que:
//  - cada unidad usa su propio nombre (el texto completo de su data-run: «Unidad 1 · Título»);
//  - los <div class="run"> de un mismo capítulo (solucionario, anexos…) que solo se diferencian después de « · » comparten
//    cabecera (la parte anterior a « · », p. ej. «Solucionario») y NO fuerzan salto: así no quedan páginas a medias entre unidades.
//    Si de verdad quieres un salto y otra cabecera, añade data-salto al div: <div class="run" data-run="…" data-salto></div>.
const nombres = new Map();
const pagina = (run, clave = run) => {
  if (!nombres.has(clave)) { runs.push(run); nombres.set(clave, `r${runs.length - 1}`); }
  return nombres.get(clave);
};
function cabeceras(cap) {
  cap = cap.replace(/(<section class="unidad[^"]*")([\s\S]*?\bdata-run="([^"]+)")/g, (m, a, b, run) => `${a} style="page:${pagina(run)}"${b}`);
  const partes = cap.split(/<div class="run" data-run="([^"]+)"( data-salto(?:="[^"]*")?)?><\/div>/);
  let res = partes[0];
  for (let i = 1; i < partes.length; i += 3) {
    const run = partes[i], salto = !!partes[i + 1], prefijo = run.split(' · ')[0];
    res += `<div class="run" style="page:${salto ? pagina(run) : pagina(prefijo)}">${partes[i + 2]}</div>`;
  }
  return res;
}
function toc(body, pages) {
  const it = [];
  for (const m of body.matchAll(/<(h1|h2)([^>]*)\bid="([^"]+)"([^>]*)>([\s\S]*?)<\/\1>/g)) {
    const [, tag, a1, id, a2, inner] = m, attrs = a1 + a2;
    if (tag === 'h2' && !attrs.includes('data-toc')) continue;
    const t = inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const lvl = tag === 'h1' || attrs.includes('data-toc="1"') ? 't1' : 't2';
    it.push(`<li class="${lvl}"><a href="#${id}"><span class="tt">${t}</span><span class="pp">${pages[id] || '000'}</span></a></li>`);
  }
  return '<ul class="toc">' + it.join('') + '</ul>';
}
function html(body, css, pages) {
  const named = runs.map((r, i) => `@page r${i} { @top-left { content: "${(r + (CFG.cabecera_libro ? "  ·  " + CFG.cabecera_libro : "")).replace(/"/g, '\\"')}"; } }`).join('\n');
  const b = body.replace(/\{\{toc\}\}/g, toc(body, pages));
  return `<!DOCTYPE html><html lang="${CFG.idioma}"><head><meta charset="utf-8"><title>${esc(TITULO)}</title><style>${css}\n${named}</style></head><body>${b}</body></html>`;
}
// Número de página de cada h1/h2 del índice: se leen los destinos con nombre del PDF (los ids de los títulos)
// con scripts/destinos.py (pypdf). Si falla, se cae a buscar el texto con pdftotext (menos fiable con títulos repetidos).
function paginas(pdf, body) {
  try {
    const j = JSON.parse(execFileSync('python3', [path.join(__dirname, 'destinos.py'), pdf], { encoding: 'utf8' }));
    if (Object.keys(j).length) return j;
  } catch (e) { console.warn('AVISO: destinos.py falló; índice por búsqueda de texto'); }
  const txt = execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8' }).split('\f').map(p => p.replace(/\s+/g, ' '));
  const res = {}; let desde = 2;
  for (const m of body.matchAll(/<(h1|h2)[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)) {
    const t = m[3].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const i = txt.findIndex((p, k) => k >= desde && p.includes(t));
    if (i >= 0) { res[m[2]] = i + 1; desde = i; }
  }
  return res;
}
(async () => {
  st.unit = '0';
  let body = ORDER.filter(n => fs.existsSync(path.join(CAP, n + '.html'))).map(n => cabeceras(tablas(proc(fs.readFileSync(path.join(CAP, n + '.html'), 'utf8'))))).join('');
  const cssPath = fs.existsSync(path.join(BASE, 'estilo.css')) ? path.join(BASE, 'estilo.css') : path.join(__dirname, '..', 'assets', 'estilo.css');
  const css = `:root{--acento:${CFG.acento}}\n` + fs.readFileSync(cssPath, 'utf8');
  const br = await chromium.launch(), pg = await br.newPage();
  const render = async (doc, file) => {
    fs.writeFileSync(path.join(BASE, 'libro.html'), doc);
    await pg.goto('file://' + path.join(BASE, 'libro.html'), { waitUntil: 'networkidle' });
    await pg.pdf({ path: file, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  };
  const tmp = SALIDA + '.pasada1.pdf';
  await render(html(body, css, {}), tmp);                       // 1.ª pasada: índice con 000
  await render(html(body, css, paginas(tmp, body)), SALIDA);    // 2.ª pasada: índice con páginas reales
  fs.unlinkSync(tmp); await br.close();
  for (const id of CORR) if (!body.includes(`data-corr="${id}"`)) console.warn(`AVISO: la corrección ${id} no tiene su recuadro «¡Atención!» (data-corr="${id}")`);
  try {   // la fuente Inter debe ir incrustada; si cae a DejaVu, los pesos 650/750 no se respetan
    const f = execFileSync('pdffonts', [SALIDA], { encoding: 'utf8' });
    if (!/Inter/i.test(f)) console.warn('AVISO: Inter NO está incrustada (se usó DejaVu u otra): los pesos 650/750 de los títulos no se respetarán.');
  } catch (e) { console.warn('AVISO: no se pudo ejecutar pdffonts'); }
  console.log('OK ->', SALIDA);
})();

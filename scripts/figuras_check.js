// Uso: node figuras_check.js [carpeta_img]   (por defecto ./img)
// Para cada SVG: texto fuera del lienzo, texto más ancho que la caja (rect/ellipse) que lo contiene y textos que se solapan.
// No sustituye a la revisión visual (captura con Playwright + Read): la complementa.
const fs = require('fs'), path = require('path');
const req = m => require(require.resolve(m, { paths: [process.cwd(), __dirname, '/opt/node22/lib/node_modules', '/opt/node-tools/node_modules'] }));
const { chromium } = req('playwright');
const dir = path.resolve(process.argv[2] || 'img');
(async () => {
  const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 1000, height: 800 } });
  let total = 0;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.svg')).sort()) {
    await pg.setContent(`<body style="margin:0;background:#fff">${fs.readFileSync(path.join(dir, f), 'utf8')}</body>`);
    const probl = await pg.evaluate(() => {
      const svg = document.querySelector('svg'), S = svg.getBoundingClientRect(), out = [];
      const R = e => e.getBoundingClientRect();
      const textos = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim()).map(t => ({ t, r: R(t), s: t.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) }));
      const cajas = [...svg.querySelectorAll('rect, ellipse, circle')].map(e => ({ e, r: R(e) })).filter(c => c.r.width > 8 && c.r.height > 8 && !(c.r.width >= S.width - 2 && c.r.height >= S.height - 2));
      for (const { r, s } of textos) {
        if (r.left < S.left - 1 || r.right > S.right + 1 || r.top < S.top - 1 || r.bottom > S.bottom + 1) out.push(`fuera del lienzo: «${s}»`);
        const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
        const cont = cajas.filter(c => cx > c.r.left && cx < c.r.right && cy > c.r.top && cy < c.r.bottom).sort((a, b) => a.r.width * a.r.height - b.r.width * b.r.height)[0];
        if (cont && (r.left < cont.r.left - 1.5 || r.right > cont.r.right + 1.5)) out.push(`no cabe en su caja (${Math.round(r.width)}px > ${Math.round(cont.r.width)}px): «${s}»`);
      }
      for (let i = 0; i < textos.length; i++) for (let j = i + 1; j < textos.length; j++) {
        const a = textos[i].r, b = textos[j].r;
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 1 && h > 1 && (w * h) / Math.min(a.width * a.height, b.width * b.height) > 0.15) out.push(`solape: «${textos[i].s}» con «${textos[j].s}»`);
      }
      return out;
    });
    total += probl.length;
    console.log((probl.length ? 'REVISAR ' : 'ok      ') + f + (probl.length ? '\n   - ' + probl.join('\n   - ') : ''));
  }
  await br.close(); console.log('problemas:', total);
  process.exitCode = total ? 1 : 0;
})();

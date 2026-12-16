// A small PDF writer for plain reports (the tax pack): US Letter pages, Helvetica,
// text, lines and filled boxes. No fonts are embedded, so only Latin-1 text shows;
// anything else is replaced (₪ becomes "ILS ").

const W = 612, H = 792, M = 50;
// Helvetica widths (1/1000 em) for the characters used to right-align amounts.
const NUM_W = { ' ': 278, '.': 278, ',': 278, '-': 333, '(': 333, ')': 333, '$': 556, '%': 889, '/': 278, ':': 278, I: 278, L: 556, S: 667, D: 722, U: 722 };
const widthOf = (t, size, bold) => [...t].reduce((w, c) => w + (/[0-9]/.test(c) ? 556 : NUM_W[c] ?? (bold ? 600 : 540)), 0) * size / 1000;

const latin = t => String(t ?? '').replaceAll('₪', 'ILS ').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7e\xa0-\xff]/g, '');
const pdfStr = t => `(${latin(t).replace(/[\\()]/g, c => `\\${c}`)})`;

export function makePdf({ title = 'Report', footer = '' } = {}) {
  const pages = [];
  let ops = null, y = 0;
  const page = () => { ops = []; pages.push(ops); y = H - M; };
  page();
  const ensure = need => { if (y - need < M + 20) page(); };
  const textAt = (x, yy, t, { size = 10, bold = false, color = '0 0 0' } = {}) => ops.push(`BT ${color} rg /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td ${pdfStr(t)} Tj ET`);
  // Breaks text into lines that fit the width (by an average letter width).
  const wrap = (t, width, size, bold) => {
    const out = [], max = Math.max(8, Math.floor(width / (size * (bold ? 0.53 : 0.47))));
    for (const para of latin(t).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        if ((line ? `${line} ${word}` : word).length > max && line) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
      }
      out.push(line);
    }
    return out;
  };
  const api = {
    heading(t, size = 14) { ensure(size + 26); y -= 10; textAt(M, y - size, t, { size, bold: true, color: '0.106 0.055 0.302' }); y -= size + 8; ops.push(`0.48 0.12 1 RG 1.5 w ${M} ${y.toFixed(1)} m ${W - M} ${y.toFixed(1)} l S`); y -= 8; },
    para(t, { size = 9.5, bold = false, color, indent = 0 } = {}) {
      for (const line of wrap(t, W - 2 * M - indent, size, bold)) { ensure(size + 4); textAt(M + indent, y - size, line, { size, bold, color }); y -= size + 3.5; }
      y -= 3;
    },
    bullet(t, opts = {}) {
      const size = opts.size ?? 9.5, lines = wrap(t, W - 2 * M - 14, size, false);
      lines.forEach((line, i) => { ensure(size + 4); if (!i) textAt(M + 3, y - size, '-', { size }); textAt(M + 14, y - size, line, { size, color: opts.color }); y -= size + 3.5; });
      y -= 1.5;
    },
    // cols: [{ w (share of the width), align: 'left'|'right' }]; rows: arrays of strings; style: { bold, shade, rule }
    table(cols, rows, { size = 9, header = null } = {}) {
      const total = cols.reduce((t, c) => t + c.w, 0), width = W - 2 * M;
      const xs = []; let x = M; for (const c of cols) { xs.push(x); x += c.w / total * width; }
      const draw = (row, style = {}) => {
        const cells = row.map((cell, i) => cols[i].align === 'right' ? [latin(cell)] : wrap(cell ?? '', cols[i].w / total * width - 6, size, style.bold));
        const height = Math.max(...cells.map(c => c.length)) * (size + 3) + 4;
        ensure(height + 2);
        if (style.shade) ops.push(`0.96 0.94 1 rg ${M} ${(y - height).toFixed(1)} ${width} ${height.toFixed(1)} re f`);
        cells.forEach((lines, i) => lines.forEach((line, k) => {
          const cw = cols[i].w / total * width, ty = y - 2 - (k + 1) * (size + 3) + 3;
          const tx = cols[i].align === 'right' ? xs[i] + cw - 3 - widthOf(line, size, style.bold) : xs[i] + 3;
          textAt(tx, ty, line, { size, bold: style.bold, color: style.color });
        }));
        y -= height;
        ops.push(`${style.rule ? '0.1 0.04 0.14 RG 1 w' : '0.88 0.85 0.95 RG 0.5 w'} ${M} ${y.toFixed(1)} m ${W - M} ${y.toFixed(1)} l S`);
      };
      if (header) draw(header, { bold: true, color: '0.37 0.35 0.5' });
      for (const r of rows) Array.isArray(r) ? draw(r) : draw(r.cells, r);
      y -= 8;
    },
    space(h = 6) { y -= h; },
    bytes() {
      const objects = [];
      const add = s => { objects.push(s); return objects.length; };
      const catalog = add(null), pagesId = add(null);
      const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      const kids = pages.map((p, i) => {
        const foot = `BT 0.45 0.43 0.55 rg /F1 8 Tf ${M} 28 Td ${pdfStr(`${footer}${footer ? '  -  ' : ''}page ${i + 1} of ${pages.length}`)} Tj ET`;
        const stream = [...p, foot].join('\n');
        const content = add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`);
        return add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`);
      });
      objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
      objects[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
      const info = add(`<< /Title ${pdfStr(title)} /Producer (KavPop!) >>`);
      let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
      const offsets = objects.map((o, i) => { const at = Buffer.byteLength(out, 'latin1'); out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
      const xref = Buffer.byteLength(out, 'latin1');
      out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
      out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
      return Buffer.from(out, 'latin1');
    }
  };
  return api;
}

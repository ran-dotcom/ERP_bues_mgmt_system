// Draws an n8n-style diagram (HTML page with an inline SVG) for each exported workflow JSON.
// Node positions come from the workflow itself, so the layout matches the n8n canvas.
// Usage: node scripts/render-workflow-diagrams.mjs <workflowsDir> <outDir>  -> prints "name width height" per file
// (scripts/render-screenshots.sh turns the pages into PNGs with headless Chrome.)
import fs from 'node:fs';
const [inDir, outDir] = process.argv.slice(2);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ICON = [
  [/telegramTrigger|scheduleTrigger|manualTrigger|airtableTrigger|webhook|executeWorkflowTrigger|errorTrigger/, null],
  [/lmChat/, ['🧠', '#7c3aed']], [/memory/, ['💾', '#7c3aed']], [/embeddings/, ['🔢', '#7c3aed']],
  [/vectorStoreQdrant/, ['🗄️', '#dc2626']], [/documentDefaultDataLoader/, ['📥', '#7c3aed']], [/textSplitter/, ['✂️', '#7c3aed']],
  [/outputParser/, ['🧾', '#7c3aed']], [/toolCalculator/, ['🧮', '#7c3aed']], [/airtableTool/, ['📊', '#7c3aed']],
  [/agent|chainLlm/, ['🤖', '#7c3aed']],
  [/airtable/, ['📊', '#0e7490']], [/gmail/, ['✉️', '#c2410c']], [/telegram/, ['💬', '#0284c7']],
  [/googleDrive/, ['📁', '#15803d']], [/httpRequest/, ['🌐', '#475569']], [/\.code$/, ['{ }', '#b45309']],
  [/\.if$/, ['◇', '#4f46e5']], [/switch/, ['⑂', '#4f46e5']], [/\.set$/, ['✏️', '#4f46e5']], [/splitInBatches/, ['🔁', '#4f46e5']],
  [/executeWorkflow$/, ['📣', '#b91c1c']], [/respondToWebhook/, ['↩️', '#475569']], [/convertToFile|extractFromFile/, ['📄', '#475569']],
  [/filter/, ['⏚', '#4f46e5']], [/merge/, ['⋈', '#4f46e5']], [/noOp/, ['→', '#475569']], [/wait/, ['⏳', '#475569']],
];
const TRIG = { telegramTrigger: '💬', scheduleTrigger: '🕒', manualTrigger: '▶️', airtableTrigger: '📊', webhook: '🌐', executeWorkflowTrigger: '📣', errorTrigger: '⚠️' };
function look(n) {
  for (const [re, v] of ICON) if (re.test(n.type)) {
    if (v) return { icon: v[0], color: v[1], trigger: false };
    const k = n.type.split('.').pop();
    return { icon: TRIG[k] || '⚡', color: '#16a34a', trigger: true };
  }
  return { icon: '•', color: '#475569', trigger: false };
}
const isSub = (n) => /lmChat|memory|embeddings|documentDefaultDataLoader|textSplitter|outputParser|toolCalculator|airtableTool/.test(n.type)
  || (/vectorStoreQdrant/.test(n.type) && n.parameters?.mode === 'retrieve-as-tool');
function wrap(t, max) {
  const lines = []; let cur = '';
  for (const x of String(t).split(' ')) {
    if ((cur + ' ' + x).trim().length > max && cur) { lines.push(cur); cur = x; } else cur = (cur + ' ' + x).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

for (const f of fs.readdirSync(inDir).filter((f) => f.endsWith('.json'))) {
  const w = JSON.parse(fs.readFileSync(`${inDir}/${f}`, 'utf8'));
  const byName = Object.fromEntries(w.nodes.map((n) => [n.name, n]));
  const S = 100, SUB = 76;
  const geo = (n) => { const sub = isSub(n); const s = sub ? SUB : S; const [x, y] = n.position; return { x, y, s, sub, cx: x + s / 2, cy: y + s / 2 }; };
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const n of w.nodes) {
    const g = geo(n); const st = n.type.includes('sticky');
    const wd = st ? (n.parameters.width || 240) : g.s; const ht = st ? (n.parameters.height || 160) : g.s + 55;
    minX = Math.min(minX, g.x - 60); minY = Math.min(minY, g.y - 30); maxX = Math.max(maxX, g.x + wd + 60); maxY = Math.max(maxY, g.y + ht + 20);
  }
  // room for loop-back curves
  maxY += 40;
  const top = minY - 60, W = Math.ceil(maxX - minX), H = Math.ceil(maxY - top);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${minX} ${top} ${W} ${H}" font-family="Segoe UI, Arial, sans-serif">`;
  svg += `<defs><pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#d4d4d8"/></pattern>`
    + `<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#71717a"/></marker>`
    + `<marker id="arrR" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#dc2626"/></marker></defs>`;
  svg += `<rect x="${minX}" y="${top}" width="${W}" height="${H}" fill="#f8f8fa"/><rect x="${minX}" y="${top}" width="${W}" height="${H}" fill="url(#dots)"/>`;
  svg += `<text x="${minX + 24}" y="${top + 36}" font-size="22" font-weight="700" fill="#18181b">${esc(w.name)}</text>`;

  for (const n of w.nodes.filter((n) => n.type.includes('sticky'))) {
    const [x, y] = n.position, sw = n.parameters.width || 240, sh = n.parameters.height || 160;
    svg += `<rect x="${x}" y="${y}" width="${sw}" height="${sh}" rx="8" fill="#fef9c3" stroke="#facc15" opacity="0.9"/>`;
    const per = Math.floor(sw / 7);
    const lines = String(n.parameters.content || '').replace(/\*\*|__|`/g, '').split('\n').flatMap((l) => {
      const h = /^#+\s*/.test(l); let s = l.replace(/^#+\s*/, ''); const out = [];
      while (s.length > per) { let i = s.lastIndexOf(' ', per); if (i < 20) i = per; out.push([s.slice(0, i), h]); s = s.slice(i).trim(); }
      out.push([s, h]); return out;
    });
    let ty = y + 24;
    for (const [t, h] of lines) {
      if (ty > y + sh - 8) break;
      if (t) svg += `<text x="${x + 12}" y="${ty}" font-size="${h ? 15 : 12}" font-weight="${h ? 700 : 400}" fill="#422006">${esc(t)}</text>`;
      ty += h ? 22 : 16;
    }
  }

  const labels = new Set();
  for (const [src, types] of Object.entries(w.connections || {})) {
    const a = byName[src]; if (!a) continue; const ga = geo(a);
    for (const [type, outs] of Object.entries(types)) outs.forEach((targets, oi) => (targets || []).forEach((t) => {
      const b = byName[t.node]; if (!b) return; const gb = geo(b);
      if (type !== 'main') {
        const x1 = ga.cx, y1 = ga.y, x2 = gb.cx, y2 = gb.y + gb.s;
        svg += `<path d="M${x1},${y1} C${x1},${y1 - 60} ${x2},${y2 + 60} ${x2},${y2}" fill="none" stroke="#a78bfa" stroke-width="2" stroke-dasharray="6 5"/>`;
        return;
      }
      const n = outs.length; const isErr = a.onError === 'continueErrorOutput' && oi === n - 1 && n > 1;
      const y1 = ga.y + (n > 1 ? (ga.s * (oi + 1)) / (n + 1) : ga.s / 2), x1 = ga.x + ga.s, x2 = gb.x, y2 = gb.cy;
      const dx = Math.max(60, Math.abs(x2 - x1) / 2);
      const low = Math.max(ga.y + ga.s, gb.y + gb.s) + 70;
      const d = x2 < x1 - 220
        ? `M${x1},${y1} C${x1 + 90},${y1} ${x1 + 90},${low} ${x1},${low} L${x2},${low} C${x2 - 90},${low} ${x2 - 90},${y2} ${x2},${y2}`
        : `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
      svg += `<path d="${d}" fill="none" stroke="${isErr ? '#dc2626' : '#71717a'}" stroke-width="2" marker-end="url(#${isErr ? 'arrR' : 'arr'})"/>`;
      let label = isErr ? 'error' : '';
      if (!label && /\.if$/.test(a.type)) label = oi === 0 ? 'true' : 'false';
      if (!label && /switch/.test(a.type)) {
        const rules = a.parameters?.rules?.values || [];
        label = oi < rules.length ? (rules[oi].outputKey || '') : (a.parameters?.options?.renameFallbackOutput || 'fallback');
      }
      if (!label && /splitInBatches/.test(a.type)) label = oi === 0 ? 'done' : 'loop';
      const key = src + '|' + oi;
      if (label && !labels.has(key)) { labels.add(key); svg += `<text x="${x1 + 6}" y="${y1 - 5}" font-size="11" fill="${isErr ? '#dc2626' : '#52525b'}">${esc(label)}</text>`; }
    }));
  }

  for (const n of w.nodes.filter((n) => !n.type.includes('sticky'))) {
    const g = geo(n), L = look(n);
    if (g.sub) svg += `<circle cx="${g.cx}" cy="${g.cy}" r="${g.s / 2}" fill="#fff" stroke="${L.color}" stroke-width="2.5"/>`;
    else if (L.trigger) svg += `<path d="M${g.x + 40},${g.y} H${g.x + g.s - 10} Q${g.x + g.s},${g.y} ${g.x + g.s},${g.y + 10} V${g.y + g.s - 10} Q${g.x + g.s},${g.y + g.s} ${g.x + g.s - 10},${g.y + g.s} H${g.x + 40} A40,50 0 0 1 ${g.x + 40},${g.y} z" fill="#fff" stroke="${L.color}" stroke-width="2.5"/>`;
    else svg += `<rect x="${g.x}" y="${g.y}" width="${g.s}" height="${g.s}" rx="12" fill="#fff" stroke="${L.color}" stroke-width="2.5"/>`;
    svg += `<text x="${g.cx}" y="${g.cy + (L.icon.length > 2 ? 9 : 12)}" font-size="${g.sub ? 28 : 34}" text-anchor="middle" fill="${L.color}" font-weight="700">${esc(L.icon)}</text>`;
    wrap(n.name, g.sub ? 16 : 18).forEach((t, i) => {
      svg += `<text x="${g.cx}" y="${g.y + g.s + 18 + i * 15}" font-size="13" font-weight="600" text-anchor="middle" fill="#27272a">${esc(t)}</text>`;
    });
  }
  svg += '</svg>';
  const base = f.replace('.json', '');
  fs.writeFileSync(`${outDir}/${base}.html`, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#f8f8fa;overflow:hidden}</style>${svg}`);
  console.log(`${base} ${W} ${H}`);
}

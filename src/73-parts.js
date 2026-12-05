/* =====================================================================
   Plot Weaver Parts in Draftsmith
   ---------------------------------------------------------------------
   • Manuscript: a coloured mark left of each chapter number shows its Part
     (the Part's colour on the board), with a key above the table.
   • Stats: a "Parts" card: chapters, words and POVs in each Part.
   A chapter belongs to the Part before it on the board (prologues and
   epilogues stand outside Parts, as on the board). Chapters not on the board
   take the Part of the chapter before them in the manuscript.
   ===================================================================== */
const PW_PART_COLORS = ['#7b6cd9', '#d97a3f', '#3fb6b2', '#c05c8a', '#5cb85c', '#4f8fd6', '#e0a030'];
function partsOf(n) { return (n && n.chapters ? n.chapters : []).filter((s) => (s.kind || 'chapter') === 'part'); }
function partColor(n, part) { if (part.color) return part.color; const i = partsOf(n).indexOf(part); return PW_PART_COLORS[Math.max(0, i) % PW_PART_COLORS.length]; }
/** chapter path → its Part, for every chapter in the manuscript (null: outside any Part) */
function chapterParts(p, chs) {
  const n = linkedNovel(p); const out = new Map(); if (!n || !partsOf(n).length) return out;
  let carry = null;
  for (const c of chs || listChapters(p)) {
    if (isIdea(c)) continue;
    if (c.kind === 'prologue' || c.kind === 'epilogue') { out.set(c.file.path, null); continue; }
    let part = carry;
    if (c.pwChapter) {
      const i = n.chapters.findIndex((s) => s.id === c.pwChapter);
      if (i >= 0) { part = null; for (let k = i; k >= 0; k--) if ((n.chapters[k].kind || 'chapter') === 'part') { part = n.chapters[k]; break; } }
    }
    out.set(c.file.path, part); carry = part;
  }
  return out;
}
/** the small coloured mark for a chapter's Part */
function partMark(n, part) { return part ? el('i', { class: 'ds-part-mark', style: { background: partColor(n, part) }, title: part.title || 'Part', 'aria-label': part.title || 'Part' }) : el('i', { class: 'ds-part-mark is-none' }); }
/** the key above the manuscript: one chip per Part */
function partsKey(p) {
  const n = linkedNovel(p); const parts = partsOf(n); if (!parts.length) return null;
  return el('div', { class: 'ds-parts-key' }, ...parts.map((part) => el('span', { class: 'ds-part-chip' }, el('i', { class: 'ds-part-mark', style: { background: partColor(n, part) } }), part.title || 'Part')));
}

/** Stats: chapters, words and POVs per Part */
function partsStatsCard(view, p, chs) {
  const n = linkedNovel(p); const parts = partsOf(n); if (!parts.length) return null;
  const map = chapterParts(p, chs); const rows = new Map(parts.map((pt) => [pt.id, { part: pt, chapters: 0, other: 0, words: 0, pov: new Map() }]));
  const outside = { part: null, chapters: 0, other: 0, words: 0, pov: new Map() };
  for (const c of chs) {
    if (isIdea(c)) continue;
    const pt = map.get(c.file.path); const r = pt ? rows.get(pt.id) : outside; if (!r) continue;
    if (c.kind === 'chapter') r.chapters++; else r.other++;
    r.words += c.words || 0;
    let names = povNamesOf(c.pov).filter(Boolean);
    if (!names.length) names = [...new Set(cardsForChapter(p, c).map((x) => x.pov && x.pov.name).filter(Boolean))];
    for (const nm of names) r.pov.set(nm, (r.pov.get(nm) || 0) + 1);
  }
  const list = [...rows.values()]; if (outside.chapters || outside.other) list.push(outside);
  const total = list.reduce((a, r) => a + r.words, 0) || 1;
  const povColors = new Map(((n && n.povs) || []).map((x) => [lc(x.name), x.color]));
  const povChips = (m) => (m.size ? el('div', { class: 'ds-part-povs' }, ...[...m].sort((a, b) => b[1] - a[1]).map(([nm, k]) => el('span', { class: 'ds-part-pov', style: povColors.get(lc(nm)) ? { borderColor: povColors.get(lc(nm)), color: povColors.get(lc(nm)) } : {} , title: `${nm}: ${k} chapter${k === 1 ? '' : 's'}` }, `${nm} ${k}`))) : el('span', { class: 'ds-hint' }, '—'));
  const tbl = el('table', { class: 'ds-table ds-stable ds-parts-table' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Part'), el('th', { class: 'ds-r' }, 'Chapters'), el('th', { class: 'ds-r' }, 'Words'), el('th', { class: 'ds-r' }, 'Share'), el('th', {}, 'POV (chapters)'))),
    el('tbody', {}, ...list.map((r) => el('tr', {},
      el('td', {}, r.part ? partMark(n, r.part) : el('i', { class: 'ds-part-mark is-none' }), ' ', r.part ? r.part.title || 'Part' : 'Outside Parts', r.other ? el('small', { class: 'ds-hint' }, ` +${r.other} other`) : null),
      el('td', { class: 'ds-r' }, fmtN(r.chapters)), el('td', { class: 'ds-r' }, fmtN(r.words)), el('td', { class: 'ds-r' }, `${pctOf(r.words, total)}%`),
      el('td', {}, povChips(r.pov))))));
  // a stacked bar of words by Part
  const bar = el('div', { class: 'ds-parts-bar' }, ...list.filter((r) => r.words).map((r) => el('i', { style: { width: `${(r.words / total) * 100}%`, background: r.part ? partColor(n, r.part) : 'var(--background-modifier-border)' }, title: `${r.part ? r.part.title : 'Outside Parts'}: ${fmtN(r.words)} words` })));
  const c = cardBox('Parts', `${parts.length} part${parts.length === 1 ? '' : 's'} · chapters, words and POV in each (from the Plot Weaver board)`, bar, tbl);
  c.classList.add('is-wide'); return c;
}

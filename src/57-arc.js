/* =====================================================================
   Character arc: an "Arc" tab after Details on character sheets
   ---------------------------------------------------------------------
   Shown for characters whose role is Protagonist, Primary or Tertiary (and
   for anyone who already has an arc written). Everything is kept in the
   note itself, in one readable "Arc" tab block:

     > [!wk-tab] Arc
     > Arc type: Positive change
     > ### Want
     > …
     > ### Beat · Midpoint: moment of truth · [[Chapter 12]]
     > …
     > ### The arc in detail
     > …
   ===================================================================== */
const ARC_ROLES = /^(protagonist|primary|tertiary)$/i;
const ARC_TYPES = [
  ['Positive change', 'They overcome the Lie and grow into the Truth.', 'up'],
  ['Flat (steadfast)', 'They already hold the Truth and change the world around them.', 'flat'],
  ['Negative: corruption', 'They see the Truth, reject it and embrace a worse Lie.', 'down'],
  ['Negative: disillusionment', 'They find the Truth, and it is a tragic one.', 'dip'],
  ['Negative: fall', 'They cling to the Lie and are destroyed by it.', 'down'],
];
const ARC_CORE = [
  ['want', 'Want', 'The outer goal they chase'],
  ['need', 'Need', 'What they truly need, often without knowing it'],
  ['lie', 'The lie they believe', 'The false belief that holds them back'],
  ['truth', 'The truth', 'What they must come to understand'],
  ['ghost', 'Ghost (wound)', 'The past hurt behind the Lie'],
  ['fear', 'Fear', 'What they are most afraid of'],
];
const ARC_ENDS = [['start', 'Who they are at the start'], ['end', 'Who they are at the end']];
const ARC_BEATS = [
  ['hook', 'Characteristic moment', 'First impression: the Lie in action', 1],
  ['inciting', 'Inciting incident', 'Something disturbs their normal', 12],
  ['pp1', 'First plot point', 'They leave the old world behind', 25],
  ['pinch1', 'First pinch', 'The antagonist’s pressure shows the stakes', 37],
  ['mid', 'Midpoint: moment of truth', 'They glimpse the Truth and start acting on it', 50],
  ['pinch2', 'Second pinch', 'The Lie fights back', 62],
  ['pp3', 'Third plot point: dark night', 'The Lie’s cost peaks; all seems lost', 75],
  ['climax', 'Climax: the choice', 'They choose the Truth or the Lie', 88],
  ['resolution', 'Resolution', 'The new normal shows who they’ve become', 99],
];
const ARC_DETAIL = 'The arc in detail';

function arcParse(text) {
  const st = { type: '', f: {}, b: {}, detail: '' };
  const parts = String(text || '').split(/^###\s+/m);
  const head = parts.shift() || ''; const tm = head.match(/^\s*Arc type:\s*(.+)$/im); if (tm) st.type = tm[1].trim();
  for (const p of parts) {
    const nl = p.indexOf('\n'); const h = (nl < 0 ? p : p.slice(0, nl)).trim(); const body = (nl < 0 ? '' : p.slice(nl + 1)).trim();
    if (lc(h) === lc(ARC_DETAIL)) { st.detail = body; continue; }
    const core = [...ARC_CORE, ...ARC_ENDS].find((x) => lc(x[1]) === lc(h)); if (core) { st.f[core[0]] = body; continue; }
    const bm = h.match(/^Beat\s*·\s*(.+?)(?:\s*·\s*\[\[([^\]]+)\]\])?\s*$/i);
    if (bm) { const b = ARC_BEATS.find((x) => lc(x[1]) === lc(bm[1])); if (b) st.b[b[0]] = { t: body, ch: bm[2] || '' }; continue; }
    st.detail = (st.detail ? st.detail + '\n\n' : '') + `### ${h}\n${body}`; // unknown sections stay in the detail
  }
  return st;
}
function arcSerialize(st) {
  const out = []; if (st.type) out.push(`Arc type: ${st.type}`, '');
  for (const [k, l] of [...ARC_CORE, ...ARC_ENDS]) if ((st.f[k] || '').trim()) out.push(`### ${l}`, st.f[k].trim(), '');
  for (const [k, l] of ARC_BEATS) { const b = st.b[k]; if (b && ((b.t || '').trim() || b.ch)) out.push(`### Beat · ${l}${b.ch ? ` · [[${b.ch}]]` : ''}`, (b.t || '').trim(), ''); }
  if ((st.detail || '').trim()) out.push(`### ${ARC_DETAIL}`, st.detail.trim());
  return out.join('\n').trim();
}
/** does this character get an Arc tab? */
async function arcTab(f, fm, readTab) {
  if ([].concat(fm.role ?? []).some((r) => ARC_ROLES.test(String(r).trim()))) return true;
  try { return !!(await readTab(f, 'Arc')); } catch (e) { return false; }
}
/** a small picture of the arc's shape, with a dot per beat (filled once written) */
function arcShape(st) {
  const shape = (ARC_TYPES.find((x) => x[0] === st.type) || [0, 0, 'up'])[2];
  const W = 520, H = 92, y = (p) => { const t = p / 100;
    if (shape === 'flat') return 46; if (shape === 'down') return 22 + t * 52; if (shape === 'dip') return 30 + Math.sin(t * Math.PI) * 38 - t * 6;
    return 74 - t * 52; };
  const pts = []; for (let p = 0; p <= 100; p += 4) pts.push(`${(16 + p * 4.88).toFixed(1)},${y(p).toFixed(1)}`);
  const ns = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'cs-arc-shape');
  const mk = (t, a) => { const e = document.createElementNS(ns, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); svg.append(e); return e; };
  mk('polyline', { points: pts.join(' '), class: 'cs-arc-line' });
  for (const [k, l, , pct] of ARC_BEATS) { const on = !!((st.b[k] || {}).t || '').trim(); const c = mk('circle', { cx: 16 + pct * 4.88, cy: y(pct), r: on ? 5.5 : 4, class: 'cs-arc-dot' + (on ? ' is-on' : '') }); const tt = document.createElementNS(ns, 'title'); tt.textContent = l; c.append(tt); }
  mk('text', { x: 16, y: H - 2, class: 'cs-arc-ax' }).textContent = 'start';
  mk('text', { x: W - 16, y: H - 2, class: 'cs-arc-ax', 'text-anchor': 'end' }).textContent = 'end';
  return svg;
}
/** the Arc tab */
async function renderArc(panel, f, fm, api) {
  const st = arcParse(await api.readTab(f, 'Arc'));
  let t = null;
  const save = (now) => { clearTimeout(t); const go = () => api.writeTab(f, 'Arc', arcSerialize(st)).catch(console.error); if (now) return go(); t = setTimeout(go, 700); };
  const ta = (get, set, ph, rows = 3, cls = '') => { const x = el('textarea', { class: 'cs-arc-ta ' + cls, rows, placeholder: ph || '' }); x.value = get() || ''; x.addEventListener('input', () => { set(x.value); save(); }); x.addEventListener('blur', () => save(true)); return x; };
  const filled = () => ARC_CORE.concat(ARC_ENDS).filter(([k]) => (st.f[k] || '').trim()).length + ARC_BEATS.filter(([k]) => ((st.b[k] || {}).t || '').trim()).length;
  const total = ARC_CORE.length + ARC_ENDS.length + ARC_BEATS.length;
  const chs = (() => { try { const p = activeProject(); return p ? listChapters(p).filter((c) => !isIdea(c)) : []; } catch (e) { return []; } })();
  const card = (title, ...kids) => el('div', { class: 'cs-arc-card' }, title ? el('div', { class: 'cs-arc-h' }, title) : null, ...kids);
  const shapeBox = el('div', { class: 'cs-arc-shapebox' }, arcShape(st));
  const redrawShape = () => { shapeBox.replaceChildren(arcShape(st)); prog.textContent = `${filled()} of ${total} written`; };
  const prog = el('span', { class: 'cs-arc-prog' }, `${filled()} of ${total} written`);
  put(panel, el('div', { class: 'cs-arc' },
    el('div', { class: 'cs-arc-top' }, el('span', { class: 'cs-hint' }, `How ${f.basename} changes over the story.`), el('span', { class: 'cs-arc-grow' }), prog),
    card('Arc type', el('div', { class: 'cs-arc-types' }, ARC_TYPES.map(([l, d]) => el('button', { class: 'cs-arc-type' + (st.type === l ? ' is-on' : ''), 'data-t': l, onclick: (e) => { st.type = st.type === l ? '' : l; save(true); panel.querySelectorAll('.cs-arc-type').forEach((b) => b.classList.toggle('is-on', b.dataset.t === st.type)); redrawShape(); } }, el('b', {}, l), el('small', {}, d)))), shapeBox),
    card('The core', el('div', { class: 'cs-arc-grid' }, ARC_CORE.map(([k, l, ph]) => el('label', { class: 'cs-arc-field' }, el('span', {}, l), ta(() => st.f[k], (v) => { st.f[k] = v; redrawShape(); }, ph, 2))))),
    card('From → to', el('div', { class: 'cs-arc-ends' }, ta(() => st.f.start, (v) => { st.f.start = v; redrawShape(); }, ARC_ENDS[0][1], 3), el('span', { class: 'cs-arc-arrow' }, '→'), ta(() => st.f.end, (v) => { st.f.end = v; redrawShape(); }, ARC_ENDS[1][1], 3))),
    card('Arc beats', el('div', { class: 'cs-arc-beats' }, ARC_BEATS.map(([k, l, ph, pct]) => { const b = st.b[k] = st.b[k] || { t: '', ch: '' };
      const sel = el('select', { class: 'dropdown cs-arc-ch' }, el('option', { value: '' }, '— chapter —'), chs.map((c, i) => el('option', { value: c.file.basename, selected: b.ch === c.file.basename }, `${i + 1}. ${c.title}`)), b.ch && !chs.some((c) => c.file.basename === b.ch) ? el('option', { value: b.ch, selected: true }, b.ch) : null);
      sel.addEventListener('change', () => { b.ch = sel.value; save(true); });
      return el('div', { class: 'cs-arc-beat' }, el('div', { class: 'cs-arc-beat-l' }, el('b', {}, l), el('small', {}, `${ph} · ~${pct}%`)), ta(() => b.t, (v) => { b.t = v; redrawShape(); }, 'What happens to them here, and how it moves them along the arc…', 2), chs.length ? sel : null); }))),
    card(ARC_DETAIL, el('p', { class: 'cs-hint' }, 'The whole arc in your own words: how each step leads to the next, what it costs them, and what it means for the story. Markdown and [[links]] work.'), ta(() => st.detail, (v) => { st.detail = v; }, 'Write the arc out in detail…', 10, 'is-detail'))));
}

/** Worldkeeper's tab helpers, for showing a character's arc outside the sheet (the Plan) */
function wkTabs() { try { const g = WorldkeeperModule.storyguild; return g && g.readTab ? { readTab: g.readTab, writeTab: g.writeTab } : null; } catch (e) { return null; } }
/** characters who get an Arc tab: Protagonist / Primary / Tertiary, or an arc already written */
async function arcCharacters() { const api = wkTabs(); const out = []; for (const f of allCharacters()) if (await arcTab(f, fmOf(f), api ? api.readTab : async () => '')) out.push(f); return out; }
/** Plan-only arc answers move onto the character sheet (only filling what the sheet leaves empty) */
const PLAN_ARC_TYPE = { positive: 'Positive change', flat: 'Flat (steadfast)', negative: 'Negative: fall' };
async function arcAdoptPlan(f, c) {
  const api = wkTabs(); if (!api) return false;
  const keys = ['ghost', 'lie', 'want', 'need', 'truth']; const has = keys.some((k) => (c[k] || '').trim()) || (c.change || '').trim();
  if (!has && !c.type) return false;
  const st = arcParse(await api.readTab(f, 'Arc')); let ch = false;
  for (const k of keys) if ((c[k] || '').trim() && !(st.f[k] || '').trim()) { st.f[k] = c[k].trim(); ch = true; }
  if ((c.change || '').trim() && !(st.f.end || '').trim()) { st.f.end = c.change.trim(); ch = true; }
  if (c.type && !st.type && PLAN_ARC_TYPE[c.type] && has) { st.type = PLAN_ARC_TYPE[c.type]; ch = true; }
  if (ch) await api.writeTab(f, 'Arc', arcSerialize(st));
  for (const k of [...keys, 'change']) delete c[k]; c.adopted = true;
  return ch;
}

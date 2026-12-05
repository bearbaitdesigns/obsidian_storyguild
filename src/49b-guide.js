/* =====================================================================
   Chapter guide: a sidebar that follows the chapter you are writing
   ---------------------------------------------------------------------
   • Plot Weaver: the cards in this chapter's board column (or linked to
     this note), with their summaries, plotline colour and POV.
   • Plan: every beat, section, crossing or scene in the book's Plan that
     is linked to this chapter, grouped by structure or method.
   Read-only; buttons jump to the card on the board or the Plan method.
   ===================================================================== */
const VIEW_CG = 'storyguild-chapter-guide';

/** the book whose chapters folder holds this note */
function cgProjectOf(f) { return f instanceof TFile ? DS().projects.find((p) => f.path.startsWith(chaptersFolder(p) + '/')) || null : null; }

/** Plot Weaver cards for a chapter note: cards in its board column, plus any card linked to the note itself */
function cgCards(p, f) {
  const n = linkedNovel(p); if (!n) return { n: null, sec: null, cards: [] };
  const id = fmOf(f)[DSS().keys.pwChapter]; const sec = id ? (n.chapters || []).find((c) => c.id === String(id)) || null : null;
  const cards = (n.beats || []).filter((b) => (!b.status || b.status === 'active') && ((sec && b.chapterId === sec.id) || b.notePath === f.path));
  cards.sort((a, b) => (a.order || 0) - (b.order || 0));
  return { n, sec, cards };
}

/** cards elsewhere (other chapters, or other novels in a series) joined to this chapter's cards by an arrow on the board */
function cgLinked(n, cards) {
  const novels = plotNovels(); const mine = new Set(cards.map((c) => c.id)); const out = []; const seen = new Set();
  const secTitle = (nv, b) => { const c = b.chapterId ? (nv.chapters || []).find((x) => x.id === b.chapterId) : null; return c ? c.title || 'Chapter' : b.status && b.status !== 'active' ? (b.status === 'parked' ? 'Later' : 'Archive') : 'No chapter yet'; };
  const push = (dir, nv, b, via, note) => { const k = `${dir}|${nv.id}|${b.id}|${via.id}`; if (seen.has(k) || (nv.id === n.id && mine.has(b.id))) return; seen.add(k);
    out.push({ dir, nv, b, via, note: note || '', where: `${nv.id === n.id ? '' : `${nv.title} · `}${secTitle(nv, b)}` }); };
  for (const c of cards) {
    for (const inf of c.influences || []) { const nv = inf.novel ? novels.find((x) => x.id === inf.novel) : n; const b = nv && (nv.beats || []).find((x) => x.id === inf.to); if (b) push('out', nv, b, c, inf.note); }
    for (const nv of novels) for (const b of nv.beats || []) for (const inf of b.influences || []) if (inf.to === c.id && (inf.novel ? inf.novel === n.id : nv.id === n.id)) push('in', nv, b, c, inf.note);
  }
  return out;
}

/** everything in the book's Plan that is linked to this chapter */
function cgPlanItems(p, path) {
  const P = planOf(p); const out = []; const seen = new Set();
  const add = (m, obj, title, sub, fields) => { seen.add(obj); out.push({ m, title, sub, fields: fields.filter(([, t]) => String(t || '').trim()) }); };
  const F = (x, keys) => keys.map(([k, l]) => [l, Array.isArray(x[k]) ? x[k].join(', ') : x[k]]);
  for (const id of P.on) {
    const m = planMethod(id); const v = P.v[id]; if (!m || !v) continue;
    if (m.beats) for (const [k, name, a, b] of m.beats) { const it = v.b && v.b[k]; if (it && it.ch === path) add(m, it, name, b != null && b - a > 2 ? `${a}–${b}%` : `${a}%`, [['', it.t]]); }
    if (id === 'multipov') {
      (v.seq || []).forEach((x, i) => { if (x.ch === path && !x.chOff) add(m, x, `Section ${i + 1}${x.pov ? ` · ${x.pov}` : ''}`, x.chAuto ? 'matched by POV' : '', [['', x.text]]); });
      (v.meets || []).forEach((x) => { if (x.ch === path) add(m, x, x.name || 'Crossing', (x.who || []).join(', '), [['', x.text]]); });
    }
    if (id === 'fff') (v.pairs || []).forEach((x, i) => { if (x.ch === path) add(m, x, `Scene ${i + 1}${x.title ? `: ${x.title}` : ''}`, '', F(x, [['pov', 'Viewpoint'], ['goal', 'Goal'], ['conflict', 'Conflict'], ['outcome', 'Outcome'], ['setback', 'Setback'], ['emotion', 'Emotion'], ['thought', 'Thought'], ['dilemma', 'Dilemma'], ['decision', 'Decision']])); });
    if (id === 'scenes') (v.rows || []).forEach((r, i) => { if (r.ch === path) add(m, r, `${i + 1}. ${r.title || 'Untitled scene'}`, '', F(r, [['pov', 'POV'], ['goal', 'Goal'], ['conflict', 'Conflict'], ['outcome', 'Outcome'], ['desc', 'Description'], ['summary', 'Summary']])); });
    // anything else in this method that points at the chapter
    const walk = (x) => { if (!x || typeof x !== 'object' || seen.has(x)) return; if (Array.isArray(x)) { x.forEach(walk); return; }
      if (x.ch === path) { const skip = ['id', 'ch', 'chAuto', 'chOff', 'type', 'pct', 'title', 'name']; add(m, x, x.title || x.name || m.name, x.pct ? `${x.pct}%` : '', Object.entries(x).filter(([k, y]) => !skip.includes(k) && typeof y === 'string').map(([k, y]) => [k === 't' || k === 'text' ? '' : k[0].toUpperCase() + k.slice(1), y])); return; }
      for (const y of Object.values(x)) walk(y); };
    walk(v);
  }
  return out;
}

async function cgOpenPlan(p, methodId) {
  DS().activeId = p.id; DS().ui.tab = 'plan'; planOf(p).tab = methodId; SG.saveSoon();
  await SG.openDraftsmith();
  for (const l of app().workspace.getLeavesOfType(VIEW_DS)) if (l.view instanceof DraftsmithView) { planOf(p).tab = methodId; l.view.render(); }
}

/** The Chapter guide, drawn into a pane of the Story sidebar. A plain component, not an Obsidian view: it never touches a leaf. */
class ChapterGuideView extends ob.Component {
  constructor(pane) { super(); this.contentEl = pane; this.containerEl = pane; }
  getViewType() { return VIEW_CG; }
  getDisplayText() { return 'Chapter guide'; }
  getIcon() { return 'compass'; }
  async onOpen() {
    this.render();
    this.registerEvent(app().workspace.on('active-leaf-change', () => this.renderIfMoved()));
    this.registerEvent(app().workspace.on('file-open', () => this.renderIfMoved()));
    this.registerEvent(app().metadataCache.on('changed', (f) => { if (this.file && f.path === this.file.path) this.renderSoon(); }));
  }
  async onClose() { if (this._md) this._md.unload(); this.contentEl.empty(); }
  current() { const f = app().workspace.getActiveFile(); return f instanceof TFile && f.extension === 'md' ? f : null; }
  renderIfMoved() { const f = this.current(); if (f && this.file && f.path === this.file.path) return; if (!f && this.file) return; this.render(); }
  renderSoon() { clearTimeout(this._t); this._t = setTimeout(() => this.render(), 300); }
  /** a section that folds; open state is kept while you stay on the chapter */
  fold(key, head, defOpen = false) {
    const det = el('details', { class: 'cg-sec cg-fold' }); det.open = key in (this.folds || {}) ? this.folds[key] : defOpen;
    det.addEventListener('toggle', () => { (this.folds = this.folds || {})[key] = det.open; });
    det.append(el('summary', { class: 'cg-h' }, ...head)); return det;
  }
  md(text, into, src) { ob.MarkdownRenderer.render(app(), String(text || ''), into, src || '', this._md).catch(() => into.setText(String(text || ''))); }
  render() {
    const root = this.contentEl; const keep = root.scrollTop; root.empty(); root.addClass('qn-root', 'cg-root');
    if (this._md) this._md.unload(); this._md = new ob.Component(); this._md.load();
    const f = this.current() || this.file || null; this.file = f;
    const p = f ? cgProjectOf(f) : null;
    put(root, el('div', { class: 'qn-head' }, el('div', { class: 'qn-title' }, el('span', {}, '🧭 Chapter guide'), el('small', {}, p ? `${f.basename} · ${p.title || 'My Novel'}` : f ? f.basename : 'No note open'))));
    if (!p) { put(root, el('div', { class: 'qn-empty' }, f ? 'This note isn’t a chapter. Open a chapter from a book’s chapters folder to see its Plot Weaver cards and Plan notes.' : 'Open a chapter to see its Plot Weaver cards and Plan notes.')); return; }

    // Plot Weaver
    if (this.foldFor !== f.path) { this.foldFor = f.path; this.folds = {}; } // each chapter opens with only Plot Weaver unfolded
    const pw = this.fold('pw', [el('b', {}, '🧶 Plot Weaver')], true); put(root, pw);
    const { n, sec, cards } = HOST.plot ? cgCards(p, f) : { n: null, sec: null, cards: [] };
    if (!HOST.plot) pw.append(el('div', { class: 'qn-empty' }, 'Plot Weaver is turned off.'));
    else if (!n) pw.append(el('div', { class: 'qn-empty' }, 'This book isn’t linked to a Plot Weaver novel.'));
    else if (!sec && !cards.length) pw.append(el('div', { class: 'qn-empty' }, 'This chapter isn’t linked to a Plot Weaver chapter yet.'));
    else {
      if (sec) pw.firstChild.append(el('small', { class: 'cg-muted' }, ` · ${sec.title || 'Chapter'}`));
      if (!cards.length) pw.append(el('div', { class: 'qn-empty' }, 'No cards in this chapter on the board yet.'));
      for (const b of cards) {
        const line = (n.plotlines || []).find((x) => x.id === b.plotlineId); const pov = b.povId ? (n.povs || []).find((x) => x.id === b.povId) : null;
        const sum = el('div', { class: 'cg-text' }); if (String(b.summary || '').trim()) this.md(b.summary, sum, f.path); else sum.append(el('span', { class: 'cg-muted' }, 'No summary on this card.'));
        const go = el('button', { class: 'clickable-icon qn-act', 'aria-label': 'Show on the board', title: 'Show on the board' }); ob.setIcon(go, 'arrow-up-right'); go.addEventListener('click', () => HOST.plot.openBoard(n.id, b.id));
        pw.append(el('div', { class: 'qn-item cg-card', style: { '--cg': (line && line.color) || 'var(--interactive-accent)' } },
          el('div', { class: 'cg-card-h' }, el('b', {}, b.title || 'Untitled'), el('span', { class: 'qn-grow' }), go),
          el('div', { class: 'qn-meta' }, line && !(pov && lc(pov.name) === lc(line.name)) ? el('span', { class: 'qn-chip cg-line', title: 'Plotline' }, line.name) : null, pov ? el('span', { class: 'qn-chip', title: line && lc(pov.name) === lc(line.name) ? 'POV (and plotline)' : 'POV', style: pov.color ? { borderColor: pov.color, color: pov.color } : {} }, `👁 ${pov.name}`) : null, b.offscreen ? el('span', { class: 'qn-chip' }, 'off-page') : null),
          sum));
      }
    }

    // other cards joined to these by an arrow on the board
    if (n && cards.length) {
      const links = cgLinked(n, cards);
      const lk = this.fold('links', [el('b', {}, '🔗 Connected cards'), el('small', { class: 'cg-muted' }, links.length ? ` · ${links.length}` : '')]); put(root, lk);
      if (!links.length) lk.append(el('div', { class: 'qn-empty' }, 'No cards in other chapters are connected to this chapter’s cards. Draw an arrow between cards on the board to connect them.'));
      for (const x of links) {
        const line = (x.nv.plotlines || []).find((y) => y.id === x.b.plotlineId);
        const go = el('button', { class: 'clickable-icon qn-act', 'aria-label': 'Show on the board', title: 'Show on the board' }); ob.setIcon(go, 'arrow-up-right'); go.addEventListener('click', () => HOST.plot.openBoard(x.nv.id, x.b.id));
        const sum = el('div', { class: 'cg-text' }); if (String(x.b.summary || '').trim()) this.md(x.b.summary, sum, f.path);
        lk.append(el('div', { class: 'qn-item cg-card cg-link', style: { '--cg': (line && line.color) || 'var(--interactive-accent)' } },
          el('div', { class: 'cg-dir' }, x.dir === 'in' ? `⬅ Leads into “${x.via.title || 'Untitled'}”` : `➡ Follows from “${x.via.title || 'Untitled'}”`),
          el('div', { class: 'cg-card-h' }, el('b', {}, x.b.title || 'Untitled'), el('span', { class: 'qn-grow' }), go),
          el('div', { class: 'qn-meta' }, el('span', { class: 'qn-chip' }, `📍 ${x.where}`), line ? el('span', { class: 'qn-chip cg-line' }, line.name) : null),
          x.note ? el('div', { class: 'cg-note' }, x.note) : null, sum));
      }
    }

    // Plan
    const items = cgPlanItems(p, f.path);
    const pl = this.fold('plan', [el('b', {}, '🗺️ Plan'), el('small', { class: 'cg-muted' }, items.length ? ` · ${items.length}` : '')]); put(root, pl);
    if (!planOf(p).on.length) pl.append(el('div', { class: 'qn-empty' }, 'No structures or methods chosen in Draftsmith › Plan yet.'));
    else if (!items.length) pl.append(el('div', { class: 'qn-empty' }, 'Nothing in the Plan is linked to this chapter. In Plan, pick this chapter in the “— chapter —” list of a beat, section or scene.'));
    const groups = new Map(); for (const x of items) { if (!groups.has(x.m.id)) groups.set(x.m.id, []); groups.get(x.m.id).push(x); }
    for (const [id, xs] of groups) {
      const m = xs[0].m; const open = el('button', { class: 'clickable-icon qn-act', 'aria-label': `Open ${m.name} in Plan`, title: `Open ${m.name} in Plan` }); ob.setIcon(open, 'arrow-up-right'); open.addEventListener('click', () => cgOpenPlan(p, id));
      pl.append(el('div', { class: 'cg-group' }, el('span', {}, `${m.icon} ${m.name}`), el('span', { class: 'qn-grow' }), open));
      for (const x of xs) {
        const body = el('div', { class: 'cg-text' });
        if (!x.fields.length) body.append(el('span', { class: 'cg-muted' }, 'No notes yet.'));
        for (const [label, t] of x.fields) { const d = el('div', { class: 'cg-field' }); if (label) d.append(el('small', { class: 'cg-lab' }, label)); const t2 = el('div', {}); this.md(t, t2, f.path); d.append(t2); body.append(d); }
        pl.append(el('div', { class: 'qn-item cg-plan' }, el('div', { class: 'cg-card-h' }, el('b', {}, x.title), x.sub ? el('span', { class: 'cg-muted' }, ` · ${x.sub}`) : null), body));
      }
    }
    // previous and next chapter: just their Plot Weaver summaries, folded away until wanted
    const chs = planChapters(p); const at = chs.findIndex((c) => c.file.path === f.path);
    if (at >= 0) {
      const det = this.fold('near', [el('b', {}, '↕ Previous and next chapter')]); det.addClass('cg-near');
      const side = (c, dir) => {
        const box = el('div', { class: 'qn-item cg-plan cg-nearch' });
        if (!c) { box.append(el('div', { class: 'cg-dir' }, dir), el('span', { class: 'cg-muted' }, dir.startsWith('◀') ? 'This is the first chapter.' : 'This is the last chapter.')); return box; }
        const open = el('a', { class: 'cg-chlink', href: '#', title: `Open ${c.title}` }, `${c.kind === 'chapter' ? `Chapter ${c.num}` : c.label}: ${c.title}`);
        open.addEventListener('click', (e) => { e.preventDefault(); quietReveal(); app().workspace.getLeaf(e.ctrlKey || e.metaKey).openFile(c.file); });
        box.append(el('div', { class: 'cg-dir' }, dir), el('div', { class: 'cg-card-h' }, el('b', {}, open)));
        const { n: nv, cards: cs } = HOST.plot ? cgCards(p, c.file) : { n: null, cards: [] };
        if (!nv) box.append(el('span', { class: 'cg-muted' }, 'Not linked to Plot Weaver.'));
        else if (!cs.length) box.append(el('span', { class: 'cg-muted' }, 'No Plot Weaver cards in this chapter.'));
        for (const b of cs) { const t = el('div', { class: 'cg-text cg-field' }); if (cs.length > 1 || (b.title && b.title !== 'Untitled')) t.append(el('small', { class: 'cg-lab' }, b.title || 'Untitled')); const d = el('div', {}); if (String(b.summary || '').trim()) this.md(b.summary, d, c.file.path); else d.append(el('span', { class: 'cg-muted' }, 'No summary on this card.')); t.append(d); box.append(t); }
        return box;
      };
      det.append(side(chs[at - 1], '◀ Previous'), side(chs[at + 1], 'Next ▶'));
      put(root, det);
    }
    root.scrollTop = keep;
  }
}
async function openChapterGuide() { const sb = await openStorySidebar('guide'); return sb && sb.kid ? sb.kid('guide') : null; }
function refreshChapterGuide(soft = false) {
  for (const v of sbKids('outline')) if (!(soft && v.contentEl.classList.contains('is-hidden'))) v.render();
  const vs = [...app().workspace.getLeavesOfType(VIEW_CG).map((l) => l.view), ...sbKids('guide')];
  for (const v of vs) if (v instanceof ChapterGuideView) {
    const ce = v.containerEl; if (soft && ((typeof ce.isShown === 'function' && !ce.isShown()) || ce.classList.contains('is-hidden') || ce.contains(document.activeElement))) continue; v.render();
  }
}

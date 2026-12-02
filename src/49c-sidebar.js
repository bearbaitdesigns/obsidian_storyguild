/* =====================================================================
   Story sidebar: Chapter guide and Story notes in one panel, as two tabs
   ---------------------------------------------------------------------
   Each tab is the full Chapter guide or Story notes view, unchanged; the
   sidebar only adds the tab bar and remembers which tab was open.
   Old single panels in a saved layout are swapped for this one on start.
   ===================================================================== */
const VIEW_SB = 'storyguild-sidebar';
const SB_TABS = [['guide', 'Chapter', 'Chapter guide: Plot Weaver cards and Plan notes for this chapter'], ['notes', 'Notes', 'Story notes: quick notes and reminders'], ['outline', 'Outline', 'The book’s chapters, in Manuscript order']];

class StorySidebarView extends ItemView {
  getViewType() { return VIEW_SB; }
  getDisplayText() { return 'Story sidebar'; }
  getIcon() { return 'book-marked'; }
  get tab() { const t = DS().ui.sideTab; return SB_TABS.some(([k]) => k === t) ? t : 'guide'; }
  async onOpen() {
    const root = this.contentEl; root.empty(); root.addClass('sb-root');
    this.bar = el('div', { class: 'sb-tabs' }); root.append(this.bar);
    this.panes = {};
    const kids = { outline: SbOutline, guide: ChapterGuideView, notes: StoryNotesView };
    this.kids = {};
    for (const [k] of SB_TABS) {
      const pane = el('div', { class: `sb-pane sb-pane-${k}` }); root.append(pane); this.panes[k] = pane;
      // the tab's view gets a stand-in leaf, so it never adds its own (empty) box to this sidebar's slot,
      // which would share the slot's height with the sidebar and cut it short
      const kid = new kids[k](sbStandInLeaf());
      if (kid.containerEl && kid.containerEl !== pane) kid.containerEl.remove();
      kid.contentEl = pane; kid.containerEl = pane; this.kids[k] = kid;
      this.addChild(kid); await kid.onOpen();
    }
    // and if anything else still landed in our slot beside us, take it out
    const slot = this.containerEl.parentElement; if (slot) for (const x of [...slot.children]) if (x !== this.containerEl && x.classList.contains('workspace-leaf-content') && !x.dataset.type) x.remove();
    this.show(this.tab);
  }
  async onClose() { for (const k of Object.values(this.kids || {})) { try { await k.onClose(); } catch (e) { console.error(e); } } this.contentEl.empty(); }
  show(k) {
    this.scrolls = this.scrolls || {}; const was = this.tab; if (this.panes[was]) this.scrolls[was] = this.contentEl.scrollTop; // each tab keeps its own place
    DS().ui.sideTab = k; SG.saveSoon();
    for (const [key] of SB_TABS) this.panes[key].toggleClass('is-hidden', key !== k);
    this.drawBar();
    this.kids[k].render();
    this.contentEl.scrollTop = this.scrolls[k] || 0;
  }
  drawBar() {
    const due = qnDueCount();
    this.bar.replaceChildren(...SB_TABS.map(([k, label, tip]) => el('button', { class: 'sb-tab' + (this.tab === k ? ' is-on' : ''), title: tip, onclick: () => this.show(k) },
      label, k === 'notes' && due ? el('span', { class: 'qn-due-badge sb-badge', title: 'Reminders due today or overdue' }, String(due)) : null)));
  }
  kid(k) { return this.kids && this.kids[k]; }
}

/** Outline tab: the book's chapters as the Manuscript tab lists them; click one to open it */
class SbOutline extends ob.Component {
  constructor() { super(); this.contentEl = null; this.containerEl = null; }
  async onOpen() { this.registerEvent(app().workspace.on('file-open', () => this.mark())); this.render(); }
  async onClose() {}
  book() { const f = app().workspace.getActiveFile(); return (f && cgProjectOf(f)) || activeProject(); }
  render() {
    const root = this.contentEl; const sc = root.closest('.sb-root') || root; const keep = sc.scrollTop; root.empty(); root.addClass('qn-root', 'sbo-root');
    const p = this.book();
    put(root, el('div', { class: 'qn-head' }, el('div', { class: 'qn-title' }, el('span', {}, '📖 Outline'), el('small', {}, p ? p.title || 'My Novel' : 'No book yet'))));
    if (!p) { put(root, el('div', { class: 'qn-empty' }, 'Make a book in Draftsmith to see its outline.')); return; }
    const chs = listChapters(p);
    if (!chs.length) { put(root, el('div', { class: 'qn-empty' }, 'No chapters in this book yet.')); return; }
    const list = el('div', { class: 'sbo-list' });
    for (const c of chs) {
      const def = statusDef(c.status);
      const row = el('a', { class: 'sbo-row is-' + c.kind, href: '#', 'data-path': c.file.path, title: `Open ${c.title}${c.status ? ` · ${c.status}` : ''}${c.words != null ? ` · ${fmtN(c.words)} words` : ''}` },
        el('span', { class: 'sbo-num' }, c.kind === 'chapter' ? String(c.num) : KIND_SHORT[c.kind] || ''),
        el('span', { class: 'sbo-title' }, c.title),
        el('span', { class: 'sbo-dot', style: { background: def ? def.color : 'transparent' } }));
      row.addEventListener('click', (e) => { e.preventDefault(); app().workspace.getLeaf(e.ctrlKey || e.metaKey).openFile(c.file); });
      list.append(row);
    }
    put(root, list); this.mark(); sc.scrollTop = keep;
  }
  /** highlight the chapter that is open */
  mark() {
    if (!this.contentEl) return; const f = app().workspace.getActiveFile(); const path = f ? f.path : '';
    if (f && cgProjectOf(f) && !this.contentEl.querySelector(`.sbo-row[data-path="${CSS.escape(path)}"]`)) { this.render(); return; } // another book
    for (const r of this.contentEl.querySelectorAll('.sbo-row')) r.toggleClass('is-current', r.dataset.path === path);
  }
}

/** a leaf-shaped object for the views inside the tabs: they never open in a real leaf */
function sbStandInLeaf() { const c = document.createElement('div'); return { app: app(), containerEl: c, view: null, on: () => ({}), off() {}, offref() {}, trigger() {}, getViewState: () => ({}), updateHeader() {}, setPinned() {}, getRoot: () => app().workspace.rightSplit, getContainer: () => app().workspace.rightSplit }; }

/** the open sidebar (or a new one), switched to a tab */
async function openStorySidebar(tab) {
  const ws = app().workspace; let leaf = ws.getLeavesOfType(VIEW_SB)[0];
  if (tab) DS().ui.sideTab = tab;
  if (!leaf) { leaf = ws.getRightLeaf(false); await leaf.setViewState({ type: VIEW_SB, active: true }); }
  ws.revealLeaf(leaf); const v = leaf.view; if (v instanceof StorySidebarView && tab) v.show(tab);
  return v;
}
/** the Chapter guide / Story notes views living inside sidebars */
function sbKids(k) { return app().workspace.getLeavesOfType(VIEW_SB).map((l) => l.view instanceof StorySidebarView && l.view.kid(k)).filter(Boolean); }
/** a saved layout may still hold the old single panels: turn the first into the sidebar, close the rest */
async function sbAdoptOldPanels() {
  const ws = app().workspace; const old = [...ws.getLeavesOfType(VIEW_CG), ...ws.getLeavesOfType(VIEW_QN)]; if (!old.length) return;
  const have = ws.getLeavesOfType(VIEW_SB).length;
  for (const [i, l] of old.entries()) { if (i === 0 && !have) { DS().ui.sideTab = l.view.getViewType() === VIEW_QN ? 'notes' : 'guide'; await l.setViewState({ type: VIEW_SB }); } else l.detach(); }
}

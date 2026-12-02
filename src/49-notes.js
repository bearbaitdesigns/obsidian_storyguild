/* =====================================================================
   Story notes: a sidebar for quick notes and reminders about the story
   ---------------------------------------------------------------------
   Kept per book (the current Draftsmith book) in p.quick:
     { id, text, kind: 'note' | 'reminder', due: 'YYYY-MM-DD' | '', done,
       pinned, at: ISO time, ref: path of a note it's about (optional) }
   • Write in the box at the top: Enter adds, Shift+Enter is a new line.
   • A reminder can have a date; due and overdue ones are flagged, and a
     notice on start says how many are due.
   • A note can be tied to the chapter or character open when it was
     written; click the chip to jump back.
   ===================================================================== */
const VIEW_QN = 'storyguild-notes';
const qnToday = () => isoDay(new Date());
function qnList(p) { p.quick = Array.isArray(p.quick) ? p.quick : []; return p.quick; }
function qnDueState(x) { if (x.kind !== 'reminder' || x.done || !x.due) return ''; const t = qnToday(); return x.due < t ? 'overdue' : x.due === t ? 'today' : 'later'; }
function qnDueLabel(due) {
  if (!due) return ''; const t = parseDay(qnToday()); const d = parseDay(due); const n = Math.round((d - t) / 864e5);
  if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';
  if (n < 0) return `${-n} days ago`; if (n < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === t.getFullYear() ? undefined : 'numeric' });
}
function qnAgo(iso) {
  if (!iso) return ''; const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400); return d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
/** the note a new quick note is about: the chapter or Worldkeeper note open in the editor */
function qnCurrentRef() {
  const f = app().workspace.getActiveFile(); if (!(f instanceof TFile) || f.extension !== 'md') return null;
  return f;
}
/** reminders due today or earlier, in every book */
function qnDueCount() { let n = 0; for (const p of DS().projects) for (const x of qnList(p)) { const s = qnDueState(x); if (s === 'today' || s === 'overdue') n++; } return n; }

/** Story notes, drawn into a pane of the Story sidebar. A plain component, not an Obsidian view: it never touches a leaf. */
class StoryNotesView extends ob.Component {
  constructor(pane) { super(); this.contentEl = pane; this.containerEl = pane; this.filter = 'all'; this.q = ''; this.draft = { text: '', kind: 'note', due: '', link: true }; this.editing = null; }
  getViewType() { return VIEW_QN; }
  getDisplayText() { return 'Story notes'; }
  getIcon() { return 'sticky-note'; }
  async onOpen() { this.render(); this.registerEvent(app().workspace.on('active-leaf-change', () => { if (!this.contentEl.contains(document.activeElement)) this.renderRef(); })); }
  async onClose() { if (this._md) this._md.unload(); this.contentEl.empty(); }
  save() { SG.saveSoon(); }
  focusComposer() { const t = this.contentEl.querySelector('.qn-input'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }

  add() {
    const p = ensureProject(); const d = this.draft; const text = d.text.trim(); if (!text) return;
    const ref = d.link ? qnCurrentRef() : null;
    qnList(p).unshift({ id: uid(), text, kind: d.kind, due: d.kind === 'reminder' ? d.due || '' : '', done: false, pinned: false, at: new Date().toISOString(), ref: ref ? ref.path : '' });
    this.draft = { text: '', kind: d.kind, due: '', link: d.link }; this.save(); this.render(); this.focusComposer();
  }
  sorted(p) {
    const st = { overdue: 0, today: 1, later: 2, '': 3 };
    return qnList(p).slice().sort((a, b) => (b.pinned - a.pinned) || (a.done - b.done) || (st[qnDueState(a)] - st[qnDueState(b)]) || String(a.due || '9').localeCompare(String(b.due || '9')) || String(b.at).localeCompare(String(a.at)));
  }
  visible(p) {
    const q = this.q.trim().toLowerCase();
    return this.sorted(p).filter((x) => {
      if (q && !x.text.toLowerCase().includes(q)) return false;
      if (this.filter === 'notes') return x.kind === 'note';
      if (this.filter === 'reminders') return x.kind === 'reminder' && !x.done;
      if (this.filter === 'done') return x.done;
      return !x.done;
    });
  }
  renderRef() {
    const box = this.contentEl.querySelector('.qn-ref'); if (!box) return;
    const f = qnCurrentRef(); box.replaceChildren();
    if (!f) { box.toggleClass('is-hidden', true); return; }
    box.toggleClass('is-hidden', false); box.toggleClass('is-on', !!this.draft.link);
    box.append(el('span', {}, this.draft.link ? '📎 About ' : '📎 Not tied to '), el('b', {}, f.basename));
    box.title = this.draft.link ? 'This note will link to the note you have open. Click to leave it untied.' : 'Click to tie this note to the note you have open.';
  }
  render() {
    const root = this.contentEl; const keepScroll = root.scrollTop; root.empty(); root.addClass('qn-root');
    if (this._md) this._md.unload(); this._md = new ob.Component(); this._md.load();
    const p = ensureProject(); const items = qnList(p); const d = this.draft;
    const due = items.filter((x) => ['today', 'overdue'].includes(qnDueState(x))).length;
    const counts = { all: items.filter((x) => !x.done).length, notes: items.filter((x) => x.kind === 'note').length, reminders: items.filter((x) => x.kind === 'reminder' && !x.done).length, done: items.filter((x) => x.done).length };

    // header
    put(root, el('div', { class: 'qn-head' }, el('div', { class: 'qn-title' }, el('span', {}, '🗒️ Story notes'), el('small', {}, p.title || 'My Novel')), due ? el('span', { class: 'qn-due-badge', title: 'Reminders due today or overdue' }, `⏰ ${due}`) : null));

    // composer
    const ta = el('textarea', { class: 'qn-input', rows: 2, placeholder: d.kind === 'reminder' ? 'Remind me to…' : 'Jot down an idea, a fix, a question…' }); ta.value = d.text;
    ta.addEventListener('input', () => { d.text = ta.value; });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.add(); } });
    const kindBtn = (k, label) => el('button', { class: 'qn-kind' + (d.kind === k ? ' is-on' : ''), onclick: () => { d.kind = k; this.render(); this.focusComposer(); } }, label);
    const date = el('input', { type: 'date', class: 'qn-date', value: d.due || '', title: 'When to be reminded (optional)' }); date.addEventListener('change', () => { d.due = date.value; });
    const quick = (label, days) => el('button', { class: 'qn-quickdate', onclick: () => { const x = new Date(); x.setDate(x.getDate() + days); d.due = isoDay(x); date.value = d.due; } }, label);
    const ref = el('button', { class: 'qn-ref', onclick: () => { d.link = !d.link; this.renderRef(); } });
    put(root, el('div', { class: 'qn-compose' }, ta,
      d.kind === 'reminder' ? el('div', { class: 'qn-row' }, date, quick('Today', 0), quick('Tomorrow', 1), quick('Next week', 7)) : null,
      el('div', { class: 'qn-row' }, kindBtn('note', '📝 Note'), kindBtn('reminder', '⏰ Reminder'), el('span', { class: 'qn-grow' }), el('button', { class: 'mod-cta qn-add', onclick: () => this.add() }, 'Add')),
      ref));
    this.renderRef();

    // filters + search
    const fl = (k, l) => el('button', { class: 'qn-filter' + (this.filter === k ? ' is-on' : ''), onclick: () => { this.filter = k; this.render(); } }, l, counts[k] ? el('small', {}, String(counts[k])) : null);
    const search = el('input', { type: 'search', class: 'qn-search', placeholder: 'Search notes…', value: this.q }); search.addEventListener('input', () => { this.q = search.value; this.renderList(p); });
    put(root, el('div', { class: 'qn-filters' }, fl('all', 'Open'), fl('notes', 'Notes'), fl('reminders', 'Reminders'), fl('done', 'Done')), items.length > 6 ? search : null);
    put(root, el('div', { class: 'qn-list' }));
    this.renderList(p);
    root.scrollTop = keepScroll;
  }
  renderList(p) {
    const list = this.contentEl.querySelector('.qn-list'); if (!list) return; list.replaceChildren();
    const xs = this.visible(p);
    if (!xs.length) { list.append(el('div', { class: 'qn-empty' }, qnList(p).length ? (this.q ? 'Nothing matches.' : this.filter === 'done' ? 'Nothing done yet.' : 'All clear.') : 'Nothing here yet. Notes and reminders you add are kept with this book.')); return; }
    for (const x of xs) list.append(this.item(p, x));
  }
  item(p, x) {
    const ds = qnDueState(x);
    const card = el('div', { class: `qn-item is-${x.kind}` + (x.done ? ' is-done' : '') + (x.pinned ? ' is-pinned' : '') + (ds ? ` due-${ds}` : '') });
    const check = x.kind === 'reminder' ? el('input', { type: 'checkbox', class: 'qn-check', checked: !!x.done, title: x.done ? 'Mark as not done' : 'Mark as done' }) : el('span', { class: 'qn-dot' }, '📝');
    if (x.kind === 'reminder') check.addEventListener('change', () => { x.done = check.checked; x.doneAt = x.done ? new Date().toISOString() : undefined; this.save(); this.render(); });
    const body = el('div', { class: 'qn-text' });
    if (this.editing === x.id) {
      const ta = el('textarea', { class: 'qn-edit', rows: 3 }); ta.value = x.text;
      const done = () => { const v = ta.value.trim(); if (v) x.text = v; this.editing = null; this.save(); this.render(); };
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); done(); } if (e.key === 'Escape') { this.editing = null; this.render(); } });
      ta.addEventListener('blur', done); body.append(ta); setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 0);
    } else {
      ob.MarkdownRenderer.render(app(), x.text, body, x.ref || '', this._md).catch(() => body.setText(x.text));
      body.addEventListener('dblclick', () => { this.editing = x.id; this.render(); });
      body.addEventListener('click', (e) => { const a = e.target.closest('a.internal-link'); if (a) { e.preventDefault(); app().workspace.openLinkText(a.getAttr('data-href') || a.getText(), x.ref || '', e.ctrlKey || e.metaKey); } });
    }
    const meta = el('div', { class: 'qn-meta' });
    if (x.kind === 'reminder' && x.due) meta.append(el('span', { class: `qn-chip qn-duechip ${ds ? 'due-' + ds : ''}`, title: x.due }, `⏰ ${qnDueLabel(x.due)}`));
    if (x.ref) { const f = app().vault.getAbstractFileByPath(x.ref); meta.append(el('span', { class: 'qn-chip qn-refchip' + (f ? '' : ' is-gone'), title: f ? `Open ${f.basename}` : 'That note no longer exists', onclick: (e) => { if (f) app().workspace.getLeaf(e.ctrlKey || e.metaKey ? 'tab' : false).openFile(f); } }, `📎 ${f ? f.basename : x.ref.split('/').pop().replace(/\.md$/, '')}`)); }
    meta.append(el('span', { class: 'qn-when', title: new Date(x.at).toLocaleString() }, qnAgo(x.at)));
    const act = (icon, title, fn) => { const b = el("button", { class: "clickable-icon qn-act", "aria-label": title, title }); ob.setIcon(b, icon); b.addEventListener('click', (e) => { e.stopPropagation(); fn(e); }); return b; };
    const actions = el('div', { class: 'qn-actions' },
      act(x.pinned ? 'pin-off' : 'pin', x.pinned ? 'Unpin' : 'Pin to the top', () => { x.pinned = !x.pinned; this.save(); this.render(); }),
      act('pencil', 'Edit', () => { this.editing = x.id; this.render(); }),
      act('more-horizontal', 'More', (e) => {
        const m = new Menu();
        m.addItem((it) => it.setTitle(x.kind === 'note' ? 'Turn into a reminder' : 'Turn into a note').setIcon(x.kind === 'note' ? 'alarm-clock' : 'sticky-note').onClick(() => { x.kind = x.kind === 'note' ? 'reminder' : 'note'; if (x.kind === 'note') { x.done = false; x.due = ''; } this.save(); this.render(); }));
        if (x.kind === 'reminder') for (const [l, n] of [['Remind today', 0], ['Remind tomorrow', 1], ['Remind next week', 7]]) m.addItem((it) => it.setTitle(l).setIcon('calendar').onClick(() => { const d = new Date(); d.setDate(d.getDate() + n); x.due = isoDay(d); x.done = false; this.save(); this.render(); }));
        if (x.kind === 'reminder' && x.due) m.addItem((it) => it.setTitle('Clear the date').setIcon('calendar-x').onClick(() => { x.due = ''; this.save(); this.render(); }));
        const f = qnCurrentRef(); if (f && f.path !== x.ref) m.addItem((it) => it.setTitle(`Tie to ${f.basename}`).setIcon('paperclip').onClick(() => { x.ref = f.path; this.save(); this.render(); }));
        if (x.ref) m.addItem((it) => it.setTitle('Untie from its note').setIcon('unlink').onClick(() => { x.ref = ''; this.save(); this.render(); }));
        m.addItem((it) => it.setTitle('Copy text').setIcon('copy').onClick(() => navigator.clipboard && navigator.clipboard.writeText(x.text)));
        m.addSeparator();
        m.addItem((it) => it.setTitle('Delete').setIcon('trash').onClick(() => { const list = qnList(p); const i = list.indexOf(x); if (i < 0) return; list.splice(i, 1); this.save(); this.render();
          const n = new Notice('', 6000); n.noticeEl.append('Note deleted. ', el('a', { href: '#', onclick: (ev) => { ev.preventDefault(); list.splice(Math.min(i, list.length), 0, x); this.save(); this.render(); n.hide(); } }, 'Undo')); }));
        m.showAtMouseEvent(e);
      }));
    put(card, check, el('div', { class: 'qn-main' }, body, meta), actions);
    return card;
  }
}
async function openStoryNotes(focus = false) {
  const sb = await openStorySidebar('notes'); const v = sb && sb.kid ? sb.kid('notes') : null;
  if (v && focus) setTimeout(() => v.focusComposer(), 50);
  return v;
}
function refreshStoryNotes() {
  const vs = [...app().workspace.getLeavesOfType(VIEW_QN).map((l) => l.view), ...sbKids('notes')];
  for (const v of vs) if (v instanceof StoryNotesView && !v.contentEl.contains(document.activeElement)) v.render();
  for (const l of app().workspace.getLeavesOfType(VIEW_SB)) if (l.view instanceof StorySidebarView && l.view.bar) l.view.drawBar();
}
/** a quick note from the editor's selection (or a blank one), tied to the open note */
async function quickNoteFromSelection(editor, kind = 'note') {
  const sel = editor && editor.getSelection ? editor.getSelection().trim() : '';
  const v = await openStoryNotes(true); if (!(v instanceof StoryNotesView)) return;
  v.draft.kind = kind; v.draft.link = true; if (sel) v.draft.text = sel; v.render(); setTimeout(() => v.focusComposer(), 50);
}

/* ---------- to-dos per book: each book keeps its own list; the World list is shared ---------- */
const bookTodoFile = (p) => (p && p.folder ? normalizePath(`${p.folder}/To-do.md`) : null);
/** the current book's to-do list file, and its title */
function currentBookTodo() { const p = activeProject(); const path = bookTodoFile(p); return path ? { path, title: p.title || 'This book' } : null; }
/** a book's to-do file (any book): kept out of "tasks from notes" */
function isBookTodoFile(path) { return DS().projects.some((p) => bookTodoFile(p) === path); }
/** a note inside another book's folder: its checkbox tasks belong to that book, not this one */
function inOtherBook(path) { const cur = activeProject(); return DS().projects.some((p) => p !== cur && p.folder && path.startsWith(normalizePath(p.folder) + '/')); }

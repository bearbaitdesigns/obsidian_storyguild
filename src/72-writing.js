/* =====================================================================
   Writing sidebar: Goals (live words, daily and book goals) and Sprint
   (a writing sprint timer that saves each sprint to the book)
   ---------------------------------------------------------------------
   • Counts as you type (from the editor, not the saved file), for the
     book of the chapter you're writing (or the active book).
   • Today = the book's words now minus its total at the end of the last
     day in its history (Draftsmith › Stats keeps that history).
   • Session = since Obsidian started; pace = words in the last 10 minutes.
   • Sprint: a timed (or open-ended) sprint; words written in it are counted
     live. Each finished sprint is saved in the book (p.sprints) and shown in
     Draftsmith › Stats. Keeps running when the panel is closed; the status
     bar shows the time and words.
   One plain panel with two tabs (no views inside views).
   ===================================================================== */
const VIEW_WR = 'storyguild-writing';
const SPRINT_DEF = { length: 25, sound: true };
function sprintSet() { SG.data.sprint = Object.assign({}, SPRINT_DEF, SG.data.sprint || {}); return SG.data.sprint; }

/* ---------- live counts ---------- */
const WR = { live: new Map(), settled: new Map(), session: new Map(), samples: new Map(), dayStart: {} };
function wrBook() { const f = app().workspace.getActiveFile(); return (f && DS().projects.find((p) => f.path.startsWith(chaptersFolder(p) + '/'))) || activeProject(); }
/** the book's words right now, using the editor's text for chapters being typed in */
function wrTotal(p) { return listChapters(p).filter((c) => !isIdea(c)).reduce((a, c) => a + (WR.live.has(c.file.path) ? WR.live.get(c.file.path) : c.words || 0), 0); }
/** the book's total when today began: the last saved day before today, else the first count seen today */
function wrDayStart(p, total) {
  const t = today(); const h = p.history || {}; const prev = Object.keys(h).filter((k) => k < t).sort().pop();
  if (prev != null) return +h[prev] || 0;
  const k = `${p.id}|${t}`; if (WR.dayStart[k] == null) WR.dayStart[k] = h[t] != null ? Math.min(+h[t], total) : total; return WR.dayStart[k];
}
function wrSample(p, total) {
  const now = Date.now(); const s = WR.samples.get(p.id) || []; if (!WR.session.has(p.id)) WR.session.set(p.id, total);
  if (!s.length || s[s.length - 1].total !== total || now - s[s.length - 1].t > 30000) s.push({ t: now, total });
  while (s.length && now - s[0].t > 15 * 60000) s.shift(); WR.samples.set(p.id, s); return s;
}
/** words in the last 10 minutes, as words per hour (null until there's something to measure) */
function wrPace(p) {
  const s = WR.samples.get(p.id) || []; const now = Date.now(); const from = s.find((x) => now - x.t <= 10 * 60000); if (!from || s.length < 2) return null;
  const mins = Math.max(1, (now - from.t) / 60000); const d = s[s.length - 1].total - from.total; return d > 0 ? Math.round((d / mins) * 60) : 0;
}
function wrNumbers(p) {
  const total = wrTotal(p); wrSample(p, total);
  const todayWords = total - wrDayStart(p, total); const session = total - (WR.session.get(p.id) ?? total);
  const daily = Number.isFinite(+p.dailyGoal) ? +p.dailyGoal : 500; const goal = Number(p.targetWords) || 0;
  let need = null, daysLeft = null;
  if (p.deadline && goal) { const dl = parseDay(p.deadline); const t0 = new Date(); t0.setHours(12, 0, 0, 0); daysLeft = Math.max(0, Math.round((dl - t0) / 864e5)) + 1; const remainAtStart = Math.max(0, goal - (total - todayWords)); need = remainAtStart ? Math.ceil(remainAtStart / Math.max(1, daysLeft)) : 0; }
  return { total, today: todayWords, session, daily, goal, need, daysLeft, pace: wrPace(p), sprint: SPR.on && SPR.book === p.id ? total - SPR.startTotal : null };
}

/** a small line: the chapter you're in and its word count (from the editor, settled after a short pause) */
function wrChapterLine(p) {
  const f = app().workspace.getActiveFile(); if (!p || !f || !isChapterFile(f) || !f.path.startsWith(chaptersFolder(p) + '/')) return null;
  const c = listChapters(p).find((x) => x.file.path === f.path); if (!c) return null;
  const words = WR.settled.has(f.path) ? WR.settled.get(f.path) : c.words || 0;
  return el('small', { class: 'wr-chline', title: 'Word count of the chapter you’re in, updated when you pause' }, `${c.label || c.title} · ${fmtN(words)} words`);
}

/* ---------- writing sprints ---------- */
const SPR = { on: false, running: false, book: null, startTotal: 0, startedAt: 0, resumedAt: 0, before: 0, planned: 0 };
const SPRINT_LENGTHS = [10, 15, 20, 25, 30, 45, 60];
function sprElapsed() { return SPR.before + (SPR.running ? Date.now() - SPR.resumedAt : 0); }
function sprLeft() { return SPR.planned ? Math.max(0, SPR.planned * 60000 - sprElapsed()) : null; }
function sprStart(mins) {
  const p = wrBook(); if (!p) { notice('Make a book in Draftsmith first.'); return; }
  const len = mins === undefined ? +sprintSet().length : mins;
  Object.assign(SPR, { on: true, running: true, book: p.id, startTotal: wrTotal(p), startedAt: Date.now(), resumedAt: Date.now(), before: 0, planned: len > 0 ? len : 0 });
  wrRefresh();
}
function sprPause() { if (!SPR.running) return; SPR.before = sprElapsed(); SPR.running = false; wrRefresh(); }
function sprResume() { if (!SPR.on || SPR.running) return; SPR.resumedAt = Date.now(); SPR.running = true; wrRefresh(); }
function sprCancel() { SPR.on = false; SPR.running = false; wrRefresh(); }
/** end the sprint and save it in the book (sprints under a minute with no words are dropped) */
function sprFinish(timeUp) {
  if (!SPR.on) return null; const ms = sprElapsed(); const p = DS().projects.find((x) => x.id === SPR.book);
  const words = p ? wrTotal(p) - SPR.startTotal : 0; SPR.on = false; SPR.running = false;
  let rec = null;
  if (p && (ms >= 60000 || words > 0)) {
    rec = { at: new Date(SPR.startedAt).toISOString(), mins: Math.round((ms / 60000) * 10) / 10, planned: SPR.planned || null, words };
    p.sprints = Array.isArray(p.sprints) ? p.sprints : []; p.sprints.push(rec); if (p.sprints.length > 1000) p.sprints.splice(0, p.sprints.length - 1000); SG.saveSoon();
    const rate = rec.mins >= 1 ? ` · ${fmtN(Math.round((words / rec.mins) * 60))} words/hour` : '';
    notice(`⏱ ${timeUp ? 'Sprint done' : 'Sprint saved'}: ${fmtDur(rec.mins)}, ${words >= 0 ? '+' : ''}${fmtN(words)} words${rate}.`, 8000);
    if (timeUp && sprintSet().sound) sprChime();
  }
  wrRefresh(); SG.refreshDraftsmithSoon(); return rec;
}
function sprChime() {
  try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const ctx = new C(); [0, 0.22, 0.44].forEach((t, i) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.frequency.value = [660, 880, 990][i]; g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.35); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.4); }); setTimeout(() => ctx.close(), 1500); } catch (e) { /* no sound */ }
}
const mmss = (ms) => { const s = Math.round(ms / 1000); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; };
const fmtDur = (mins) => { const m = Math.round(mins); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };

/* ---------- the panel ---------- */
function wrArc(size, r, stroke, frac, cls) {
  const c = 2 * Math.PI * r; const f = Math.max(0, Math.min(1, frac || 0));
  return [sv('circle', { cx: size / 2, cy: size / 2, r, class: 'wr-ring-bg ' + cls, 'stroke-width': stroke }),
    sv('circle', { cx: size / 2, cy: size / 2, r, class: 'wr-ring-fg ' + cls, 'stroke-width': stroke, 'stroke-dasharray': `${c * f} ${c}`, transform: `rotate(-90 ${size / 2} ${size / 2})` })];
}
const WR_TABS = [['goals', 'Goals', 'Live words, daily goal and book goal'], ['sprint', 'Sprint', 'Writing sprint timer']];

class WritingView extends ItemView {
  getViewType() { return VIEW_WR; }
  getDisplayText() { return 'Writing'; }
  getIcon() { return 'pen-line'; }
  get tab() { const t = DS().ui.writingTab; return t === 'sprint' ? 'sprint' : 'goals'; }
  async onOpen() {
    this.contentEl.addClass('wr-root');
    this.registerEvent(app().workspace.on('file-open', () => this.renderSoon()));
    this.registerEvent(app().workspace.on('editor-change', () => this.renderSoon(400)));
    this.registerInterval(window.setInterval(() => this.tick(), 1000));
    this.render();
  }
  async onClose() { this.contentEl.empty(); }
  renderSoon(ms = 150) { clearTimeout(this._t); this._t = setTimeout(() => this.render(), ms); }
  tick() {
    this._n = (this._n || 0) + 1;
    if (this.tab === 'sprint' && SPR.on) { this.render(); return; }
    if (this._n % 15 === 0) this.render();
  }
  render() {
    const root = this.contentEl; const keep = root.scrollTop; root.empty();
    const p = wrBook();
    put(root, el('div', { class: 'wr-tabs' }, ...WR_TABS.map(([k, l, tip]) => el('button', { class: 'wr-tab' + (this.tab === k ? ' is-on' : ''), title: tip, onclick: () => { DS().ui.writingTab = k; SG.saveSoon(); this.render(); } },
      l, k === 'sprint' && SPR.on ? el('span', { class: 'wr-tab-dot' + (SPR.running ? '' : ' is-paused') }) : null))));
    put(root, el('div', { class: 'wr-head' }, el('small', {}, p ? p.title || 'My Novel' : 'No book yet'), wrChapterLine(p)));
    if (!p) { put(root, el('div', { class: 'qn-empty' }, 'Make a book in Draftsmith to track your writing.')); return; }
    const n = wrNumbers(p);
    if (this.tab === 'sprint') this.renderSprint(root, p, n); else this.renderGoals(root, p, n);
    root.scrollTop = keep;
  }
  /** Goals: outer ring the book, inner ring today */
  renderGoals(root, p, n) {
    const S = 220; const bookF = n.goal ? n.total / n.goal : 0; const dayF = n.daily ? Math.max(0, n.today) / n.daily : 0;
    const svg = sv('svg', { viewBox: `0 0 ${S} ${S}`, width: S, height: S, class: 'wr-rings', role: 'img', 'aria-label': `${n.today} words today; ${n.total} of ${n.goal} book words` });
    svg.append(...wrArc(S, 100, 12, bookF, 'is-book'), ...wrArc(S, 82, 12, dayF, 'is-day'));
    const goalIn = el('input', { type: 'number', min: '0', step: '50', class: 'wr-inline is-day', value: String(n.daily), title: 'Daily word goal (also in Draftsmith › Stats)' });
    goalIn.addEventListener('change', () => { p.dailyGoal = Math.max(0, Number(goalIn.value) || 0); SG.saveSoon(); this.render(); });
    put(root, el('section', { class: 'wr-goals' },
      el('div', { class: 'wr-ringbox' }, svg, el('div', { class: 'wr-ring-in' }, el('div', { class: 'wr-big' }, fmtN(Math.max(0, n.today))), el('div', { class: 'wr-sub' }, 'words today'))),
      el('div', { class: 'wr-legend' },
        el('div', {}, goalIn, el('span', { class: 'is-day' }, 'daily word goal')),
        el('div', {}, el('b', {}, n.goal ? `${fmtN(n.total)} of ${fmtN(n.goal)}` : fmtN(n.total)), el('span', { class: 'is-book' }, n.goal ? ' word goal' : ' words · set a target in Book details')))));
    const bits = [];
    bits.push(['To go today', dayF >= 1 ? '🎉 goal reached' : fmtN(Math.max(0, n.daily - n.today))]);
    bits.push(['This session', (n.session > 0 ? '+' : '') + fmtN(n.session)]);
    bits.push(['Pace', n.pace == null ? '—' : `${fmtN(n.pace)} / hour`]);
    if (n.goal) bits.push(['Book', `${pctOf(n.total, n.goal)}% · ${fmtN(Math.max(0, n.goal - n.total))} to go`]);
    if (n.daysLeft != null) bits.push(['Deadline', `${shortDate(parseDay(p.deadline))} · ${n.daysLeft} day${n.daysLeft === 1 ? '' : 's'} left`]);
    put(root, el('section', { class: 'wr-card' }, ...bits.map(([k, v]) => el('div', { class: 'wr-kv' }, el('span', {}, k), el('b', {}, v))),
      n.need != null && n.need > 0 ? el('div', { class: 'wr-need' + (n.today >= n.need ? ' is-ok' : '') }, n.today >= n.need ? `✓ On pace for your deadline (${fmtN(n.need)} a day)` : `${fmtN(n.need - Math.max(0, n.today))} more today keeps you on pace for your deadline (${fmtN(n.need)} a day)`) : null));
  }
  /** Sprint: pick a length, start, watch the words; finished sprints are saved */
  renderSprint(root, p, n) {
    const st = sprintSet(); const S = 180;
    if (!SPR.on) {
      const lens = el('div', { class: 'wr-lens' }, ...SPRINT_LENGTHS.map((m) => el('button', { class: 'wr-len' + (+st.length === m ? ' is-on' : ''), onclick: () => { st.length = m; SG.saveSoon(); this.render(); } }, `${m}`)),
        el('button', { class: 'wr-len' + (+st.length === 0 ? ' is-on' : ''), title: 'Count up until you stop', onclick: () => { st.length = 0; SG.saveSoon(); this.render(); } }, 'No limit'));
      const custom = el('input', { type: 'number', min: '1', max: '600', class: 'wr-inline', placeholder: 'min', value: SPRINT_LENGTHS.includes(+st.length) || +st.length === 0 ? '' : String(st.length), title: 'Your own length, in minutes' });
      custom.addEventListener('change', () => { const v = Math.round(+custom.value); if (v >= 1) { st.length = v; SG.saveSoon(); this.render(); } });
      const snd = el('input', { type: 'checkbox' }); snd.checked = !!st.sound; snd.addEventListener('change', () => { st.sound = snd.checked; SG.saveSoon(); });
      put(root, el('section', { class: 'wr-card wr-sprint' },
        el('div', { class: 'wr-row' }, el('b', {}, '⏱ Writing sprint')),
        el('div', { class: 'wr-dim' }, 'How long? (minutes)'), lens, el('div', { class: 'wr-row' }, el('span', { class: 'wr-dim' }, 'Or your own:'), custom),
        el('div', { class: 'wr-clock-idle' }, el('div', { class: 'wr-time' }, +st.length ? mmss(+st.length * 60000) : '0:00'), el('small', {}, +st.length ? 'ready' : 'counts up until you stop')),
        el('div', { class: 'wr-btns' }, el('button', { class: 'mod-cta wr-go', onclick: () => sprStart() }, '▶ Start sprint')),
        el('label', { class: 'wr-check' }, snd, ' Chime when the time is up')));
    } else {
      const el0 = sprElapsed(); const left = sprLeft(); const frac = SPR.planned ? el0 / (SPR.planned * 60000) : (el0 % 3600000) / 3600000;
      const svg = sv('svg', { viewBox: `0 0 ${S} ${S}`, width: S, height: S, class: 'wr-rings' }); svg.append(...wrArc(S, 82, 10, frac, 'is-sprint' + (SPR.running ? '' : ' is-paused')));
      const w = n.sprint != null ? n.sprint : 0; const rate = el0 >= 60000 ? Math.round((w / (el0 / 60000)) * 60) : null;
      put(root, el('section', { class: 'wr-card wr-sprint' },
        el('div', { class: 'wr-row' }, el('b', {}, '⏱ Writing sprint'), el('span', { class: 'wr-sp' }), el('span', { class: 'wr-dim' }, SPR.planned ? `${SPR.planned} min` : 'no limit')),
        el('div', { class: 'wr-ringbox is-sm' }, svg, el('div', { class: 'wr-ring-in' }, el('div', { class: 'wr-time' }, mmss(left != null ? left : el0)), el('div', { class: 'wr-sub' }, SPR.running ? (left != null ? 'left' : 'so far') : 'paused'))),
        el('div', { class: 'wr-sprint-n' }, el('div', {}, el('b', {}, `${w >= 0 ? '+' : ''}${fmtN(w)}`), el('small', {}, 'words')), el('div', {}, el('b', {}, mmss(el0)), el('small', {}, 'written for')), el('div', {}, el('b', {}, rate == null ? '—' : fmtN(rate)), el('small', {}, 'words/hour'))),
        el('div', { class: 'wr-btns' }, SPR.running ? el('button', { onclick: () => sprPause() }, '⏸ Pause') : el('button', { class: 'mod-cta', onclick: () => sprResume() }, '▶ Resume'),
          el('button', { class: SPR.running ? 'mod-cta' : '', onclick: () => sprFinish(false), title: 'End the sprint now and save it' }, '⏹ Finish'),
          el('button', { onclick: () => sprCancel(), title: 'Stop without saving' }, '✕ Cancel'))));
    }
    // today's and recent sprints
    const list = (p.sprints || []).slice().reverse(); const t = today(); const todays = list.filter((x) => isoDay(new Date(x.at)) === t);
    const row = (x) => el('div', { class: 'wr-srow' }, el('span', {}, new Date(x.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })), el('span', { class: 'wr-dim' }, fmtDur(x.mins)), el('span', { class: 'wr-sp' }), el('b', {}, `${x.words >= 0 ? '+' : ''}${fmtN(x.words)}`));
    put(root, el('section', { class: 'wr-card' }, el('div', { class: 'wr-row' }, el('b', {}, 'Today'), el('span', { class: 'wr-sp' }), todays.length ? el('span', { class: 'wr-dim' }, `${todays.length} sprint${todays.length === 1 ? '' : 's'} · ${fmtDur(todays.reduce((a, x) => a + x.mins, 0))} · +${fmtN(todays.reduce((a, x) => a + Math.max(0, x.words), 0))}`) : null),
      todays.length ? el('div', { class: 'wr-slist' }, ...todays.slice(0, 8).map(row)) : el('div', { class: 'wr-dim' }, 'No sprints yet today.'),
      el('a', { class: 'wr-link', href: '#', onclick: (e) => { e.preventDefault(); DS().activeId = p.id; DS().ui.tab = 'stats'; SG.saveSoon(); SG.openDraftsmith(); } }, 'All sprint stats in Draftsmith › Stats →')));
  }
}
function wrRefresh() { for (const l of app().workspace.getLeavesOfType(VIEW_WR)) if (l.view instanceof WritingView) l.view.render(); wrStatus(); }
async function openWriting(tab) {
  const ws = app().workspace; let leaf = ws.getLeavesOfType(VIEW_WR)[0]; if (tab) DS().ui.writingTab = tab;
  if (!leaf) { leaf = ws.getRightLeaf(false); await leaf.setViewState({ type: VIEW_WR, active: true }); }
  ws.revealLeaf(leaf); if (leaf.view instanceof WritingView) leaf.view.render(); return leaf.view;
}
/** the status bar while a sprint runs: ⏱ 12:34 · +210 (click opens the Sprint tab) */
let _wrStatusEl = null;
function wrStatus() {
  if (!_wrStatusEl) return; _wrStatusEl.toggleClass('is-hidden', !SPR.on); if (!SPR.on) return;
  const p = DS().projects.find((x) => x.id === SPR.book); const w = p ? wrTotal(p) - SPR.startTotal : 0; const left = sprLeft();
  _wrStatusEl.setText(`⏱ ${mmss(left != null ? left : sprElapsed())}${SPR.running ? '' : ' ⏸'} · ${w >= 0 ? '+' : ''}${fmtN(w)}`);
}

/** wiring: live counts from the editor, the sprint clock, the status bar */
function wrInstall(plugin) {
  const t = new Map();
  plugin.registerEvent(app().workspace.on('editor-change', (editor, info) => {
    const f = info && info.file; if (!f || !isChapterFile(f)) return;
    clearTimeout(t.get(f.path)); t.set(f.path, setTimeout(() => { try { WR.live.set(f.path, countWords(editor.getValue())); } catch (e) { console.error(e); } }, 250));
    clearTimeout(t.get('settle:' + f.path)); t.set('settle:' + f.path, setTimeout(() => { try { WR.settled.set(f.path, countWords(editor.getValue())); for (const l of app().workspace.getLeavesOfType(VIEW_WR)) { const el0 = l.view && l.view.contentEl.querySelector('.wr-chline'); if (el0) { const p = wrBook(); const nl = wrChapterLine(p); if (nl) el0.replaceWith(nl); } } } catch (e) { console.error(e); } }, 1200));
  }));
  // once the file is saved and recounted, the saved count takes over again
  plugin.registerEvent(app().vault.on('modify', (f) => { if (WR.live.has(f.path)) setTimeout(() => { if (SG.wordCache.get(f.path) === WR.live.get(f.path)) WR.live.delete(f.path); }, 2500); }));
  _wrStatusEl = plugin.addStatusBarItem(); _wrStatusEl.addClass('wr-status', 'mod-clickable', 'is-hidden'); _wrStatusEl.addEventListener('click', () => openWriting('sprint'));
  plugin.registerInterval(window.setInterval(() => { if (SPR.on && SPR.running && SPR.planned && sprElapsed() >= SPR.planned * 60000) sprFinish(true); else wrStatus(); }, 1000));
}

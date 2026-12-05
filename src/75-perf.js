/* =====================================================================
   Speed recorder: what actually takes the time in your Obsidian
   ---------------------------------------------------------------------
   "Record Storyguild speed (30 seconds)": while you work (move a few cards,
   type, switch chapters), it notes every pause the app had (long tasks over
   50 ms), the time spent in each Storyguild step, and how many note changes
   and file writes happened. The report opens in a window with a Copy button.
   Costs nothing when not recording.
   ===================================================================== */
const PERF = { on: false, steps: new Map(), long: [], meta: 0, modify: 0, start: 0, obs: null };
function perfAdd(name, ms) { if (!PERF.on) return; const s = PERF.steps.get(name) || { n: 0, ms: 0, max: 0 }; s.n++; s.ms += ms; s.max = Math.max(s.max, ms); PERF.steps.set(name, s); }
/** time a function while recording (sync part; for async functions, until it settles) */
function perfWrap(obj, key, name) {
  const f = obj[key]; if (typeof f !== 'function' || f.__perf) return;
  const w = function (...a) {
    if (!PERF.on) return f.apply(this, a);
    const t = performance.now(); let r;
    try { r = f.apply(this, a); } catch (e) { perfAdd(name, performance.now() - t); throw e; }
    if (r && typeof r.then === 'function') return r.finally(() => perfAdd(name + ' (until done)', performance.now() - t));
    perfAdd(name, performance.now() - t); return r;
  };
  w.__perf = true; obj[key] = w;
}
function perfInstall(plugin) {
  plugin.registerEvent(app().metadataCache.on('changed', () => { if (PERF.on) PERF.meta++; }));
  plugin.registerEvent(app().vault.on('modify', () => { if (PERF.on) PERF.modify++; }));
}
/** wrap what can be wrapped now (sections load later, so this runs when recording starts) */
function perfHook() {
  const W = (o, k, n) => { try { if (o) perfWrap(o, k, n); } catch (e) { /* skip */ } };
  W(SG, 'refreshDraftsmith', 'Draftsmith redraw'); W(SG, 'saveNow', 'Save settings');
  if (HOST.plot) { W(HOST.plot, 'refreshViews', 'Plot Weaver board redraw'); W(HOST.plot, '_sgCommit', 'Plot Weaver commit'); W(HOST.plot, 'saveData', 'Plot Weaver save'); }
  if (HOST.world) W(HOST.world, 'refreshSoon', 'Worldkeeper refresh request');
  for (const l of app().workspace.getLeavesOfType('plot-weaver-board')) if (l.view) { W(l.view, 'render', 'Plot Weaver board render'); W(l.view, 'drawArrows', 'Plot Weaver arrows'); W(l.view, 'findBeforeFast', 'Plot Weaver drag: find place'); W(l.view, 'placeIndicator', 'Plot Weaver drag: move marker'); W(l.view, 'findBefore', 'Plot Weaver drop: find place'); }
  for (const l of app().workspace.getLeavesOfType(VIEW_DS)) if (l.view) W(l.view, 'render', 'Draftsmith view render');
  for (const l of app().workspace.getLeavesOfType(VIEW_SB)) if (l.view) { W(l.view, 'show', 'Story sidebar'); for (const k of Object.values(l.view.kids || {})) W(k, 'render', 'Story sidebar tab render'); }
  for (const l of app().workspace.getLeavesOfType(VIEW_WR)) if (l.view) W(l.view, 'render', 'Writing panel render');
  // Worldkeeper views
  for (const l of perfLeaves()) { const v = l.view; if (v && /^worldkeeper/.test(v.getViewType?.() || '') && typeof v.render === 'function') W(v, 'render', `Worldkeeper ${v.getViewType()} render`); }
}
function perfLeaves() { const out = []; try { app().workspace.iterateAllLeaves((l) => out.push(l)); } catch (e) { /* older API */ } return out; }
async function perfRecord(seconds = 30) {
  if (PERF.on) { notice('Already recording.'); return; }
  perfHook(); Object.assign(PERF, { on: true, steps: new Map(), long: [], meta: 0, modify: 0, start: performance.now() });
  try { PERF.obs = new PerformanceObserver((list) => { for (const e of list.getEntries()) PERF.long.push({ at: e.startTime - PERF.start, ms: e.duration }); }); PERF.obs.observe({ type: 'longtask', buffered: false }); } catch (e) { PERF.obs = null; }
  notice(`⏱ Recording for ${seconds} seconds: move a few cards (or do whatever feels slow) now.`, 6000);
  await new Promise((r) => setTimeout(r, seconds * 1000));
  PERF.on = false; if (PERF.obs) PERF.obs.disconnect();
  const text = perfReport(seconds); new PerfReportModal(text).open(); return text;
}
function perfReport(seconds) {
  const L = PERF.long; const tot = L.reduce((a, x) => a + x.ms, 0); const worst = L.slice().sort((a, b) => b.ms - a.ms).slice(0, 8);
  const steps = [...PERF.steps].sort((a, b) => b[1].ms - a[1].ms);
  const ver = (k) => (HOST[k] && HOST[k].manifest ? HOST[k].manifest.version : 'off');
  const notes = app().vault.getMarkdownFiles().length; const p = activeProject(); const n = p && linkedNovel(p);
  return [
    `Storyguild ${SG.manifest.version} speed report (${seconds} s) · Obsidian ${ob.apiVersion || '?'} · ${ob.Platform && ob.Platform.isMobile ? 'mobile' : 'desktop'}`,
    `Vault: ${notes} notes · book: ${p ? listChapters(p).length : 0} chapters · board: ${n ? (n.beats || []).length : 0} cards, ${n ? (n.chapters || []).length : 0} columns · sections: Worldkeeper ${ver('world')}, Plot Weaver ${ver('plot')}, TrackBear ${HOST.trackbear ? 'on' : 'off'}`,
    `Open: ${[...new Set(perfLeaves().map((l) => l.view && l.view.getViewType && l.view.getViewType()).filter(Boolean))].join(', ')}`,
    `Other plugins on: ${[...((app().plugins && app().plugins.enabledPlugins) || [])].filter((x) => x !== SG.manifest.id).join(', ') || 'none'}`,
    '',
    `Pauses (the app froze): ${L.length}, ${Math.round(tot)} ms in all${PERF.obs ? '' : ' (not measurable here)'}`,
    ...worst.map((x) => `  ${(x.at / 1000).toFixed(1)} s in: ${Math.round(x.ms)} ms`),
    '',
    `Note changes seen: ${PERF.meta} · file saves: ${PERF.modify}`,
    '',
    'Time per step (count · total · longest):',
    ...(steps.length ? steps.map(([k, s]) => `  ${k}: ${s.n} · ${Math.round(s.ms)} ms · ${Math.round(s.max)} ms`) : ['  (no Storyguild steps ran)']),
  ].join('\n');
}
class PerfReportModal extends Modal {
  constructor(text) { super(SG.app); this.text = text; }
  onOpen() {
    const c = this.contentEl; c.addClass('ds-modal');
    put(c, el('h3', {}, '⏱ Storyguild speed report'), el('p', { class: 'ds-hint' }, 'Copy this and paste it into the chat: it shows where the time went.'),
      el('pre', { class: 'sg-perf' }, this.text),
      el('div', { class: 'ds-modal-actions' }, el('button', { onclick: () => this.close() }, 'Close'), el('button', { class: 'mod-cta', onclick: async () => { try { await navigator.clipboard.writeText(this.text); notice('Copied.'); } catch (e) { notice('Couldn’t copy: select the text instead.'); } } }, 'Copy')));
  }
  onClose() { this.contentEl.empty(); }
}

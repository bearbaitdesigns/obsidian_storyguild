/* =====================================================================
   POV tags, shared by Worldkeeper, Draftsmith and Plot Weaver
   ---------------------------------------------------------------------
   A POV tag is one of a character's ALIASES (the "aliases" property, the
   a.k.a. row on the sheet). The note's own name is never a POV tag: it only
   tells us which character a tag belongs to. The writer picks which alias
   is the POV tag on the character sheet; the note keeps the choice as
       pov: [Arto]
   Those tags travel:
     • Draftsmith: a chapter's POV menu lists only POV tags; choosing one
       writes the chapter's POV property and tags its Plot Weaver cards.
       Chapters take their cards' POV tag when they have none.
     • Plan (Multi-POV): one thread per POV tag.
     • Plot Weaver: POV tags are the book's POV list.
   A full name found anywhere (a chapter, a Plot Weaver POV, a Plan thread)
   is turned into that character's POV tag when there is exactly one, and
   cleaned up on start.
   ===================================================================== */
const POV_KEY = 'pov';
const POV_COLORS = ['#3fb6b2', '#d97a3f', '#9b6ad6', '#c05c8a', '#5cb85c', '#4f8fd6', '#e0a030', '#d9534f'];
/** "[[Mara|M.]], Teodor" → ['Mara', 'Teodor'] */
const povNamesOf = (x) => (Array.isArray(x) ? x : String(x ?? '').split(/\s*[,;&]\s*|\s+and\s+/)).map((y) => String(y).replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '').trim()).filter(Boolean);
const lc = (x) => String(x ?? '').trim().toLowerCase();
const isTrue = (v) => v === true || /^(true|yes|1)$/i.test(String(v ?? ''));
function wkS() { try { return HOST.world ? WorldkeeperModule.storyguild.S : null; } catch (e) { return null; } }
function allCharacters() { const S = wkS(); try { return S ? S.notesOf('character') : []; } catch (e) { return []; } }
/** a character's aliases, once each (the "aliases" property; old "alias" too until it is merged) */
function aliasesOf(f) { const fm = fmOf(f); const out = []; for (const a of povNamesOf([].concat(fm.aliases ?? [], fm.alias ?? []))) if (!out.some((x) => lc(x) === lc(a))) out.push(String(a)); return out; }
/** full name, then aliases (to find a character, not as tags) */
function charNames(f) { return [f.basename, ...aliasesOf(f).filter((a) => lc(a) !== lc(f.basename))]; }
const canonAlias = (f, name) => aliasesOf(f).find((a) => lc(a) === lc(name)) || null;
const canonName = canonAlias;
/** the POV tags a character has: aliases only */
function povNamesOfChar(f) {
  const v = fmOf(f)[POV_KEY]; if (v == null || v === false || v === '') return [];
  const al = aliasesOf(f);
  if (isTrue(v)) return al.length === 1 ? [al[0]] : [];
  const out = []; for (const x of povNamesOf(v)) { const a = al.find((y) => lc(y) === lc(x)); if (a && !out.includes(a)) out.push(a); }
  // an old full-name tag stands for the only alias, if there is just one
  if (!out.length && al.length === 1 && povNamesOf(v).some((x) => lc(x) === lc(f.basename))) out.push(al[0]);
  return out;
}
const isPovCharacter = (f) => povNamesOfChar(f).length > 0;
const isPovName = (f, name) => povNamesOfChar(f).some((x) => lc(x) === lc(name));
function povCharacters() { return allCharacters().filter(isPovCharacter); }
/** every POV tag with its character */
function povEntries() { return allCharacters().flatMap((f) => povNamesOfChar(f).map((name) => ({ name, file: f }))); }
function povCharacterNames() { return povEntries().map((x) => x.name); }
/** every alias in the vault (the names that can be POV tags) */
function allCharacterNames() { return allCharacters().flatMap(aliasesOf); }
/** the character a name refers to: an alias first, then a note name */
function characterByName(name) {
  const n = lc(String(name || '').replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '')); if (!n) return null;
  const cs = allCharacters();
  return cs.find((f) => aliasesOf(f).some((a) => lc(a) === n)) || cs.find((f) => lc(f.basename) === n) || null;
}
/** the POV tag a name stands for: an alias is itself; a full name is that character's only POV tag (or only alias) */
function tagFor(name) {
  const f = characterByName(name); if (!f) return null;
  const a = canonAlias(f, name); if (a) return a;
  if (lc(name) !== lc(f.basename)) return null;
  const pv = povNamesOfChar(f); if (pv.length === 1) return pv[0];
  const al = aliasesOf(f); return !pv.length && al.length === 1 ? al[0] : null;
}
const tagOrSelf = (nm) => tagFor(nm) || nm;
function povColorFor(name) { const n = linkedNovel(activeProject()); const v = n && (n.povs || []).find((x) => lc(x.name) === lc(name)); return v ? v.color : null; }
/** make sure a Plot Weaver novel has this POV; returns its id */
function ensurePwPov(n, name) {
  if (!n || !name) return null; n.povs = n.povs || [];
  let v = n.povs.find((x) => lc(x.name) === lc(name));
  if (!v) { const used = n.povs.map((x) => lc(x.color)); v = { id: uid(), name, color: POV_COLORS.find((c) => !used.includes(lc(c))) || POV_COLORS[n.povs.length % POV_COLORS.length] }; n.povs.push(v); v._new = true; }
  return v.id;
}
/** add or remove a POV tag (an alias) on a character; a tag added joins the current book's Plot Weaver POVs */
async function setPovName(f, name, on, opts = {}) {
  const al = aliasesOf(f);
  let tag = canonAlias(f, name); if (!tag && lc(name) === lc(f.basename) && al.length === 1) tag = al[0];
  if (!tag) return false;
  const cur = povNamesOfChar(f); const has = cur.includes(tag);
  const next = on ? (has ? cur : [...cur, tag]) : cur.filter((x) => x !== tag);
  const raw = fmOf(f)[POV_KEY]; const rawList = Array.isArray(raw) ? raw.map(String) : null;
  if (!rawList || rawList.length !== next.length || rawList.some((x, i) => x !== next[i])) await setFm(f, (fm) => { if (next.length) fm[POV_KEY] = next; else delete fm[POV_KEY]; });
  if (on && !opts.noPlot) { const n = linkedNovel(activeProject()); if (n && HOST.plot) { const before = (n.povs || []).length; ensurePwPov(n, tag); for (const v of n.povs || []) delete v._new; if ((n.povs || []).length !== before) HOST.plot._sgCommit(); } }
  if (!opts.quiet) SG.refreshDraftsmithSoon();
  return true;
}
async function setCharacterPov(fileOrName, on, opts = {}) {
  const f = fileOrName instanceof TFile ? fileOrName : characterByName(fileOrName); if (!f) return false;
  return setPovName(f, fileOrName instanceof TFile ? f.basename : fileOrName, on, opts);
}
/** a chapter's POV: written to its note as POV tags, its Plot Weaver cards without a POV take it, and the alias is ticked on its sheet */
async function applyChapterPov(p, chapterPath, name) {
  const f = app().vault.getAbstractFileByPath(chapterPath); if (!(f instanceof TFile)) return;
  const K = DSS().keys; const key = K.pov || 'pov';
  const names = povNamesOf(name).map(tagOrSelf).filter((x, i, a) => a.indexOf(x) === i); const val = names.join(', ');
  if (povNamesOf(fmOf(f)[key]).join(', ') !== val) await setFm(f, (fm) => { fm[key] = val; });
  if (!names.length) { SG.refreshDraftsmithSoon(); return; }
  const n = linkedNovel(p); const sec = fmOf(f)[K.pwChapter];
  if (n && HOST.plot) { const ids = names.map((nm) => ensurePwPov(n, nm)); let changed = (n.povs || []).some((v) => v._new); for (const v of n.povs || []) delete v._new;
    if (sec) for (const b of n.beats) if (b.chapterId === String(sec) && !b.povId && (!b.status || b.status === 'active')) { b.povId = ids[0]; changed = true; }
    if (changed) HOST.plot._sgCommit(); }
  for (const nm of names) { const ch = characterByName(nm); if (ch && canonAlias(ch, nm) && !isPovName(ch, nm)) await setPovName(ch, nm, true, { quiet: true, noPlot: true }); }
  SG.refreshDraftsmithSoon();
}
/** every note in the vault: the old "alias" property moves into Obsidian's "aliases" (the one property every sheet's a.k.a. row edits) */
async function migrateCharacterAliases() {
  let n = 0;
  for (const f of app().vault.getMarkdownFiles()) {
    const fm = fmOf(f); if (!('alias' in fm)) continue; // vault-wide
    await setFm(f, (x) => { const all = []; for (const a of povNamesOf([].concat(x.aliases ?? [], x.alias ?? []))) if (!all.some((b) => lc(b) === lc(a))) all.push(a); if (all.length) x.aliases = all; else delete x.aliases; delete x.alias; });
    n++;
  }
  if (n && HOST.world) HOST.world.refreshSoon(200);
  return n;
}
/** clean up POV tags everywhere so only aliases are tags:
    • character sheets: pov keeps only aliases, once each (an old full name becomes the only alias)
    • Plot Weaver: a full-name POV merges into that character's POV tag (cards move), or goes if unused; duplicate POVs merge
    • chapters: a full name in the POV property becomes the POV tag; chapters without one take their cards' tag
    • Plan: Multi-POV threads named with a full name become the POV tag; duplicate threads merge */
async function cleanupPovTags() {
  const out = { sheets: 0, merged: 0, removed: 0, chapters: 0, threads: 0 };
  for (const f of allCharacters()) {
    const raw = fmOf(f)[POV_KEY]; if (raw == null) continue;
    const keep = povNamesOfChar(f); const rawList = Array.isArray(raw) ? raw.map(String) : null;
    if (rawList && rawList.length === keep.length && rawList.every((x, i) => x === keep[i])) continue;
    await setFm(f, (x) => { if (keep.length) x[POV_KEY] = keep; else delete x[POV_KEY]; }); out.sheets++;
  }
  if (out.sheets) await new Promise((r) => setTimeout(r, 300));
  if (HOST.plot) {
    let changed = false;
    for (const n of plotNovels()) {
      n.povs = n.povs || [];
      const move = (from, to) => { for (const b of n.beats || []) if (b.povId === from.id) b.povId = to.id; n.povs = n.povs.filter((x) => x !== from); changed = true; };
      for (const v of [...n.povs]) {
        const f = allCharacters().find((c) => lc(c.basename) === lc(v.name)); if (!f || canonAlias(f, v.name)) continue;
        const tag = tagFor(v.name);
        if (tag) { const id = ensurePwPov(n, tag); const to = n.povs.find((x) => x.id === id); const used = (x) => (n.beats || []).some((b) => b.povId === x.id); if (v.color && (to._new || (used(v) && !used(to)))) to.color = v.color; delete to._new; move(v, to); out.merged++; }
        else if (!(n.beats || []).some((b) => b.povId === v.id)) { n.povs = n.povs.filter((x) => x !== v); out.removed++; changed = true; }
      }
      const first = new Map();
      for (const v of [...n.povs]) { const k = lc(v.name); if (!k) continue; if (!first.has(k)) { first.set(k, v); continue; } const to = first.get(k); const used = (x) => (n.beats || []).some((b) => b.povId === x.id); if (v.color && used(v) && !used(to)) to.color = v.color; move(v, to); out.merged++; }
    }
    if (changed) HOST.plot._sgCommit();
  }
  for (const p of DS().projects) out.chapters += await fillChapterPovsFromPlot(p);
  for (const p of DS().projects) {
    const mp = (((p.plan || {}).v || {}).multipov); if (!mp || !Array.isArray(mp.threads)) continue;
    const ren = new Map(); const before = mp.threads.length;
    for (const t of mp.threads) { if (!t.name) continue; const tag = tagFor(t.name); if (tag && tag !== t.name) { ren.set(t.name, tag); t.name = tag; out.threads++; } }
    const kept = [];
    for (const t of mp.threads) { const twin = t.name && kept.find((k) => lc(k.name) === lc(t.name)); if (!twin) { kept.push(t); continue; } for (const k of ['role', 'goal', 'arc', 'stakes', 'voice']) if (!twin[k] && t[k]) twin[k] = t[k]; out.threads++; }
    mp.threads = kept;
    for (const x of mp.seq || []) if (x.pov && ren.has(x.pov)) x.pov = ren.get(x.pov);
    for (const m of mp.meets || []) if (Array.isArray(m.who)) m.who = [...new Set(m.who.map((w) => ren.get(w) || w))];
    if (ren.size || kept.length !== before) SG.saveSoon();
  }
  const pw = out.merged + out.removed;
  const bits = [out.sheets && `${out.sheets} character sheet${out.sheets === 1 ? '' : 's'}`, pw && `${pw} Plot Weaver POV${pw === 1 ? '' : 's'}`, out.chapters && `${out.chapters} chapter${out.chapters === 1 ? '' : 's'}`, out.threads && `${out.threads} Plan thread${out.threads === 1 ? '' : 's'}`].filter(Boolean);
  if (bits.length) notice(`Storyguild tidied POV tags (aliases only): ${bits.join(', ')}.`, 8000);
  SG.refreshDraftsmithSoon();
  return out;
}
/** carry POV tags over: aliases named in chapters, Plot Weaver and Plan threads are ticked on their character's sheet */
async function syncPovCharacters(opts = {}) {
  if (!HOST.world) { for (const p of DS().projects) await fillChapterPovsFromPlot(p); SG.refreshDraftsmithSoon(); return { marked: [], unmatched: [] }; }
  const names = new Map(); const add = (nm) => { const k = lc(nm); if (k && !names.has(k)) names.set(k, nm); };
  for (const p of DS().projects) for (const c of listChapters(p)) for (const nm of povNamesOf(c.pov)) add(nm);
  for (const n of plotNovels()) for (const v of n.povs || []) if (v.name) add(v.name);
  for (const p of DS().projects) for (const t of (((p.plan || {}).v || {}).multipov || {}).threads || []) if (t.name) add(t.name);
  const marked = [], unmatched = [];
  for (const nm of names.values()) { const f = characterByName(nm); if (!f) { unmatched.push(nm); continue; } const a = canonAlias(f, nm); if (a && !isPovName(f, a)) { await setPovName(f, a, true, { quiet: true, noPlot: true }); marked.push(`${a} (${f.basename})`); } }
  for (const p of DS().projects) await fillChapterPovsFromPlot(p);
  const n = linkedNovel(activeProject()); if (n && HOST.plot) { const before = (n.povs || []).length; for (const x of povEntries()) ensurePwPov(n, x.name); for (const v of n.povs || []) delete v._new; if ((n.povs || []).length !== before) HOST.plot._sgCommit(); }
  if (!opts.quiet || marked.length) {
    const msg = marked.length ? `Storyguild: ticked ${marked.length} POV tag${marked.length === 1 ? '' : 's'} on character sheets (${marked.slice(0, 6).join(', ')}${marked.length > 6 ? '…' : ''}).` : 'Storyguild: POV tags are up to date.';
    notice(msg + (unmatched.length && !opts.quiet ? ` No character with the alias: ${unmatched.slice(0, 6).join(', ')}${unmatched.length > 6 ? '…' : ''}.` : ''), 8000);
  }
  SG.refreshDraftsmithSoon();
  return { marked, unmatched };
}
/** chapters: a full name in the POV property becomes the POV tag; a chapter without a POV takes its Plot Weaver cards' tags */
async function fillChapterPovsFromPlot(p) {
  const K = DSS().keys; const key = K.pov || 'pov'; let made = 0;
  for (const c of listChapters(p)) {
    if (isIdea(c)) continue;
    const own = povNamesOf(c.pov); let want = own.map(tagOrSelf).filter((x, i, a) => a.indexOf(x) === i);
    if (!want.length && c.pwChapter) want = [...new Set(cardsForChapter(p, c).map((x) => x.pov && x.pov.name).filter(Boolean))].map(tagOrSelf);
    const val = want.join(', '); if (!val || val === own.join(', ')) continue;
    await setFm(c.file, (fm) => { fm[key] = val; }); made++;
  }
  return made;
}
let _fillT = 0;
function fillChapterPovsSoon(p) { clearTimeout(_fillT); _fillT = setTimeout(() => { const q = p || activeProject(); if (q) fillChapterPovsFromPlot(q).catch(console.error); }, 700); }
/** a chapter's POV property changed by hand: tick the aliases it names */
let _povSeen = new Map();
function povFromChapter(f) {
  if (!HOST.world) return; const K = DSS().keys; const v = povNamesOf(fmOf(f)[K.pov || 'pov']).join('|'); if (_povSeen.get(f.path) === v) return; _povSeen.set(f.path, v);
  for (const nm of v.split('|').filter(Boolean)) { const ch = characterByName(nm); if (ch && canonAlias(ch, nm) && !isPovName(ch, nm)) setPovName(ch, nm, true, { quiet: true }); }
}
/** Plot Weaver changed: chapters follow their cards; a new alias POV is ticked on its sheet */
let _pwPovSig = null;
let _cardPovSig = null;
function povFromPlot() {
  // chapters follow their cards' POVs: only worth doing when a card's chapter or POV changed
  const p = activeProject(); const n = p && linkedNovel(p);
  const cardSig = n ? (n.beats || []).map((b) => `${b.chapterId || ''}:${b.povId || ''}:${b.status || ''}`).join('|') + '#' + (n.povs || []).map((v) => v.id + v.name).join('|') : '';
  if (cardSig !== _cardPovSig) { _cardPovSig = cardSig; fillChapterPovsSoon(); }
  if (!HOST.world) return; const names = plotNovels().flatMap((n) => (n.povs || []).map((v) => v.name)).filter(Boolean); const sig = names.join('|'); if (sig === _pwPovSig) return;
  const fresh = _pwPovSig === null; _pwPovSig = sig; if (fresh) return; // the first look only records what is there
  for (const nm of names) { const ch = characterByName(nm); if (ch && canonAlias(ch, nm) && !isPovName(ch, nm)) setPovName(ch, nm, true, { quiet: true, noPlot: true }); }
}
const povLabel = (x) => x.name;
/** pick an alias (any character's) */
class PovNamePick extends FuzzySuggestModal {
  constructor(onPick) { super(SG.app); this.onPick = onPick; this.setPlaceholder('Choose an alias to use as a POV tag…'); }
  getItems() { return allCharacters().flatMap((f) => aliasesOf(f).map((name) => ({ name, file: f, pov: isPovName(f, name) }))).sort((a, b) => b.pov - a.pov); }
  getItemText(x) { return `${x.pov ? '📖 ' : ''}${x.name} — ${x.file.basename}`; }
  onChooseItem(x) { this.onPick(x.name); }
}
/** the POV tags a name stands for, with Plot Weaver colours: an alias is itself; a full name is its character's POV tags */
function povTagsFor(name, p) {
  const f = characterByName(name); if (!f) return [];
  const a = canonAlias(f, name); const list = a ? [a] : povNamesOfChar(f);
  const n = linkedNovel(p || activeProject());
  return list.map((nm) => ({ name: nm, color: n && ((n.povs || []).find((v) => lc(v.name) === lc(nm)) || {}).color, alias: true, of: f.basename }));
}
/** Plot Weaver: aliases not yet in this book's POV list (POV tags first) */
function povOptions(n) { const have = new Set((n.povs || []).map((v) => lc(v.name))); return allCharacters().flatMap((f) => aliasesOf(f).map((name) => ({ name, label: `📖 ${name} (${f.basename})`, pov: isPovName(f, name) }))).filter((x) => !have.has(lc(x.name))).sort((a, b) => (b.pov - a.pov)); }
/** Plot Weaver: add a POV from an alias; returns the POV */
function addPwPovByName(n, name) { const tag = tagOrSelf(name); const id = ensurePwPov(n, tag); for (const v of n.povs || []) delete v._new; const ch = characterByName(tag); if (ch && canonAlias(ch, tag) && !isPovName(ch, tag)) setPovName(ch, tag, true, { quiet: true, noPlot: true }); return (n.povs || []).find((v) => v.id === id); }
/** Draftsmith: the POV menu on a chapter: POV tags only */
function chapterPovMenu(e, p, c) {
  const m = new Menu(); const cur = povNamesOf(c.pov); const ents = povEntries();
  m.addItem((it) => it.setTitle('POV tags').setIcon('book-open').setDisabled(true));
  if (!ents.length) m.addItem((it) => it.setTitle('None yet: choose an alias on a character sheet').setDisabled(true));
  for (const x of ents) m.addItem((it) => it.setTitle(x.name).setChecked(cur.some((y) => lc(y) === lc(x.name))).onClick(() => applyChapterPov(p, c.file.path, x.name)));
  m.addSeparator();
  m.addItem((it) => it.setTitle('Another alias…').setIcon('user-plus').onClick(() => new PovNamePick((name) => applyChapterPov(p, c.file.path, name)).open()));
  if (cur.length) m.addItem((it) => it.setTitle('No POV').setIcon('x').onClick(() => applyChapterPov(p, c.file.path, '')));
  m.showAtMouseEvent(e);
}
/** Worldkeeper: the POV control beside a character's name. The POV tag is one of their aliases. */
function povToggle(f, fm) {
  const al = aliasesOf(f); const on = povNamesOfChar(f);
  const b = el('button', { class: 'cs-pov-toggle' + (on.length ? ' is-on' : ''), title: 'The POV tag is one of this character’s aliases (a.k.a.). It is used in Draftsmith’s chapters, the Plan and Plot Weaver.' }, on.length ? `📖 POV: ${on.join(', ')}` : '📖 Mark as POV');
  const done = () => { if (HOST.world) HOST.world.refreshSoon(120); };
  const addAlias = () => new FormModal('New POV tag', [{ key: 'a', label: 'Alias to use as the POV tag', placeholder: f.basename.split(/\s+/)[0] }], 'Add', async (v) => {
    const a = String(v.a || '').trim(); if (!a) return;
    await setFm(f, (x) => { const list = povNamesOf([].concat(x.aliases ?? [])); if (!list.some((y) => lc(y) === lc(a))) list.push(a); x.aliases = list; });
    await new Promise((r) => setTimeout(r, 250)); await setPovName(f, a, true); done(); notice(`“${a}” is now ${f.basename}’s POV tag.`);
  }).open();
  b.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!al.length) { addAlias(); return; }
    const m = new Menu();
    m.addItem((it) => it.setTitle('POV tag: choose an alias').setIcon('book-open').setDisabled(true));
    for (const nm of al) m.addItem((it) => it.setTitle(nm).setChecked(on.includes(nm)).onClick(async () => { const was = on.includes(nm); await setPovName(f, nm, !was); done(); notice(was ? `“${nm}” is no longer a POV tag.` : `“${nm}” is now a POV tag.`); }));
    m.addSeparator();
    m.addItem((it) => it.setTitle('New alias as POV tag…').setIcon('plus').onClick(addAlias));
    if (on.length) m.addItem((it) => it.setTitle('Not a POV character').setIcon('x').onClick(async () => { await setFm(f, (x) => { delete x[POV_KEY]; }); done(); }));
    m.showAtMouseEvent(e);
  });
  return b;
}

/* =====================================================================
   POV characters, shared by Worldkeeper, Draftsmith and Plot Weaver
   ---------------------------------------------------------------------
   A POV is a name: a character's full name or one of their aliases. A
   character with several aliases can have several POVs (one per alias),
   chosen on the character sheet and kept in the note as
   pov: [Mara, The Lantern]   (pov: true, from 1.14.0, means the full name).
   Those names travel:
     • Draftsmith: chapters' POV menus list POV names first; choosing one
       writes the chapter's POV property.
     • Plan (Multi-POV): threads come from POV names; a section's POV is
       written to its chapter note and its Plot Weaver cards.
     • Plot Weaver: POV names are added to the book's POV list; cards in a
       chapter without a POV take the chapter's.
   Existing POVs (chapters' property, Plot Weaver's POV list, Plan threads)
   are carried over: a name matching a character's full name or alias
   becomes one of that character's POVs.
   ===================================================================== */
const POV_KEY = 'pov';
const POV_COLORS = ['#3fb6b2', '#d97a3f', '#9b6ad6', '#c05c8a', '#5cb85c', '#4f8fd6', '#e0a030', '#d9534f'];
/** "[[Mara|M.]], Teodor" → ['Mara', 'Teodor'] */
const povNamesOf = (x) => (Array.isArray(x) ? x : String(x ?? '').split(/\s*[,;&]\s*|\s+and\s+/)).map((y) => String(y).replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '').trim()).filter(Boolean);
const lc = (x) => String(x ?? '').toLowerCase();
function wkS() { try { return HOST.world ? WorldkeeperModule.storyguild.S : null; } catch (e) { return null; } }
function allCharacters() { const S = wkS(); try { return S ? S.notesOf('character') : []; } catch (e) { return []; } }
/** a character's names: full name, then aliases */
function charNames(f) { const fm = fmOf(f); const out = [f.basename]; for (const a of povNamesOf([].concat(fm.alias || [], fm.aliases || []))) if (!out.some((x) => lc(x) === lc(a))) out.push(a); return out; }
/** the names this character is a POV under */
function povNamesOfChar(f) {
  const v = fmOf(f)[POV_KEY]; if (v == null || v === false || /^(false|no|0|)$/i.test(String(v))) return [];
  if (v === true || /^(true|yes|1)$/i.test(String(v))) return [f.basename];
  const names = charNames(f); return povNamesOf(v).map((x) => names.find((n) => lc(n) === lc(x))).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i);
}
const isPovCharacter = (f) => povNamesOfChar(f).length > 0;
const isPovName = (f, name) => povNamesOfChar(f).some((x) => lc(x) === lc(name));
function povCharacters() { return allCharacters().filter(isPovCharacter); }
/** every POV name with its character */
function povEntries() { return allCharacters().flatMap((f) => povNamesOfChar(f).map((name) => ({ name, file: f }))); }
function povCharacterNames() { return povEntries().map((x) => x.name); }
/** every name a character goes by (full names and aliases) */
function allCharacterNames() { return allCharacters().flatMap(charNames); }
/** the character note a name refers to: by file name or alias */
function characterByName(name) {
  const n = lc(String(name || '').replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '').trim()); if (!n) return null;
  const cs = allCharacters();
  return cs.find((f) => lc(f.basename) === n) || cs.find((f) => charNames(f).some((a) => lc(a) === n)) || null;
}
/** the spelling of a name as the character's sheet has it */
const canonName = (f, name) => charNames(f).find((x) => lc(x) === lc(name)) || null;
function povColorFor(name) { const n = linkedNovel(activeProject()); const v = n && (n.povs || []).find((x) => lc(x.name) === lc(name)); return v ? v.color : null; }
/** make sure a Plot Weaver novel has this POV; returns its id */
function ensurePwPov(n, name) {
  if (!n || !name) return null; n.povs = n.povs || [];
  let v = n.povs.find((x) => lc(x.name) === lc(name));
  if (!v) { const used = n.povs.map((x) => lc(x.color)); v = { id: uid(), name, color: POV_COLORS.find((c) => !used.includes(lc(c))) || POV_COLORS[n.povs.length % POV_COLORS.length] }; n.povs.push(v); v._new = true; }
  return v.id;
}
/** add or remove one POV name (full name or alias) on a character; added names join the current book's Plot Weaver POVs */
async function setPovName(f, name, on, opts = {}) {
  name = canonName(f, name); if (!name) return false;
  const cur = povNamesOfChar(f); const has = cur.some((x) => lc(x) === lc(name));
  const raw = fmOf(f)[POV_KEY]; const legacy = raw === true || /^(true|yes|1)$/i.test(String(raw ?? ''));
  if (has !== !!on || legacy) { const next = on ? (has ? cur : [...cur, name]) : cur.filter((x) => lc(x) !== lc(name)); await setFm(f, (fm) => { if (next.length) fm[POV_KEY] = next; else delete fm[POV_KEY]; }); }
  if (on && !opts.noPlot) { const n = linkedNovel(activeProject()); if (n && HOST.plot) { const before = (n.povs || []).length; ensurePwPov(n, name); for (const v of n.povs || []) delete v._new; if ((n.povs || []).length !== before) HOST.plot._sgCommit(); } }
  if (!opts.quiet) SG.refreshDraftsmithSoon();
  return true;
}
/** mark or unmark a POV by name (an alias marks that alias), or a character file by its full name */
async function setCharacterPov(fileOrName, on, opts = {}) {
  const f = fileOrName instanceof TFile ? fileOrName : characterByName(fileOrName); if (!f) return false;
  return setPovName(f, fileOrName instanceof TFile ? f.basename : fileOrName, on, opts);
}
/** a chapter's POV: written to its note, its Plot Weaver cards without a POV take it, and the character is marked */
async function applyChapterPov(p, chapterPath, name) {
  const f = app().vault.getAbstractFileByPath(chapterPath); if (!(f instanceof TFile)) return;
  const K = DSS().keys; const key = K.pov || 'pov';
  const cur = povNamesOf(fmOf(f)[key]);
  if (!(cur.length === 1 && cur[0].toLowerCase() === String(name || '').toLowerCase())) await setFm(f, (fm) => { if (name) fm[key] = name; else fm[key] = ''; });
  if (!name) return;
  const names = povNamesOf(name);
  const n = linkedNovel(p); const sec = fmOf(f)[K.pwChapter];
  if (n && HOST.plot && names.length) { const ids = names.map((nm) => ensurePwPov(n, nm)); let changed = (n.povs || []).some((v) => v._new); for (const v of n.povs || []) delete v._new;
    if (sec) for (const b of n.beats) if (b.chapterId === String(sec) && !b.povId && (!b.status || b.status === 'active')) { b.povId = ids[0]; changed = true; }
    if (changed) HOST.plot._sgCommit(); }
  for (const nm of names) { const ch = characterByName(nm); if (ch && !isPovName(ch, nm)) await setPovName(ch, nm, true, { quiet: true, noPlot: true }); }
  SG.refreshDraftsmithSoon();
}
/** every note in the vault: the old "alias" property moves into Obsidian's "aliases" (the one property every sheet's a.k.a. row now edits) */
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
/** clean up POV tags: character sheets keep only names they really have (full name or an alias), once each;
    Plot Weaver books lose duplicate POVs (cards move to the one kept) and unused full-name POVs left behind when a character's aliases are their POVs */
async function cleanupPovTags() {
  const out = { sheets: 0, merged: 0, removed: 0 };
  for (const f of allCharacters()) {
    const raw = fmOf(f)[POV_KEY]; if (raw == null) continue;
    const keep = povNamesOfChar(f); const rawList = raw === true || typeof raw === 'boolean' ? null : povNamesOf(raw);
    const same = rawList && rawList.length === keep.length && rawList.every((x, i) => x === keep[i]) && Array.isArray(raw);
    if (same) continue;
    await setFm(f, (x) => { if (keep.length) x[POV_KEY] = keep; else delete x[POV_KEY]; }); out.sheets++;
  }
  if (HOST.plot) {
    let changed = false;
    for (const n of plotNovels()) {
      n.povs = n.povs || []; const first = new Map();
      for (const v of [...n.povs]) { const k = lc(String(v.name || '').trim()); if (!k) continue;
        if (!first.has(k)) { first.set(k, v); continue; }
        const keepV = first.get(k); for (const b of n.beats || []) if (b.povId === v.id) b.povId = keepV.id; n.povs = n.povs.filter((x) => x !== v); out.merged++; changed = true; }
      for (const v of [...n.povs]) {
        const f = allCharacters().find((c) => lc(c.basename) === lc(v.name)); if (!f) continue;
        const povs = povNamesOfChar(f); if (!povs.length || povs.some((x) => lc(x) === lc(v.name))) continue;
        if ((n.beats || []).some((b) => b.povId === v.id)) continue;
        n.povs = n.povs.filter((x) => x !== v); out.removed++; changed = true;
      }
    }
    if (changed) HOST.plot._sgCommit();
  }
  if (out.sheets || out.merged || out.removed) notice(`Storyguild cleaned up POV tags: ${out.sheets} character sheet${out.sheets === 1 ? '' : 's'}, ${out.merged} duplicate and ${out.removed} unused full-name POV${out.removed === 1 ? '' : 's'} in Plot Weaver.`, 8000);
  return out;
}
/** carry existing POVs over: names in chapters' POV property and in Plot Weaver's POV lists mark matching characters */
async function syncPovCharacters(opts = {}) {
  if (!HOST.world) { for (const p of DS().projects) await fillChapterPovsFromPlot(p); SG.refreshDraftsmithSoon(); return { marked: [], unmatched: [] }; }
  const names = new Map(); const add = (nm) => { const k = nm.toLowerCase(); if (!names.has(k)) names.set(k, nm); };
  for (const p of DS().projects) for (const c of listChapters(p)) for (const nm of povNamesOf(c.pov)) add(nm);
  for (const n of plotNovels()) for (const v of n.povs || []) if (v.name) add(v.name);
  for (const p of DS().projects) for (const t of (((p.plan || {}).v || {}).multipov || {}).threads || []) if (t.name) add(t.name);
  const marked = [], unmatched = [];
  for (const nm of names.values()) { const f = characterByName(nm); if (!f) { unmatched.push(nm); continue; } if (!isPovName(f, nm)) { await setPovName(f, nm, true, { quiet: true, noPlot: true }); const c = canonName(f, nm); marked.push(lc(c) === lc(f.basename) ? c : `${c} (${f.basename})`); } }
  for (const p of DS().projects) await fillChapterPovsFromPlot(p);
  // pov: true from 1.14.0 becomes a list of names
  for (const f of allCharacters()) { const raw = fmOf(f)[POV_KEY]; if (raw === true || /^(true|yes|1)$/i.test(String(raw ?? ''))) await setFm(f, (fm) => { fm[POV_KEY] = [f.basename]; }); }
  // and the other way: POV names join the current book's Plot Weaver POVs
  const n = linkedNovel(activeProject()); if (n && HOST.plot) { const before = (n.povs || []).length; for (const x of povEntries()) ensurePwPov(n, x.name); for (const v of n.povs || []) delete v._new; if ((n.povs || []).length !== before) HOST.plot._sgCommit(); }
  if (!opts.quiet || marked.length) {
    const msg = marked.length ? `Storyguild: added ${marked.length} POV${marked.length === 1 ? '' : 's'} to character sheets from your chapters, Plot Weaver and Plan (${marked.slice(0, 6).join(', ')}${marked.length > 6 ? '…' : ''}).` : 'Storyguild: POVs on character sheets are up to date.';
    notice(msg + (unmatched.length && !opts.quiet ? ` No character or alias called: ${unmatched.slice(0, 6).join(', ')}${unmatched.length > 6 ? '…' : ''}.` : ''), 8000);
  }
  SG.refreshDraftsmithSoon();
  return { marked, unmatched };
}
/** chapters with no POV of their own take the POVs of their Plot Weaver cards (aliases included) */
async function fillChapterPovsFromPlot(p) {
  const n = linkedNovel(p); if (!n) return 0; const K = DSS().keys; const key = K.pov || 'pov'; let made = 0;
  for (const c of listChapters(p)) {
    if (isIdea(c) || !c.pwChapter || povNamesOf(c.pov).length) continue;
    const names = [...new Set(cardsForChapter(p, c).map((x) => x.pov && x.pov.name).filter(Boolean))]; if (!names.length) continue;
    await setFm(c.file, (fm) => { fm[key] = names.join(', '); }); made++;
  }
  return made;
}
let _fillT = 0;
function fillChapterPovsSoon() { clearTimeout(_fillT); _fillT = setTimeout(() => { const p = activeProject(); if (p) fillChapterPovsFromPlot(p).catch(console.error); }, 900); }
/** a chapter's POV property changed by hand: mark the characters it names */
let _povSeen = new Map();
function povFromChapter(f) {
  if (!HOST.world) return; const K = DSS().keys; const v = povNamesOf(fmOf(f)[K.pov || 'pov']).join('|'); if (_povSeen.get(f.path) === v) return; _povSeen.set(f.path, v);
  for (const nm of v.split('|').filter(Boolean)) { const ch = characterByName(nm); if (ch && !isPovName(ch, nm)) setPovName(ch, nm, true, { quiet: true }); }
}
/** Plot Weaver gained a POV: mark the matching character */
let _pwPovSig = null;
function povFromPlot() {
  fillChapterPovsSoon();
  if (!HOST.world) return; const names = plotNovels().flatMap((n) => (n.povs || []).map((v) => v.name)).filter(Boolean); const sig = names.join('|'); if (sig === _pwPovSig) return;
  const fresh = _pwPovSig === null; _pwPovSig = sig; if (fresh) return; // the first look only records what is there
  for (const nm of names) { const ch = characterByName(nm); if (ch && !isPovName(ch, nm)) setPovName(ch, nm, true, { quiet: true, noPlot: true }); }
}
const povLabel = (x) => (lc(x.name) === lc(x.file.basename) ? x.name : `${x.name} (${x.file.basename})`);
/** every name a character goes by, to pick one: "The Cartographer — alias of Ilse" */
class PovNamePick extends FuzzySuggestModal {
  constructor(onPick) { super(SG.app); this.onPick = onPick; this.setPlaceholder('Choose a character or one of their aliases…'); }
  getItems() { return allCharacters().flatMap((f) => charNames(f).map((name, i) => ({ name, file: f, alias: i > 0, pov: isPovName(f, name) }))); }
  getItemText(x) { return (x.pov ? '📖 ' : '') + (x.alias ? `${x.name} — alias of ${x.file.basename}` : x.name); }
  onChooseItem(x) { this.onPick(x.name); }
}
/** POV tags for a name: a full name shows its character's POV aliases; an alias shows itself. Colours from Plot Weaver. */
function povTagsFor(name, p) {
  const f = characterByName(name); if (!f) return [];
  const own = canonName(f, name); const povs = povNamesOfChar(f);
  const list = lc(own) === lc(f.basename) ? povs : povs.filter((x) => lc(x) === lc(own));
  const n = linkedNovel(p || activeProject());
  return list.map((nm) => ({ name: nm, color: n && ((n.povs || []).find((v) => lc(v.name) === lc(nm)) || {}).color, alias: lc(nm) !== lc(f.basename), of: f.basename }));
}
/** Plot Weaver: the POV names on character sheets not yet in this book's POV list */
function povOptions(n) { const have = new Set((n.povs || []).map((v) => lc(v.name))); return allCharacters().flatMap((f) => charNames(f).map((name, i) => ({ name, label: `📖 ${name}${i ? ` (alias of ${f.basename})` : ''}`, pov: isPovName(f, name) }))).filter((x) => !have.has(lc(x.name))).sort((a, b) => (b.pov - a.pov)); }
/** Plot Weaver: add a POV from a character sheet name; returns the POV */
function addPwPovByName(n, name) { const id = ensurePwPov(n, name); for (const v of n.povs || []) delete v._new; const ch = characterByName(name); if (ch && !isPovName(ch, name)) setPovName(ch, name, true, { quiet: true, noPlot: true }); return (n.povs || []).find((v) => v.id === id); }
/** Draftsmith: the POV menu on a chapter */
function chapterPovMenu(e, p, c) {
  const m = new Menu(); const cur = povNamesOf(c.pov); const ents = povEntries();
  m.addItem((it) => it.setTitle('POV characters').setIcon('book-open').setDisabled(true));
  if (!ents.length) m.addItem((it) => it.setTitle('None yet: mark them on their character sheets').setDisabled(true));
  for (const x of ents) m.addItem((it) => it.setTitle(povLabel(x)).setChecked(cur.some((y) => lc(y) === lc(x.name))).onClick(() => applyChapterPov(p, c.file.path, x.name)));
  m.addSeparator();
  // characters with aliases not yet ticked: offer each name
  const more = allCharacters().filter((f) => charNames(f).length > 1).flatMap((f) => charNames(f).filter((nm) => !isPovName(f, nm)).map((name) => ({ name, file: f })));
  if (more.length && more.length <= 12) { m.addSeparator(); m.addItem((it) => it.setTitle('Aliases').setIcon('tags').setDisabled(true)); for (const x of more) m.addItem((it) => it.setTitle(povLabel(x)).onClick(() => applyChapterPov(p, c.file.path, x.name))); }
  m.addSeparator();
  m.addItem((it) => it.setTitle('Character or alias…').setIcon('user-plus').onClick(() => new PovNamePick((name) => applyChapterPov(p, c.file.path, name)).open()));
  m.addItem((it) => it.setTitle('Type a name…').setIcon('pencil').onClick(() => new FormModal('Chapter POV', [{ key: 'pov', label: 'POV', value: c.pov || '', list: allCharacterNames() }], 'Set', async (v) => { await applyChapterPov(p, c.file.path, String(v.pov || '').trim()); }).open()));
  if (cur.length) m.addItem((it) => it.setTitle('No POV').setIcon('x').onClick(() => applyChapterPov(p, c.file.path, '')));
  m.showAtMouseEvent(e);
}
/** Worldkeeper: the POV control beside a character's name. With aliases, each name can be its own POV. */
function povToggle(f, fm) {
  const names = charNames(f); const on = povNamesOfChar(f);
  const label = !on.length ? '📖 Mark as POV' : names.length === 1 ? '📖 POV character' : `📖 POV: ${on.join(', ')}`;
  const b = el('button', { class: 'cs-pov-toggle' + (on.length ? ' is-on' : ''), title: names.length > 1 ? 'Choose which names are POVs: the full name and each alias can be a separate POV in Draftsmith, the Plan and Plot Weaver.' : on.length ? 'A POV character in the manuscript. Click to unmark.' : 'Mark as a POV character: they appear in Draftsmith’s chapter POV menus, the Plan’s Multi-POV threads and Plot Weaver’s POVs.' }, label);
  const done = () => { if (HOST.world) HOST.world.refreshSoon(120); };
  b.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (names.length === 1) { await setPovName(f, f.basename, !on.length); done(); notice(on.length ? `${f.basename} is no longer a POV character.` : `${f.basename} is now a POV character.`); return; }
    const m = new Menu();
    m.addItem((it) => it.setTitle('POV names').setIcon('book-open').setDisabled(true));
    names.forEach((nm, i) => m.addItem((it) => it.setTitle(i === 0 ? `${nm} (full name)` : `${nm} (alias)`).setChecked(on.some((x) => lc(x) === lc(nm))).onClick(async () => { const was = on.some((x) => lc(x) === lc(nm)); await setPovName(f, nm, !was); done(); notice(was ? `“${nm}” is no longer a POV.` : `“${nm}” is now a POV.`); })));
    if (on.length) { m.addSeparator(); m.addItem((it) => it.setTitle('Not a POV character').setIcon('x').onClick(async () => { await setFm(f, (x) => { delete x[POV_KEY]; }); done(); })); }
    m.showAtMouseEvent(e);
  });
  return b;
}

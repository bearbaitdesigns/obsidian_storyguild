/* =====================================================================
   POV characters, shared by Worldkeeper, Draftsmith and Plot Weaver
   ---------------------------------------------------------------------
   A character is a POV character when its note says so (pov: true),
   set from a toggle on the character sheet. That tag travels:
     • Draftsmith: chapters' POV menus list POV characters first; choosing
       one writes the chapter's POV property.
     • Plan (Multi-POV): threads come from POV characters; a section's POV
       is written to its chapter note and its Plot Weaver cards.
     • Plot Weaver: POV characters are added to the book's POV list; cards
       in a chapter without a POV take the chapter's.
   Existing POVs (chapters' property, Plot Weaver's POV list) are carried
   over: matching characters are marked as POV characters.
   ===================================================================== */
const POV_KEY = 'pov';
const POV_COLORS = ['#3fb6b2', '#d97a3f', '#9b6ad6', '#c05c8a', '#5cb85c', '#4f8fd6', '#e0a030', '#d9534f'];
/** "[[Mara|M.]], Teodor" → ['Mara', 'Teodor'] */
const povNamesOf = (x) => (Array.isArray(x) ? x : String(x ?? '').split(/\s*[,;&]\s*|\s+and\s+/)).map((y) => String(y).replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '').trim()).filter(Boolean);
function wkS() { try { return HOST.world ? WorldkeeperModule.storyguild.S : null; } catch (e) { return null; } }
function allCharacters() { const S = wkS(); try { return S ? S.notesOf('character') : []; } catch (e) { return []; } }
const isPovCharacter = (f) => { const v = fmOf(f)[POV_KEY]; return v === true || /^(true|yes|1)$/i.test(String(v ?? '')); };
function povCharacters() { return allCharacters().filter(isPovCharacter); }
function povCharacterNames() { return povCharacters().map((f) => f.basename); }
/** the character note a name refers to: by file name or alias */
function characterByName(name) {
  const n = String(name || '').replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '').trim().toLowerCase(); if (!n) return null;
  const cs = allCharacters();
  return cs.find((f) => f.basename.toLowerCase() === n) || cs.find((f) => [].concat(fmOf(f).alias || [], fmOf(f).aliases || []).some((a) => String(a).toLowerCase() === n)) || null;
}
function povColorFor(name) { const n = linkedNovel(activeProject()); const v = n && (n.povs || []).find((x) => String(x.name || '').toLowerCase() === String(name || '').toLowerCase()); return v ? v.color : null; }
/** make sure a Plot Weaver novel has this POV; returns its id */
function ensurePwPov(n, name) {
  if (!n || !name) return null; n.povs = n.povs || [];
  let v = n.povs.find((x) => String(x.name || '').toLowerCase() === String(name).toLowerCase());
  if (!v) { v = { id: uid(), name, color: POV_COLORS[n.povs.length % POV_COLORS.length] }; n.povs.push(v); v._new = true; }
  return v.id;
}
/** mark or unmark a character as a POV character (and add them to the current book's Plot Weaver POVs) */
async function setCharacterPov(fileOrName, on, opts = {}) {
  const f = fileOrName instanceof TFile ? fileOrName : characterByName(fileOrName); if (!f) return false;
  if (isPovCharacter(f) !== !!on) await setFm(f, (fm) => { if (on) fm[POV_KEY] = true; else delete fm[POV_KEY]; });
  if (on && !opts.noPlot) { const n = linkedNovel(activeProject()); if (n && HOST.plot) { const before = (n.povs || []).length; ensurePwPov(n, f.basename); if ((n.povs || []).length !== before) HOST.plot._sgCommit(); } }
  if (!opts.quiet) SG.refreshDraftsmithSoon();
  return true;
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
  for (const nm of names) { const ch = characterByName(nm); if (ch && !isPovCharacter(ch)) await setCharacterPov(ch, true, { quiet: true, noPlot: true }); }
  SG.refreshDraftsmithSoon();
}
/** carry existing POVs over: names in chapters' POV property and in Plot Weaver's POV lists mark matching characters */
async function syncPovCharacters(opts = {}) {
  if (!HOST.world) return { marked: [], unmatched: [] };
  const names = new Map(); const add = (nm) => { const k = nm.toLowerCase(); if (!names.has(k)) names.set(k, nm); };
  for (const p of DS().projects) for (const c of listChapters(p)) for (const nm of povNamesOf(c.pov)) add(nm);
  for (const n of plotNovels()) for (const v of n.povs || []) if (v.name) add(v.name);
  for (const p of DS().projects) for (const t of (((p.plan || {}).v || {}).multipov || {}).threads || []) if (t.name) add(t.name);
  const marked = [], unmatched = [];
  for (const nm of names.values()) { const f = characterByName(nm); if (!f) { unmatched.push(nm); continue; } if (!isPovCharacter(f)) { await setCharacterPov(f, true, { quiet: true, noPlot: true }); marked.push(f.basename); } }
  // and the other way: POV characters join the current book's Plot Weaver POVs
  const n = linkedNovel(activeProject()); if (n && HOST.plot) { const before = (n.povs || []).length; for (const f of povCharacters()) ensurePwPov(n, f.basename); for (const v of n.povs || []) delete v._new; if ((n.povs || []).length !== before) HOST.plot._sgCommit(); }
  if (!opts.quiet || marked.length) {
    const msg = marked.length ? `Storyguild: marked ${marked.length} character${marked.length === 1 ? '' : 's'} as POV characters from your chapters and Plot Weaver (${marked.slice(0, 6).join(', ')}${marked.length > 6 ? '…' : ''}).` : 'Storyguild: POV characters are up to date.';
    notice(msg + (unmatched.length && !opts.quiet ? ` No character note for: ${unmatched.slice(0, 6).join(', ')}${unmatched.length > 6 ? '…' : ''}.` : ''), 8000);
  }
  SG.refreshDraftsmithSoon();
  return { marked, unmatched };
}
/** a chapter's POV property changed by hand: mark the characters it names */
let _povSeen = new Map();
function povFromChapter(f) {
  if (!HOST.world) return; const K = DSS().keys; const v = povNamesOf(fmOf(f)[K.pov || 'pov']).join('|'); if (_povSeen.get(f.path) === v) return; _povSeen.set(f.path, v);
  for (const nm of v.split('|').filter(Boolean)) { const ch = characterByName(nm); if (ch && !isPovCharacter(ch)) setCharacterPov(ch, true, { quiet: true }); }
}
/** Plot Weaver gained a POV: mark the matching character */
let _pwPovSig = null;
function povFromPlot() {
  if (!HOST.world) return; const names = plotNovels().flatMap((n) => (n.povs || []).map((v) => v.name)).filter(Boolean); const sig = names.join('|'); if (sig === _pwPovSig) return;
  const fresh = _pwPovSig === null; _pwPovSig = sig; if (fresh) return; // the first look only records what is there
  for (const nm of names) { const ch = characterByName(nm); if (ch && !isPovCharacter(ch)) setCharacterPov(ch, true, { quiet: true, noPlot: true }); }
}
/** Draftsmith: the POV menu on a chapter */
function chapterPovMenu(e, p, c) {
  const m = new Menu(); const cur = povNamesOf(c.pov); const names = povCharacterNames();
  m.addItem((it) => it.setTitle('POV characters').setIcon('book-open').setDisabled(true));
  if (!names.length) m.addItem((it) => it.setTitle('None yet: mark them on their character sheets').setDisabled(true));
  for (const nm of names) m.addItem((it) => it.setTitle(nm).setChecked(cur.some((x) => x.toLowerCase() === nm.toLowerCase())).onClick(() => applyChapterPov(p, c.file.path, nm)));
  m.addSeparator();
  m.addItem((it) => it.setTitle('Someone else…').setIcon('user-plus').onClick(() => new FormModal('Chapter POV', [{ key: 'pov', label: 'POV character', value: c.pov || '', list: allCharacters().map((f) => f.basename) }], 'Set', async (v) => { await applyChapterPov(p, c.file.path, String(v.pov || '').trim()); }).open()));
  if (cur.length) m.addItem((it) => it.setTitle('No POV').setIcon('x').onClick(() => applyChapterPov(p, c.file.path, '')));
  m.showAtMouseEvent(e);
}
/** Worldkeeper: the POV toggle beside a character's name */
function povToggle(f, fm) {
  const on = fm[POV_KEY] === true || /^(true|yes|1)$/i.test(String(fm[POV_KEY] ?? ''));
  const b = el('button', { class: 'cs-pov-toggle' + (on ? ' is-on' : ''), title: on ? 'A POV character in the manuscript. Click to unmark.' : 'Mark as a POV character: they appear in Draftsmith’s chapter POV menus, the Plan’s Multi-POV threads and Plot Weaver’s POVs.' }, on ? '📖 POV character' : '📖 Mark as POV');
  b.addEventListener('click', async (e) => { e.stopPropagation(); await setCharacterPov(f, !on); if (HOST.world) HOST.world.refreshSoon(120); notice(on ? `${f.basename} is no longer a POV character.` : `${f.basename} is now a POV character.`); });
  return b;
}

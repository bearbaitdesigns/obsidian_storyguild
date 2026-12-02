/* =====================================================================
   Worldkeeper pictures: every profile picture, banner and gallery image
   kept in one place, one folder per note
   ---------------------------------------------------------------------
     World/Pictures/Characters/Alayne/Alayne.png
     World/Pictures/Characters/Alayne/Alayne 1.png
     World/Pictures/Places/Harrowgate/…
     World/Pictures/Shared/…            used by more than one note
   • New uploads are saved straight into the note's folder, named after it.
   • A picture picked from elsewhere in the vault is moved into the folder
     of the note that uses it (if no other note uses it).
   • Renaming a note, or changing its type, moves its folder's pictures.
   • "Organize Worldkeeper pictures…" tidies everything already there, after
     showing what will move; unused pictures can be set aside in _Unused.
   Moves go through Obsidian's file manager, so links elsewhere follow, and
   the note's own image / banner / gallery properties are rewritten too.
   Settings in SG.data.pictures.
   ===================================================================== */
const PIC_DEF = { auto: true, folder: '{root}/Pictures' };
function picSet() { SG.data.pictures = Object.assign({}, PIC_DEF, SG.data.pictures || {}); return SG.data.pictures; }
function picWK() { try { return HOST.world ? WorldkeeperModule.storyguild : null; } catch (e) { return null; } }
const picSafe = (s) => String(s || '').replace(/[\\/:*?"<>|#^[\]]/g, '').replace(/\s+/g, ' ').trim() || 'Untitled';
function picRoot() { const ws = (HOST.world && HOST.world.settings) || {}; return normalizePath(String(picSet().folder || PIC_DEF.folder).replace('{root}', ws.root || 'World')); }
const PIC_IMG = /^(png|jpe?g|gif|webp|avif|bmp|svg)$/i;

/** the picture properties of Worldkeeper notes */
function picKeys() { const ws = (HOST.world && HOST.world.settings) || {}; return { image: ws.imageKey || 'image', banner: ws.bannerKey || 'banner', gallery: ws.galleryKey || 'gallery' }; }
/** Worldkeeper notes that can have pictures: every typed sheet and encyclopedia entry */
function picNotes() { const W = picWK(); if (!W) return []; const S = W.S; return S.files().filter((f) => S.typeIdOf(f) || S.isEntry(f)); }
/** the folder a note's pictures live in */
function picFolderFor(f) {
  const W = picWK(); const S = W.S; const id = S.typeIdOf(f); const t = id ? W.T()[id] : null;
  const group = t ? t.plural || t.label : S.isEntry(f) ? 'Encyclopedia' : 'Other';
  return `${picRoot()}/${picSafe(group)}/${picSafe(f.basename)}`;
}
/** every picture each note uses: path → [{ note, key, index }] */
function picUsage() {
  const W = picWK(); if (!W) return new Map(); const S = W.S; const K = picKeys(); const use = new Map();
  for (const f of picNotes()) {
    const fm = S.fm(f);
    for (const role of ['image', 'banner', 'gallery']) {
      const vals = role === 'gallery' ? arrOf(fm[K.gallery]) : fm[K[role]] == null || fm[K[role]] === '' ? [] : [fm[K[role]]];
      vals.forEach((v, i) => { const img = S.imageFile(v, f.path); if (!(img instanceof TFile) || !PIC_IMG.test(img.extension)) return;
        if (!use.has(img.path)) use.set(img.path, []); use.get(img.path).push({ note: f, key: K[role], role, index: role === 'gallery' ? i : null }); });
    }
  }
  return use;
}
/** where a picture belongs: its note's folder, or Shared when several notes use it */
function picTarget(uses) { const notes = [...new Set(uses.map((u) => u.note.path))]; return notes.length === 1 ? picFolderFor(uses[0].note) : `${picRoot()}/Shared`; }

/** the moves needed (for one note, or for all) */
function picPlan(only) {
  const use = picUsage(); const moves = [];
  for (const [path, uses] of use) {
    if (only && !uses.some((u) => u.note.path === only.path)) continue;
    const folder = picTarget(uses); const cur = path.split('/').slice(0, -1).join('/');
    if (cur === folder) continue;
    moves.push({ file: app().vault.getAbstractFileByPath(path), folder, uses });
  }
  return moves;
}
/** pictures inside the Pictures folder that no note uses any more (not even as an embed in a note's text) */
function picUnused() {
  const root = picRoot() + '/'; const used = new Set(picUsage().keys());
  const linked = new Set(); const rl = app().metadataCache.resolvedLinks || {}; for (const from of Object.keys(rl)) for (const to of Object.keys(rl[from])) linked.add(to);
  return app().vault.getFiles().filter((f) => PIC_IMG.test(f.extension) && f.path.startsWith(root) && !f.path.startsWith(`${root}_Unused/`) && !used.has(f.path) && !linked.has(f.path));
}

async function picMove(file, folder) {
  await ensureFolder(folder);
  const dest = await uniquePath(`${folder}/${file.name}`);
  const from = file.parent;
  await app().fileManager.renameFile(file, dest);
  await picPrune(from);
  return dest;
}
/** remove a picture folder left empty (only inside the Pictures folder) */
async function picPrune(folder) {
  const root = picRoot(); let path = folder && folder.path;
  while (path && path.startsWith(root + '/')) {
    const cur = app().vault.getAbstractFileByPath(path); if (!cur || !cur.children || cur.children.length) break;
    const up = cur.parent ? cur.parent.path : ''; try { await app().vault.delete(cur, true); } catch (e) { break; } path = up;
  }
}
/** point each note's picture property at the moved file (Obsidian updates other links itself) */
async function picRelink(file, uses) {
  const W = picWK(); const S = W.S;
  const byNote = new Map(); for (const u of uses) { if (!byNote.has(u.note.path)) byNote.set(u.note.path, []); byNote.get(u.note.path).push(u); }
  for (const us of byNote.values()) {
    const note = us[0].note;
    await S.write(note, (x) => { for (const u of us) { const link = S.link(file, note.path); if (u.role === 'gallery') { const g = arrOf(x[u.key]).slice(); if (u.index < g.length) g[u.index] = link; x[u.key] = g; } else x[u.key] = link; } });
  }
}
async function picApply(moves, { quiet } = {}) {
  let n = 0;
  for (const m of moves) {
    if (!(m.file instanceof TFile)) continue;
    try { await picMove(m.file, m.folder); await picRelink(m.file, m.uses); n++; } catch (e) { console.error('Storyguild pictures: could not move', m.file.path, e); }
  }
  if (n && !quiet) notice(`Organized ${n} picture${n === 1 ? '' : 's'} into ${picRoot()}.`, 6000);
  return n;
}

/** keep one note's pictures in place (after a change to the note) */
let picBusy = false;
async function picKeepNote(f) {
  if (picBusy || !picSet().auto || !picWK() || !(f instanceof TFile)) return 0;
  const W = picWK(); if (!(W.S.typeIdOf(f) || W.S.isEntry(f))) return 0;
  // quick check first: are this note's own pictures already in its folder (or in Shared)?
  const K = picKeys(); const fm = W.S.fm(f); const home = picFolderFor(f); const shared = `${picRoot()}/Shared`;
  const mine = [fm[K.image], fm[K.banner], ...arrOf(fm[K.gallery])].filter((v) => v != null && v !== '').map((v) => W.S.imageFile(v, f.path)).filter((x) => x instanceof TFile && PIC_IMG.test(x.extension));
  if (mine.every((x) => x.parent && (x.parent.path === home || x.parent.path === shared))) return 0;
  picBusy = true;
  try { const moves = picPlan(f); if (!moves.length) return 0; const n = await picApply(moves, { quiet: true }); if (n) notice(`Moved ${n} picture${n === 1 ? '' : 's'} to ${picFolderFor(f)}.`, 5000); return n; }
  finally { picBusy = false; }
}
/** where a new upload for this note goes: its folder, named after the note */
async function picUploadPath(src, name) {
  if (!picSet().auto || !picWK() || !(src instanceof TFile)) return null;
  const W = picWK(); if (!(W.S.typeIdOf(src) || W.S.isEntry(src))) return null;
  const folder = picFolderFor(src); await ensureFolder(folder);
  const ext = (String(name).split('.').pop() || 'png').toLowerCase();
  const base = `${folder}/${picSafe(src.basename)}`;
  if (!(await app().vault.adapter.exists(`${base}.${ext}`))) return `${base}.${ext}`;
  for (let i = 1; ; i++) if (!(await app().vault.adapter.exists(`${base} ${i}.${ext}`))) return `${base} ${i}.${ext}`;
}

/* ---------- Organize… (the whole vault, after a preview) ---------- */
class PictureOrganizeModal extends Modal {
  constructor() { super(SG.app); this.unusedToo = false; }
  onOpen() { this.draw(); }
  draw() {
    const c = this.contentEl; c.empty(); c.addClass('ds-modal', 'pic-modal');
    const moves = picPlan(); const unused = picUnused(); const shared = moves.filter((m) => m.folder.endsWith('/Shared')).length;
    const byGroup = new Map(); for (const m of moves) { const g = m.folder.slice(picRoot().length + 1).split('/')[0]; byGroup.set(g, (byGroup.get(g) || 0) + 1); }
    put(c, el('h3', {}, '🖼 Organize Worldkeeper pictures'),
      el('p', {}, `Profile pictures, banners and gallery images of your Worldkeeper notes go into ${picRoot()}, one folder per note (`, el('code', {}, `${picRoot()}/Characters/Alayne/`), `). Pictures used by more than one note go into `, el('code', {}, `${picRoot()}/Shared`), '. File names stay as they are; links follow the move.'));
    if (!moves.length) put(c, el('p', { class: 'pic-ok' }, '✓ Every picture is already in its place.'));
    else put(c, el('p', {}, el('b', {}, `${moves.length} picture${moves.length === 1 ? '' : 's'} to move`), shared ? ` (${shared} shared)` : ''),
      el('ul', { class: 'pic-groups' }, [...byGroup].sort((a, b) => b[1] - a[1]).map(([g, n]) => el('li', {}, `${g}: ${n}`))),
      el('details', {}, el('summary', {}, 'Show every move'), el('div', { class: 'pic-list' }, moves.slice(0, 400).map((m) => el('div', {}, el('span', { class: 'pic-from' }, m.file.path), ' → ', el('span', { class: 'pic-to' }, m.folder + '/'))))));
    if (unused.length) {
      const cb = el('input', { type: 'checkbox' }); cb.checked = this.unusedToo; cb.addEventListener('change', () => { this.unusedToo = cb.checked; });
      put(c, el('label', { class: 'pic-unused' }, cb, ` Also set aside ${unused.length} picture${unused.length === 1 ? '' : 's'} in ${picRoot()} that no note uses (moved to `, el('code', {}, `${picRoot()}/_Unused`), ', not deleted)'));
    }
    put(c, el('div', { class: 'ds-modal-actions' }, el('button', { onclick: () => this.close() }, moves.length || unused.length ? 'Cancel' : 'Close'),
      moves.length || unused.length ? el('button', { class: 'mod-cta', onclick: async () => {
        this.close(); picBusy = true;
        try { const n = await picApply(moves, { quiet: true }); let u = 0; if (this.unusedToo) for (const f of unused) { try { await picMove(f, `${picRoot()}/_Unused`); u++; } catch (e) { console.error(e); } }
          notice(`Organized ${n} picture${n === 1 ? '' : 's'}${u ? ` and set aside ${u} unused` : ''}.`, 7000); }
        finally { picBusy = false; }
      } }, 'Organize') : null));
  }
}
function openPictureOrganizer() { if (!picWK()) { notice('Turn on Worldkeeper to organize its pictures.'); return; } new PictureOrganizeModal().open(); }

/** watch Worldkeeper notes: a new or changed picture, a rename, a type change */
function picWatch(plugin) {
  const timers = new Map();
  const soon = (f) => { clearTimeout(timers.get(f.path)); timers.set(f.path, setTimeout(() => { timers.delete(f.path); picKeepNote(f).catch(console.error); }, 1500)); };
  plugin.registerEvent(app().metadataCache.on('changed', (f) => { if (f.extension === 'md') soon(f); }));
  plugin.registerEvent(app().vault.on('rename', (f) => { if (f instanceof TFile && f.extension === 'md') soon(f); }));
}

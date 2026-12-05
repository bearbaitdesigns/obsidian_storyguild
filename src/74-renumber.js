/* =====================================================================
   Renumbering chapters when the board's structure changes
   ---------------------------------------------------------------------
   Add a column between Chapter 5 and Chapter 6 on the Plot Weaver board:
   the new column becomes Chapter 6, the old Chapter 6 becomes Chapter 7,
   and so on. The same happens when a column is moved or deleted, and when
   chapters are reordered in Draftsmith.
   • Titles are renumbered only where they carry a number: "Chapter 6",
     "Chapter Six: The Fall", "Ch. 6 – …", "06 - The Fall", "6. The Fall".
     Interludes ("Interlude 2") and Parts ("Part Two") have their own count.
   • The manuscript follows: each linked chapter note is renamed the same
     way (links to it are kept), and a new column gets a chapter note of its
     own, in its place in the manuscript.
   Settings: SG.data.renumber = { auto, notes }.
   ===================================================================== */
const RENUM_DEF = { auto: true, notes: true };
function renumSet() { SG.data.renumber = Object.assign({}, RENUM_DEF, SG.data.renumber || {}); return SG.data.renumber; }

const NUM_SMALL = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const NUM_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function numToWords(n) { if (n < 20) return NUM_SMALL[n]; if (n < 100) return NUM_TENS[Math.floor(n / 10)] + (n % 10 ? '-' + NUM_SMALL[n % 10] : ''); return String(n); }
function wordsToNum(w) {
  const s = String(w).toLowerCase().replace(/\s+/g, '-'); const i = NUM_SMALL.indexOf(s); if (i >= 0) return i;
  const [t, u] = s.split('-'); const ti = NUM_TENS.indexOf(t); if (ti >= 2) { if (!u) return ti * 10; const ui = NUM_SMALL.indexOf(u); if (ui > 0 && ui < 10) return ti * 10 + ui; }
  return null;
}
const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
const toRoman = (n) => { let s = ''; for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; } return s; };
const fromRoman = (s) => { if (!/^[ivxlcdm]+$/i.test(s)) return null; let n = 0, t = s.toUpperCase(); for (const [v, r] of ROMAN) while (t.startsWith(r)) { n += v; t = t.slice(r.length); } return t ? null : n; };
/** match a case: "Six", "SIX", "six" */
const sameCase = (model, s) => {
  if (/[A-Z]/.test(model) && model === model.toUpperCase()) return s.toUpperCase();
  if (!/^[A-Z]/.test(model)) return s;
  const capAll = /-[A-Z]/.test(model); return s.split('-').map((w, i) => (i === 0 || capAll ? w[0].toUpperCase() + w.slice(1) : w)).join('-');
};
/** write n in the same style as the number it replaces */
function numLike(model, n) {
  if (/^\d+$/.test(model)) return String(n).padStart(model.length, '0');
  if (fromRoman(model) != null && wordsToNum(model) == null) { const r = toRoman(n); return model === model.toLowerCase() ? r.toLowerCase() : r; }
  return sameCase(model, numToWords(n));
}
const NUM_TOKEN = '(\\d+|[ivxlcdm]+\\b|[a-z]+(?:-[a-z]+)?)';
const LABELS = { chapter: '(?:chapter|ch\\.?|chap\\.?)', interlude: '(?:interlude)', part: '(?:part|book)' };
/** the number a title carries for its kind, and how to put another in its place */
function titleNumber(title, kind) {
  const t = String(title || '');
  const lab = LABELS[kind]; if (!lab) return null;
  let m = new RegExp(`^(\\s*${lab}\\s+)${NUM_TOKEN}(?=$|[\\s:.,;)\\-–—])`, 'i').exec(t);
  if (m) { const tok = m[2]; const v = /^\d+$/.test(tok) ? +tok : wordsToNum(tok) ?? fromRoman(tok); if (v == null) return null; return { value: v, put: (n) => m[1] + numLike(tok, n) + t.slice(m[0].length) }; }
  if (kind === 'chapter') { m = /^(\s*)(\d+)(?=\s*[.:)\-–—])/.exec(t); if (m) return { value: +m[2], put: (n) => m[1] + numLike(m[2], n) + t.slice(m[0].length) }; }
  return null;
}
/** positions by kind: id → { kind, num } (for an order of section ids; ids no longer on the board are skipped) */
function sectionPositions(n, ids) {
  const byId = new Map((n.chapters || []).map((s) => [s.id, s])); const pos = { chapter: 0, interlude: 0, part: 0 }; const out = new Map();
  for (const id of ids || (n.chapters || []).map((s) => s.id)) { const s = byId.get(id); if (!s) continue; const kind = s.kind || 'chapter'; if (kind in pos) out.set(id, { kind, num: ++pos[kind] }); }
  return out;
}
/** new titles for the board's sections. With the order before the change (old), a title is renumbered only if
    its number matched its old place (so your own numbering is left alone); new columns take their new place.
    Without it (Renumber now), every title that carries a number takes its place. */
function renumberSections(n, old) {
  const now = sectionPositions(n); const was = old ? sectionPositions(n, old) : null; const out = [];
  for (const s of n.chapters || []) {
    const at = now.get(s.id); if (!at) continue; const tn = titleNumber(s.title, at.kind); if (!tn || tn.value === at.num) continue;
    if (was && was.has(s.id) && tn.value !== was.get(s.id).num) continue; // not in sequence before: someone's own numbering
    out.push({ sec: s, from: s.title, to: tn.put(at.num), kind: at.kind, num: at.num });
  }
  return out;
}
/** chapter notes to rename: named after a renamed section, or carrying a number that was in sequence */
function renumberNotes(p, n, secChanges, old) {
  const byId = new Map(secChanges.map((x) => [x.sec.id, x])); const now = sectionPositions(n); const was = old ? sectionPositions(n, old) : null; const out = [];
  for (const c of listChapters(p)) {
    if (isIdea(c) || !c.pwChapter) continue; const at = now.get(c.pwChapter); if (!at) continue;
    const base = c.file.basename; const ch = byId.get(c.pwChapter); let to = null;
    if (ch && base === safeName(ch.from)) to = safeName(ch.to); // the note is named after its section
    else {
      const tn = titleNumber(base, at.kind);
      if (tn && tn.value !== at.num && (!was || (was.has(c.pwChapter) && tn.value === was.get(c.pwChapter).num))) to = tn.put(at.num);
    }
    if (to && to !== base) out.push({ c, to });
  }
  return out;
}

let _renumSig = new Map(); const _renumOld = new Map(); let _renumT = 0; let _renumBusy = false;
/** the order of a novel's numbered sections (chapters, interludes, parts) */
const sectionSig = (n) => (n.chapters || []).filter((s) => ['chapter', 'interlude', 'part'].includes(s.kind || 'chapter')).map((s) => s.id).join(',');
/** after a board change: renumber if the order of sections changed (a column added, moved or removed) */
function renumberSoon() {
  if (!renumSet().auto || !HOST.plot) return;
  const changed = [];
  for (const n of plotNovels()) { const sig = sectionSig(n); const was = _renumSig.get(n.id); _renumSig.set(n.id, sig); if (was !== undefined && was !== sig) { if (!_renumOld.has(n.id)) _renumOld.set(n.id, was.split(',')); changed.push(n.id); } }
  if (!changed.length) return;
  clearTimeout(_renumT); _renumT = setTimeout(() => { const olds = new Map(_renumOld); _renumOld.clear(); for (const [id, old] of olds) { const n = plotNovels().find((x) => x.id === id); const p = n && DS().projects.find((x) => x.pwNovelId === id); if (n) renumberBook(n, p, { quiet: false, old }).catch(console.error); } }, 600);
}
/** renumber one novel's section titles and its book's chapter notes; make notes for new columns */
async function renumberBook(n, p, { quiet = true, old = null } = {}) {
  if (_renumBusy) return null; _renumBusy = true;
  try {
    const secs = renumberSections(n, old); const notes = p ? renumberNotes(p, n, secs, old) : []; for (const x of secs) x.sec.title = x.to;
    let made = 0, renamed = 0;
    if (p) {
      if (renumSet().notes && old) { // only columns that are new get a note of their own
        const have = new Set(listChapters(p).map((c) => c.pwChapter).filter(Boolean)); const before = new Set(old);
        for (const s of n.chapters || []) { if (before.has(s.id) || have.has(s.id) || !SCENE_KINDS.includes(s.kind || 'chapter')) continue; await createChapter(p, s.title || 'New chapter', { pwChapter: s.id, kind: s.kind || 'chapter', order: 9999 }); made++; }
      }
      for (const { c, to } of renumSet().notes ? notes : []) {
        const dest = await uniquePath(`${c.file.parent ? c.file.parent.path + '/' : ''}${to}.md`);
        try { await app().fileManager.renameFile(c.file, dest); renamed++; } catch (e) { console.error('Storyguild renumber', e); }
      }
      // the manuscript follows the board's order
      if (secs.length || made) {
        await new Promise((r) => setTimeout(r, 150));
        const idx = new Map((n.chapters || []).map((s, i) => [s.id, i]));
        const chs = listChapters(p); const linked = chs.filter((c) => !isIdea(c) && c.pwChapter && idx.has(c.pwChapter));
        const slots = chs.map((c, i) => (linked.includes(c) ? i : -1)).filter((i) => i >= 0); const sorted = linked.slice().sort((a, b) => idx.get(a.pwChapter) - idx.get(b.pwChapter));
        const next = chs.slice(); slots.forEach((slot, k) => { next[slot] = sorted[k]; }); await renumberChapters(next.map((c, i) => Object.assign(c, { n: i + 1 })));
      }
    }
    if (secs.length && HOST.plot) { _renumSig.set(n.id, sectionSig(n)); HOST.plot._sgCommit(); }
    SG.refreshDraftsmithSoon();
    if (!quiet && (secs.length || made || renamed)) {
      const ch = secs.filter((x) => x.kind === 'chapter'); const bits = [];
      if (ch.length) bits.push(ch.length === 1 ? `“${ch[0].from}” → “${ch[0].to}”` : `${ch.length} chapters renumbered (“${ch[0].from}” → “${ch[0].to}” … “${ch[ch.length - 1].from}” → “${ch[ch.length - 1].to}”)`);
      const other = secs.length - ch.length; if (other) bits.push(`${other} part/interlude title${other === 1 ? '' : 's'}`);
      if (made) bits.push(`${made} new chapter note${made === 1 ? '' : 's'}`); if (renamed) bits.push(`${renamed} chapter note${renamed === 1 ? '' : 's'} renamed`);
      notice(`Storyguild: ${bits.join(' · ')}.`, 9000);
    }
    return { secs: secs.map((x) => [x.from, x.to]), made, renamed };
  } finally { _renumBusy = false; }
}
/** by hand: renumber the active book now */
async function renumberNow() {
  const p = activeProject(); const n = p && linkedNovel(p);
  if (!n) { notice('Link this book to a Plot Weaver novel to renumber its chapters.'); return; }
  const r = await renumberBook(n, p, { quiet: false });
  if (r && !r.secs.length && !r.made && !r.renamed) notice('Chapter numbers are already in order.');
}

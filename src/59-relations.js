/* =====================================================================
   Two-way relationships (characters, demons, gods)
   ---------------------------------------------------------------------
   When A lists B as a relationship, B lists A with the reverse type:
   Friend ↔ Friend, Parent ↔ Child, Mentor ↔ Student, Master ↔ Servant …
   The pairs are in Settings › Worldkeeper › Templates › Character ›
   Relationships › Reverse types (one "Type = Reverse" per line). A type
   with no pair (e.g. Worshipper) stays one-way.
   • Adding or changing a relationship updates the other note.
   • Removing it removes the other side too, if it still has the reverse type.
   • On start, any relationship missing its other side gets it (existing
     types on the other note are never changed by this).
   ===================================================================== */
const REL_PAIRS_DEFAULT = ['Ally = Ally', 'Rival = Rival', 'Enemy = Enemy', 'Parent = Child', 'Sibling = Sibling', 'Partner = Partner', 'Mentor = Student', 'Friend = Friend', 'Master = Servant'];
function relSettings() { try { return HOST.world && HOST.world.settings; } catch (e) { return null; } }
function relKey() { const s = relSettings(); return (s && s.relationshipKey) || 'relationships'; }
/** "Parent = Child" lines → a two-way map */
function relInverseMap() {
  const s = relSettings(); const lines = s && Array.isArray(s.relationshipPairs) ? s.relationshipPairs : REL_PAIRS_DEFAULT;
  const m = new Map();
  for (const ln of lines) { const [a, b] = String(ln).split(/\s*(?:=|↔|<->|->)\s*/).map((x) => (x || '').trim()); if (!a || !b) continue; if (!m.has(lc(a))) m.set(lc(a), b); if (!m.has(lc(b))) m.set(lc(b), a); }
  return m;
}
const relInverse = (t) => (t ? relInverseMap().get(lc(t)) || null : null);
/** note types that have a Relationships tab (characters, demons, gods by default) */
function relTypeOk(f) {
  const S = wkS(); if (!S || !(f instanceof TFile)) return false; const id = S.typeIdOf(f); if (!id) return false;
  try { const t = WorldkeeperModule.storyguild.T ? WorldkeeperModule.storyguild.T()[id] : null; if (t) return [].concat(t.modules || []).some((m) => (typeof m === 'string' ? m : m && (m.ref || m.key || m.id)) === 'relationships'); } catch (e) { /* fall through */ }
  return ['character', 'fiend', 'god'].includes(id);
}
const relName = (r) => String(r && typeof r === 'object' ? r.name || '' : r || '').replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '').trim();
const relTypeOf = (r) => (r && typeof r === 'object' ? String(r.type || '') : '');
/** a note's relationships: target path → type */
function relMapOf(f) {
  const out = new Map(); for (const r of [].concat(fmOf(f)[relKey()] || [])) { const nm = relName(r); if (!nm) continue; const t = app().metadataCache.getFirstLinkpathDest(nm, f.path); if (t instanceof TFile && t.path !== f.path) out.set(t.path, relTypeOf(r)); }
  return out;
}
function relLinkTo(f, from) { try { const S = wkS(); if (S && S.link) return S.link(f, from.path); } catch (e) { /* */ } return `[[${app().metadataCache.fileToLinktext(f, from.path, true)}]]`; }
/** set (or, with type null, remove) B's relationship to A */
async function relSetOn(B, A, type, { onlyIf } = {}) {
  const key = relKey(); let changed = false;
  await setFm(B, (x) => {
    const list = [].concat(x[key] || []); const i = list.findIndex((r) => { const nm = relName(r); const t = nm && app().metadataCache.getFirstLinkpathDest(nm, B.path); return t && t.path === A.path; });
    if (type == null) { if (i >= 0 && (!onlyIf || lc(relTypeOf(list[i])) === lc(onlyIf))) { list.splice(i, 1); changed = true; } }
    else if (i < 0) { list.push({ name: relLinkTo(A, B), type }); changed = true; }
    else if (lc(relTypeOf(list[i])) !== lc(type) && !onlyIf) { list[i] = { name: typeof list[i] === 'object' ? list[i].name : list[i], type }; changed = true; }
    if (changed) { if (list.length) x[key] = list; else delete x[key]; }
  });
  return changed;
}
const _relSnap = new Map();
let _relBusy = Promise.resolve();
/** a note's relationships changed: mirror the change onto the other notes */
function relFromNote(f) {
  if (!HOST.world || !relTypeOk(f)) return;
  const cur = relMapOf(f); const prev = _relSnap.get(f.path); _relSnap.set(f.path, cur);
  if (!prev) return; // first look: only remember
  _relBusy = _relBusy.then(async () => {
    for (const [p, t] of cur) { if (prev.get(p) === t) continue; const B = app().vault.getAbstractFileByPath(p); if (!(B instanceof TFile) || !relTypeOk(B)) continue; const inv = relInverse(t); if (inv) await relSetOn(B, f, inv); }
    for (const [p, t] of prev) { if (cur.has(p)) continue; const B = app().vault.getAbstractFileByPath(p); if (!(B instanceof TFile)) continue; const inv = relInverse(t); if (inv) await relSetOn(B, f, null, { onlyIf: inv }); }
  }).catch(console.error);
}
/** start: every relationship gets its other side if missing; then remember what's there */
async function relBackfill() {
  const S = wkS(); if (!S) return 0; let n = 0;
  const notes = ['character', 'fiend', 'god'].flatMap((id) => { try { return S.notesOf(id) || []; } catch (e) { return []; } }).filter(relTypeOk);
  for (const A of notes) for (const [p, t] of relMapOf(A)) {
    const B = app().vault.getAbstractFileByPath(p); if (!(B instanceof TFile) || !relTypeOk(B)) continue; const inv = relInverse(t); if (!inv) continue;
    if (relMapOf(B).has(A.path)) continue; // never change a type the writer set on the other side
    if (await relSetOn(B, A, inv)) n++;
  }
  await new Promise((r) => setTimeout(r, 300));
  for (const A of notes) _relSnap.set(A.path, relMapOf(A));
  if (n) { notice(`Storyguild added ${n} missing reverse relationship${n === 1 ? '' : 's'} (e.g. a Parent now shows its Child).`, 7000); if (HOST.world) HOST.world.refreshSoon(200); }
  return n;
}

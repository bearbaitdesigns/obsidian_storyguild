/* =====================================================================
   Wordwright: import a language made with Vulgar (vulgarlang.com)
   ---------------------------------------------------------------------
   Vulgar's "Saving options" can download a language as a spreadsheet,
   an HTML file or a LaTeX (.tex) dictionary; it can also be copied as
   text. The importer reads any of these (and CSV/TSV/JSON in general):
     • it finds the dictionary: the word, its IPA, part of speech and
       English meaning, whatever the columns are called or ordered;
     • the writer checks a preview, can re-assign columns, then makes a
       new conlang or adds the words to an existing one (no duplicates);
     • the conlang's letters (consonants and vowels) come from the words,
       so Wordwright can coin more words in the same style.
   ===================================================================== */
const VG_POS = { n: 'noun', noun: 'noun', nn: 'noun', 'proper noun': 'noun', pn: 'noun', v: 'verb', vb: 'verb', verb: 'verb', vi: 'verb', vt: 'verb', aux: 'verb', 'aux v': 'verb', adj: 'adj', a: 'adj', adjective: 'adj', adv: 'adv', adverb: 'adv', pron: 'pron', pronoun: 'pron', prep: 'prep', preposition: 'prep', postp: 'prep', postposition: 'prep', adp: 'prep', conj: 'conj', conjunction: 'conj', num: 'num', numeral: 'num', number: 'num', det: 'particle', determiner: 'particle', art: 'particle', article: 'particle', part: 'particle', particle: 'particle', intj: 'particle', interj: 'particle', interjection: 'particle', excl: 'particle', cl: 'particle', classifier: 'particle', aff: 'particle', affix: 'particle', suff: 'particle', pref: 'particle' };
const VG_IPA_CHARS = /[ʃʒθðŋɲɾʔəɛɔæɪʊʌɑɒøœɐɣχħʕɸβʎʁɹɻɕʑʂʐɟɖɳɭːˈˌʰʷʲ̃]/;
const vgPos = (x) => { const k = String(x || '').toLowerCase().replace(/[.()]/g, '').trim(); return VG_POS[k] || (k ? VG_POS[k.split(/[\s,/]+/)[0]] || '' : ''); };
const vgIsPos = (x) => !!vgPos(x) && String(x).trim().length <= 16;
const VG_HOLD = /[\u25cc\u2b1a]/g; // Vulgar's "a letter goes here" placeholders
const vgClean = (s) => String(s ?? '').normalize('NFD').replace(VG_HOLD, '').normalize('NFC').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const vgStripIpa = (s) => vgClean(s).replace(/^[/[]+|[/\]]+$/g, '').trim();

/* ---------- reading the formats ---------- */
function vgParseDelimited(text) {
  const first = text.split(/\r?\n/).find((l) => l.trim()) || '';
  const delim = ['\t', ';', ','].map((d) => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"' && cell === '') { q = true; continue; }
    if (c === delim) { row.push(cell); cell = ''; continue; }
    if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); if (row.some((x) => x.trim())) rows.push(row); row = []; cell = ''; continue; }
    cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim())) rows.push(row);
  return rows.map((r) => r.map(vgClean));
}
/** which column holds what: from the header names, else from what's in the cells */
function vgGuessColumns(rows) {
  if (!rows.length) return { hasHeader: false, map: {} };
  const head = rows[0].map((x) => x.toLowerCase());
  const byName = { word: -1, ipa: -1, pos: -1, meaning: -1 };
  head.forEach((hname, i) => {
    if (byName.ipa < 0 && /\bipa\b|pronunc|phonetic|transcri/.test(hname)) byName.ipa = i;
    else if (byName.pos < 0 && /^pos$|part.?of.?speech|word ?class|^class$|^type$|categor|^lexical/.test(hname)) byName.pos = i;
    else if (byName.meaning < 0 && /english|meaning|definition|gloss|translation|^sense|natlang|^def/.test(hname)) byName.meaning = i;
    else if (byName.word < 0 && /^word$|conword|con.?lang|vulgar|lemma|headword|^entry|^term|native|romani[sz]|spelling|orthograph|^form$/.test(hname)) byName.word = i;
  });
  const named = Object.values(byName).filter((x) => x >= 0).length;
  if (named >= 2) { if (byName.word < 0) byName.word = head.findIndex((_, i) => !Object.values(byName).includes(i)); return { hasHeader: true, map: byName }; }
  // no usable header: look at the cells
  const body = rows.slice(0, 200); const n = Math.max(...body.map((r) => r.length));
  const stat = [...Array(n)].map((_, i) => { const cells = body.map((r) => r[i] || '').filter(Boolean); const k = cells.length || 1;
    return { i, ipa: cells.filter((c) => /^[/[].*[/\]]$/.test(c) || VG_IPA_CHARS.test(c)).length / k, pos: cells.filter(vgIsPos).length / k, words: cells.reduce((a, c) => a + c.split(' ').length, 0) / k, filled: cells.length / body.length }; });
  const map = { word: -1, ipa: -1, pos: -1, meaning: -1 }; const used = new Set();
  const pick = (key, score, min) => { const best = stat.filter((s) => !used.has(s.i) && s.filled > 0.3).sort((a, b) => score(b) - score(a))[0]; if (best && score(best) >= min) { map[key] = best.i; used.add(best.i); } };
  pick('ipa', (s) => s.ipa, 0.5); pick('pos', (s) => s.pos, 0.6);
  const rest = stat.filter((s) => !used.has(s.i) && s.filled > 0.3);
  if (rest.length) { map.word = rest[0].i; used.add(rest[0].i); }
  pick('meaning', (s) => s.words + s.filled, 0);
  return { hasHeader: false, map };
}
function vgRowsToEntries(rows, map, hasHeader) {
  const out = []; let skipped = 0;
  for (const r of rows.slice(hasHeader ? 1 : 0)) {
    const word = vgClean(r[map.word]); const meaning = vgClean(r[map.meaning]);
    if (!word || !meaning) { skipped++; continue; }
    out.push({ word, ipa: map.ipa >= 0 ? vgStripIpa(r[map.ipa]) : '', pos: map.pos >= 0 ? vgPos(r[map.pos]) : '', posRaw: map.pos >= 0 ? vgClean(r[map.pos]) : '', meaning });
  }
  return { entries: out, skipped };
}
/** "word /ipa/ n. meaning", "word [ipa] (v) meaning", "word — meaning", "word: meaning" */
function vgParseLines(lines) {
  const out = []; let skipped = 0;
  for (const raw of lines) {
    const ln = vgClean(raw); if (!ln || ln.length > 400) continue;
    let m = ln.match(/^(.+?)\s+([/[][^/\]]+[/\]])\s*(?:\(?([A-Za-z][\w .]{0,14}?)\.?\)?\s+)?(.+)$/);
    if (m && vgIsPos(m[3] || '')) { out.push({ word: m[1], ipa: vgStripIpa(m[2]), pos: vgPos(m[3]), posRaw: m[3], meaning: m[4] }); continue; }
    if (m) { const rest = (m[3] ? m[3] + ' ' : '') + m[4]; const pm = rest.match(/^\(?([A-Za-z]{1,6})\.?\)?\s+(.+)$/); if (pm && vgIsPos(pm[1])) out.push({ word: m[1], ipa: vgStripIpa(m[2]), pos: vgPos(pm[1]), posRaw: pm[1], meaning: pm[2] }); else out.push({ word: m[1], ipa: vgStripIpa(m[2]), pos: '', posRaw: '', meaning: rest }); continue; }
    m = ln.match(/^([^\s:=—–-][^:=—–]*?)\s*(?:[:=—–]|\s-\s)\s*(?:\(?([A-Za-z]{1,6})\.?\)?\s+)?(.+)$/);
    if (m && m[1].split(' ').length <= 3) { const p = m[2] && vgIsPos(m[2]); out.push({ word: m[1], ipa: '', pos: p ? vgPos(m[2]) : '', posRaw: p ? m[2] : '', meaning: p ? m[3] : (m[2] ? m[2] + ' ' : '') + m[3] }); continue; }
    skipped++;
  }
  return { entries: out, skipped };
}
function vgParseHtml(text) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  const name = vgClean((doc.querySelector('h1') || doc.querySelector('title') || {}).textContent || '');
  let best = null;
  for (const t of doc.querySelectorAll('table')) {
    const rows = [...t.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('th,td')].map((c) => vgClean(c.textContent)));
    if (rows.length < 3) continue; const g = vgGuessColumns(rows);
    if (g.map.word >= 0 && g.map.meaning >= 0) { const r = vgRowsToEntries(rows, g.map, g.hasHeader); if (!best || r.entries.length > best.res.entries.length) best = { rows, g, res: r }; }
  }
  if (best && best.res.entries.length >= 5) return { name, rows: best.rows, guess: best.g, ...best.res, format: 'HTML (table)' };
  const blocks = [...doc.body.querySelectorAll('p, li, dd, div, tr')].filter((e) => !e.querySelector('p, li, div, table, tr')).map((e) => e.textContent);
  return { name, ...vgParseLines(blocks), format: 'HTML' };
}
function vgParseTex(text) {
  const t = text.replace(/(^|[^\\])%.*$/gm, '$1');
  const calls = {}; const re = /\\([A-Za-z@]+)\*?\s*((?:\{(?:[^{}]|\{[^{}]*\})*\}\s*){3,6})/g; let m;
  while ((m = re.exec(t))) { const args = []; m[2].replace(/\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, a) => { args.push(vgClean(a.replace(/\\[A-Za-z]+\s*/g, '').replace(/[{}]/g, ''))); return ''; }); (calls[m[1]] = calls[m[1]] || []).push(args); }
  const top = Object.entries(calls).filter(([k]) => !/^(begin|end|newcommand|renewcommand|setlength|definecolor|multicolumn|usepackage)$/.test(k)).sort((a, b) => b[1].length - a[1].length)[0];
  if (top && top[1].length >= 5) { const rows = top[1]; const g = vgGuessColumns(rows); return { name: '', rows, guess: g, ...vgRowsToEntries(rows, g.map, false), format: `LaTeX (\\${top[0]})` }; }
  const plain = t.replace(/\\[A-Za-z]+\*?(\[[^\]]*\])?/g, ' ').replace(/[{}]/g, ' ');
  return { name: '', ...vgParseLines(plain.split(/\\\\|\n/)), format: 'LaTeX' };
}
function vgParseJson(text) {
  let data; try { data = JSON.parse(text); } catch (e) { return null; }
  if (data && typeof data === 'object' && data.words && typeof data.words.value === 'string' && (data.anglicizedName || data.settingsVersion || data.derivedWords)) return vgParseVulgarSave(data);
  let best = [];
  const walk = (x, depth) => { if (depth > 6 || !x || typeof x !== 'object') return; if (Array.isArray(x) && x.length && x.every((y) => y && typeof y === 'object' && !Array.isArray(y))) { if (x.length > best.length) best = x; } for (const v of Object.values(x)) walk(v, depth + 1); };
  walk(data, 0); if (!best.length) return null;
  const keys = [...new Set(best.flatMap((o) => Object.keys(o)))]; const rows = [keys, ...best.map((o) => keys.map((k) => (typeof o[k] === 'object' ? '' : String(o[k] ?? ''))))];
  const g = vgGuessColumns(rows); return { name: vgClean(data.name || data.languageName || data.title || ''), rows, guess: g, ...vgRowsToEntries(rows, g.map, true), format: 'JSON' };
}
/* ---------- Vulgar's own save file (.vulgar / .txt): settings + dictionary + derived words + grammar ---------- */
const VG_VOWEL_END = /[aeiouyàèìòùáéíóúâêîôûäëïöüāēīōūæøœə]$/i;
const vgVal = (d, k) => (d && d[k] && typeof d[k] === 'object' ? d[k].value ?? d[k].radioID ?? '' : '');
/** "IF V# THEN -d ELSE -ud" / "-àd" / "ka-" applied to a word */
function vgApplyAffix(word, rule) {
  let r = String(rule || '').trim(); const m = r.match(/^IF\s+V#\s+THEN\s+(\S+)\s+ELSE\s+(\S+)$/i);
  if (m) r = VG_VOWEL_END.test(word) ? m[1] : m[2];
  if (!r || r === '-') return word;
  if (r.startsWith('-')) return word + r.slice(1);
  if (r.endsWith('-')) return r.slice(0, -1) + word;
  return word + r;
}
/** Wordwright's affix (the form after a consonant) and a note on the vowel form */
function vgAffixInfo(rule) { const m = String(rule || '').trim().match(/^IF\s+V#\s+THEN\s+(\S+)\s+ELSE\s+(\S+)$/i); if (m) return { affix: m[2], note: `${m[1]} after a vowel` }; return { affix: String(rule || '').trim(), note: '' }; }
/* ---------- Vulgar's spelling rules: IPA → spelled word ----------
   One rule per line, applied top to bottom:  A > B   A > B / X_Y   A > B | C (first spelling kept)
   {a,e,i} sets, # word edge, V / C any vowel / consonant, ! not, "__" doubles, "◌̯ >" drops a mark. */
const VG_IPA_V = new Set([...'aeiouyæøœɑɒɐəɛɜɪɨɔʊʌɯɤʉɵɘɞɶ']);
const vgIsV = (ch) => VG_IPA_V.has(String(ch || '').normalize('NFD')[0]);
const vgIsC = (ch) => !!ch && /\p{L}/u.test(ch) && !vgIsV(ch);
/** split into letters, each with its combining marks and length mark */
function vgUnits(str) { const out = []; for (const ch of [...String(str).normalize('NFD')]) { if (out.length && /[̀-ͯ᪰-᫿᷀-᷿ːˑ]/.test(ch)) out[out.length - 1] += ch; else out.push(ch); } return out; }
/** a pattern ("{a,e}r", "#", "V", "(C)", "C*") → tokens: { set } literal options, or { k: '#'|'V'|'C'|'X' }; opt / star flags */
function vgPattern(src) {
  const toks = []; const s2 = String(src || '').normalize('NFD').replace(/[◌∅]/g, ''); let i = 0; let optDepth = 0;
  const MARK = /[̀-ͯ᪰-᫿᷀-᷿ːˑ₀-₉]/;
  while (i < s2.length) {
    const c = s2[i];
    if (c === '(') { optDepth++; i++; continue; }
    if (c === ')') { optDepth = Math.max(0, optDepth - 1); i++; continue; }
    if (c === '*') { if (toks.length) toks[toks.length - 1].star = true; i++; continue; }
    if (c === '{') { const j = s2.indexOf('}', i); const set = s2.slice(i + 1, j < 0 ? undefined : j).split(',').map((x) => x.trim()).filter((x) => x !== ''); toks.push({ set, opt: optDepth > 0 }); i = j < 0 ? s2.length : j + 1; continue; }
    if (c === '#' || c === '$') { toks.push({ k: '#', opt: optDepth > 0 }); i++; if (s2[i] === '#') i++; continue; }
    if (/[VCXD]/.test(c) && !MARK.test(s2[i + 1] || '')) { toks.push({ k: c === 'D' ? 'X' : c, opt: optDepth > 0 }); i++; while (/[₀-₉0-9]/.test(s2[i] || '')) i++; continue; }
    if (/\s|\+/.test(c)) { i++; continue; }
    let u = c; i++; while (i < s2.length && MARK.test(s2[i])) { u += s2[i]; i++; }
    toks.push({ set: [u], opt: optDepth > 0 });
  }
  return toks;
}
/** how long a run of tokens matches from pos (dir 1 = rightwards, -1 = leftwards ending at pos); -1 if not */
function vgMatchAt(text, pos, toks, dir) {
  const seq = dir > 0 ? toks : toks.slice().reverse();
  const one = (t, p) => { // lengths this token can take at p
    if (t.k === '#') return (dir > 0 ? p === text.length : p === 0) ? [0] : [];
    if (t.k) { const u = vgUnitAt(text, p, dir); if (!u) return []; const ok = t.k === 'V' ? vgIsV(u) : t.k === 'C' ? vgIsC(u) : /\p{L}/u.test(u); return ok ? [u.length] : []; }
    const out = []; for (const o of t.set) { if (dir > 0 ? text.startsWith(o, p) : (p - o.length >= 0 && text.slice(p - o.length, p) === o)) out.push(o.length); } return out.sort((a, b) => b - a);
  };
  const go = (k, p) => {
    if (k === seq.length) return p;
    const t = seq[k]; const tries = [];
    if (t.star) { let q = p; const steps = [q]; for (let n = 0; n < 40; n++) { const l = one(t, q); if (!l.length || !l[0]) break; q += dir * l[0]; steps.push(q); } for (const q2 of steps.reverse()) tries.push(q2); }
    else { for (const l of one(t, p)) tries.push(p + dir * l); if (t.opt) tries.push(p); }
    for (const q of tries) { const r = go(k + 1, q); if (r >= 0) return r; }
    return -1;
  };
  const end = go(0, pos); return end < 0 ? -1 : Math.abs(end - pos);
}
function vgUnitAt(text, p, dir) { const M = /[̀-ͯ᪰-᫿᷀-᷿ːˑ]/; if (dir > 0) { let u = text[p] || ''; let q = p + 1; while (q < text.length && M.test(text[q])) { u += text[q]; q++; } return u; } let q = p - 1; let u = ''; while (q >= 0 && M.test(text[q])) { u = text[q] + u; q--; } return q >= 0 ? text[q] + u : ''; }
function vgParseRules(src) {
  const out = [];
  for (const ln of String(src || '').split(/\r?\n/)) {
    const t0 = ln.trim(); if (!t0 || t0.startsWith('//') || t0.startsWith('"') || /^IF\b/i.test(t0)) continue;
    const m = t0.match(/^(.*?)\s*(>>|<<|>|→)\s*(.*?)\s*(?:\/\s*(.*))?$/); if (!m || !m[1].trim()) continue;
    const target = vgPattern(m[1]); if (!target.length) continue;
    const rep = m[3].split('|')[0].replace(/\*\d+$/, '').replace(/[∅\u25cc\u2b1a]/g, '').trim(); // ◌ only stands for the letter a mark sits on
    const envs = []; let negs = [];
    if (m[4]) for (const part of m[4].trim().split(/\s+(?=!?[^\s]*_)/)) { let e = part.trim(); if (!e.includes('_')) continue; const neg = e.startsWith('!'); if (neg) e = e.slice(1); const [bf, af] = e.split('_'); (neg ? negs : envs).push({ before: vgPattern(bf), after: vgPattern(af) }); }
    out.push({ target, rep: rep.normalize('NFD'), envs, negs, only: m[2] === '<<' ? 'first' : m[2] === '>>' ? 'last' : '' });
  }
  return out;
}
function vgSpell(ipa, rules) {
  let w = String(ipa || '').normalize('NFD').replace(/[ˈˌ.​⁠]/g, '');
  for (const r of rules) {
    const hits = []; let i = 0;
    while (i < w.length) {
      const len = vgMatchAt(w, i, r.target, 1);
      if (len > 0) {
        const env = (e) => vgMatchAt(w, i, e.before, -1) >= 0 && vgMatchAt(w, i + len, e.after, 1) >= 0;
        if ((!r.envs.length || r.envs.some(env)) && !r.negs.some(env)) { hits.push([i, len]); i += len; continue; }
      }
      i++;
    }
    const use = r.only === 'first' ? hits.slice(0, 1) : r.only === 'last' ? hits.slice(-1) : hits;
    for (const [at, len] of use.slice().reverse()) { const hit = w.slice(at, at + len); const out = r.rep === '__' ? hit + hit : r.rep.replace(/(^|[^_])_(?!_)/g, `$1${hit}`); w = w.slice(0, at) + out + w.slice(at + len); }
  }
  return w.replace(VG_HOLD, '').normalize('NFC'); // a stray placeholder never stays in a word
}
function vgParseVulgarSave(d) {
  const name = vgClean(vgVal(d, 'anglicizedName') || vgVal(d, 'ipaLangName'));
  const genders = String(vgVal(d, 'nounGenders') || '').split(/\r?\n|,/).map(vgClean).filter(Boolean);
  const gShort = (i) => { const g = (genders[i] || '').toLowerCase(); return g.startsWith('masc') ? 'm' : g.startsWith('fem') ? 'f' : g.startsWith('neu') ? 'n' : String(i + 1); };
  const posOf = (p) => { const k = String(p || '').trim().toLowerCase(); if (k === 'nm') return ['noun', gShort(0)]; if (k === 'nf') return ['noun', gShort(1)]; if (k === 'nnt' || k === 'nn') return ['noun', gShort(2)]; return [vgPos(k) || (k ? 'particle' : 'noun'), '']; };
  const clean = (w) => String(w || '').normalize('NFD').replace(VG_HOLD, '').normalize('NFC').replace(/[ˈˌ⁠​­]/g, '').trim();
  const spellOn = String(vgVal(d, 'spellingCheck')) !== 'false' && String(vgVal(d, 'removeAllSpelling')) !== 'true';
  const rules = spellOn ? vgParseRules(vgVal(d, 'spellingRules')) : [];
  const spell = (ipa) => (rules.length ? vgSpell(ipa, rules) : clean(ipa));
  const raw = String(vgVal(d, 'words') || '').normalize('NFC').split(/\r?\n/).map((ln) => ln.match(/^(.+?)\s*:\s*([^=]*?)\s*=\s*(.*)$/)).filter(Boolean).map((m) => ({ en: vgClean(m[1]), posRaw: vgClean(m[2]), con: m[3].trim() }));
  const hw = new Map(); for (const x of raw) for (const y of x.en.toLowerCase().split(/\s*,\s*/).map((z) => z.replace(/\s*\(.*\)$/, ''))) hw.set(y, (hw.get(y) || 0) + 1);
  const headwords = { has: (k) => (hw.get(k) || 0) > 0, other: (k) => (hw.get(k) || 0) > 1 };
  const entries = []; const swapped = [];
  for (const x of raw) {
    const irr = x.con.match(/<([^>]+)>/); if (irr) x.con = x.con.replace(/<[^>]*>/, '').trim();
    let en = x.en, con = clean(x.con); if (!con) continue;
    // a line typed the other way round (word : pos = meaning): the right-hand side reads as English
    let maybe = false;
    if (!/\s/.test(en) && !headwords.other(en.toLowerCase())) {
      if (/\s/.test(con)) { [en, con] = [con, en]; swapped.push(con); }       // "kark = great warrior": clearly the wrong way round
      else if (headwords.has(con.toLowerCase()) && !/^[A-Z]/.test(en)) maybe = true; // "kark = great" or "car = cake"? the writer decides
    }
    const ipa = con === clean(x.con) ? x.con.normalize('NFC').replace(/[\u2060\u200b\u00ad]/g, '') : con; // the pronunciation as Vulgar keeps it
    const [pos, gender] = posOf(x.posRaw); const e = { word: irr ? vgClean(irr[1]) : spell(ipa), ipa: ipa.replace(/[ˈˌ]/g, (m) => m), _ipa: clean(ipa), pos, posRaw: x.posRaw, meaning: en }; if (gender) e.gender = gender; if (maybe) e.maybeSwapped = true; entries.push(e);
  }
  // derived words: built from the dictionary with Vulgar's affixes and compounds
  const affixRules = {}; for (const ln of String(vgVal(d, 'derivationalAffixes') || '').split(/\r?\n/)) { const m = ln.match(/^\s*([A-Z0-9.]+)\s*=\s*(.+)$/); if (m) affixRules[m[1]] = m[2].trim(); }
  const keyOf = (s) => s.toLowerCase().replace(/_/g, ' ').trim();
  const lookup = new Map(); const remember = (meaning, pos, word) => { for (const part of meaning.toLowerCase().split(/\s*,\s*/)) { for (const k of [part, part.replace(/\s*\(.*\)$/, '')]) { if (!lookup.has(k)) lookup.set(k, []); lookup.get(k).push({ pos, word }); } } };
  for (const e of entries) remember(e.meaning, e.pos, e._ipa);
  const find = (ref) => { const m = ref.match(/^(.+?)(?::(n|v|adj|adv|prep|pron|det|num|conj))?$/); const k = keyOf(m[1]); const want = m[2] ? (m[2] === 'n' ? 'noun' : vgPos(m[2])) : ''; const hits = lookup.get(k) || []; const h = (want && hits.find((x) => x.pos === want)) || hits[0]; return h ? h.word : null; };
  const build = (formula) => {
    let out = '';
    for (const tok of formula.trim().split(/\s+/)) {
      const parts = tok.split('-'); let word = ''; const affixes = [];
      for (const pt of parts) { if (/^[A-Z][A-Z0-9.]*$/.test(pt) && affixRules[pt] !== undefined) affixes.push(pt); else { const w = find(pt); if (w == null) return null; word += w; } }
      for (const a of affixes) word = vgApplyAffix(word, affixRules[a]);
      out += word;
    }
    return out || null;
  };
  const pending = String(vgVal(d, 'derivedWords') || '').normalize('NFC').split(/\r?\n/).map((ln) => ln.match(/^(.+?)\s*:\s*([^=]*?)\s*=\s*(.+)$/)).filter(Boolean).map((m) => ({ en: vgClean(m[1]), posRaw: vgClean(m[2]), f: m[3].trim() }));
  const derived = []; let left = pending;
  for (let pass = 0; pass < 4 && left.length; pass++) {
    const next = [];
    for (const x of left) { const w = build(x.f); if (!w) { next.push(x); continue; } const [pos, gender] = posOf(x.posRaw); const e = { word: spell(w), ipa: w, _ipa: w, pos, posRaw: x.posRaw, meaning: x.en, derived: x.f }; if (gender) e.gender = gender; derived.push(e); remember(e.meaning, e.pos, w); }
    left = next;
  }
  // stress: where the ˈ falls in multi-syllable words
  const tally = { first: 0, last: 0, penult: 0 };
  for (const x of raw) { const w = x.con; if (!w.includes('ˈ')) continue; const syl = (w.replace(/[ˈˌ]/g, '').toLowerCase().match(/[aeiouyàèìòùáéíóúâêîôûäëïöü]+/g) || []).length; if (syl < 3) continue; const before = (w.split('ˈ')[0].toLowerCase().match(/[aeiouyàèìòùáéíóúâêîôûäëïöü]+/g) || []).length; if (before === 0) tally.first++; else if (before === syl - 1) tally.last++; else if (before === syl - 2) tally.penult++; }
  const stress = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]; const two = raw.filter((x) => x.con.includes('ˈ') && (x.con.replace(/[ˈˌ]/g, '').match(/[aeiouyàèìòùáéíóúâêîôûäëïöü]+/gi) || []).length === 2); const twoLast = two.filter((x) => (x.con.split('ˈ')[0].match(/[aeiouyàèìòùáéíóúâêîôûäëïöü]+/gi) || []).length === 1).length;
  const stressMode = stress[1] ? stress[0] : two.length ? (twoLast > two.length / 2 ? 'last' : 'first') : '';
  // grammar tables (Vulgar's grammar editor): endings for tense, number, person, gender…
  const gtext = Array.isArray((d.grammarEditor || {}).ops) ? d.grammarEditor.ops.map((o) => (typeof o.insert === 'string' ? o.insert : '')).join('') : '';
  const affixes = []; let gpos = '', rows = [];
  for (const ln of gtext.split('\n')) {
    let m = ln.match(/^part-of-speech\s*=\s*(.+)$/i); if (m) { gpos = vgPos(m[1]) || m[1].trim(); continue; }
    m = ln.match(/^rows\s*=\s*(.+)$/i); if (m) { rows = m[1].split('/').map((r) => vgClean(r)); continue; }
    m = ln.match(/^\s*([A-Za-z0-9]+)\s*~\s*(.*?)\s*=\s*(.*)$/); if (!m || !m[3].trim()) continue;
    const code = m[1]; const row = rows.find((r) => (r.replace(/[^A-Z0-9]/g, '') || r.split(' ')[0].replace(/\D/g, '')) === code.toUpperCase() || r.toLowerCase().startsWith(code.toLowerCase())) || code;
    const label = /^\d/.test(row) ? row.toLowerCase() : row.toLowerCase().replace(/^past$/, 'past tense').replace(/^future$/, 'future tense').replace(/^present$/, 'present tense');
    const info = vgAffixInfo(m[3]); if (!info.affix || info.affix === '-') continue;
    const sp = (a) => a.replace(/[^-]+/, (body) => spell(body)); info.affix = sp(info.affix); if (info.note) info.note = info.note.replace(/^(\S+)/, (a) => sp(a));
    affixes.push({ affix: info.affix, meaning: `${label}${gpos ? ` (${gpos === 'noun' ? 'nouns' : gpos === 'verb' ? 'verbs' : gpos === 'adj' ? 'describing words' : gpos})` : ''}${info.note ? ` · ${info.note}` : ''}`, type: info.affix.endsWith('-') ? 'prefix' : 'suffix' });
  }
  const wo = vgVal(d, 'wordOrder'); const adj = String(vgVal(d, 'adjectiveOrder'));
  return { name, entries: [...entries, ...derived], skipped: 0, format: 'Vulgar save file', spelled: rules.length, vulgar: {
    genders: genders.map((g, i) => ({ name: g.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/(?<=\w)T(?=er\b)/, 't'), short: gShort(i), marker: '', type: 'suffix' })),
    affixes, wordOrder: /^[SOV]{3}$/.test(wo) ? wo : '', adjPos: /after/i.test(adj) ? 'After the noun (house red)' : /before/i.test(adj) ? 'Before the noun (red house)' : '', stress: stressMode,
    base: entries.length, derived: derived.length, unbuilt: left.map((x) => x.en), swapped, maybe: entries.filter((e) => e.maybeSwapped) } };
}
/** read a Vulgar export (or any word list) */
function vgParse(text, fileName = '') {
  const ext = (fileName.split('.').pop() || '').toLowerCase(); const t = String(text || '').replace(/^﻿/, '');
  let r = null;
  if (ext === 'json' || ext === 'vulgar' || /^\s*[{[]/.test(t)) r = vgParseJson(t);
  if (!r && (ext === 'html' || ext === 'htm' || /<\/?(html|table|body|div|p)\b/i.test(t.slice(0, 4000)))) r = vgParseHtml(t);
  if (!r && (ext === 'tex' || /\\(documentclass|begin\{document\}|section\{)/.test(t))) r = vgParseTex(t);
  if (!r) { const rows = vgParseDelimited(t); const cols = rows.length ? rows[0].length : 0;
    if (cols >= 2 && rows.filter((x) => x.length === cols).length >= rows.length * 0.7) { const g = vgGuessColumns(rows); r = { name: '', rows, guess: g, ...vgRowsToEntries(rows, g.map, g.hasHeader), format: ext === 'tsv' || t.includes('\t') ? 'TSV' : 'CSV' }; }
    else r = { name: '', ...vgParseLines(t.split(/\r?\n/)), format: 'Text' }; }
  if (!r.name && fileName) r.name = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\b(dictionary|lexicon|vulgar|export)\b/gi, '').trim();
  return r;
}
/** tidy entries for Wordwright: verbs lose "to ", duplicates go, letters are counted */
function vgFinish(entries) {
  const seen = new Set(); const out = [];
  for (const e of entries) {
    const word = vgClean(e.word).replace(/^[*†]+/, ''); let meaning = vgClean(e.meaning).replace(/\s*\[[^\]]*\]$/, '');
    if (!word || !meaning) continue;
    if (e.pos === 'verb') meaning = meaning.replace(/^to\s+/i, '').replace(/([,;]\s*)to\s+/gi, '$1');
    const k = word.toLowerCase() + '|' + meaning.toLowerCase(); if (seen.has(k)) continue; seen.add(k);
    const x = { word, pos: e.pos || 'noun', meaning }; if (e.ipa) x.ipa = e.ipa; if (e.gender) x.gender = e.gender; out.push(x);
  }
  return out;
}
function vgLetters(entries) {
  const V = /^[aeiouyæøœɑɛɔəɪʊɒʌɨʉ]$/; const vow = new Set(), con = new Set();
  for (const e of entries) for (const ch of [...e.word.toLowerCase()]) { if (!/[\p{L}'ʼ’]/u.test(ch)) continue; const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, ''); (V.test(base) ? vow : con).add(ch); }
  const syl = entries.map((e) => (e.word.toLowerCase().match(/[aeiouyæøœɑɛɔəɪʊáéíóúàèìòùâêîôûäëïöüāēīōū]+/g) || []).length).filter(Boolean).sort((a, b) => a - b);
  return { consonants: [...con].sort().join(' '), vowels: [...vow].sort().join(' '), maxSyl: syl.length ? Math.min(4, Math.max(2, syl[Math.floor(syl.length * 0.9)])) : 2 };
}

/* ---------- the import window ---------- */
class VulgarImportModal extends ob.Modal {
  constructor(target) { super(app()); this.target = target || null; this.res = null; this.text = ''; this.fileName = ''; }
  onOpen() { this.modalEl.addClass('vg-modal'); this.titleEl.setText(`Import a language from Vulgar (Storyguild ${SG?.manifest?.version || ''})`); this.draw(); }
  async readFile() {
    const [file] = await chooseLocalFiles('.csv,.tsv,.txt,.html,.htm,.tex,.json,.vulgar', false); if (!file) return;
    this.fileName = file.name; this.text = await file.text(); this.parse();
  }
  parse() { this.res = vgParse(this.text, this.fileName); this.name = this.name || this.res.name || 'Imported language'; this.draw(); }
  remap(key, i) { const r = this.res; r.guess.map[key] = i; Object.assign(r, vgRowsToEntries(r.rows, r.guess.map, r.guess.hasHeader)); this.draw(); }
  draw() {
    const c = this.contentEl; c.empty();
    const pasted = el('textarea', { class: 'vg-paste', rows: 4, placeholder: 'Or paste the dictionary here (copied from Vulgar, or a spreadsheet)…' });
    put(c, el('p', { class: 'ds-hint' }, 'In Vulgar, open ', el('b', {}, 'Saving options › Save this language'), ' and download it as a spreadsheet, an HTML file or a PDF (.tex) file. Choose that file here, or paste the dictionary.'),
      el('div', { class: 'ds-row' }, btn('📂 Choose a file…', () => this.readFile(), 'mod-cta'), this.fileName ? el('span', { class: 'ds-hint' }, this.fileName) : null),
      pasted, el('div', { class: 'ds-row' }, btn('Read pasted text', () => { if (!pasted.value.trim()) return; this.fileName = ''; this.text = pasted.value; this.parse(); })));
    const r = this.res; if (!r) return;
    const vg = r.vulgar; if (vg && this.withDerived === undefined) this.withDerived = true;
    const words = vgFinish(vg && !this.withDerived ? r.entries.filter((e) => !e.derived) : r.entries);
    put(c, el('h4', { class: 'vg-h' }, `${words.length} word${words.length === 1 ? '' : 's'} found`, el('small', {}, ` · read as ${r.format}${r.skipped ? ` · ${r.skipped} line${r.skipped === 1 ? '' : 's'} skipped (no word or meaning)` : ''}`)));
    if (vg) {
      const bits = [`${vg.base} dictionary words`, vg.derived ? `${vg.derived} derived words built with ${r.name || 'the language'}’s affixes and compounds` : '', vg.genders.length ? `${vg.genders.length} noun genders (${vg.genders.map((g) => g.name).join(', ')})` : '', vg.affixes.length ? `${vg.affixes.length} word endings from the grammar tables` : '', vg.wordOrder ? `word order ${vg.wordOrder}` : '', vg.adjPos ? (/after/i.test(vg.adjPos) ? 'describing words after the noun' : 'describing words before the noun') : '', vg.stress ? `stress on the ${vg.stress === 'penult' ? 'second-to-last' : vg.stress} syllable` : ''].filter(Boolean);
      const cb = el('input', { type: 'checkbox', checked: this.withDerived !== false }); cb.addEventListener('change', () => { this.withDerived = cb.checked; this.draw(); });
      put(c, el('div', { class: 'vg-extra' }, el('div', {}, 'From the save file: ', bits.join(' · '), '.'),
        vg.derived ? el('label', { class: 'vg-check' }, cb, ` Include the ${vg.derived} derived words`) : null,
        vg.unbuilt.length ? el('div', { class: 'ds-hint' }, `${vg.unbuilt.length} derived word${vg.unbuilt.length === 1 ? '' : 's'} couldn’t be built (a part isn’t in the dictionary): ${vg.unbuilt.slice(0, 8).join(', ')}${vg.unbuilt.length > 8 ? '…' : ''}.`) : null,
        vg.swapped.length ? el('div', { class: 'ds-hint' }, `${vg.swapped.length} line${vg.swapped.length === 1 ? ' was' : 's were'} written the other way round in Vulgar (word : meaning) and ${vg.swapped.length === 1 ? 'was' : 'were'} turned around: ${vg.swapped.slice(0, 6).join(', ')}.`) : null,
        vg.maybe.length ? el('details', { class: 'vg-maybe', open: vg.maybe.some((e) => e.flipped) }, el('summary', {}, `${vg.maybe.length} line${vg.maybe.length === 1 ? '' : 's'} might be written the other way round (tick to turn around)`),
          el('div', { class: 'ds-hint' }, 'Shown as Vulgar has them: word = meaning. In each, the word also reads as an English word from the dictionary. Most are right (cake = “car” is a real word); tick only the ones typed backwards, like great = “kark”, and it becomes kark = “great”.'),
          el('div', { class: 'vg-maybe-list' }, vg.maybe.map((e) => { const cb2 = el('input', { type: 'checkbox', checked: !!e.flipped }); cb2.addEventListener('change', () => { [e.word, e.meaning] = [e.meaning, e.word]; e.flipped = cb2.checked; if (e.flipped) { e._keepIpa = e.ipa; delete e.ipa; } else if (e._keepIpa) e.ipa = e._keepIpa; this.draw(); });
            return el('label', { title: e.flipped ? 'Turned around' : 'As written in Vulgar' }, cb2, el('b', {}, ` ${e.flipped ? e.meaning : e.word}`), ` = “${e.flipped ? e.word : e.meaning}”`); }))) : null));
    }
    if (r.rows && r.guess) {
      const cols = Math.max(...r.rows.slice(0, 50).map((x) => x.length)); const head = r.guess.hasHeader ? r.rows[0] : [...Array(cols)].map((_, i) => `Column ${i + 1}`);
      const sel = (key, label) => { const s = el('select', { class: 'dropdown' }, el('option', { value: '-1' }, '—'), head.map((h, i) => el('option', { value: String(i), selected: r.guess.map[key] === i }, `${h || 'Column ' + (i + 1)}${!r.guess.hasHeader && r.rows[0][i] ? ` (e.g. ${String(r.rows[0][i]).slice(0, 18)})` : ''}`))); s.addEventListener('change', () => this.remap(key, Number(s.value))); return el('label', { class: 'vg-map' }, el('span', {}, label), s); };
      put(c, el('div', { class: 'vg-maps' }, sel('word', 'Word'), sel('meaning', 'English meaning'), sel('pos', 'Part of speech'), sel('ipa', 'IPA')));
    }
    const hasIpa = words.some((e) => e.ipa); const gname = (e) => (vg && e.gender ? (vg.genders.find((g) => g.short === e.gender) || {}).name || e.gender : '');
    if (words.length) put(c, el('div', { class: 'vg-preview' }, el('table', {}, el('thead', {}, el('tr', {}, ['Word', hasIpa ? 'IPA' : null, 'Part of speech', 'Meaning'].filter(Boolean).map((x) => el('th', {}, x)))),
      el('tbody', {}, words.slice(0, 12).map((e) => el('tr', {}, el('td', {}, e.word), hasIpa ? el('td', {}, e.ipa ? `/${e.ipa}/` : '') : null, el('td', {}, e.pos + (gname(e) ? ` (${gname(e).toLowerCase()})` : '')), el('td', {}, e.meaning))))), words.length > 12 ? el('div', { class: 'ds-hint' }, `…and ${words.length - 12} more`) : null));
    else { put(c, el('p', { class: 'ds-hint' }, 'No words could be read. If this is a spreadsheet, pick the Word and Meaning columns above; otherwise try another of Vulgar’s download formats.')); return; }
    const conl = (WorldkeeperModule.storyguild.WW ? WorldkeeperModule.storyguild.conlangs() : []);
    const dest = el('select', { class: 'dropdown' }, el('option', { value: '' }, '✳ A new conlang'), conl.map((f) => el('option', { value: f.path, selected: this.target && this.target.path === f.path }, `Add to ${f.basename}`)), conl.length ? el('optgroup', { label: 'Replace (re-import)' }, conl.map((f) => el('option', { value: 'replace:' + f.path }, `Replace the words in ${f.basename}`))) : null);
    const nm = el('input', { type: 'text', value: this.name || '' }); nm.addEventListener('input', () => { this.name = nm.value; });
    const nameRow = el('label', { class: 'vg-map' }, el('span', {}, 'Name'), nm);
    dest.addEventListener('change', () => { nameRow.style.display = dest.value ? 'none' : ''; warn.style.display = dest.value.startsWith('replace:') ? '' : 'none'; });
    if (dest.value) nameRow.style.display = 'none';
    const warn = el('div', { class: 'ds-hint vg-warn', style: { display: 'none' } }, 'Replaces that conlang’s whole word list (and its word endings, letters and word order) with this import. Its notes, phrasebook, names and links stay.');
    put(c, el('div', { class: 'vg-maps' }, el('label', { class: 'vg-map' }, el('span', {}, 'Import into'), dest), nameRow), warn,
      el('div', { class: 'ds-row vg-go' }, btn(`Import ${words.length} words`, async (ev) => { ev.target.disabled = true; try { await this.run(words, dest.value, nm.value.trim()); } finally { ev.target.disabled = false; } }, 'mod-cta')));
  }
  async run(words, destPath, name) {
    const api = WorldkeeperModule.storyguild; const W = api.WW; if (!W) { notice('Turn on the Worldkeeper section to use Wordwright.'); return; }
    if (destPath && destPath.startsWith('replace:')) {
      const f = app().vault.getAbstractFileByPath(destPath.slice(8)); const vg = this.res && this.res.vulgar; const L = vgLetters(words);
      await api.S.write(f, (x) => { x.lexicon = words; if (vg) { x.affixes = vg.affixes; if (vg.wordOrder) x.wordOrder = vg.wordOrder; } x.phonology = Object.assign({}, x.phonology || {}, { consonants: L.consonants, vowels: L.vowels }, vg && vg.stress ? { stress: vg.stress } : {}); });
      notice(`Replaced the words in ${f.basename}: ${words.length} words.`); this.close(); app().workspace.getLeaf(false).openFile(f); return;
    }
    if (destPath) {
      const f = app().vault.getAbstractFileByPath(destPath); let added = 0;
      await api.S.write(f, (x) => { x.lexicon = Array.isArray(x.lexicon) ? x.lexicon : []; const have = new Set(x.lexicon.map((e) => String(e.word).toLowerCase() + '|' + String(e.meaning).toLowerCase())); for (const e of words) { const k = e.word.toLowerCase() + '|' + e.meaning.toLowerCase(); if (!have.has(k)) { x.lexicon.push(e); have.add(k); added++; } } });
      notice(`Added ${added} word${added === 1 ? '' : 's'} to ${f.basename}${words.length - added ? ` (${words.length - added} were already there)` : ''}.`); this.close(); app().workspace.getLeaf(false).openFile(f); return;
    }
    const L = vgLetters(words);
    let nm = name || 'Imported language'; const taken = (x) => app().vault.getMarkdownFiles().some((g) => g.basename.toLowerCase() === x.toLowerCase()); if (taken(nm)) { let i = 2; while (taken(`${nm} ${i}`)) i++; nm = `${nm} ${i}`; }
    const vg = this.res && this.res.vulgar;
    const ph = { consonants: L.consonants, vowels: L.vowels, maxSyl: L.maxSyl, patterns: 'CV CVC V VC' }; if (vg && vg.stress) ph.stress = vg.stress;
    const f = await W.create(nm, { data: { phonology: ph, lexicon: words, affixes: vg ? vg.affixes : [], wordOrder: vg && vg.wordOrder ? vg.wordOrder : undefined } });
    if (f && vg && (vg.genders.length || vg.adjPos)) await api.S.write(f, (x) => { x.grammar = Object.assign({}, x.grammar || {}); if (vg.adjPos) x.grammar.adjPos = vg.adjPos; if (vg.genders.length) { x.grammar.gender = vg.genders.length === 3 ? 'Masculine / feminine / neuter' : vg.genders.length === 2 ? 'Masculine / feminine' : 'Many classes'; x.genders = { classes: vg.genders, markNouns: false, agree: false }; } });
    if (f) { notice(`Imported ${words.length} words into ${f.basename}. Its letters come from the words, so new words will sound alike.`); this.close(); }
  }
}
function openVulgarImport(target) { new VulgarImportModal(target).open(); }

/** repair words imported by 1.18.2 or earlier, which kept Vulgar's ◌ placeholder (abloe◌̈ → abloë) */
async function repairConlangPlaceholders() {
  const api = WorldkeeperModule.storyguild; if (!api || !api.conlangs) return 0; let n = 0;
  const fix = (x) => String(x).normalize('NFD').replace(VG_HOLD, '').normalize('NFC');
  for (const f of api.conlangs()) {
    const fm = fmOf(f); const bad = (v) => typeof v === 'string' && /[\u25cc\u2b1a]/.test(v);
    if (!(fm.lexicon || []).some((e) => e && (bad(e.word) || bad(e.root))) && !(fm.affixes || []).some((a) => a && bad(a.affix))) continue;
    await setFm(f, (x) => { for (const e of x.lexicon || []) { if (bad(e.word)) { e.word = fix(e.word); n++; } if (bad(e.root)) e.root = fix(e.root); } for (const a of x.affixes || []) if (bad(a.affix)) a.affix = fix(a.affix); });
  }
  if (n) notice(`Storyguild fixed ${n} conlang word${n === 1 ? '' : 's'} that had a stray ◌ from a Vulgar import.`, 8000);
  return n;
}

// Builds main.js and styles.css for Storyguild. No dependencies.
//   node scripts/build.mjs
//
// Layout
//   vendor/worldkeeper/src/*.js   Worldkeeper source (unchanged files)
//   vendor/plot-weaver/main.js    Plot Weaver source (unchanged file)
//   vendor/trackbear/main.js      TrackBear Stats, prebuilt from its TypeScript (scripts/vendor-trackbear.sh)
//   src/*.js                      Storyguild host + Draftsmith
//
// Worldkeeper and Plot Weaver are each wrapped in their own function scope so
// their top-level names never collide. A few small, named patches connect
// them to the host; each must match exactly once or the build fails, so an
// upstream change can never be patched silently in the wrong place.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => readFileSync(join(root, ...p), 'utf8');
const manifest = JSON.parse(read('manifest.json'));

function patch(src, name, find, replace, times = 1) {
  const n = src.split(find).length - 1;
  if (n !== times) throw new Error(`Patch "${name}" matched ${n} times (expected ${times})`);
  return src.split(find).join(replace);
}

/* ------------------------------ Worldkeeper ------------------------------ */
const wkDir = join(root, 'vendor', 'worldkeeper', 'src');
let wk = readdirSync(wkDir).filter((f) => f.endsWith('.js')).sort()
  .map((f) => `/* ---- worldkeeper/${f} ---- */\n` + readFileSync(join(wkDir, f), 'utf8')).join('\n');

// Plot Weaver is now a section of the same plugin: read it from the host.
wk = patch(wk, 'wk:pwLoad', `  const installed = !!(a.plugins && (a.plugins.manifests?.[PW_ID] || a.plugins.plugins?.[PW_ID]));
  const inst = a.plugins?.plugins?.[PW_ID] || null;
  const version = a.plugins?.manifests?.[PW_ID]?.version || '';`,
`  const inst = HOST.plot || null;
  const installed = !!inst;
  const version = HOST.plotVersion || '';`);
wk = patch(wk, 'wk:convert-pw', 'const pwInst = app().plugins?.plugins?.[PW_ID];', 'const pwInst = HOST.plot;');
// Word count shared with Draftsmith (chapter notes) when a project has chapters.
wk = patch(wk, 'wk:words', 'const words = usePW ? pw.words : Number(nv.manualWords) || 0;',
  'const words = HOST.sharedWords(usePW ? pw.words : Number(nv.manualWords) || 0);');
// Home banner falls back to the shared book cover.
wk = patch(wk, 'wk:banner', "const bnSrc = S.imageSrc(nv.banner, '');", "const bnSrc = S.imageSrc(nv.banner || HOST.coverPath(), '');");
// Reader milestones that mirror a Draftsmith reader round are read-only here.
wk = patch(wk, 'wk:ms-readers', `    if (MS_READERS.has(m.kind)) {
      m.readers = m.readers || [];`,
`    if (MS_READERS.has(m.kind) && m.roundId) {
      readers = h('div', { class: 'ms-f' }, h('label', {}, 'Readers'), h('span', { class: 'cs-hint' }, \`Synced from Draftsmith → Readers (\${(m.readers || []).length} readers). Edit them there.\`));
    } else if (MS_READERS.has(m.kind)) {
      m.readers = m.readers || [];`);
// Home banner: Plot Weaver and Draftsmith pills under the book title; on the right the
// goal ring beside a column of World Atlas, Encyclopedia and Wayfinder pills; a
// Books & series button.
wk = patch(wk, 'wk:hero-sections', `daysLeft != null ? h('span', {}, \`\${daysLeft} days left\`) : null)),`,
  `daysLeft != null ? h('span', {}, \`\${daysLeft} days left\`) : null), HOST.sectionPills()),`);
wk = patch(wk, 'wk:hero-corner', `h('small', {}, 'of goal'))), h('div', { class: 'hd-pills' }, enc, atlas, wayfinder, wordwright)));`,
  `h('small', {}, 'of goal'))), HOST.sidePills(enc, atlas, wayfinder, wordwright)));`);
wk = patch(wk, 'wk:hero-books', `pencilToggle(), changeBanner, renameTab);`, `pencilToggle(), changeBanner, renameTab, HOST.booksButton());`);
// Gods and demons (individuals) get their own sheet templates, grouped with Characters
// under Story. Existing characters with role Deity / Demon keep working everywhere.
// Character sheets use Obsidian's own "aliases" property for a.k.a. (the old "alias" property is merged into it on start)
wk = patch(wk, 'wk:char-aliases', `text: [{ key: 'alias', label: 'Alias' }, { key: 'occupation', label: 'Occupation', tile: true }],`, `text: [{ key: 'aliases', label: 'Alias' }, { key: 'occupation', label: 'Occupation', tile: true }],`);
wk = patch(wk, 'wk:card-aliases', `arr(cfm.alias)[0] ? h('div', { class: 'cs-card-sub' }, String(arr(cfm.alias)[0])) : null`, `arr(cfm.alias || cfm.aliases)[0] ? h('div', { class: 'cs-card-sub' }, String(arr(cfm.alias || cfm.aliases)[0])) : null`);
wk = patch(wk, 'wk:convert-aliases', `const SYN = { alias: ['aka', 'alias', 'aliases', 'nickname', 'title', 'also called'],`, `const SYN = { alias: ['aka', 'alias', 'aliases', 'nickname', 'title', 'also called'], aliases: ['aka', 'alias', 'nickname', 'also called'],`);
// One property for alternate names everywhere: Obsidian's "aliases". Saved sheet layouts that still say "alias" are rewritten on load.
wk = patch(wk, 'wk:pw-words', `wordsField: 'words, wordcount, word-count, word_count' };`, `wordsField: 'words' };`);
wk = patch(wk, 'wk:types-aliases', `  s.types = types;
  return s;`, `  for (const t of Object.values(types)) if (t && Array.isArray(t.text)) { const seen = new Set(); t.text = t.text.map((x) => (x && x.key === 'alias' ? Object.assign({}, x, { key: 'aliases' }) : x)).filter((x) => !x || !seen.has(x.key) && seen.add(x.key)); }
  s.types = types;
  return s;`);
// Character arc: an Arc tab after Details for Protagonist, Primary and Tertiary characters
wk = patch(wk, 'wk:arc-tab', `  let act = P.tabState.get(f.path); if (!TB.find((x) => x.id === act)) act = TB[0].id;`, `  if (id === 'character' && typeof HOST !== 'undefined' && HOST.arcTab && await HOST.arcTab(f, fm, readTab)) { const di = TB.findIndex((x) => x.id === 'details'); TB.splice(di < 0 ? TB.length : di + 1, 0, { id: 'mod:Arc', label: 'Arc', icon: '🌀', mod: 'arc' }); }
  let act = P.tabState.get(f.path); if (!TB.find((x) => x.id === act)) act = TB[0].id;`);
wk = patch(wk, 'wk:arc-panel', `  else if (x.id === 'details') ap(panel, renderDetails(f, fm));`, `  else if (x.id === 'details') ap(panel, renderDetails(f, fm));
  else if (x.mod === 'arc') await HOST.renderArc(panel, f, fm, { readTab, writeTab });`);
// Pantheon god cards: no rank, domain or symbol of their own. Each card shows the fields the writer picks
// (Settings › Templates › Pantheon › God card fields), read from the god's own note.
wk = patch(wk, 'wk:god-default-fields', `  divineRanks: ['Elder', 'Greater', 'Lesser', 'Demigod', 'Saint'],`, `  godCardFields: ['domains', 'symbol'],`);
wk = patch(wk, 'wk:god-fields-setting', "row('Divine ranks', '', area(() => s.divineRanks.join('\\n'), (v) => { s.divineRanks = v; }))", "row('God card fields', 'Properties from each god’s own note to show on its card in a pantheon, one per line (for example domains, symbol, alignment).', area(() => (s.godCardFields || []).join('\\n'), (v) => { s.godCardFields = v; })), row('Pick fields', 'Click to add or remove; or type any property above.', h('div', { class: 'st-godfields' }, ...godFieldChoices().map((x) => { const on = arr(s.godCardFields).includes(x.key); return h('button', { class: 'st-godfield' + (on ? ' is-on' : ''), title: x.key, onclick: () => { s.godCardFields = on ? arr(s.godCardFields).filter((k) => k !== x.key) : [...arr(s.godCardFields), x.key]; save(); redraw(); } }, (on ? '✓ ' : '+ ') + x.label); })))");
wk = patch(wk, 'wk:god-backlink-label', "label: 'God · ' + ((g && g.rank) || '') }", "label: 'God' }");
{ const a = wk.indexOf('function renderGods(f, fm) {'), b = wk.indexOf('\nfunction worshipOf', a); if (a < 0 || b < 0) throw new Error('Patch "wk:god-cards" not found');
  wk = wk.slice(0, a) + `/** fields a god card can show: the God and Character templates' fields */
function godFieldChoices() { const out = []; for (const id of ['god', 'character']) { const t = T()[id]; if (!t) continue; for (const x of [...(t.text || []), ...(t.domain || []), ...(t.links || [])]) if (x && x.key && !out.some((y) => y.key === x.key)) out.push({ key: x.key, label: x.label || x.key }); } return out; }
function godFieldLabel(key) { const c = godFieldChoices().find((x) => x.key.toLowerCase() === String(key).toLowerCase()); return c ? c.label : String(key).replace(/[_-]+/g, ' ').replace(/^./, (m) => m.toUpperCase()); }
function renderGods(f, fm) {
  const s = ST(); const gods = arr(fm.gods); const W = (fn) => S.write(f, (x) => { x.gods = arr(x.gods); fn(x); });
  const heads = S.linkFiles(f, 'head').map((x) => x.path); const keys = arr(s.godCardFields).map((k) => String(k).trim()).filter(Boolean);
  const g = h('div', { class: 'pn-grid' });
  gods.forEach((gd, i) => {
    const nm = linkName(gd.name); const c = S.resolve(nm, f.path); const cfm = c ? S.fm(c) : {}; const im = c && S.imageSrc(cfm[s.imageKey], c.path);
    const nameEl = h('a', { class: 'pn-name wk-link' }, display(nm)); nameEl.addEventListener('click', (e) => (c ? openFile(c, e) : openName(nm, f.path, e)));
    const magics = c ? S.notesOf('magic').filter((m) => S.has(m, 'patron', c)).map((m) => '✨ ' + m.basename).join('  ') : '';
    const rows = keys.map((k) => { const vals = arr(cfm[k]).map((v) => (typeof v === 'object' && v ? (v.name || JSON.stringify(v)) : String(v))).filter((v) => v.trim()).map((v) => display(linkName(v)));
      return h('div', { class: 'pn-row' }, h('span', { class: 'cs-tile-label' }, godFieldLabel(k)), h('div', { class: 'cs-tile-body' }, ...(vals.length ? vals.map((v) => h('span', { class: 'cs-chip is-plain' }, v)) : [h('span', { class: 'cs-hint' }, '—')]))); });
    ap(g, h('div', { class: 'pn-god' },
      h('div', { class: 'pn-top' }, h('div', { class: 'cs-card-thumb is-round', style: im ? { 'background-image': \`url("\${im}")\` } : { '--cd-hue': String(hashHue(nm)) } }, im ? '' : initials(display(nm))),
        h('div', { class: 'cs-card-text' }, nameEl, arr(cfm.aliases || cfm.alias)[0] ? h('div', { class: 'cs-card-sub' }, String(arr(cfm.aliases || cfm.alias)[0])) : null), c && heads.includes(c.path) ? h('span', { class: 'cs-badge cs-badge-sm' }, 'Head') : null,
        h('span', { class: 'cs-x', title: 'Remove from pantheon', onclick: () => W((x) => { x.gods.splice(i, 1); }) }, '✕')),
      ...rows,
      h('div', { class: 'pn-foot cs-hint' }, magics || 'No magic yet')));
  });
  ap(g, h('button', { class: 'cs-card cs-card-add pn-add', onclick: () => {
    const have = new Set(gods.map((x) => S.resolve(linkName(x.name), f.path)?.path));
    const items = S.notesOf('character').filter((c) => S.fm(c).role === 'Deity' && !have.has(c.path)).map((c) => ({ label: c.basename, value: c.path }));
    suggest({ items, create: true, placeholder: 'Add a god… (type a new name to create one)', source: 'characters where role = Deity', onPick: async (v, isNew) => {
      const c = isNew ? await createNote('character', v, { role: 'Deity', age: 'Ageless' }, { open: false }) : app().vault.getAbstractFileByPath(v);
      if (c) W((x) => { x.gods.push({ name: S.link(c, f.path) }); });
    } });
  } }, '+ Add god'));
  return h('div', {}, h('div', { class: 'cs-hint cs-mb' }, 'Gods are character notes with role Deity, so each also gets a full character sheet.', ' ', keys.length ? 'Each card shows ' + keys.map(godFieldLabel).join(', ') + ' from the god’s own note. Choose the fields in Settings › Templates › Pantheon.' : 'Choose what each card shows in Settings › Templates › Pantheon › God card fields.'), g);
}` + wk.slice(b); }
// Value-list fields can sit in the banner (like link fields): Settings › Templates › Value-list fields › Banner / Tile
wk = patch(wk, 'wk:domain-tile-filter', `t.domain.filter((d) => when(d, f)).map((d) => ({ kind: 'domain', def: d }))`, `t.domain.filter((d) => when(d, f) && d.placement !== 'header').map((d) => ({ kind: 'domain', def: d }))`);
wk = patch(wk, 'wk:domain-banner', `  const tools = h('div', { class: 'cs-banner-tools', 'data-key': f.path }, pencilToggle());`, `  for (const df of t.domain.filter((d) => d.placement === 'header' && when(d, f))) {
    const vals = arr(fm[df.key]).map(String).filter(Boolean); const row = h('div', { class: 'cs-crumbs cs-dom-banner' }, h('span', { class: 'cs-aka-label' }, df.label));
    vals.forEach((v) => ap(row, h('span', { class: 'cs-chip is-plain' }, v, h('span', { class: 'cs-x', title: 'Remove', onclick: (e) => { e.stopPropagation(); write((x) => { if (df.multi) x[df.key] = arr(x[df.key]).filter((y) => String(y) !== v); else x[df.key] = null; }); } }, '✕'))));
    ap(row, h('button', { class: 'cs-add', title: (vals.length && !df.multi ? 'Change ' : 'Choose ') + df.label.toLowerCase(), onclick: (e) => { const m = new Menu(); m.addItem((it) => it.setTitle(df.label).setDisabled(true));
      for (const v of df.values) m.addItem((it) => it.setTitle(v).setChecked(vals.includes(v)).onClick(() => write((x) => { if (!df.multi) { x[df.key] = vals.includes(v) ? null : v; return; } const cur = arr(x[df.key]).map(String); x[df.key] = cur.includes(v) ? cur.filter((y) => y !== v) : [...cur, v]; })));
      if (!df.values.length) m.addItem((it) => it.setTitle('No values yet: add them in Settings › Templates').setDisabled(true));
      m.showAtMouseEvent(e); } }, vals.length && !df.multi ? '⇄' : '+'));
    ap(main, row);
  }
  const tools = h('div', { class: 'cs-banner-tools', 'data-key': f.path }, pencilToggle());`);
wk = patch(wk, 'wk:domain-placement-setting', `txt(df, 'key', 'property'), h('span', { class: 'cs-hint' }, 'Multi'), toggle(df, 'multi'),`, `txt(df, 'key', 'property'), (() => { const pl = h('select', { class: 'dropdown', title: 'Where it shows on the sheet' }, ...[['tile', 'Tile'], ['header', 'Banner']].map(([v, l]) => h('option', { value: v, selected: (df.placement || 'tile') === v }, l))); pl.addEventListener('change', () => { if (pl.value === 'header') df.placement = 'header'; else delete df.placement; save(); }); return pl; })(), h('span', { class: 'cs-hint' }, 'Multi'), toggle(df, 'multi'),`);
wk = patch(wk, 'wk:domain-setting-hint', `head('Value-list fields', 'Single = dropdown, multi = checklist. One value per line.')`, `head('Value-list fields', 'Single = dropdown, multi = checklist. One value per line. Show each as a tile or in the banner.')`);
// Relationships can link to the templates each template allows (gods: other gods and characters). Settings › Templates › Relationships.
wk = patch(wk, 'wk:rel-targets', `onclick: () => suggest({ items: S.notesOf('character').filter((c) => c.path !== f.path).map((c) => ({ label: c.basename, value: c.path })), source: 'Characters', placeholder: 'Add relationship…',`,
  `onclick: () => { const tg = arr((T()[S.typeIdOf(f)] || {}).relTargets).filter((x) => T()[x]); const ids = tg.length ? tg : ['character']; suggest({ items: ids.flatMap((id) => S.notesOf(id).filter((c) => c.path !== f.path).map((c) => ({ label: c.basename, value: c.path, sub: ids.length > 1 ? T()[id].label : '' }))), source: ids.map((id) => T()[id].plural).join(', '), placeholder: 'Add relationship…',`);
wk = patch(wk, 'wk:rel-targets-close', `type: s.relationshipTypes[0] || '' }]; }); } }) }, '+ Add relationship'));`, `type: s.relationshipTypes[0] || '' }]; }); } }); } }, '+ Add relationship'));`);
wk = patch(wk, 'wk:rel-targets-setting', `      ap(root, head('Link fields', 'Store [[links]] in a property. Choose which templates the + picker offers.'));`, `      if ((t.modules || []).some((m) => modKey(m) === 'relationships')) { const cur = arr(t.relTargets).length ? arr(t.relTargets) : ['character'];
        ap(root, head('Relationships', 'Which templates “+ Add relationship” offers on this sheet.'), h('div', { class: 'st-card' }, row('Can link to', '', h('div', { class: 'st-targets' }, ...Object.keys(T()).map((x) => { const cb = h('input', { type: 'checkbox', checked: cur.includes(x) }); cb.addEventListener('change', () => { const now = arr(t.relTargets).length ? arr(t.relTargets) : ['character']; t.relTargets = cb.checked ? [...new Set([...now, x])] : now.filter((y) => y !== x); save(); }); return h('label', {}, cb, \`\${T()[x].icon} \${T()[x].label}\`); })))));
      }
      ap(root, head('Link fields', 'Store [[links]] in a property. Choose which templates the + picker offers.'));`);
// Demons and gods are created as Demon / God sheets in their own folders (Settings › Templates), also for saved
// template layouts from before those sheets existed: "Individuals" on a demon species, and demon/god link pickers.
wk = patch(wk, 'wk:types-divine-sheets', `  s.types = types;
  return s;`, `  for (const [id, t] of Object.entries(types)) {
    if (!t) continue;
    if (Array.isArray(t.modules)) t.modules = t.modules.map((m) => { if (!m || typeof m !== 'object' || !m.create) return m; const r = m.create.role; const sheet = r === 'Demon' ? 'fiend' : r === 'Deity' ? 'god' : null; if (!sheet || !types[sheet]) return m;
      const from = [].concat(m.from || []); const create = Object.assign({}, m.create); delete create.role; return Object.assign({}, m, { from: [sheet, ...from.filter((x) => x !== sheet)], create }); });
    if (Array.isArray(t.links)) t.links = t.links.map((l) => { const r = l && l.where && l.where.role; const sheet = r === 'Demon' ? 'fiend' : r === 'Deity' ? 'god' : null; if (!sheet || !types[sheet] || !Array.isArray(l.targets) || l.targets[0] === sheet) return l; return Object.assign({}, l, { targets: [sheet, ...l.targets.filter((x) => x !== sheet)] }); });
  }
  s.types = types;
  return s;`);
wk = patch(wk, 'wk:picker-create-sheet', `if (tid) target = await createNote(tid, v, lf.where || {}, { open: false });`, `if (tid) target = await createNote(tid, v, tid === 'character' ? (lf.where || {}) : {}, { open: false });`);
// Two-way relationships: each type's reverse (Parent = Child …), edited beside the relationship types
wk = patch(wk, 'wk:rel-pairs-default', `relationshipTypes: ['Ally', 'Rival', 'Enemy', 'Parent', 'Child', 'Sibling', 'Partner', 'Mentor', 'Student', 'Friend', 'Worshipper', 'Master', 'Servant'],`, `relationshipTypes: ['Ally', 'Rival', 'Enemy', 'Parent', 'Child', 'Sibling', 'Partner', 'Mentor', 'Student', 'Friend', 'Worshipper', 'Master', 'Servant'],
  relationshipPairs: ['Ally = Ally', 'Rival = Rival', 'Enemy = Enemy', 'Parent = Child', 'Sibling = Sibling', 'Partner = Partner', 'Mentor = Student', 'Friend = Friend', 'Master = Servant'],`);
wk = patch(wk, 'wk:rel-pairs-setting', `if (this.type === 'character') ap(root, head('Relationships'), row('Relationship types', '', area(() => s.relationshipTypes.join('\\n'), (v) => { s.relationshipTypes = v; })));`, `if (['character', 'god', 'fiend'].includes(this.type)) ap(root, head('Relationship types', 'Shared by characters, demons and gods.'), row('Relationship types', '', area(() => s.relationshipTypes.join('\\n'), (v) => { s.relationshipTypes = v; })),
        row('Reverse types', 'One pair per line, like “Parent = Child” or “Friend = Friend”. When one note lists a relationship, the other note gets the reverse automatically. Types without a pair stay one-way.', area(() => (s.relationshipPairs || []).join('\\n'), (v) => { s.relationshipPairs = v; })));`);
// Worldkeeper Home: words, goal, deadline, today, streak and the 14-day activity all come from the current Draftsmith book
{ const a = wk.indexOf("  const words = HOST.sharedWords(usePW ? pw.words : Number(nv.manualWords) || 0);"), b = wk.indexOf("  let streak = 0; for (let i = activity.length - 1; i >= 0 && activity[i] > 0; i--) streak++;\n", a);
  if (a < 0 || b < 0) throw new Error('Patch "wk:home-from-draftsmith" not found');
  const end = b + "  let streak = 0; for (let i = activity.length - 1; i >= 0 && activity[i] > 0; i--) streak++;\n".length;
  wk = wk.slice(0, a) + `  const bk = typeof HOST !== 'undefined' && HOST.bookStats ? HOST.bookStats() : null;
  const today = todayISO();
  const days = []; for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
  const words = bk ? bk.words : usePW ? pw.words : Number(nv.manualWords) || 0;
  const activity = bk ? bk.activity : (() => { const out = []; for (let i = 13; i >= 0; i--) out.push(0); return out; })();
  const goal = (bk ? bk.goal : Number(nv.goal)) || 1; const pct = Math.min(100, Math.round((words / goal) * 100));
  const dl = nv.deadline ? new Date(nv.deadline + 'T00:00:00') : null; const daysLeft = bk ? bk.daysLeft : dl ? Math.max(0, Math.ceil((dl - new Date(today + 'T00:00:00')) / 864e5)) : null;
  const remain = Math.max(0, goal - words);
  const streak = bk ? bk.streak : 0;
` + wk.slice(end); }
wk = patch(wk, 'wk:home-kpis', `    h('div', { class: 'wk-kpi' }, h('span', {}, 'Words'), h('b', {}, fmtN(words)), h('small', {}, \`of \${fmtN(goal)} · \${usePW ? 'from Plot Weaver' : 'manual'}\`)),
    h('div', { class: 'wk-kpi' }, h('span', {}, 'Remaining'), h('b', {}, fmtN(remain)), h('small', {}, \`\${100 - pct}% to go\`)),
    h('div', { class: 'wk-kpi' }, h('span', {}, 'Needed per day'), h('b', {}, daysLeft ? fmtN(Math.ceil(remain / Math.max(1, daysLeft))) : '—'), h('small', {}, dl ? 'to hit your deadline' : 'set a deadline in settings')),
    h('div', { class: 'wk-kpi' }, h('span', {}, 'Today'), h('b', {}, fmtN(activity[activity.length - 1])), h('small', {}, \`avg \${fmtN(avg)}/day (14d)\`)),`, `    h('div', { class: 'wk-kpi' }, h('span', {}, 'Words'), h('b', {}, fmtN(words)), h('small', {}, \`of \${fmtN(goal)} · \${bk ? 'from Draftsmith' : usePW ? 'from Plot Weaver' : 'manual'}\`)),
    h('div', { class: 'wk-kpi' }, h('span', {}, 'Remaining'), h('b', {}, fmtN(remain)), h('small', {}, \`\${100 - pct}% to go\`)),
    h('div', { class: 'wk-kpi' }, h('span', {}, 'Needed per day'), h('b', {}, bk ? (bk.need == null ? '—' : fmtN(bk.need)) : daysLeft ? fmtN(Math.ceil(remain / Math.max(1, daysLeft))) : '—'), h('small', {}, bk ? (bk.need == null ? 'set a deadline in Draftsmith › Book details' : remain <= 0 ? 'goal reached' : bk.leftToday > 0 ? \`\${fmtN(bk.leftToday)} more today · \${bk.daysLeft} day\${bk.daysLeft === 1 ? '' : 's'} left\` : \`✓ today’s share done · \${bk.daysLeft} day\${bk.daysLeft === 1 ? '' : 's'} left\`) : dl ? 'to hit your deadline' : 'set a deadline in settings')),
    h('div', { class: 'wk-kpi' }, h('span', {}, 'Today'), h('b', {}, fmtN(bk ? bk.today : activity[activity.length - 1])), h('small', {}, \`avg \${fmtN(avg)}/day (14d)\`)),`);
// To-dos per book: the current book's own list (in its folder) beside the shared World list (Settings › To-do file)
wk = patch(wk, 'wk:todo-read-path', `async function readTodos() {
  const f = app().vault.getAbstractFileByPath(normalizePath(ST().todoFile)); if (!(f instanceof TFile)) return [];`, `async function readTodos(path) {
  const f = app().vault.getAbstractFileByPath(normalizePath(path || ST().todoFile)); if (!(f instanceof TFile)) return [];`);
wk = patch(wk, 'wk:todo-write-path', `async function writeTodos(list) {
  const path = normalizePath(ST().todoFile); const body = '# To-do\\n\\n' +`, `async function writeTodos(list, toPath, title) {
  const path = normalizePath(toPath || ST().todoFile); const body = '# To-do' + (title ? ' — ' + title : '') + '\\n\\n' +`);
wk = patch(wk, 'wk:todo-note-scope', `    if (f.path === todo) continue; if (scope === 'worldkeeper' && !S.managed(f) && !S.isEntry(f)) continue;`, `    if (f.path === todo) continue; if (typeof HOST !== 'undefined' && HOST.isBookTodoFile && (HOST.isBookTodoFile(f.path) || HOST.inOtherBook(f.path))) continue; if (scope === 'worldkeeper' && !S.managed(f) && !S.isEntry(f)) continue;`);
wk = patch(wk, 'wk:todo-two-lists', `  const list = await readTodos(); const noteTasks = await readNoteTasks();
  const save = async () => { await writeTodos(list); state.rerender(); };
  const all = [...list.map((t) => ({ ...t, own: t })), ...noteTasks];`, `  const book = typeof HOST !== 'undefined' && HOST.currentBookTodo ? HOST.currentBookTodo() : null;
  const world = await readTodos(); const mine = book ? await readTodos(book.path) : [];
  const list = world; // "Needs attention" tasks go to the World list
  const noteTasks = await readNoteTasks();
  const save = async () => { await writeTodos(world); if (book) await writeTodos(mine, book.path, book.title); state.rerender(); };
  const listOf = (own) => (mine.includes(own) ? mine : world);
  st.target = st.target || 'book'; st.scope = st.scope || 'all';
  const all = [...mine.map((t) => ({ ...t, own: t, scope: 'book' })), ...world.map((t) => ({ ...t, own: t, scope: 'world' })), ...noteTasks.map((t) => ({ ...t, scope: 'notes' }))];`);
wk = patch(wk, 'wk:todo-add-target', `  const add = async () => { const v = inp.value.trim(); if (!v) return; list.unshift({ done: false, text: v, due: due.value, tag: tag.value }); await save(); };`, `  const target = book ? h('select', { class: 'dropdown', title: 'Which list the task goes on' }, h('option', { value: 'book', selected: st.target === 'book' }, '📘 ' + book.title), h('option', { value: 'world', selected: st.target === 'world' }, '🌍 World')) : null;
  if (target) target.addEventListener('change', () => { st.target = target.value; });
  const add = async () => { const v = inp.value.trim(); if (!v) return; (book && st.target === 'book' ? mine : world).unshift({ done: false, text: v, due: due.value, tag: tag.value }); await save(); };`);
wk = patch(wk, 'wk:todo-add-row', `  ap(card, h('div', { class: 'td-add' }, inp, tag, due, h('button', { class: 'mod-cta', onclick: add }, 'Add')));`, `  const addRow = h('div', { class: 'td-add td-add-bottom' }, inp, target, tag, due, h('button', { class: 'mod-cta', onclick: add }, 'Add'));`);
wk = patch(wk, 'wk:todo-add-bottom', "  ap(card, shown.length ? ul : empty(st.filter === 'done' ? 'Nothing finished yet.' : 'All clear 🎉'));", "  ap(card, shown.length ? ul : empty(st.filter === 'done' ? 'Nothing finished yet.' : 'All clear 🎉'), addRow);");
wk = patch(wk, 'wk:todo-scope-filter', `  const srcSel = h('select', { class: 'dropdown wk-sm' }, ...[['all', 'All sources'], ['list', 'To-do list'], ['notes', \`From notes · \${noteTasks.length}\`]].map(([v, l]) => h('option', { value: v, selected: st.source === v }, l))); srcSel.addEventListener('change', () => { st.source = srcSel.value; state.rerender(); });`,
  `  const srcSel = h('select', { class: 'dropdown wk-sm' }, ...[['all', 'All lists'], ...(book ? [['book', \`📘 \${book.title} · \${mine.filter((t) => !t.done).length}\`]] : []), ['world', \`🌍 World · \${world.filter((t) => !t.done).length}\`], ['notes', \`From notes · \${noteTasks.length}\`]].map(([v, l]) => h('option', { value: v, selected: st.scope === v }, l))); srcSel.addEventListener('change', () => { st.scope = srcSel.value; state.rerender(); });`);
wk = patch(wk, 'wk:todo-scope-shown', `noteTasks.length ? srcSel : null,`, `srcSel,`);
wk = patch(wk, 'wk:todo-shown', `  const shown = all.filter((t) => (st.filter === 'all' || (st.filter === 'done') === t.done) && (!st.tag || t.tag === st.tag) && (st.source === 'all' || (st.source === 'list') === !!t.own));`, `  const shown = all.filter((t) => (st.filter === 'all' || (st.filter === 'done') === t.done) && (!st.tag || t.tag === st.tag) && (st.scope === 'all' || st.scope === t.scope));`);
wk = patch(wk, 'wk:todo-scope-chip', `      h('span', { class: 'td-meta' }, srcChip,`, `      h('span', { class: 'td-meta' }, srcChip, own && book && st.scope === 'all' ? h('span', { class: 'td-scope', title: t.scope === 'book' ? 'On ' + book.title + '’s list' : 'On the World list (all books)' }, t.scope === 'book' ? '📘' : '🌍') : null,`);
wk = patch(wk, 'wk:todo-delete', `own ? h('span', { class: 'cs-x', title: 'Delete', onclick: async () => { list.splice(list.indexOf(own), 1); await save(); } }, '✕') : null));`, `own ? h('span', { class: 'cs-x', title: 'Delete', onclick: async () => { const L = listOf(own); L.splice(L.indexOf(own), 1); await save(); } }, '✕') : null));`);
wk = patch(wk, 'wk:todo-drag', `if (!drag || drag === own) return; list.splice(list.indexOf(drag), 1); list.splice(list.indexOf(own), 0, drag); drag = null; await save(); });`, `if (!drag || drag === own) return; const L = listOf(drag); if (listOf(own) !== L) { drag = null; return; } L.splice(L.indexOf(drag), 1); L.splice(L.indexOf(own), 0, drag); drag = null; await save(); });`);
wk = patch(wk, 'wk:todo-foot', "  ap(card, h('div', { class: 'td-foot' }, h('span', { class: 'cs-hint' }, `Your list is saved in ${s.todoFile}", "  ap(card, h('div', { class: 'td-foot' }, h('span', { class: 'cs-hint' }, `${book ? `${book.title}’s list is saved in ${book.path} (each book has its own); the World list, shared by every book, in ${s.todoFile}` : `Your list is saved in ${s.todoFile}`}");
wk = patch(wk, 'wk:todo-clear', `list.some((t) => t.done) ? h('button', { class: 'wk-sm', onclick: async () => { for (let i = list.length - 1; i >= 0; i--) if (list[i].done) list.splice(i, 1); await save(); } }, 'Clear done') : null,`, `[...mine, ...world].some((t) => t.done) ? h('button', { class: 'wk-sm', onclick: async () => { for (const L of [mine, world]) for (let i = L.length - 1; i >= 0; i--) if (L[i].done) L.splice(i, 1); await save(); } }, 'Clear done') : null,`);
wk = patch(wk, 'wk:todo-openfile', `h('button', { class: 'wk-sm', onclick: () => { const f = app().vault.getAbstractFileByPath(normalizePath(s.todoFile)); if (f) openFile(f); else toast('Add a task first'); } }, 'Open file')));`, `h('button', { class: 'wk-sm', onclick: (e) => { const paths = [...(book ? [[book.path, '📘 ' + book.title]] : []), [normalizePath(s.todoFile), '🌍 World']]; const m = new Menu(); for (const [pth, l] of paths) m.addItem((it) => it.setTitle(l).onClick(() => { const f = app().vault.getAbstractFileByPath(pth); if (f) openFile(f); else toast('That list is empty so far'); })); m.showAtMouseEvent(e); } }, 'Open file')));`);
wk = patch(wk, 'wk:todo-command', `l.unshift({ done: false, text: v, due: '', tag: '' }); await writeTodos(l); toast('Added to your to-do list');`, `const bk = typeof HOST !== 'undefined' && HOST.currentBookTodo ? HOST.currentBookTodo() : null; const l2 = bk ? await readTodos(bk.path) : l; l2.unshift({ done: false, text: v, due: '', tag: '' }); await writeTodos(l2, bk ? bk.path : undefined, bk ? bk.title : undefined); toast(bk ? 'Added to ' + bk.title + '’s to-do list' : 'Added to your to-do list');`);
// "Say it": spoken through Storyguild's speaker, which falls back to the system's speech tools when the browser has no voices (Linux)
wk = patch(wk, 'wk:say-it-linux', `function speakSay(text) {
  try { if (!window.speechSynthesis || !text) return false;`, `function speakSay(text) {
  if (typeof HOST !== 'undefined' && HOST.speak) { if (!text) return false; HOST.speak(text); return true; }
  try { if (!window.speechSynthesis || !text) return false;`);
wk = patch(wk, 'wk:say-it-can', `const canSpeak = () => { try { return !!window.speechSynthesis; } catch (e) { return false; } };`, `const canSpeak = () => { try { return !!window.speechSynthesis || (typeof HOST !== 'undefined' && !!HOST.speak); } catch (e) { return false; } };`);
// Phrases table: the Say-it cell stays a table cell (a flex box inside), so rows and the ✕ column line up
wk = patch(wk, 'wk:phrases-saycell', `h('td', { class: 'cl-saycell' }, h('span', { class: 'cs-hint' }, said), canSpeak() && said ? h('button', { class: 'cl-hear', onclick: () => speakSay(said) }, '🔊') : null)`, `h('td', { class: 'cl-saycell' }, h('div', { class: 'cl-cellflex' }, h('span', { class: 'cs-hint' }, said), canSpeak() && said ? h('button', { class: 'cl-hear', onclick: () => speakSay(said) }, '🔊') : null))`);
// Wordwright: import a language made with Vulgar
wk = patch(wk, 'wk:ww-import-vulgar', `h('button', { class: 'mod-cta gl-new', onclick: () => newGlyphFlow() }, '+ New glyph set'));`, `h('button', { class: 'mod-cta gl-new', onclick: () => newGlyphFlow() }, '+ New glyph set'), typeof HOST !== 'undefined' && HOST.vulgarImport ? h('button', { class: 'ww-import', title: 'Import a language made with Vulgar (vulgarlang.com): its spreadsheet, HTML or .tex download', onclick: () => HOST.vulgarImport() }, '⇪ Import from Vulgar') : null);`);
// Big conlangs (thousands of words): an index for meaning lookups, and the Lexicon draws a page of each group at a time
wk = patch(wk, 'wk:ww-find-index', `function wwFindAll(lex, meaning) { const w = String(meaning).toLowerCase(); const l = arr(lex).filter((e) => wwSplit(e.meaning).includes(w)); return l.sort((a, b) => (b.preferred ? 1 : 0) - (a.preferred ? 1 : 0)); }`,
  `const _wwIdx = new WeakMap();
function wwIndex(L) { let c = _wwIdx.get(L); if (!c || c.len !== L.length) { const m = new Map(); for (const e of L) for (const k of wwSplit(e && e.meaning)) { let a = m.get(k); if (!a) { a = []; m.set(k, a); } a.push(e); } c = { len: L.length, m }; _wwIdx.set(L, c); } return c.m; }
function wwFindAll(lex, meaning) { const L = Array.isArray(lex) ? lex : arr(lex); const w = String(meaning).toLowerCase(); const l = L.length > 40 ? (wwIndex(L).get(w) || []).slice() : L.filter((e) => wwSplit(e.meaning).includes(w)); return l.sort((a, b) => (b.preferred ? 1 : 0) - (a.preferred ? 1 : 0)); }`);
wk = patch(wk, 'wk:ww-lex-page', `        const list = sorted(by.get(k));
        const trs = list.map(([e, i]) => {`, `        const list = sorted(by.get(k)); st.lexShow = st.lexShow || {}; const lim = qq ? Math.max(200, st.lexShow[k] || 0) : (st.lexShow[k] || 80); const shown = list.slice(0, lim);
        const trs = shown.map(([e, i]) => {`);
wk = patch(wk, 'wk:ww-lex-more', `          h('table', { class: 'cl-table' }, h('thead', {}, h('tr', {}, h('th', {}, 'Word'), h('th', {}, 'Say it'), h('th', {}, 'Meaning'), h('th', {}, 'Type'), classes.length ? h('th', {}, 'Class') : null, h('th', {}, 'Root'), h('th', {}))), h('tbody', {}, ...trs)));`,
  `          h('table', { class: 'cl-table' }, h('thead', {}, h('tr', {}, h('th', {}, 'Word'), h('th', {}, 'Say it'), h('th', {}, 'Meaning'), h('th', {}, 'Type'), classes.length ? h('th', {}, 'Class') : null, h('th', {}, 'Root'), h('th', {}))), h('tbody', {}, ...trs)),
          list.length > shown.length ? h('div', { class: 'cl-more' }, h('span', { class: 'cs-hint' }, \`Showing \${shown.length} of \${list.length}\${qq ? '' : '. Search finds any word.'}\`), h('button', { onclick: () => { st.lexShow[k] = lim + 200; groupsEl.replaceChildren(...build()); } }, 'Show 200 more'), list.length - shown.length > 200 ? h('button', { onclick: () => { st.lexShow[k] = list.length; groupsEl.replaceChildren(...build()); } }, \`Show all \${list.length}\`) : null) : null);`);
wk = patch(wk, 'wk:liverender-sig', `function liveRender(component, el, fn) {
  let pending = false;`, `function liveRender(component, el, fn, sig) {
  let pending = false; let lastSig = null;`);
wk = patch(wk, 'wk:liverender-sig-run', `    if (force !== true && typing()) { pending = true; return; }
    pending = false;`, `    if (force !== true && typing()) { pending = true; return; }
    if (force !== true && sig) { const now = sig(); if (now === lastSig) return; lastSig = now; } else if (sig) lastSig = sig();
    pending = false;`);
wk = patch(wk, 'wk:ww-block-sig', `const run = liveRender(child, el, () => el.replaceChildren(h('div', { class: 'wk ww' }, isGlyphs(f) ? renderGlyphNote(f) : renderConlangNote(f)))); run();`,
  `const run = liveRender(child, el, () => el.replaceChildren(h('div', { class: 'wk ww' }, isGlyphs(f) ? renderGlyphNote(f) : renderConlangNote(f))), () => { const g = app().vault.getAbstractFileByPath(ctx.sourcePath); const big = g && arr(S.fm(g).lexicon).length > 300; return big ? String(g.stat.mtime) : String(Math.random()); }); run();`);
// POV characters: a toggle on character sheets (pov: true), shared with Draftsmith and Plot Weaver
wk = patch(wk, 'wk:pov-toggle', `badge && fm[badge.key] ? h('span', { class: 'cs-badge' }, String(arr(fm[badge.key])[0])) : null));`,
  `badge && fm[badge.key] ? h('span', { class: 'cs-badge' }, String(arr(fm[badge.key])[0])) : null, id === 'character' && typeof HOST !== 'undefined' && HOST.povToggle ? HOST.povToggle(f, fm) : null));`);
wk = patch(wk, 'wk:type-order', `const TYPE_ORDER = ['character', ...GEO, ...CROSS, ...DIVINE, 'item'];`, `const TYPE_ORDER = ['character', 'god', 'fiend', ...GEO, ...CROSS, ...DIVINE, 'item'];`);
wk = patch(wk, 'wk:god-fiend-types', `  planet: { label: 'Planet', plural: 'Planets',`, `  god: { label: 'God', plural: 'Gods', icon: '☀️', typeValue: 'god', folder: 'Story/Gods', nested: 'Story/Gods', template: '',
    text: [{ key: 'alias', label: 'Also called' }, { key: 'domains', label: 'Domains', tile: true }, { key: 'symbol', label: 'Holy symbol', tile: true }],
    domain: [D('rank', 'Rank', ['Primordial', 'Greater god', 'Lesser god', 'Demigod', 'Saint']), D('gender', 'Gender', ['Female', 'Male', 'Non-binary', 'Genderless', 'Unknown']), D('alignment', 'Nature', ['Benevolent', 'Neutral', 'Capricious', 'Malevolent']), D('status', 'Worship', ['Worshipped', 'Waning', 'Forgotten', 'Forbidden', 'Ascendant'])],
    links: [L('realm', 'Dwells in', 'header', GEO, { icon: '☁️', chain: true }), L('pantheon', 'Pantheon', 'tile', ['pantheon']), L('magic', 'Grants magic', 'tile', ['magic']), L('opposes', 'Opposed by', 'tile', ['fiend', 'demon', 'god', 'character']),
      L('items', 'Relics', 'tab', ['item'], { icon: '🗡️' }), L('connections', 'Orders & cults', 'tab', ['organization'], { icon: '🛡️' })],
    body: [{ heading: 'Notes', icon: '✏️' }, { heading: 'Mythology', icon: '📜' }], modules: ['relationships', 'linked'], relTargets: ['god', 'character'],
    tabOrder: ['Notes', 'Mythology', 'Details', 'Relationships', 'Relics', 'Orders & cults', 'Linked here'] },
  fiend: { label: 'Demon', plural: 'Demons', icon: '👹', typeValue: 'fiend', folder: 'Story/Demons', nested: 'Story/Demons', template: '',
    text: [{ key: 'alias', label: 'Known as' }, { key: 'title', label: 'Title', tile: true }, { key: 'trueName', label: 'True name', tile: true }],
    domain: [D('rank', 'Rank', ['Archdemon', 'Greater', 'Lesser', 'Fiend', 'Imp']), D('binding', 'Status', ['Free', 'Bound', 'Dormant', 'Banished', 'Slain']), D('gender', 'Gender', ['Female', 'Male', 'Non-binary', 'Genderless', 'Unknown'])],
    links: [L('location', 'Location', 'header', GEO, { icon: '📍', chain: true }), L('species', 'Demon species', 'tile', ['demon']), L('master', 'Serves', 'tile', ['fiend', 'god', 'character']), L('boundTo', 'Bound to', 'tile', ['character', 'item']), L('magic', 'Magic', 'tile', ['magic']),
      L('items', 'Items', 'tab', ['item'], { icon: '🗡️' })],
    body: [{ heading: 'Notes', icon: '✏️' }, { heading: 'Backstory', icon: '📜' }], modules: ['relationships', 'linked'],
    tabOrder: ['Notes', 'Backstory', 'Details', 'Relationships', 'Items', 'Linked here'] },
  planet: { label: 'Planet', plural: 'Planets',`);
// Links meant for gods also accept God sheets; links meant for demons accept Demon sheets.
{ const re = /\['character'\](, \{[^{}]*where: \{ role: 'Deity' \} \})/g; const n = (wk.match(re) || []).length; if (n !== 5) throw new Error(`Patch "wk:deity-targets" matched ${n} times (expected 5)`); wk = wk.replace(re, "['god', 'character']$1"); }
wk = patch(wk, 'wk:pantheon-opposes', `L('opposes', 'Opposed by', 'tile', ['demon', 'pantheon', 'character'])`, `L('opposes', 'Opposed by', 'tile', ['demon', 'fiend', 'pantheon', 'character'])`);
wk = patch(wk, 'wk:demon-opposes', `L('opposes', 'Opposes', 'tile', ['pantheon', 'character'])`, `L('opposes', 'Opposes', 'tile', ['pantheon', 'god', 'character'])`);
wk = patch(wk, 'wk:demon-individuals', `modules: [{ ref: 'Individuals', icon: '👹', from: 'character', via: 'species', create: { role: 'Demon', binding: 'Free' } }, 'linked'],`,
  `modules: [{ ref: 'Individuals', icon: '👹', from: ['fiend', 'character'], via: 'species', create: { binding: 'Free' } }, 'linked'],`);
wk = patch(wk, 'wk:refs-multi', `refsOf(f, m) { return this.notesOf(m.from).filter((c) => this.has(c, m.via, f)); },`, `refsOf(f, m) { return [].concat(m.from).flatMap((t) => this.notesOf(t)).filter((c) => this.has(c, m.via, f)); },`);
wk = patch(wk, 'wk:refs-sheet', `const list = S.refsOf(f, m); const ft = T()[m.from]; const noun = m.create && m.create.role === 'Demon' ? 'demon' : ft.label.toLowerCase();`,
  `const list = S.refsOf(f, m); const fromId = [].concat(m.from)[0]; const ft = T()[fromId]; const noun = m.create && m.create.role === 'Demon' ? 'demon' : ft.label.toLowerCase();`);
{ const n = wk.split('createNote(m.from,').length - 1; if (n !== 1) throw new Error(`Patch "wk:refs-create" matched ${n} times (expected 1)`); wk = wk.replace('createNote(m.from,', 'createNote([].concat(m.from)[0],'); }
wk = patch(wk, 'wk:is-demon', `isDemonChar(f) { const fm = this.fm(f); return fm.role === 'Demon' ||`, `isDemonChar(f) { const fm = this.fm(f); return this.typeIdOf(f) === 'fiend' || fm.role === 'Demon' ||`);
wk = patch(wk, 'wk:pantheon-gods', `const items = S.notesOf('character').filter((c) => S.fm(c).role === 'Deity' && !have.has(c.path)).map((c) => ({ label: c.basename, value: c.path }));`,
  `const items = [...S.notesOf('god'), ...S.notesOf('character').filter((c) => S.fm(c).role === 'Deity')].filter((c) => !have.has(c.path)).map((c) => ({ label: c.basename, value: c.path }));`);
wk = patch(wk, 'wk:pantheon-new-god', `const c = isNew ? await createNote('character', v, { role: 'Deity', age: 'Ageless' }, { open: false })`, `const c = isNew ? await createNote('god', v, { pantheon: [S.link(f)] }, { open: false })`);
wk = patch(wk, 'wk:pantheon-hint', `'Gods are character notes with role Deity, so each also gets a full character sheet.'`, `'Each god has its own God sheet (Story → Gods). Characters with role Deity are listed too.'`);
wk = patch(wk, 'wk:pantheon-source', `source: 'characters where role = Deity'`, `source: 'God sheets and characters with role Deity'`);
wk = patch(wk, 'wk:dash-story', `ap(nav, h('div', { class: 'sep' }, 'Story'), btn('character'),`, `ap(nav, h('div', { class: 'sep' }, 'Story'), btn('character'), btn('god'), btn('fiend'),`);
// Phone: the encyclopedia shows the list, then the entry (with a back button); its contents fold away.
wk = patch(wk, 'wk:enc-phone-item', `h('button', { class: 'enc-item' + (cur && f.path === cur.path ? ' is-on' : ''), onclick: () => { this.cur = f.path; this.run(); } }`,
  `h('button', { class: 'enc-item' + (cur && f.path === cur.path ? ' is-on' : ''), onclick: () => { this.cur = f.path; this.phoneEntry = true; this.run(); } }`);
wk = patch(wk, 'wk:enc-phone-new', `if (f) { this.cur = f.path; this.pending = f.path; this.editing = f.path; this.run(); }`,
  `if (f) { this.cur = f.path; this.pending = f.path; this.editing = f.path; this.phoneEntry = true; this.run(); }`);
wk = patch(wk, 'wk:enc-phone-back', `ap(main, h('div', { class: 'note-path' }, '📁 ' + cur.path),`,
  `ap(main, HOST.isPhone() ? h('button', { class: 'sg-back', onclick: () => { this.phoneEntry = false; this.editing = null; this.run(); } }, '‹ All entries') : null, h('div', { class: 'note-path' }, '📁 ' + cur.path),`);
wk = patch(wk, 'wk:enc-phone-mode', `this.body.replaceChildren(h('div', { class: 'enc' }, side, main));`,
  `this.body.replaceChildren(h('div', { class: 'enc' + (HOST.isPhone() ? (this.phoneEntry && cur ? ' sg-enc-entry' : ' sg-enc-list') : '') }, side, main));`);
wk = patch(wk, 'wk:enc-phone-show', `  show(f) { this.cur = f ? f.path : this.cur; this.run && this.run(); }`, `  show(f) { this.cur = f ? f.path : this.cur; if (f) this.phoneEntry = true; this.run && this.run(); }`);
// Encyclopedia: Mermaid diagrams and canvases.
wk = patch(wk, 'wk:enc-link-canvas', `const items = S.files().filter((x) => S.managed(x)).sort(byName).map((x) => ({ label: x.basename, sub: typeIcon(x) + ' ' + typeLabel(x), value: x.path }));`,
  `const items = [...S.files().filter((x) => S.managed(x) || isConlang(x)), ...HOST.canvasFiles()].sort(byName).map((x) => ({ label: x.basename, sub: x.extension === 'canvas' ? '🧩 Canvas' : typeIcon(x) + ' ' + typeLabel(x), value: x.path }));`);
wk = patch(wk, 'wk:enc-canvas-chip', `lks.forEach((l) => ap(body, chip(l.name, f.path, { file: l.file, label: (l.file ? typeIcon(l.file) + ' ' : '') + display(l.name),`,
  `lks.forEach((l) => ap(body, chip(l.name, f.path, { file: l.file, label: l.file && l.file.extension === 'canvas' ? '🧩 ' + l.file.basename : (l.file ? typeIcon(l.file) + ' ' : '') + display(l.name),`);
wk = patch(wk, 'wk:enc-suggest-canvas', `suggest({ items: S.files().filter((x) => S.managed(x) || S.isEntry(x)).sort(byName).map((x) => ({ label: x.basename, sub: typeLabel(x), value: x.basename })), placeholder: 'Link a note…'`,
  `suggest({ items: [...S.files().filter((x) => S.managed(x) || S.isEntry(x) || isConlang(x)), ...HOST.canvasFiles()].sort(byName).map((x) => ({ label: x.basename, sub: x.extension === 'canvas' ? 'Canvas' : typeLabel(x), value: x.extension === 'canvas' ? x.name : x.basename })), placeholder: 'Link a note or canvas…'`, 2); // entry editor and sheet text tabs
wk = patch(wk, 'wk:enc-editor-tools', `return h('div', { class: 'enc-editor' }, h('div', { class: 'cs-section-actions' }, h('span', { class: 'cs-hint' }, 'Saves as you type · Esc to finish · links you type are suggested under “Mentioned but not linked”'), doneBtn), ta);`,
  `return h('div', { class: 'enc-editor' }, h('div', { class: 'cs-section-actions' }, h('span', { class: 'cs-hint' }, 'Saves as you type · Esc to finish · links you type are suggested under “Mentioned but not linked”'), HOST.encTools(ta, f), doneBtn), ta, HOST.encPreview(ta, f));`);
wk = patch(wk, 'wk:enc-enhance', `md.addEventListener('dblclick', (e) => { if (!e.target.closest('a')) { this.editing = cur.path; this.run(); } });`,
  `md.addEventListener('dblclick', (e) => { if (!e.target.closest('a') && !e.target.closest('.mermaid')) { this.editing = cur.path; this.run(); } }); HOST.encEnhance(md, cur);`);
wk = patch(wk, 'wk:enc-toc-fold', `h('div', { class: 'enc-toc-title' }, 'Contents')`, `h('div', { class: 'enc-toc-title', onclick: (e) => e.currentTarget.parentElement.classList.toggle('is-open') }, 'Contents')`);

// uploads for a note go straight into its picture folder, named after it (Storyguild › Worldkeeper pictures)
wk = patch(wk, 'wk:pic-upload', `const path = await app().fileManager.getAvailablePathForAttachment(f.name.replace(/\\s+/g, '-'), src ? src.path : '');`,
  `const path = (HOST.pictureUploadPath && (await HOST.pictureUploadPath(src, f.name))) || (await app().fileManager.getAvailablePathForAttachment(f.name.replace(/\\s+/g, '-'), src ? src.path : ''));`);
// To-do: no drag handles (items keep their order; the grip column is gone)
wk = patch(wk, 'wk:todo-nodrag', `draggable: own ? 'true' : 'false' }, h('span', { class: 'td-grip', title: own ? 'Drag to reorder' : '' }, own ? '⋮⋮' : ''), cb,`, `draggable: 'false' }, cb,`);
// Species (and demon species) pages: link existing characters from the Individuals tab, and unlink them (✕)
wk = patch(wk, 'wk:refs-unlink', `return miniCard(c, { round: true, sub: [fm.binding || fm.role, S.links(c, 'location').map((l) => display(l.name))[0]].filter(Boolean).join(' · ') }); }));`,
  `return miniCard(c, { round: true, sub: [fm.binding || fm.role, S.links(c, 'location').map((l) => display(l.name))[0]].filter(Boolean).join(' · '),
    onX: () => S.write(c, (x) => { x[m.via] = arr(x[m.via]).filter((v) => { const r = S.resolve(linkName(v), c.path); return !(r && r.path === f.path); }); if (!arr(x[m.via]).length) delete x[m.via]; }) }); }));`);
wk = patch(wk, 'wk:refs-link', `return h('div', {}, h('div', { class: 'cs-hint cs-mb' }, \`\${ft.plural} whose “\${m.via}” links here. Add or remove the link on their sheet.\`), g);`,
  `const have = new Set(list.map((c) => c.path));
  const cands = [].concat(m.from).flatMap((t) => S.notesOf(t)).filter((c) => !have.has(c.path) && c.path !== f.path);
  ap(g, h('button', { class: 'cs-card cs-card-add', onclick: () => mSuggest({ title: \`Link to \${f.basename}\`, placeholder: \`Find a \${noun}…\`, emptyText: \`Every \${noun} is already linked\`,
    items: cands.sort((a, b) => a.basename.localeCompare(b.basename)).map((c) => { const cur = S.links(c, m.via).map((l) => display(l.name)); return { label: c.basename, sub: cur.length ? \`now: \${cur.join(', ')}\` : '', icon: T()[S.typeIdOf(c)] ? T()[S.typeIdOf(c)].icon : '👤', value: c }; }),
    onPick: (c) => S.write(c, (x) => { const v = arr(x[m.via]); if (!v.some((y) => { const r = S.resolve(linkName(y), c.path); return r && r.path === f.path; })) x[m.via] = [...v, S.link(f, c.path)]; }) }) }, \`🔗 Link a \${noun}\`));
  return h('div', {}, h('div', { class: 'cs-hint cs-mb' }, \`\${ft.plural} whose “\${m.via}” is \${f.basename}. Link one here (or from their sheet); ✕ unlinks.\`), g);`);
wk = patch(wk, 'wk:header-sep', `    linkChips(row, f, lf, comp, '›');`, `    linkChips(row, f, lf, comp, lf.chain ? '›' : '·');`);
// Characters (and demons) show their species in the profile header, next to Location (once for saved layouts)
wk = patch(wk, 'wk:species-header-default', `L('species', 'Species', 'tile', ['species', 'demon'])`, `L('species', 'Species', 'header', ['species', 'demon'], { icon: '🧬' })`);
wk = patch(wk, 'wk:species-header-saved', `  s.types = types;
  return s;`, `  if (!s.speciesInHeader) { for (const [id, icon] of [['character', '🧬'], ['fiend', '😈']]) { const t = types[id]; const l = t && Array.isArray(t.links) && t.links.find((x) => x && x.key === 'species'); if (l) { l.placement = 'header'; if (!l.icon) l.icon = icon; } } s.speciesInHeader = true; }
  s.types = types;
  return s;`);
// Expose a few helpers to the host.
wk += `
WorldkeeperPlugin.storyguild = { T: () => T(), WW, conlangs: () => S.files().filter(isConlang), readTab: (f, h) => readTab(f, h), writeTab: (f, h, t) => writeTab(f, h, t), readTodos, writeTodos, pwLoad, mergeSettings, DEFAULT_SETTINGS, MS_STANDARD, S, wayfinder: { M, loadMapImage, exportCanvas, mapFolder }, wordwright: { WW, isConlang, translate: wwTranslate, translateAndSave: wwTranslateAndSave, guide: wwGuide, sections: WW_SECTIONS, glyphImages: glImagesFor, sets: GLS, setsFor: (n) => GLS.setsFor(n), encode: async (gf, t) => { if (await glEnsureCodes(gf, t)) await GLF.refresh(); return glEncode(glSetOf(gf), t); }, glyphName: glName, symbolsOf: (gf) => glSpec(gf).symbols, codeOf: (gf, key) => glEnsureCodes(gf).then(() => glCp(glSpec(gf), key)), newGlyphSet: () => newGlyphFlow(), fonts: GLF, blockImage: glBlockImage, pictures: (gf) => arr(S.fm(gf).pictures), traceFile: glTraceFile, splitSheet: glSplitSheet, uploadMany: glUploadMany, uploadSheet: glUploadSheet, autoPicture: (gf, t) => glAutoPicture(glSetOf(gf), t), fontBytes: (gf) => glFontBytes(glSetOf(gf), 'Test Glyphs'), signList: (gf) => { const set = glSetOf(gf); return set.inv.flatMap((g) => g.signs).filter((x) => !x.key.startsWith('m:')).map((x) => ({ key: x.key, label: x.label.split('  ')[0], meaning: x.meaning || (x.label.split('  ')[1] || ''), el: (px) => glSignSvg(set, x.key, px) })); } } };
`;

/* ------------------------------ Plot Weaver ------------------------------ */
let pw = read('vendor', 'plot-weaver', 'main.js');
// The host wraps commit() on the instance; these patches only add the phone layout.
// Speed: each board cell used to re-sort the whole manuscript to find its cards (chapters × plotlines sorts per redraw).
// Sort once per redraw and group the cards by cell.
pw = patch(pw, 'pw:cell-cache', `    let beats = NV.chapterCell(n, col.id, p.id);`,
  `    let beats = this._cellCache ? (this._cellCache.get(\`\${col.id && NV.hasChapter(n, { chapterId: col.id }) ? col.id : ''}|\${p.id}\`) || []) : NV.chapterCell(n, col.id, p.id);`);
pw = patch(pw, 'pw:cell-cache-build', `    const grid = scroller.createDiv('pw-grid');
    this.gridEl = grid;`, `    this._cellCache = new Map();
    for (const b of NV.manuscript(n)) { const k = \`\${NV.hasChapter(n, b) ? b.chapterId : ''}|\${b.plotlineId}\`; if (!this._cellCache.has(k)) this._cellCache.set(k, []); this._cellCache.get(k).push(b); }
    const grid = scroller.createDiv('pw-grid');
    this.gridEl = grid;`);
pw = patch(pw, 'pw:cell-cache-clear', `    this.svgEl = svg('svg', { class: 'pw-svg' });
    grid.appendChild(this.svgEl);`, `    this._cellCache = null;
    this.svgEl = svg('svg', { class: 'pw-svg' });
    grid.appendChild(this.svgEl);`);
// Speed: while the board draws, look chapters, cards and incoming links up in maps built once, instead of
// searching the whole novel for every card (that made big boards slow: every redraw was cards × cards).
pw = patch(pw, 'pw:memo-def', `const PART_COLORS = [`, `const PWM = {
  on: false, _c: new WeakMap(), _b: new WeakMap(), _i: new WeakMap(), _inc: null,
  start() { this.on = true; this._c = new WeakMap(); this._b = new WeakMap(); this._i = new WeakMap(); this._inc = null; },
  stop() { this.on = false; this._c = new WeakMap(); this._b = new WeakMap(); this._i = new WeakMap(); this._inc = null; },
  chap(n) { let m = this._c.get(n); if (!m) { m = new Map((n.chapters || []).map((c) => [c.id, c])); this._c.set(n, m); } return m; },
  idx(n) { let m = this._i.get(n); if (!m) { m = new Map((n.chapters || []).map((c, i) => [c.id, i])); this._i.set(n, m); } return m; },
  beat(n) { let m = this._b.get(n); if (!m) { m = new Map(n.beats.map((b) => [b.id, b])); this._b.set(n, m); } return m; },
  incoming(novels, n, beatId) {
    if (!this._inc || this._inc.novels !== novels) { const map = new Map(); for (const nv of novels) for (const b of nv.beats) for (const inf of b.influences) { const k = (inf.novel || nv.id) + '|' + inf.to; if (!map.has(k)) map.set(k, []); map.get(k).push({ from: b, fromNovel: nv, note: inf.note }); } this._inc = { novels, map }; }
    return (this._inc.map.get(n.id + '|' + beatId) || []).slice();
  },
};
const PART_COLORS = [`);
pw = patch(pw, 'pw:memo-chapter', `  chapter: (n, id) => (n.chapters || []).find(c => c.id === id) || null,`, `  chapter: (n, id) => (PWM.on ? PWM.chap(n).get(id) : (n.chapters || []).find(c => c.id === id)) || null,`);
pw = patch(pw, 'pw:memo-beat', `  beat: (n, id) => n.beats.find(b => b.id === id) || null,`, `  beat: (n, id) => (PWM.on ? PWM.beat(n).get(id) : n.beats.find(b => b.id === id)) || null,`);
pw = patch(pw, 'pw:memo-index', `  chapterIndex: (n, id) => (n.chapters || []).findIndex(c => c.id === id),`, `  chapterIndex: (n, id) => { if (PWM.on) { const i = PWM.idx(n).get(id); return i == null ? -1 : i; } return (n.chapters || []).findIndex(c => c.id === id); },`);
pw = patch(pw, 'pw:memo-incoming', `  incoming(novels, n, beatId) {
    const out = [];`, `  incoming(novels, n, beatId) {
    if (PWM.on) return PWM.incoming(novels, n, beatId);
    const out = [];`);
pw = patch(pw, 'pw:memo-render', `  render() {
    const root = this.contentEl;
    const keep = {`, `  render() { PWM.start(); try { return this._renderBoard(); } finally { PWM.stop(); } }
  _renderBoard() {
    const root = this.contentEl;
    const keep = {`);
// Speed: Obsidian's setIcon builds each icon from scratch; the board draws hundreds, so copy a cached one.
pw = patch(pw, 'pw:icon-cache', `  Plugin, ItemView, Modal, Setting, Notice, Menu, PluginSettingTab, setIcon, normalizePath, TFile,
} = require('obsidian');`, `  Plugin, ItemView, Modal, Setting, Notice, Menu, PluginSettingTab, setIcon: obsSetIcon, normalizePath, TFile,
} = require('obsidian');
const PW_ICONS = new Map();
function setIcon(el, name) {
  if (!el) return; const hit = PW_ICONS.get(name);
  if (hit) { while (el.firstChild) el.removeChild(el.firstChild); el.appendChild(hit.cloneNode(true)); return; }
  obsSetIcon(el, name); const svgEl = el.querySelector('svg'); if (svgEl && el.children.length === 1) PW_ICONS.set(name, svgEl.cloneNode(true));
}`);
// Speed: restoring a scroll position forces the whole new board to be laid out at once; a position of 0 needs no restoring.
pw = patch(pw, 'pw:scroll-keep', `    if (this.boardScroller) { this.boardScroller.scrollLeft = keep.bl || 0; this.boardScroller.scrollTop = keep.bt || 0; }
    if (this.outlineScroller) this.outlineScroller.scrollTop = keep.ot || 0;
    if (this.shelfList) this.shelfList.scrollTop = keep.st || 0;`, `    if (this.boardScroller) { if (keep.bl) this.boardScroller.scrollLeft = keep.bl; if (keep.bt) this.boardScroller.scrollTop = keep.bt; }
    if (this.outlineScroller && keep.ot) this.outlineScroller.scrollTop = keep.ot;
    if (this.shelfList && keep.st) this.shelfList.scrollTop = keep.st;`);
// Modes: Board and Outline; phones get a one-chapter-at-a-time board.
// Plot Weaver: a card linked to a chapter note shows Draftsmith's live count for it
pw = patch(pw, 'pw:words-from-draftsmith', `    const words = w === undefined ? null : (Number.isFinite(+String(w).replace(/[,\\s_]/g, '')) ? Math.round(+String(w).replace(/[,\\s_]/g, '')) : null);`, `    let words = w === undefined ? null : (Number.isFinite(+String(w).replace(/[,\\s_]/g, '')) ? Math.round(+String(w).replace(/[,\\s_]/g, '')) : null);
    if (typeof HOST !== 'undefined' && HOST.liveWords) { const lw = HOST.liveWords(b.notePath); if (lw != null) words = lw; }`);
// POV names (full names and aliases) from character sheets, offered when choosing a card's POV and in the POV list
pw = patch(pw, 'pw:pov-sheet-options', `      n.povs.forEach(p => dd.addOption(p.id, p.name));
      dd.addOption('__new', '＋ New POV character…');
      dd.setValue(NV.pov(n, d.povId) ? d.povId : '');
      dd.onChange(v => {
        if (v !== '__new') { d.povId = v || null; return; }`, `      n.povs.forEach(p => dd.addOption(p.id, p.name));
      const sgOpts = typeof HOST !== 'undefined' && HOST.povOptions ? HOST.povOptions(n) : [];
      sgOpts.forEach(o => dd.addOption('__sg:' + o.name, o.label));
      dd.addOption('__new', '＋ New POV character…');
      dd.setValue(NV.pov(n, d.povId) ? d.povId : '');
      dd.onChange(v => {
        if (v.startsWith('__sg:')) { const pov = HOST.addPwPovByName(n, v.slice(5)); d.povId = pov ? pov.id : null; this.plugin.commit(); this.draw(); return; }
        if (v !== '__new') { d.povId = v || null; return; }`);
pw = patch(pw, 'pw:pov-list-from-sheet', `    c.createEl('button', { text: '＋ Add POV character', cls: 'pw-small-btn' }).onclick = () => {
      n.povs.push({ id: uid(), name: 'New character', color: nextColor(n.povs.map(p => p.color)) });
      this.hard();
    };`, `    c.createEl('button', { text: '＋ Add POV character', cls: 'pw-small-btn' }).onclick = () => {
      n.povs.push({ id: uid(), name: 'New character', color: nextColor(n.povs.map(p => p.color)) });
      this.hard();
    };
    if (typeof HOST !== 'undefined' && HOST.pickPovName) c.createEl('button', { text: '📖 From a character or alias…', cls: 'pw-small-btn' }).onclick = () => HOST.pickPovName((name) => { HOST.addPwPovByName(n, name); this.hard(); });`);
// one word-count property for the whole plugin: "words"
pw = patch(pw, 'pw:words-default', `  wordsField: 'words, wordcount, word-count, word_count',`, `  wordsField: 'words',`);
pw = patch(pw, 'pw:words-only', `      settings: Object.assign({}, DEFAULT_SETTINGS, d.settings),`, `      settings: Object.assign({}, DEFAULT_SETTINGS, d.settings, { wordsField: 'words' }),`);
pw = patch(pw, 'pw:words-setting', `    new Setting(c).setName('Word count property').setDesc('The property that holds the word count. List several, separated by commas; the first one found is used.')
      .addText(t => t.setPlaceholder('words').setValue(s.wordsField).onChange(v => { s.wordsField = v.trim(); this.plugin.commit(); }));`, `    new Setting(c).setName('Word count property').setDesc('Storyguild keeps every word count in the “words” property, so Draftsmith, Plot Weaver and Worldkeeper always agree.')
      .addText(t => { t.setValue('words'); t.inputEl.disabled = true; });`);
// Speed: while dragging a card, measure a column's cards once (not on every dragover, which fires every ~50 ms even
// when the mouse is still), and only move the drop marker when its place changes. Each re-measure after a DOM change
// forced a layout of the whole board (about 100 ms on a big board with a theme), so dragging froze Obsidian.
pw = patch(pw, 'pw:drag-fast-over', `      listEl.addClass('pw-drop-target');
      this.placeIndicator(listEl, sel, this.findBefore(listEl, sel, e.clientY));
    });`, `      if (!listEl.hasClass('pw-drop-target')) listEl.addClass('pw-drop-target');
      if (this._dragLast && this._dragLast.list === listEl && this._dragLast.y === e.clientY) return; // the mouse hasn't moved
      this._dragLast = { list: listEl, y: e.clientY };
      const before = this.findBeforeFast(listEl, sel, e.clientY);
      const ind = this.indicator;
      if (ind && ind.parentElement === listEl && (before ? ind.nextElementSibling === before : !this.dropItems(listEl, sel).some(x => x.compareDocumentPosition(ind) & Node.DOCUMENT_POSITION_PRECEDING))) return; // already there
      this.placeIndicator(listEl, sel, before);
    });`);
pw = patch(pw, 'pw:drag-fast-find', `  findBefore(listEl, sel, y) {`, `  /** like findBefore, but measures each column's cards once per drag (relative to the column, so scrolling is fine) */
  findBeforeFast(listEl, sel, y) {
    this._dragRects = this._dragRects || new Map();
    let m = this._dragRects.get(listEl);
    const top = listEl.getBoundingClientRect().top;
    if (!m) { m = this.dropItems(listEl, sel).map(el => { const r = el.getBoundingClientRect(); return { el, mid: r.top - top + r.height / 2 }; }); this._dragRects.set(listEl, m); }
    for (const x of m) if (y - top < x.mid) return x.el;
    return null;
  }
  findBefore(listEl, sel, y) {`);
pw = patch(pw, 'pw:drag-fast-end', `  endDrag() {
    this.drag = null;`, `  endDrag() {
    this.drag = null; this._dragRects = null; this._dragLast = null;`);
pw = patch(pw, 'pw:drag-fast-start', `      this.drag = { kind: 'beat', id: b.id, source: where === 'shelf' ? 'shelf' : 'board' };`, `      this.drag = { kind: 'beat', id: b.id, source: where === 'shelf' ? 'shelf' : 'board' }; this._dragRects = null; this._dragLast = null;`);
pw = patch(pw, 'pw:drag-fast-leave', `      if (listEl.contains(e.relatedTarget)) return;
      listEl.removeClass('pw-drop-target');`, `      if (listEl.contains(e.relatedTarget)) return;
      listEl.removeClass('pw-drop-target'); this._dragLast = null;`);
// Speed: draw influence arrows with one layout (measure all cards, then add all arrows; then all labels).
// Measuring after each added arrow re-laid out the whole workspace every time: 3+ seconds per redraw on a big board.
pw = patch(pw, 'pw:arrows-one-layout', "  drawArrows() {\n    const grid = this.gridEl, sv = this.svgEl;\n    if (!grid || !sv || !grid.isConnected) return;\n    while (sv.firstChild) sv.removeChild(sv.firstChild);\n    if (!this.ui.showArrows) return;\n    const n = this.novel;\n    sv.setAttribute('width', grid.scrollWidth);\n    sv.setAttribute('height', grid.scrollHeight);\n    const gr = grid.getBoundingClientRect();\n    const box = el => { const r = el.getBoundingClientRect(); return { x: r.left - gr.left, y: r.top - gr.top, w: r.width, h: r.height }; };\n    const HEAD_L = 9, HEAD_W = 9;\n    const pills = [];\n    const f = v => v.toFixed(1);\n    const add = (p, v, k) => ({ x: p.x + v.x * k, y: p.y + v.y * k });\n    const sources = n.beats.concat(...[...(this.extHome || new Map()).keys()].map(id => { const f = this.findBeat(id); return f ? [f.b] : []; }));\n    for (const b of sources) {\n      const fromEl = this.cardEls.get(b.id);\n      if (!fromEl) continue;\n      const pl = NV.plotline(this.homeOf(b), b.plotlineId);\n      const color = pl ? pl.color : '#888888';\n      for (const inf of b.influences) {\n        const toEl = this.cardEls.get(inf.to);\n        if (!toEl || toEl === fromEl) continue;\n        const { p0, p3, s, u, loop } = this.routeArrow(box(fromEl), box(toEl));\n        // Geometry: origin dot \u00b7 straight lead-out \u00b7 smooth curve \u00b7 straight lead-in \u00b7 head.\n        // The lead-in is collinear with the head, so the line always meets the arrowhead dead straight.\n        const base = add(p3, u, -HEAD_L);\n        let lead = 6;\n        if (!loop && (base.x - p0.x) * u.x < 2 * lead + 4) lead = 0;\n        const q1 = add(p0, s, lead), q2 = add(base, u, -lead);\n        const k = loop ? 18 : Math.max(2, Math.abs(q2.x - q1.x) / 2);\n        const c1 = add(q1, s, k), c2 = add(q2, u, -k);\n        const d = `M${f(p0.x)},${f(p0.y)} L${f(q1.x)},${f(q1.y)} C${f(c1.x)},${f(c1.y)} ${f(c2.x)},${f(c2.y)} ${f(q2.x)},${f(q2.y)} L${f(base.x)},${f(base.y)}`;\n        const nx = -u.y * HEAD_W / 2, ny = u.x * HEAD_W / 2;\n        const wing = add(p3, u, -HEAD_L - 1.5), notch = add(p3, u, -HEAD_L + 2.5);\n        const head = `M${f(p3.x)},${f(p3.y)} L${f(wing.x + nx)},${f(wing.y + ny)} L${f(notch.x)},${f(notch.y)} L${f(wing.x - nx)},${f(wing.y - ny)} Z`;\n\n        const g = svg('g', { class: 'pw-arrow' + (b.offscreen ? ' pw-arrow-off' : '') + (this.extHome && this.extHome.has(b.id) ? ' pw-arrow-ext' : ''), 'data-from': b.id, 'data-to': inf.to });\n        g.appendChild(svg('path', { d, class: 'pw-arrow-halo' }));\n        g.appendChild(svg('path', { d, class: 'pw-arrow-line', stroke: color }));\n        g.appendChild(svg('circle', { cx: f(p0.x), cy: f(p0.y), r: '3.2', class: 'pw-arrow-origin', fill: color }));\n        g.appendChild(svg('path', { d: head, class: 'pw-arrow-head', fill: color }));\n        if (inf.note) {\n          const mx = (q1.x + 3 * c1.x + 3 * c2.x + q2.x) / 8, my = (q1.y + 3 * c1.y + 3 * c2.y + q2.y) / 8;\n          const label = svg('text', { x: f(mx), y: f(my - 6), class: 'pw-arrow-label', 'text-anchor': 'middle' });\n          label.textContent = inf.note.length > 48 ? `${inf.note.slice(0, 47)}\u2026` : inf.note;\n          g.appendChild(label);\n          pills.push({ g, label, color });\n        }\n        sv.appendChild(g);\n      }\n    // Each label gets a solid rounded background so it reads clearly over cards and other links.\n    for (const pl of pills) {\n      let bb;\n      try { bb = pl.label.getBBox(); } catch (err) { bb = null; }\n      if (!bb || !bb.width) continue;\n      const pad = 5;\n      const rect = svg('rect', {\n        x: (bb.x - pad).toFixed(1), y: (bb.y - pad / 2 - 1).toFixed(1), width: (bb.width + pad * 2).toFixed(1), height: (bb.height + pad + 2).toFixed(1),\n        rx: '6', class: 'pw-arrow-label-bg', stroke: pl.color,\n      });\n      pl.g.insertBefore(rect, pl.label);\n    }\n    }\n  }", "  drawArrows() {\n    const grid = this.gridEl, sv = this.svgEl;\n    if (!grid || !sv || !grid.isConnected) return;\n    while (sv.firstChild) sv.removeChild(sv.firstChild);\n    if (!this.ui.showArrows) return;\n    const n = this.novel;\n    // Read everything first (one layout), then write: measuring a card after adding an arrow made the browser\n    // lay out the whole workspace again for every arrow, which took seconds on a big board.\n    const W0 = grid.scrollWidth, H0 = grid.scrollHeight;\n    const gr = grid.getBoundingClientRect();\n    const boxes = new Map();\n    const box = el => { let b = boxes.get(el); if (!b) { const r = el.getBoundingClientRect(); b = { x: r.left - gr.left, y: r.top - gr.top, w: r.width, h: r.height }; boxes.set(el, b); } return b; };\n    const HEAD_L = 9, HEAD_W = 9;\n    const f = v => v.toFixed(1);\n    const add = (p, v, k) => ({ x: p.x + v.x * k, y: p.y + v.y * k });\n    const sources = n.beats.concat(...[...(this.extHome || new Map()).keys()].map(id => { const f = this.findBeat(id); return f ? [f.b] : []; }));\n    const links = [];\n    for (const b of sources) {\n      const fromEl = this.cardEls.get(b.id);\n      if (!fromEl) continue;\n      for (const inf of b.influences) {\n        const toEl = this.cardEls.get(inf.to);\n        if (!toEl || toEl === fromEl) continue;\n        links.push({ b, inf, A: box(fromEl), T: box(toEl) });\n      }\n    }\n    sv.setAttribute('width', W0);\n    sv.setAttribute('height', H0);\n    const frag = document.createDocumentFragment();\n    const pills = [];\n    for (const { b, inf, A, T } of links) {\n      const pl = NV.plotline(this.homeOf(b), b.plotlineId);\n      const color = pl ? pl.color : '#888888';\n      const { p0, p3, s, u, loop } = this.routeArrow(A, T);\n      // Geometry: origin dot \u00b7 straight lead-out \u00b7 smooth curve \u00b7 straight lead-in \u00b7 head.\n      const base = add(p3, u, -HEAD_L);\n      let lead = 6;\n      if (!loop && (base.x - p0.x) * u.x < 2 * lead + 4) lead = 0;\n      const q1 = add(p0, s, lead), q2 = add(base, u, -lead);\n      const k = loop ? 18 : Math.max(2, Math.abs(q2.x - q1.x) / 2);\n      const c1 = add(q1, s, k), c2 = add(q2, u, -k);\n      const d = `M${f(p0.x)},${f(p0.y)} L${f(q1.x)},${f(q1.y)} C${f(c1.x)},${f(c1.y)} ${f(c2.x)},${f(c2.y)} ${f(q2.x)},${f(q2.y)} L${f(base.x)},${f(base.y)}`;\n      const nx = -u.y * HEAD_W / 2, ny = u.x * HEAD_W / 2;\n      const wing = add(p3, u, -HEAD_L - 1.5), notch = add(p3, u, -HEAD_L + 2.5);\n      const head = `M${f(p3.x)},${f(p3.y)} L${f(wing.x + nx)},${f(wing.y + ny)} L${f(notch.x)},${f(notch.y)} L${f(wing.x - nx)},${f(wing.y - ny)} Z`;\n      const g = svg('g', { class: 'pw-arrow' + (b.offscreen ? ' pw-arrow-off' : '') + (this.extHome && this.extHome.has(b.id) ? ' pw-arrow-ext' : ''), 'data-from': b.id, 'data-to': inf.to });\n      g.appendChild(svg('path', { d, class: 'pw-arrow-halo' }));\n      g.appendChild(svg('path', { d, class: 'pw-arrow-line', stroke: color }));\n      g.appendChild(svg('circle', { cx: f(p0.x), cy: f(p0.y), r: '3.2', class: 'pw-arrow-origin', fill: color }));\n      g.appendChild(svg('path', { d: head, class: 'pw-arrow-head', fill: color }));\n      if (inf.note) {\n        const mx = (q1.x + 3 * c1.x + 3 * c2.x + q2.x) / 8, my = (q1.y + 3 * c1.y + 3 * c2.y + q2.y) / 8;\n        const label = svg('text', { x: f(mx), y: f(my - 6), class: 'pw-arrow-label', 'text-anchor': 'middle' });\n        label.textContent = inf.note.length > 48 ? `${inf.note.slice(0, 47)}\u2026` : inf.note;\n        g.appendChild(label);\n        pills.push({ g, label, color });\n      }\n      frag.appendChild(g);\n    }\n    sv.appendChild(frag);\n    // Each label gets a solid rounded background: measure all labels, then add all backgrounds.\n    const bbs = pills.map(pl => { try { return pl.label.getBBox(); } catch (err) { return null; } });\n    pills.forEach((pl, i) => {\n      const bb = bbs[i];\n      if (!bb || !bb.width) return;\n      const pad = 5;\n      const rect = svg('rect', {\n        x: (bb.x - pad).toFixed(1), y: (bb.y - pad / 2 - 1).toFixed(1), width: (bb.width + pad * 2).toFixed(1), height: (bb.height + pad + 2).toFixed(1),\n        rx: '6', class: 'pw-arrow-label-bg', stroke: pl.color,\n      });\n      pl.g.insertBefore(rect, pl.label);\n    });\n  }");
pw = patch(pw, 'pw:modes', `    if (this.ui.mode === 'outline') this.renderOutline(main, n);
    else this.renderBoard(main, n);
    if (this.ui.shelfCollapsed) this.renderShelfRail(body.createDiv('pw-shelf-rail'), n);
    else this.renderShelf(body.createDiv('pw-shelf'), n);`, `    if (this.ui.mode === 'draft') this.ui.mode = 'board'; // the Draft plot mode was removed
    if (this.ui.mode === 'outline') this.renderOutline(main, n);
    else if (HOST.isPhone()) HOST.phoneBoard(this, main, n, NV);
    else this.renderBoard(main, n);
    if (this.ui.shelfCollapsed) { if (!HOST.isPhone()) this.renderShelfRail(body.createDiv('pw-shelf-rail'), n); }
    else this.renderShelf(body.createDiv('pw-shelf'), n);`);
pw = patch(pw, 'pw:board-button', `'Board', () => this.setUi({ mode: 'board' }), this.ui.mode !== 'outline',`, `'Board', () => this.setUi({ mode: 'board' }), this.ui.mode !== 'outline' && this.ui.mode !== 'draft',`);
pw = patch(pw, 'pw:phone-tap', `    card.addEventListener('contextmenu', e => {`,
  `    if (HOST.isPhone()) card.addEventListener('click', e => { if (e.target.closest('.pw-icon-btn, .pw-note-status, .pw-link-handle')) return; e.stopPropagation(); if (external) new BeatModal(this.plugin, n, b, false).open(); else this.editBeat(b); });
    card.addEventListener('contextmenu', e => {`);

const wrap = (name, code) => `/* ============================== ${name} ============================== */
const ${name} = (function () {
  const module = { exports: {} };
${code}
  return module.exports;
})();
`;

/* ------------------------------- TrackBear ------------------------------- */
let tb = read('vendor', 'trackbear', 'main.js');
// TrackBear syncing is one choice in its own settings tab (Storyguild runs it): manual, when Obsidian closes, or at a set time.
// Its "every N minutes" timer is gone.
tb = patch(tb, 'tb:sync-settings', `    new import_obsidian3.Setting(containerEl).setName("Auto-sync linked notes")`, `    if (HOST.tbSyncSettings) HOST.tbSyncSettings(containerEl, this.plugin);
    if (false) new import_obsidian3.Setting(containerEl).setName("Auto-sync linked notes")`);
tb = patch(tb, 'tb:no-timer', `    const mins = this.settings.autoSyncMinutes;
    if (mins > 0) {`, `    const mins = 0;
    if (mins > 0) {`);

/* ------------------------------- host ----------------------------------- */
const hostDir = join(root, 'src');
const host = readdirSync(hostDir).filter((f) => f.endsWith('.js')).sort()
  .map((f) => `/* ---- storyguild/${f} ---- */\n` + readFileSync(join(hostDir, f), 'utf8')).join('\n');

const header = `/*
 * Storyguild ${manifest.version} — Draftsmith, Worldkeeper, Plot Weaver and TrackBear in one plugin.
 * by bearbaitdesigns · MIT
 *
 * GENERATED by \`node scripts/build.mjs\`. Edit src/ and vendor/, not this file.
 */
'use strict';
/** Shared state the three sections use to find each other. Filled in by the host plugin. */
const HOST = {
  plugin: null, world: null, plot: null, plotVersion: '${JSON.parse(read('vendor', 'plot-weaver', 'manifest.json')).version}',
  worldVersion: '${JSON.parse(read('vendor', 'worldkeeper', 'manifest.json')).version}', trackbear: null, trackbearVersion: '${JSON.parse(read('vendor', 'trackbear', 'manifest.json')).version}',
  sharedWords: (w) => w, coverPath: () => '', sectionPills: () => null, sidePills: (...a) => { const d = document.createElement('div'); d.className = 'hd-pills'; d.append(...a.filter(Boolean)); return d; }, booksButton: () => null, isPhone: () => false, phoneBoard: null, canvasFiles: () => [], encTools: () => null, encPreview: () => null, encEnhance: () => {}, draftPlot: null,
};
`;
const main = header + wrap('WorldkeeperModule', wk) + wrap('PlotWeaverModule', pw) + wrap('TrackBearModule', tb)
  + `/* ============================== Storyguild host + Draftsmith ============================== */
const StoryguildModule = (function () {
${host}
  return StoryguildPlugin;
})();
module.exports = StoryguildModule;
`;
writeFileSync(join(root, 'main.js'), main);

const css = [
  '/* Storyguild — generated by scripts/build.mjs */',
  '/* ---- Draftsmith ---- */', read('src', 'draftsmith.css'),
  '/* ---- Worldkeeper ---- */', read('vendor', 'worldkeeper', 'styles.css'),
  '/* ---- Plot Weaver ---- */', read('vendor', 'plot-weaver', 'styles.css'),
  '/* ---- TrackBear ---- */', read('vendor', 'trackbear', 'styles.css'),
  '/* ---- Storyguild additions to Worldkeeper ---- */', read('src', 'worldkeeper-additions.css'),
].join('\n');
writeFileSync(join(root, 'styles.css'), css);
console.log(`main.js ${(main.length / 1024).toFixed(0)} KB · styles.css ${(css.length / 1024).toFixed(0)} KB`);

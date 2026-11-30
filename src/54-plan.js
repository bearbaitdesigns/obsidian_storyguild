/* =====================================================================
   Plan tab — plan the novel with one method or several at once
   ---------------------------------------------------------------------
   Story structures (beats placed by % of the book), planning methods
   (Snowflake, Story Grid) and tools (logline, theme, character arcs,
   scene list, MICE threads, brainstorm). Pick any mix; the Overview lines
   every chosen structure up on one timeline, with your chapters on it.
   Saved per book in p.plan = { on: [ids], tab, v: { [id]: answers } }.
   ===================================================================== */
const PLAN_KINDS = { structure: 'Story structures', method: 'Planning methods', tool: 'Tools' };
/* beats: [key, name, start %, end % (or null for a single moment), what goes here] */
const PLAN_METHODS = [
  { id: 'savethecat', kind: 'structure', name: 'Save the Cat!', by: 'Blake Snyder; for novels, Jessica Brody', icon: '🐈',
    blurb: 'Fifteen beats, each at a set point in the book. Popular for commercial fiction of every genre.',
    extra: 'genre',
    beats: [['open', 'Opening Image', 0, 1, 'A snapshot of the hero’s life and flaws before the story changes it.'], ['theme', 'Theme Stated', 5, null, 'Someone hints at the lesson the hero must learn; the hero doesn’t get it yet.'], ['setup', 'Setup', 1, 10, 'The hero’s world, what’s missing, the people who matter, the things that need fixing.'],
      ['catalyst', 'Catalyst', 10, null, 'The life-changing event that knocks the hero out of their status quo.'], ['debate', 'Debate', 10, 20, 'The hero resists, doubts or prepares: should I go?'], ['break2', 'Break Into Two', 20, null, 'The hero decides and steps into a new world or a new way of living.'],
      ['bstory', 'B Story', 22, null, 'A new character or relationship that carries the theme: a love interest, mentor, friend.'], ['fun', 'Fun and Games', 20, 50, 'The promise of the premise: the hero in the new world, succeeding or floundering.'], ['mid', 'Midpoint', 50, null, 'A false victory or false defeat; stakes rise and the clock may start.'],
      ['badguys', 'Bad Guys Close In', 50, 75, 'Outer pressure grows and inner flaws pull the team apart.'], ['lost', 'All Is Lost', 75, null, 'The lowest point; something or someone is lost, often a “whiff of death”.'], ['dark', 'Dark Night of the Soul', 75, 80, 'The hero wallows, reflects, and finally learns the lesson.'],
      ['break3', 'Break Into Three', 80, null, 'The epiphany: the hero knows how to fix things, and themselves.'], ['finale', 'Finale', 80, 99, 'The plan, the high-tower surprise, digging deep, executing a new plan.'], ['final', 'Final Image', 99, 100, 'A mirror of the opening image that shows how much has changed.']] },
  { id: 'threeact', kind: 'structure', name: 'Three-Act Structure', by: 'the classic shape, after Aristotle and Syd Field', icon: '🎭',
    blurb: 'Setup, confrontation, resolution, turned by two plot points. Simple, flexible, and the base of most other structures.',
    beats: [['setup', 'Act One: Setup', 0, 25, 'Who, where, what they want and what stands in the way.'], ['inciting', 'Inciting Incident', 12, null, 'The event that sets the story moving.'], ['pp1', 'Plot Point One', 25, null, 'The hero commits; there is no going back.'],
      ['act2', 'Act Two: Confrontation', 25, 75, 'Rising obstacles, complications and stakes.'], ['mid', 'Midpoint', 50, null, 'A reversal or revelation that changes the hero’s approach.'], ['pp2', 'Plot Point Two', 75, null, 'The crisis that sends the hero into the final act.'],
      ['climax', 'Climax', 90, null, 'The decisive confrontation.'], ['resolution', 'Act Three: Resolution', 95, 100, 'The new normal; loose ends tied.']] },
  { id: 'hero', kind: 'structure', name: 'The Hero’s Journey', by: 'Joseph Campbell; twelve stages after Christopher Vogler', icon: '🗡️',
    blurb: 'The mythic cycle of departure, ordeal and return. Strong for adventure, fantasy and coming-of-age stories.',
    beats: [['ordinary', 'The Ordinary World', 0, 10, 'The hero at home, with a lack or a wound.'], ['call', 'Call to Adventure', 10, null, 'A problem, challenge or adventure appears.'], ['refusal', 'Refusal of the Call', 12, null, 'Fear or duty holds the hero back.'],
      ['mentor', 'Meeting the Mentor', 15, null, 'Advice, training, a gift, or courage.'], ['threshold', 'Crossing the Threshold', 25, null, 'The hero leaves the known world.'], ['tests', 'Tests, Allies, Enemies', 25, 50, 'The rules of the new world; who can be trusted.'],
      ['approach', 'Approach to the Inmost Cave', 50, null, 'Preparing for the central danger.'], ['ordeal', 'The Ordeal', 55, null, 'A life-or-death crisis; the hero faces their greatest fear.'], ['reward', 'Reward', 60, 70, 'The sword, the elixir, the knowledge, won at a cost.'],
      ['road', 'The Road Back', 75, null, 'The hero turns for home, often pursued.'], ['resurrection', 'Resurrection', 90, null, 'A final test where the hero is reborn, changed.'], ['elixir', 'Return with the Elixir', 95, 100, 'Home again, with something that heals or changes the world.']] },
  { id: 'circle', kind: 'structure', name: 'Story Circle', by: 'Dan Harmon', icon: '⭕',
    blurb: 'Eight steps around a circle: a character goes into the unknown and comes back changed. Short and easy to remember.',
    beats: [['you', '1. You', 0, null, 'A character in their comfort zone.'], ['need', '2. Need', 12.5, null, 'But they want something.'], ['go', '3. Go', 25, null, 'They enter an unfamiliar situation.'], ['search', '4. Search', 37.5, null, 'They adapt to it.'],
      ['find', '5. Find', 50, null, 'They get what they wanted.'], ['take', '6. Take', 62.5, null, 'They pay a heavy price for it.'], ['return', '7. Return', 75, null, 'They return to their familiar situation.'], ['change', '8. Change', 87.5, 100, 'Having changed.']] },
  { id: 'sevenpoint', kind: 'structure', name: 'Seven-Point Story Structure', by: 'Dan Wells', icon: '7️⃣',
    blurb: 'Start from the ending, set its opposite as the hook, then build the turns and pinches between. Good for plotting backwards.',
    beats: [['hook', 'Hook', 0, null, 'The hero’s starting state: the opposite of the resolution.'], ['turn1', 'Plot Turn 1', 15, null, 'The call to adventure; the world changes.'], ['pinch1', 'Pinch 1', 35, null, 'Pressure: the antagonist applies force, forcing action.'],
      ['mid', 'Midpoint', 50, null, 'The hero moves from reacting to acting.'], ['pinch2', 'Pinch 2', 62, null, 'Things fall apart; the plan fails, the mentor is gone.'], ['turn2', 'Plot Turn 2', 80, null, 'The hero finds the final piece they need.'], ['resolution', 'Resolution', 95, 100, 'The climax and its outcome: the hook, reversed.']] },
  { id: 'freytag', kind: 'structure', name: 'Freytag’s Pyramid', by: 'Gustav Freytag', icon: '🔺',
    blurb: 'Five parts rising to a central climax and falling to the end. Suits tragedy and stories with a long aftermath.',
    beats: [['exposition', 'Exposition', 0, 15, 'Background, characters and setting.'], ['inciting', 'Inciting Incident', 15, null, 'The conflict begins.'], ['rising', 'Rising Action', 15, 50, 'Complications build.'],
      ['climax', 'Climax', 50, null, 'The turning point of the hero’s fortunes.'], ['falling', 'Falling Action', 50, 85, 'Consequences unwind.'], ['denouement', 'Dénouement', 85, 100, 'The final outcome; catharsis.']] },
  { id: 'fichtean', kind: 'structure', name: 'Fichtean Curve', by: 'after Johann Gottlieb Fichte, as taught by John Gardner', icon: '📈',
    blurb: 'Straight into trouble: a series of ever-bigger crises up to the climax, with little setup. Great for thrillers and pacy books.',
    beats: [['inciting', 'Inciting Incident', 3, null, 'Start in the middle of things.'], ['c1', 'Crisis 1', 18, null, 'The first problem, resolved or not, leading to the next.'], ['c2', 'Crisis 2', 34, null, 'Bigger stakes.'], ['c3', 'Crisis 3', 50, null, 'Bigger still; backstory comes in as it’s needed.'],
      ['c4', 'Crisis 4', 66, null, 'The hero runs out of easy options.'], ['climax', 'Climax', 85, null, 'The biggest crisis of all.'], ['falling', 'Falling Action', 90, 100, 'A short wind-down.']] },
  { id: 'kisho', kind: 'structure', name: 'Kishōtenketsu', by: 'classical Chinese, Korean and Japanese form', icon: '🎋',
    blurb: 'Four parts with no need for conflict: introduce, develop, twist, reconcile. For quiet, literary or slice-of-life stories.',
    beats: [['ki', 'Ki: Introduction', 0, 25, 'Characters and setting.'], ['sho', 'Shō: Development', 25, 50, 'Things develop; no major change yet.'], ['ten', 'Ten: Twist', 50, 75, 'An unexpected turn or new element, seemingly unrelated.'], ['ketsu', 'Ketsu: Reconciliation', 75, 100, 'The parts come together into a new understanding.']] },
  { id: 'romance', kind: 'structure', name: 'Romancing the Beat', by: 'Gwen Hayes', icon: '💞',
    blurb: 'Romance beats in four phases, built around the relationship rather than one hero. Positions are approximate.',
    beats: [['h1', 'Introduce Hero 1', 0, null, 'One lead, their wound, why they aren’t ready for love.'], ['h2', 'Introduce Hero 2', 3, null, 'The other lead and their own reason not to fall.'], ['meet', 'Meet Cute', 6, null, 'They meet; sparks of some kind.'], ['noway1', 'No Way 1', 10, null, 'Reasons they can’t be together.'], ['adhesion', 'Adhesion', 15, null, 'Something keeps them in each other’s orbit.'],
      ['noway2', 'No Way 2', 20, null, 'Still no.'], ['inkling', 'Inkling of Desire', 25, null, 'A first moment of wanting.'], ['deepening', 'Deepening Desire', 32, null, 'More time together, more want.'], ['maybe', 'Maybe This Could Work', 40, null, 'Hope.'], ['midlove', 'Midpoint of Love', 50, null, 'A big moment of intimacy or commitment.'],
      ['doubt', 'Inkling of Doubt', 55, null, 'Something doesn’t sit right.'], ['deepdoubt', 'Deepening Doubt', 60, null, 'The wounds wake up.'], ['retreat', 'Retreat', 65, null, 'They pull back.'], ['shields', 'Shields Up', 70, null, 'Old defences return.'], ['breakup', 'Break Up', 75, null, 'They split, or seem to.'],
      ['darknight', 'Dark Night', 80, null, 'Alone with the truth of what they lost.'], ['wakeup', 'Wake Up', 85, null, 'They see what they must change.'], ['gesture', 'Grand Gesture', 90, null, 'Proof of change and love.'], ['whole', 'What Whole Hearts Look Like', 95, null, 'Together, healed.'], ['epilogue', 'Epilogue', 99, 100, 'A glimpse of their future.']] },
  { id: 'spine', kind: 'structure', name: 'Story Spine', by: 'Kenn Adams', icon: '🦴',
    blurb: 'Fill in eight sentence starters to find the bones of a story. Quick, and good for a first pass at any idea.',
    beats: [['once', 'Once upon a time…', 0, null, 'The world and the hero.'], ['every', 'Every day…', 5, null, 'Their routine.'], ['until', 'Until one day…', 12, null, 'Something breaks the routine.'], ['because1', 'Because of that…', 25, null, 'A consequence.'],
      ['because2', 'Because of that…', 45, null, 'And another.'], ['because3', 'Because of that…', 65, null, 'And another, bigger.'], ['finally', 'Until finally…', 85, null, 'The climax.'], ['ever', 'And ever since then…', 97, 100, 'The new routine.']] },
  { id: 'snowflake', kind: 'method', name: 'Snowflake Method', by: 'Randy Ingermanson', icon: '❄️',
    blurb: 'Start with one sentence and grow it step by step: a paragraph, characters, a synopsis, a scene list, then the draft.' },
  { id: 'multipov', kind: 'method', name: 'Multi-POV: braided & converging', by: 'planning a book told by several viewpoint characters', icon: '🪢',
    blurb: 'Give each POV a thread with its own goal and arc, plan the order you braid them in, mark where threads meet, and check the balance in your chapters.' },
  { id: 'fff', kind: 'method', name: 'The Fantasy Fiction Formula', by: 'after Deborah Chester’s book of that name', icon: '🐉',
    blurb: 'A story plan built on change, a story goal and a clear antagonist; scenes and sequels; dilemma and decision; surviving the dark dismal middle; a climax that tests true nature.' },
  { id: 'storygrid', kind: 'method', name: 'Story Grid', by: 'Shawn Coyne', icon: '▦',
    blurb: 'A one-page Foolscap of genre, conventions and obligatory scenes, then the Five Commandments for the beginning, middle and end.' },
  { id: 'logline', kind: 'tool', name: 'Logline builder', icon: '✍️', blurb: 'Hero, goal, obstacle and stakes, put together into one sentence for Book details.' },
  { id: 'theme', kind: 'tool', name: 'Theme & premise', icon: '💡', blurb: 'The question the book asks and the answer it gives: theme, controlling idea, the lie and the truth.' },
  { id: 'arcs', kind: 'tool', name: 'Character arcs', icon: '🌀', blurb: 'For each main character: the ghost, the lie, what they want, what they need, the truth, and the kind of arc.' },
  { id: 'scenes', kind: 'tool', name: 'Scene list', icon: '🎬', blurb: 'Every scene with its POV, goal, conflict and outcome (scene and sequel); turn them into chapter notes.' },
  { id: 'mice', kind: 'tool', name: 'MICE threads', by: 'Orson Scott Card; nesting after Mary Robinette Kowal', icon: '🧵', blurb: 'Milieu, Inquiry, Character and Event threads: where each opens and closes, and whether they nest.' },
  { id: 'brainstorm', kind: 'tool', name: 'Brainstorm', icon: '🌩️', blurb: 'A running list of “what if…” ideas; star the keepers.' },
];
const STC_GENRES = [['Monster in the House', 'A monster, a house, a sin: survive the threat.'], ['Golden Fleece', 'A road trip or quest: the journey changes the team.'], ['Out of the Bottle', 'A touch of magic, granted or cursed, teaches a lesson.'], ['Dude with a Problem', 'An ordinary person in an extraordinary problem.'], ['Rites of Passage', 'Life’s pain: growing up, loss, change.'],
  ['Buddy Love', 'Two who complete each other: friends, lovers, a pet.'], ['Whydunit', 'A mystery that reveals the dark side of human nature.'], ['Fool Triumphant', 'An underdog, underestimated, beats the establishment.'], ['Institutionalized', 'A group, its rules, and one who sees through them.'], ['Superhero', 'An extraordinary person in an ordinary world.']];
const SG_GENRES = ['Action', 'War', 'Horror', 'Crime', 'Thriller', 'Western', 'Love', 'Performance', 'Society', 'Status', 'Worldview', 'Morality'];
const planMethod = (id) => PLAN_METHODS.find((m) => m.id === id);
function planOf(p) { p.plan = p.plan || {}; const P = p.plan; if (!Array.isArray(P.on)) P.on = []; for (let i = P.on.length - 1; i >= 0; i--) if (!planMethod(P.on[i])) P.on.splice(i, 1); P.v = P.v || {}; return P; }
const planV = (p, id) => { const P = planOf(p); P.v[id] = P.v[id] || {}; return P.v[id]; };
/** a structure's beats */
function planBeatSet(v) { v.b = v.b || {}; return v.b; }
const planSplit = (x) => String(x || '').split(/\s*[,&]\s*|\s+and\s+/).map((y) => y.trim()).filter(Boolean);
const planFilled = (x) => (x == null ? 0 : typeof x === 'string' ? (x.trim() ? 1 : 0) : Array.isArray(x) ? x.reduce((a, y) => a + planFilled(y), 0) : typeof x === 'object' ? Object.entries(x).reduce((a, [k, y]) => a + (k === 'ch' || k === 'id' || k === 'type' || k === 'star' ? 0 : planFilled(y)), 0) : 0);

/* ---------- small building blocks ---------- */
function planTA(obj, key, ph, rows = 2, onSave) {
  const t = el('textarea', { class: 'ds-plan-ta', rows, placeholder: ph || '' }); t.value = obj[key] || ''; let tm;
  t.addEventListener('input', () => { obj[key] = t.value; clearTimeout(tm); tm = setTimeout(() => { SG.saveSoon(); if (onSave) onSave(); }, 400); });
  return t;
}
function planInput(obj, key, ph, list) { const i = el('input', { type: 'text', class: 'ds-plan-in', placeholder: ph || '', list: list || null }); i.value = obj[key] || ''; i.addEventListener('change', () => { obj[key] = i.value; SG.saveSoon(); }); return i; }
function planField(label, input, help) { return el('div', { class: 'ds-plan-field' }, el('label', {}, label), input, help ? el('div', { class: 'ds-hint' }, help) : null); }
function planChapters(p) { return listChapters(p).filter((c) => !isIdea(c)); }
/** where each chapter starts, as % of the manuscript's words */
function planChapterPos(p) { const chs = planChapters(p); const tot = chs.reduce((a, c) => a + (c.words || 0), 0); let run = 0; const pos = new Map(); for (const c of chs) { pos.set(c.file.path, tot ? (run / tot) * 100 : null); run += c.words || 0; } return { chs, pos, tot }; }
function planChapterSelect(p, obj, view) {
  const s = el('select', { class: 'dropdown ds-plan-ch' }, el('option', { value: '' }, '— chapter —'), planChapters(p).map((c, i) => el('option', { value: c.file.path, selected: obj.ch === c.file.path }, `${i + 1}. ${c.title}`)));
  s.addEventListener('change', () => { obj.ch = s.value; SG.saveSoon(); view.render(); }); return s;
}
function planCharacters() { try { return HOST.world ? WorldkeeperModule.storyguild.S.notesOf('character') : []; } catch (e) { return []; } }
function planCharList(p) {
  const names = []; for (const nm of [...povCharacterNames(), ...allCharacterNames()]) if (!names.some((x) => lc(x) === lc(nm))) names.push(nm);
  const label = (nm) => { const f = characterByName(nm); return f ? `${isPovName(f, nm) ? '📖 POV tag · ' : 'alias · '}${f.basename}` : ''; };
  return el('datalist', { id: 'ds-plan-chars' }, names.map((n) => el('option', { value: n }, label(n)))); }
function planOpenChar(name) { const f = characterByName(name); if (f) openFile(f); else notice(`No Worldkeeper character called “${name}”.`); }
const planTarget = (p, pct) => (p.targetWords ? `~${fmtN(Math.round((p.targetWords * pct) / 100 / 100) * 100)} words` : '');

/* ---------- the tab ---------- */
function renderPlan(view, p, body) {
  const P = planOf(p); const on = P.on; const want = P.tab; // P.tab lasts only while Draftsmith is open on this tab: the Plan tab always opens on the Overview
  const tab = want && (want === 'overview' || want === 'toolkit' || on.includes(want)) ? want : on.length ? 'overview' : 'toolkit';
  const go = (t) => { P.tab = t; view.render(); };
  put(body, el('div', { class: 'ds-plan-navbar' }, el('div', { class: 'ds-plan-nav' },
    on.length ? el('button', { class: tab === 'overview' ? 'is-on' : '', onclick: () => go('overview') }, '🗺 Overview') : null,
    on.map((id) => { const m = planMethod(id); return el('button', { class: tab === id ? 'is-on' : '', onclick: () => go(id) }, `${m.icon} ${m.name}`); })),
    el('div', { class: 'ds-plan-nav ds-plan-nav-right' }, el('button', { class: 'ds-plan-pw', title: 'Open this book’s Plot Weaver board', onclick: () => planOpenBoard(p) }, '🧵 Plot Weaver'),
    el('button', { class: 'ds-plan-choose' + (tab === 'toolkit' ? ' is-on' : ''), onclick: () => go('toolkit') }, '🧰 Choose methods'))));
  if (tab === 'toolkit') return planToolkit(view, p, body);
  if (tab === 'overview') return planOverview(view, p, body);
  const m = planMethod(tab);
  put(body, el('div', { class: 'ds-plan-head' }, el('div', { class: 'ds-plan-icon' }, m.icon), el('div', { class: 'ds-grow' }, el('h2', {}, m.name), m.by ? el('div', { class: 'ds-hint' }, m.by) : null, el('p', {}, m.blurb))));
  if (m.beats) planBeats(view, p, body, m);
  else ({ snowflake: planSnowflake, multipov: planMultiPov, fff: planFFF, storygrid: planStoryGrid, logline: planLogline, theme: planTheme, arcs: planArcs, scenes: planScenes, mice: planMice, brainstorm: planBrainstorm })[m.id](view, p, body);
  const sendable = m.beats || ['fff', 'scenes', 'snowflake', 'multipov'].includes(m.id);
  put(body, el('div', { class: 'ds-plan-foot' }, sendable ? [btn('🧵 Save to Plot Weaver', () => new PlanToPlotModal(view, p, m.id === 'snowflake' ? 'scenes' : m.id).open(), 'mod-cta'), el('span', { class: 'ds-hint' }, 'Puts this method’s beats or scenes on the Plot Weaver board. Save again any time: cards it made before are updated, not copied.')]
    : el('span', { class: 'ds-hint' }, m.id === 'arcs' ? 'Arcs of characters with a sheet are saved on the sheet (Arc tab); beats and scenes are what go to Plot Weaver.' : 'This tool’s answers stay in your plan; beats and scenes are what go to Plot Weaver.')));
}
function planOpenBoard(p) {
  if (!HOST.plot) { notice('The Plot Weaver section is turned off in Storyguild’s settings.'); return; }
  const n = linkedNovel(p); if (n) HOST.plot.openBoard(n.id); else HOST.plot.activateView();
}
function planToolkit(view, p, body) {
  const P = planOf(p);
  put(body, el('p', { class: 'ds-hint' }, 'Pick as many as you like. Structures line up on one timeline in the Overview, so you can plot with Save the Cat and check it against the Hero’s Journey, or grow a Snowflake while you fill in beats. Turning one off keeps what you wrote.'));
  for (const [k, title] of Object.entries(PLAN_KINDS)) {
    put(body, card(title, el('div', { class: 'ds-plan-grid' }, PLAN_METHODS.filter((m) => m.kind === k).map((m) => {
      const isOn = P.on.includes(m.id); const n = planFilled(P.v[m.id]);
      return el('button', { class: 'ds-plan-pick' + (isOn ? ' is-on' : ''), onclick: () => { if (isOn) P.on = P.on.filter((x) => x !== m.id); else P.on.push(m.id); P.tab = 'toolkit'; SG.saveSoon(); view.render(); } },
        el('div', { class: 'ds-plan-pick-h' }, el('span', { class: 'ds-plan-icon' }, m.icon), el('b', {}, m.name), el('span', { class: 'ds-plan-check' }, isOn ? '✓' : '+')),
        m.by ? el('small', {}, m.by) : null, el('span', {}, m.blurb), m.beats ? el('small', { class: 'ds-plan-meta' }, `${m.beats.length} beats`) : null, n ? el('small', { class: 'ds-plan-meta' }, `${n} filled in`) : null);
    }))));
  }
}
/** every chosen structure on one line, beats placed by %, chapters beneath */
function planTimeline(p, ms, opts = {}) {
  const { chs, pos } = planChapterPos(p); const wrap = el('div', { class: 'ds-plan-tl' });
  for (const m of ms) {
    const v = planV(p, m.id);
    for (const pv of ['']) {
      const B = planBeatSet(v);
      const row = el('div', { class: 'ds-plan-tl-row' + (pv ? ' is-pov' : '') }, el('div', { class: 'ds-plan-tl-name' }, pv ? `↳ ${pv}` : `${m.icon} ${m.name}`));
      const track = el('div', { class: 'ds-plan-tl-track' });
      for (const [k, name, a, b] of m.beats) {
        const filled = !!(B[k] && String(B[k].t || '').trim()); const chp = B[k] && B[k].ch ? pos.get(B[k].ch) : null;
        if (b != null && b - a > 2) put(track, el('div', { class: 'ds-plan-span' + (filled ? ' is-filled' : ''), style: { left: a + '%', width: b - a + '%' }, title: `${name} (${a}–${b}%)${filled ? ': ' + B[k].t : ''}` }));
        put(track, el('div', { class: 'ds-plan-dot' + (filled ? ' is-filled' : ''), style: { left: a + '%' }, title: `${pv ? pv + ' · ' : ''}${name} · ${a}%${chp != null ? ` · your chapter starts at ${Math.round(chp)}%` : ''}${filled ? '\n' + B[k].t : ''}` }));
        if (chp != null && Math.abs(chp - a) > 1) put(track, el('div', { class: 'ds-plan-drift' + (Math.abs(chp - a) > 10 ? ' is-far' : ''), style: { left: Math.min(a, chp) + '%', width: Math.abs(chp - a) + '%' } }));
      }
      put(row, track); put(wrap, row);
    }
  }
  const chRow = el('div', { class: 'ds-plan-tl-row is-ch' }, el('div', { class: 'ds-plan-tl-name' }, '📄 Your chapters'));
  const track = el('div', { class: 'ds-plan-tl-track' }); chs.forEach((c, i) => { const x = pos.get(c.file.path); if (x != null) put(track, el('div', { class: 'ds-plan-chmark', style: { left: x + '%' }, title: `${i + 1}. ${c.title} · starts at ${Math.round(x)}%` }, String(i + 1))); });
  if (!chs.some((c) => c.words)) put(track, el('span', { class: 'ds-hint' }, 'Chapters appear here once they have words.'));
  put(chRow, track); put(wrap, chRow, el('div', { class: 'ds-plan-tl-scalerow' }, el('div', {}), el('div', { class: 'ds-plan-tl-scale' }, [0, 25, 50, 75, 100].map((x) => el('span', { class: x === 0 ? 'is-first' : x === 100 ? 'is-last' : '', style: { left: x + '%' } }, x + '%')))));
  return wrap;
}
function planOverview(view, p, body) {
  const P = planOf(p); const ms = P.on.map(planMethod); const structs = ms.filter((m) => m.beats);
  put(body, el('div', { class: 'ds-stats ds-plan-stats' }, ms.map((m) => { const n = planFilled(P.v[m.id]); const total = m.beats ? m.beats.length : null;
    return el('div', { class: 'ds-stat is-click', onclick: () => { P.tab = m.id; SG.saveSoon(); view.render(); } }, el('small', {}, `${m.icon} ${m.name}`), el('b', {}, total ? `${Math.min(n, total)}/${total}` : String(n)), el('span', {}, total ? 'beats written' : n === 1 ? 'answer so far' : 'answers so far')); })));
  if (structs.length) put(body, card('Structures side by side', el('p', { class: 'ds-hint' }, 'Each dot is a beat at its usual place in the book; filled dots have notes. Link a beat to a chapter and a bar shows how far your chapter sits from where the beat usually falls (red when more than 10% away). Hover for details.'), planTimeline(p, structs)));
  else put(body, card('Structures side by side', el('p', { class: 'ds-hint' }, 'Choose a story structure (Save the Cat!, Three-Act, the Hero’s Journey…) to see its beats on a timeline here.')));
  const lg = planV(p, 'logline'); const sn = planV(p, 'snowflake'); const th = planV(p, 'theme');
  const one = lg.out || sn.sentence || p.logline || ''; const idea = th.controlling || th.theme || '';
  put(body, card('The book in brief', el('div', { class: 'ds-plan-brief' },
    el('div', {}, el('small', {}, 'In one sentence'), el('p', {}, one || '—')), el('div', {}, el('small', {}, 'Theme'), el('p', {}, idea || '—')),
    el('div', {}, el('small', {}, 'Target length'), el('p', {}, p.targetWords ? `${fmtN(p.targetWords)} words` : 'Set a target in Book details to see word positions for each beat.')))));
}

/* ---------- saving the plan to Plot Weaver ---------- */
/** what the plan can put on the board: every structure's written beats, and the scenes */
function planSources(p) {
  const P = planOf(p); const out = [];
  for (const id of P.on) {
    const m = planMethod(id); const v = P.v[id] || {};
    if (m.beats) { const items = []; for (const pv of ['']) { const B = v.b || {};
        for (const [k, name, a] of m.beats) { const o = B[k]; if (o && String(o.t || '').trim()) items.push({ obj: o, pct: a, name: pv ? `${name} (${pv})` : name, beat: name, text: o.t, ch: o.ch, pov: pv, lane: pv }); } }
      if (items.length) out.push({ id, name: m.name, icon: m.icon, items, what: 'beat' }); }
    if (id === 'fff' && (v.pairs || []).length) out.push({ id, name: m.name, icon: m.icon, what: 'scene', items: v.pairs.map((x, i) => ({ obj: x, name: x.title || `Scene ${i + 1}`, pov: x.pov, ch: x.ch, text: [x.goal && `Goal: ${x.goal}`, x.conflict && `Conflict: ${x.conflict}`, x.outcome && `Outcome: ${x.outcome}`, x.setback && `Setback: ${x.setback}`, x.decision && `Next: ${x.decision}`].filter(Boolean).join('\n') })) });
  }
  const mp = P.v.multipov || {}; if (P.on.includes('multipov') && ((mp.seq || []).length || (mp.meets || []).length)) {
    const items = (mp.seq || []).filter((x) => x.pov || x.text).map((x, i) => ({ obj: x, name: x.text ? x.text.slice(0, 70) : `${x.pov}: section ${i + 1}`, pov: x.pov, ch: x.ch, lane: x.pov, text: x.text || '' }))
      .concat((mp.meets || []).filter((m) => m.name).map((m) => ({ obj: m, name: `⟡ ${m.name}`, pov: (m.who || [])[0], ch: m.ch, lane: 'Meeting points', text: [(m.who || []).length ? `Threads meet: ${m.who.join(', ')}` : '', m.text].filter(Boolean).join('\n') })));
    if (items.length) out.push({ id: 'multipov', name: 'Multi-POV', icon: '🪢', what: 'section', items, byLane: true }); }
  const sc = (P.v.scenes || {}).rows || []; if (sc.length && (P.on.includes('scenes') || P.on.includes('snowflake'))) out.push({ id: 'scenes', name: 'Scene list', icon: '🎬', what: 'scene', items: sc.map((r, i) => ({ obj: r, name: r.title || `Scene ${i + 1}`, pov: r.pov, ch: r.ch, text: [r.goal && `Goal: ${r.goal}`, r.conflict && `Conflict: ${r.conflict}`, r.outcome && `Outcome: ${r.outcome}`, r.desc].filter(Boolean).join('\n') })) });
  return out;
}
class PlanToPlotModal extends Modal {
  constructor(view, p, only) { super(SG.app); this.view = view; this.p = p; this.pick = only ? new Set([only]) : null; this.lane = 'each'; this.place = 'board'; }
  onOpen() { this.draw(); }
  draw() {
    const c = this.contentEl; c.empty(); c.addClass('ds-modal', 'ds-plan-pwm'); this.titleEl.setText('Save the plan to Plot Weaver');
    const p = this.p; if (!HOST.plot) { put(c, el('p', {}, 'The Plot Weaver section is turned off in Storyguild’s settings.')); return; }
    let n = linkedNovel(p);
    if (!n) { put(c, el('p', {}, `“${p.title}” isn’t linked to a Plot Weaver novel yet.`), el('div', { class: 'ds-row' }, btn('Create one for this book', () => { const nv = PlotWeaverModule.internals.makeNovel(p.title); HOST.plot.addNovel(nv); p.pwNovelId = nv.id; SG.saveSoon(); this.draw(); }, 'mod-cta'), el('span', { class: 'ds-hint' }, 'or link one in Book details.'))); return; }
    const src = planSources(p); if (!src.length) { put(c, el('p', {}, 'Nothing to save yet: write some beats, or add scenes in a scene list or the Fantasy Fiction Formula.')); return; }
    this.pick = this.pick || new Set(src.map((x) => x.id));
    put(c, el('p', { class: 'ds-hint' }, `Cards go to “${n.title}”. Saving again updates the cards it made before instead of adding copies, so save whenever you’re ready.`));
    put(c, el('div', { class: 'ds-plan-pw-list' }, src.map((x) => { const cb = el('input', { type: 'checkbox', checked: this.pick.has(x.id) }); cb.addEventListener('change', () => { if (cb.checked) this.pick.add(x.id); else this.pick.delete(x.id); });
      const saved = x.items.filter((it) => it.obj.pw && n.beats.some((b) => b.id === it.obj.pw)).length;
      return el('label', { class: 'ds-plan-pw-row' }, cb, el('span', {}, `${x.icon} ${x.name}`), el('small', { class: 'ds-hint' }, `${x.items.length} ${x.what}${x.items.length === 1 ? '' : 's'}${saved ? ` · ${saved} already on the board` : ''}`)); })));
    const lane = el('select', { class: 'dropdown' }, el('option', { value: 'each', selected: this.lane === 'each' }, 'A new plotline for each method'), n.plotlines.filter((pl) => !pl.archived).map((pl) => el('option', { value: pl.id, selected: this.lane === pl.id }, pl.name))); lane.addEventListener('change', () => { this.lane = lane.value; });
    const place = el('select', { class: 'dropdown' }, el('option', { value: 'board', selected: this.place === 'board' }, 'On the board, in their chapters'), el('option', { value: 'shelf', selected: this.place === 'shelf' }, 'As ideas on the shelf (Unplaced)')); place.addEventListener('change', () => { this.place = place.value; });
    put(c, planField('Plotline', lane), planField('Where', place, 'Beats and scenes linked to a chapter go to that chapter’s column (if the chapter is on the board); the rest wait under “No chapter yet”.'),
      el('div', { class: 'ds-row' }, btn('Save to Plot Weaver', () => this.save(), 'mod-cta'), btn('Cancel', () => this.close())));
  }
  save() {
    const p = this.p; const n = linkedNovel(p); if (!n) return; const { makeBeat } = PlotWeaverModule.internals; const K = DSS().keys;
    const pwCh = (path) => { if (!path) return null; const f = app().vault.getAbstractFileByPath(path); if (!(f instanceof TFile)) return null; const id = fmOf(f)[K.pwChapter]; return id && n.chapters.some((c) => c.id === String(id)) ? String(id) : null; };
    const povId = (names) => { const first = planSplit(names)[0]; if (!first) return null; n.povs = n.povs || []; let v = n.povs.find((x) => String(x.name || '').toLowerCase() === first.toLowerCase());
      if (!v) { const PAL = ['#3fb6b2', '#d97a3f', '#9b6ad6', '#c05c8a', '#5cb85c', '#4f8fd6', '#e0a030']; v = { id: uid(), name: first, color: PAL[n.povs.length % PAL.length] }; n.povs.push(v); } return v.id; };
    const laneFor = (x, sub) => { if (this.lane !== 'each') return this.lane; const name = x.byLane && sub ? sub : `Plan · ${x.name}${sub ? ' · ' + sub : ''}`; let pl = n.plotlines.find((l) => l.name === name);
      if (!pl) { const used = n.plotlines.map((l) => l.color); const PAL = ['#4f8fd6', '#d9534f', '#5cb85c', '#e0a030', '#9b6ad6', '#3fb6b2', '#d97a3f', '#c05c8a', '#7a8b99']; pl = { id: uid(), name, color: PAL.find((c) => !used.includes(c)) || PAL[n.plotlines.length % PAL.length], description: `Saved from the Draftsmith plan (${x.name}).`, archived: false, collapsed: false }; n.plotlines.push(pl); }
      return pl.id; };
    let made = 0, updated = 0;
    for (const x of planSources(p).filter((s) => this.pick.has(s.id))) {
      x.items.forEach((it, i) => { const lid = laneFor(x, it.lane);
        const first = String(it.text || '').split('\n')[0].trim(); const title = x.what === 'beat' ? it.name : it.name; const summary = x.what === 'beat' ? `${x.name} · ${it.beat}${it.pov ? ' · ' + it.pov : ''} (${it.pct}%)\n${it.text}` : (planSplit(it.pov).length > 1 ? `POV: ${planSplit(it.pov).join(', ')}\n` : '') + it.text;
        const ch = this.place === 'board' ? pwCh(it.ch) : null; const pov = it.pov ? povId(it.pov) : null;
        const fields = { title: title.slice(0, 80) || first.slice(0, 80) || 'Untitled', summary, plotlineId: lid, chapterId: ch, staged: this.place === 'board' && !ch, status: 'active', order: x.what === 'beat' ? it.pct * 10 + i : i };
        if (pov) fields.povId = pov;
        const old = it.obj.pw && n.beats.find((b) => b.id === it.obj.pw);
        if (old) { Object.assign(old, fields); updated++; } else { const b = makeBeat(fields); n.beats.push(b); it.obj.pw = b.id; made++; }
      });
    }
    HOST.plot.data.activeNovelId = n.id; HOST.plot.commit(); SG.saveSoon(); this.close();
    const nt = new Notice('', 8000); const frag = document.createDocumentFragment(); frag.append(`Plot Weaver: ${made} card${made === 1 ? '' : 's'} added${updated ? `, ${updated} updated` : ''}. `);
    const a = document.createElement('a'); a.textContent = 'Open the board'; a.href = '#'; a.addEventListener('click', (e) => { e.preventDefault(); HOST.plot.openBoard(n.id); }); frag.append(a); nt.setMessage(frag);
  }
  onClose() { this.contentEl.empty(); }
}

/* ---------- beat sheets (every structure) ---------- */
function planBeats(view, p, body, m) {
  const v = planV(p, m.id); const { pos } = planChapterPos(p); const cur = ''; const B = planBeatSet(v);
  if (m.extra === 'genre') {
    const g = el('div', { class: 'ds-plan-genres' }, STC_GENRES.map(([n, d]) => el('button', { class: v.genre === n ? 'is-on' : '', title: d, onclick: () => { v.genre = v.genre === n ? '' : n; SG.saveSoon(); view.render(); } }, el('b', {}, n), el('small', {}, d))));
    put(body, card('Story genre', el('p', { class: 'ds-hint' }, 'Save the Cat sorts stories into ten genres by what they’re about underneath; each has its own ingredients.'), g, planField('Logline', planTA(v, 'logline', 'An ironic, compelling one-sentence pitch…', 2))));
  }
  put(body, card(null, planTimeline(p, [m])));
  const rows = m.beats.map(([k, name, a, b, hint]) => {
    const it = B[k] = B[k] || {}; const chp = it.ch ? pos.get(it.ch) : null; const off = chp != null ? Math.round(chp - a) : null;
    return el('div', { class: 'ds-plan-beat' + (String(it.t || '').trim() ? ' is-filled' : '') },
      el('div', { class: 'ds-plan-beat-h' }, el('span', { class: 'ds-plan-pct' }, b != null && b - a > 2 ? `${a}–${b}%` : `${a}%`), el('b', {}, name), el('span', { class: 'ds-hint ds-grow' }, planTarget(p, a)),
        planChapterSelect(p, it, view), off != null ? el('span', { class: 'ds-plan-off' + (Math.abs(off) > 10 ? ' is-far' : ''), title: 'Where the linked chapter starts, against where this beat usually falls' }, `${off > 0 ? '+' : ''}${off}%`) : null),
      el('div', { class: 'ds-hint' }, hint), planTA(it, 't', 'What happens here in your book…', 2));
  });
  put(body, card(el('div', { class: 'ds-row' }, el('h3', { class: 'ds-grow' }, cur ? `Beats · ${cur}` : 'Beats'), btn('📄 Chapter notes from beats', () => planMakeChapters(view, p, m.beats.map(([k, name]) => ({ obj: B[k], title: cur ? `${name} (${cur})` : name, text: (B[k] || {}).t || '' })), m.name), 'ds-sm', 'Make a chapter note for each beat that has notes and no chapter yet')), rows));
}
/** make chapter notes for planned items that have text and no chapter yet */
function planMakeChapters(view, p, items, from) {
  const todo = items.filter((x) => x.obj && !x.obj.ch && String(x.text || '').trim());
  if (!todo.length) { notice('Nothing to make: every item with notes already has a chapter (or none have notes yet).'); return; }
  new ConfirmModal(`Make ${todo.length} chapter note${todo.length === 1 ? '' : 's'}?`, `One for each ${from} item with notes and no chapter yet. Your notes go into each new chapter, which is linked back here.`, 'Make chapters', async () => {
    for (const x of todo) { const f = await createChapter(p, x.title); const cur = await app().vault.read(f); await app().vault.modify(f, cur.replace(/\s*$/, '\n\n') + `%% Plan (${from}): ${x.text.replace(/%%/g, '')} %%\n`); x.obj.ch = f.path; }
    SG.saveSoon(); notice(`Made ${todo.length} chapter note${todo.length === 1 ? '' : 's'}.`); setTimeout(() => view.render(), 400);
  }).open();
}

/* ---------- Snowflake ---------- */
function planSnowflake(view, p, body) {
  const v = planV(p, 'snowflake'); v.para = v.para || {}; v.page = v.page || {}; v.four = v.four || {}; v.chars = v.chars || [];
  const PARTS = [['setup', 'Setup'], ['d1', 'First disaster'], ['d2', 'Second disaster'], ['d3', 'Third disaster'], ['end', 'Ending']];
  const step = planStepper(view, 'snow');
  const charCard = (c, i, fields) => el('div', { class: 'ds-plan-char' }, el('div', { class: 'ds-row' }, planInput(c, 'name', 'Character name', 'ds-plan-chars'), btn('Open sheet', () => planOpenChar(c.name), 'ds-sm'), btn('✕', () => new ConfirmModal(`Remove ${c.name || 'this character'}?`, 'Their Snowflake answers go too.', 'Remove', () => { v.chars.splice(i, 1); SG.saveSoon(); view.render(); }).open(), 'clickable-icon ds-sm')), fields);
  put(body, planCharList(p), el('p', { class: 'ds-hint' }, 'Ten steps, each building on the last. You don’t need to finish one before peeking at the next; go back and refine as the story grows.'),
    step('1', 'One sentence', 'Summarise the whole novel in one sentence of about 15 words. Hero and stakes, no names. This is your hook.', planTA(v, 'sentence', 'A disgraced cartographer must map a city that rearranges itself before it swallows her brother.', 2),
      btn('Use as the book’s logline', () => { setProjectField(p, 'logline', v.sentence || ''); SG.saveSoon(); notice('Logline updated in Book details.'); }, 'ds-sm')),
    step('2', 'One paragraph', 'Grow the sentence into five: the setup, three disasters, and the ending. The first disaster ends the beginning, the second sits in the middle, the third ends the middle.', PARTS.map(([k, l]) => planField(l, planTA(v.para, k, '', 2)))),
    step('3', 'Characters, one page each', 'For each major character: their storyline in a sentence, their motivation (abstract), goal (concrete), conflict, epiphany, and a paragraph of their story. Names link to Worldkeeper characters.',
      v.chars.map((c, i) => charCard(c, i, [['story', 'Storyline in one sentence'], ['motive', 'Motivation (what they want, abstractly)'], ['goal', 'Goal (what they want, concretely)'], ['conflict', 'Conflict (what stops them)'], ['epiphany', 'Epiphany (what they learn)'], ['para', 'Their story in a paragraph']].map(([k, l]) => planField(l, planTA(c, k, '', k === 'para' ? 3 : 1))))),
      btn('+ Character', () => { v.chars.push({ id: uid() }); SG.saveSoon(); view.render(); }, 'ds-sm')),
    step('4', 'One-page synopsis', 'Expand each sentence of step 2 into a paragraph.', PARTS.map(([k, l]) => planField(l, planTA(v.page, k, v.para[k] ? `From step 2: ${v.para[k]}` : '', 4))),
      btn('Use as the book’s synopsis', () => { setProjectField(p, 'synopsis', PARTS.map(([k]) => v.page[k] || '').filter(Boolean).join('\n\n')); SG.saveSoon(); notice('Synopsis updated in Book details.'); }, 'ds-sm')),
    step('5', 'Character synopses', 'Tell the story from each major character’s point of view, a page each.', v.chars.length ? v.chars.map((c) => planField(c.name || 'Unnamed character', planTA(c, 'synopsis', '', 4))) : el('p', { class: 'ds-hint' }, 'Add characters in step 3 first.')),
    step('6', 'Four-page synopsis', 'Expand each paragraph of step 4 into a page.', PARTS.map(([k, l]) => planField(l, planTA(v.four, k, v.page[k] ? `From step 4: ${v.page[k].slice(0, 160)}${v.page[k].length > 160 ? '…' : ''}` : '', 6)))),
    step('7', 'Character charts', 'Everything about each character: history, looks, habits, what they want and fear. Keep these in Worldkeeper character sheets.', v.chars.length ? el('div', { class: 'ds-row ds-wrap' }, v.chars.map((c) => btn(`🧑 ${c.name || 'Unnamed'}`, () => planOpenChar(c.name), 'ds-sm'))) : el('p', { class: 'ds-hint' }, 'Add characters in step 3 first.')),
    step('8', 'Scene list', 'List every scene from the four-page synopsis: POV, what happens, and roughly how long. This is the Scene list tool, shared with it.', planSceneTable(view, p, false)),
    step('9', 'Scene descriptions', 'For each scene, a paragraph or two: what happens, the conflict, any dialogue you already hear.', planSceneTable(view, p, true)),
    step('10', 'Write the first draft', 'Turn the scene list into chapter notes and start writing.', btn('📄 Chapter notes from scenes', () => planMakeChapters(view, p, (planV(p, 'scenes').rows || []).map((r) => ({ obj: r, title: r.title || 'Scene', text: [r.summary, r.desc].filter(Boolean).join(' — ') })), 'Scene list'), 'mod-cta')));
}

/* ---------- Multi-POV: braided and converging ---------- */
const MPOV_SHAPES = [['braided', 'Braided', 'Threads run side by side through the whole book and keep crossing; each chapter hands the story to the next voice.'],
  ['converging', 'Converging', 'Threads start apart, often unaware of each other, and draw together until they meet, usually at the climax.'],
  ['mixed', 'Braided then converging', 'Separate threads braid through the middle and converge for the ending.']];
const MPOV_COLORS = ['#4f8fd6', '#d9534f', '#5cb85c', '#e0a030', '#9b6ad6', '#3fb6b2', '#d97a3f', '#c05c8a'];
function planMultiPov(view, p, body) {
  const v = planV(p, 'multipov'); v.threads = v.threads || []; v.meets = v.meets || []; v.seq = v.seq || []; const T = v.threads;
  const names = T.map((t) => t.name).filter(Boolean); const color = (nm) => planPovColor(p, nm) || MPOV_COLORS[Math.max(0, names.indexOf(nm)) % MPOV_COLORS.length];
  put(body, planCharList(p));
  // shape
  put(body, card('Shape', el('div', { class: 'ds-plan-genres' }, MPOV_SHAPES.map(([k, l, d]) => el('button', { class: (v.shape || 'braided') === k ? 'is-on' : '', onclick: () => { v.shape = k; SG.saveSoon(); view.render(); } }, el('b', {}, l), el('small', {}, d)))),
    planField('Why several viewpoints?', planTA(v, 'why', 'What does each voice show that the others can’t?', 2))));
  // threads
  const povChars = povCharacterNames(); const missing = povChars.filter((nm) => !names.some((t) => t.toLowerCase() === nm.toLowerCase()));
  put(body, card(el('div', { class: 'ds-row' }, el('h3', { class: 'ds-grow' }, 'POV threads'),
      missing.length ? btn(`📖 Add POV tags (${missing.length})`, () => { for (const nm of missing) T.push({ id: uid(), name: nm }); SG.saveSoon(); view.render(); }, 'ds-sm', 'A thread for each POV tag (the alias chosen on a character sheet): ' + missing.join(', ')) : null,
      btn('+ Thread', () => { T.push({ id: uid() }); SG.saveSoon(); view.render(); }, 'ds-sm')),
    el('p', { class: 'ds-hint' }, 'One thread per viewpoint character. Each needs its own goal and arc, or readers will skim their chapters to get back to the others. ' + (HOST.world ? 'Name each thread with a POV tag: the alias chosen on the character’s sheet. Picking an alias here makes it a POV tag there, in the Manuscript and in Plot Weaver.' : '')),
    T.length ? T.map((t, i) => el('div', { class: 'ds-plan-thread', style: { '--th': color(t.name) } },
      el('div', { class: 'ds-row' }, el('span', { class: 'ds-plan-swatch' }), planPovInput(t, view), planThreadTags(p, t, view), planInput(t, 'role', 'Role (hero, rival, witness…)'), el('span', { class: 'ds-grow' }),
        t.name ? btn('Open sheet', () => planOpenChar(t.name), 'ds-sm') : null, btn('✕', () => new ConfirmModal(`Remove ${t.name || 'this thread'}?`, 'Sections planned for it keep their text.', 'Remove', () => { T.splice(i, 1); SG.saveSoon(); view.render(); }).open(), 'clickable-icon ds-sm')),
      el('div', { class: 'ds-plan-cols' }, [['goal', 'Goal', 'What they want in this book'], ['arc', 'Arc', 'Who they are at the start → at the end'], ['stakes', 'Stakes', 'What they stand to lose'], ['voice', 'Voice', 'How their chapters sound different']].map(([k, l, ph]) => planField(l, planTA(t, k, ph, 2)))))) : el('p', { class: 'ds-hint' }, 'No threads yet.')));
  // convergence points
  put(body, card(el('div', { class: 'ds-row' }, el('h3', { class: 'ds-grow' }, (v.shape || 'braided') === 'braided' ? 'Crossings' : 'Convergence points'), btn('+ Point', () => { v.meets.push({ id: uid(), who: [] }); SG.saveSoon(); view.render(); }, 'ds-sm')),
    el('p', { class: 'ds-hint' }, 'Where threads touch: characters meet, a choice in one changes another, or the threads become one.'),
    v.meets.map((x, i) => { x.who = x.who || [];
      return el('div', { class: 'ds-plan-pair' }, el('div', { class: 'ds-row' }, planInput(x, 'name', 'What happens, e.g. The siege at Harrowgate'), el('span', { class: 'ds-plan-pct-in' }, planInput(x, 'pct', '%')), planChapterSelect(p, x, view), btn('✕', () => { v.meets.splice(i, 1); SG.saveSoon(); view.render(); }, 'clickable-icon ds-sm')),
        el('div', { class: 'ds-plan-povs' }, el('span', { class: 'ds-hint' }, 'Threads that meet:'), names.map((nm) => el('button', { class: 'ds-plan-povchip' + (x.who.includes(nm) ? ' is-on' : ''), style: { '--th': color(nm) }, onclick: () => { const k = x.who.indexOf(nm); if (k >= 0) x.who.splice(k, 1); else x.who.push(nm); SG.saveSoon(); view.render(); } }, nm))),
        planTA(x, 'text', 'How it changes each of them…', 2)); })));
  // the braid: sections in reading order; sections take chapters from the Manuscript by their POV
  const auto = planBraidFromChapters(p, v, names);
  const fromCh = planChapters(p).filter((c) => planPovNames(c.pov).length);
  const rot = () => { if (!names.length) return; const n = names.length * 3; /* three full turns */ for (let i = 0; i < n; i++) v.seq.push({ id: uid(), pov: names[i % names.length] }); SG.saveSoon(); view.render(); };
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= v.seq.length) return; [v.seq[i], v.seq[j]] = [v.seq[j], v.seq[i]]; SG.saveSoon(); view.render(); };
  put(body, card(el('div', { class: 'ds-row' }, el('h3', { class: 'ds-grow' }, 'The braid'), btn('+ Section', () => { v.seq.push({ id: uid(), pov: names[v.seq.length % Math.max(1, names.length)] || '' }); SG.saveSoon(); view.render(); }, 'ds-sm'), names.length ? btn('🔁 Fill a rotation', rot, 'ds-sm', 'Add three rounds of sections taking turns: A, B, C, A, B, C…') : null,
      fromCh.length ? btn('📄 Build from my chapters', () => { const add = () => { v.seq = fromCh.map((c) => ({ id: uid(), pov: tagOrSelf(planPovNames(c.pov)[0]), ch: c.file.path, chAuto: true })); for (const nm of new Set(v.seq.map((x) => x.pov))) if (!names.some((t) => t.toLowerCase() === nm.toLowerCase())) T.push({ id: uid(), name: nm }); SG.saveSoon(); view.render(); };
        if (v.seq.length) new ConfirmModal('Rebuild the braid from your chapters?', `The ${v.seq.length} planned section${v.seq.length === 1 ? '' : 's'} will be replaced by one per chapter, in manuscript order, with the POV set in the Manuscript tab.`, 'Rebuild', add).open(); else add(); }, 'ds-sm', 'One section per chapter that has a POV, in manuscript order') : null),
    el('p', { class: 'ds-hint' }, 'The order the viewpoints take turns. Strict rotation is easy to follow; breaking it is a signal, so do it on purpose. ' + (fromCh.length ? 'Sections without a chapter take the next chapter with the same POV from the Manuscript tab; pick “— chapter —” on a section to stop that.' : 'Set a POV on your chapters in the Manuscript tab and sections will pick up their chapters by themselves.')),
    auto ? el('p', { class: 'ds-plan-auto' }, `🔗 ${auto} section${auto === 1 ? '' : 's'} matched to chapters by POV.`) : null,
    planBraid(p, v, names, color),
    el('div', { class: 'ds-plan-seq' }, v.seq.map((x, i) => { const sel = el('select', { class: 'dropdown' }, el('option', { value: '' }, '— POV —'), names.map((nm) => el('option', { selected: x.pov === nm }, nm))); sel.addEventListener('change', () => { x.pov = sel.value; if (x.ch && !x.chAuto) planPushPov(p, x); else if (x.chAuto) { x.ch = ''; x.chAuto = false; } SG.saveSoon(); view.render(); });
      const chSel = planChapterSelect(p, x, view); chSel.addEventListener('change', () => { if (!chSel.value) x.chOff = true; else { delete x.chOff; x.chAuto = false; x.ch = chSel.value; planPushPov(p, x); } }, true);
      const chTitle = x.ch ? (planChapters(p).find((c) => c.file.path === x.ch) || {}).title : '';
      return el('div', { class: 'ds-plan-seqrow' + (x.chAuto ? ' is-auto' : ''), style: { '--th': color(x.pov) } }, el('span', { class: 'ds-plan-seqno' }, String(i + 1)), sel, planInput(x, 'text', chTitle ? `${chTitle}…` : 'What happens'), chSel, x.chAuto && x.ch ? el('span', { class: 'ds-plan-autotag', title: 'Matched by the chapter’s POV in the Manuscript tab' }, 'auto') : null,
        el('span', { class: 'ds-nowrap' }, btn('↑', () => move(i, -1), 'clickable-icon ds-sm'), btn('↓', () => move(i, 1), 'clickable-icon ds-sm'), btn('✕', () => { v.seq.splice(i, 1); SG.saveSoon(); view.render(); }, 'clickable-icon ds-sm'))); }))));
  // balance, from the plan and from the manuscript's POV property
  put(body, planPovBalance(p, v, names, color));
}
/** does a chapter's POV name belong to a thread? The same tag, or a full name that stands for that tag */
function planPovMatch(thread, chName, names) { return lc(thread) === lc(chName) || lc(tagOrSelf(chName)) === lc(thread); }
/** a POV tag's colour, from Plot Weaver */
function planPovColor(p, nm) { if (!nm) return null; return povColorFor(nm) || povColorFor(tagOrSelf(nm)); }
/** beside a thread's name: whose alias it is; a full name or an unticked alias gets a one-click fix */
function planThreadTags(p, t, view) {
  if (!t.name) return null; const f = characterByName(t.name); if (!f) return el('span', { class: 'ds-plan-povtags' }, el('small', { class: 'ds-hint' }, 'not an alias on any character sheet'));
  const a = canonAlias(f, t.name); const col = planPovColor(p, a || t.name);
  if (a) { const on = isPovName(f, a);
    return el('span', { class: 'ds-plan-povtags' }, el('span', { class: 'ds-plan-povtag' + (on ? '' : ' is-off'), style: col ? { '--th': col } : null, title: on ? `POV tag on ${f.basename}’s sheet` : 'Click to make this alias a POV tag', onclick: on ? null : () => setPovName(f, a, true, { quiet: true }).then(() => view.render()) }, on ? el('i') : null, on ? '📖 POV tag' : '+ make POV tag'), el('small', { class: 'ds-hint' }, f.basename)); }
  // a full name: offer the character's aliases to use instead
  const opts = povNamesOfChar(f).length ? povNamesOfChar(f) : aliasesOf(f);
  return el('span', { class: 'ds-plan-povtags' }, el('small', { class: 'ds-hint' }, opts.length ? 'Use a POV tag:' : `${f.basename} has no aliases yet`),
    opts.map((nm) => el('span', { class: 'ds-plan-povtag is-off', title: `Rename this thread to “${nm}”`, onclick: async () => { const old = t.name; t.name = nm; for (const x of planOf(p).v.multipov.seq || []) if (x.pov === old) x.pov = nm; await setPovName(f, nm, true, { quiet: true }); SG.saveSoon(); view.render(); } }, nm)));
}
/** a thread's name: a full name becomes the character's POV tag; an alias becomes a POV tag */
function planPovInput(t, view) {
  const i = planInput(t, 'name', 'POV tag (an alias)', 'ds-plan-chars');
  i.addEventListener('change', () => { const nm = i.value.trim(); const tag = tagFor(nm); if (tag && tag !== nm) { t.name = tag; SG.saveSoon(); }
    const f = tag && characterByName(tag); if (f && !isPovName(f, tag)) setPovName(f, tag, true, { quiet: true }).then(() => view.render()); else view.render(); });
  return i;
}
/** a braid section set to a chapter by hand: the chapter takes the section's POV (in its note and its Plot Weaver cards) */
function planPushPov(p, x) {
  if (!x.ch || !x.pov) return; const c = planChapters(p).find((c2) => c2.file.path === x.ch); if (!c) return;
  if (planPovNames(c.pov).some((nm) => planPovMatch(x.pov, nm, [x.pov]))) return;
  applyChapterPov(p, x.ch, x.pov).then(() => notice(`“${c.title}” now has ${x.pov} as its POV.`)).catch(console.error);
}
/** the POV property of a chapter, as names: "[[Mara]], Teodor" → ['Mara', 'Teodor'] */
const planPovNames = (x) => (Array.isArray(x) ? x : String(x || '').split(/\s*[,;&]\s*|\s+and\s+/)).map((y) => String(y).replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '').trim()).filter(Boolean);
/** give each section without a chapter the next unused chapter whose POV matches; returns how many it filled */
function planBraidFromChapters(p, v, names) {
  const chs = planChapters(p); if (!chs.length || !v.seq.length) return 0;
  const used = new Set(v.seq.map((x) => x.ch).filter(Boolean)); let n = 0; let changed = false;
  for (const x of v.seq) {
    if (x.chAuto && x.ch && !chs.some((c) => c.file.path === x.ch)) { x.ch = ''; changed = true; } // its chapter is gone
    if (x.ch || x.chOff || !x.pov) continue;
    const c = chs.find((c2) => !used.has(c2.file.path) && planPovNames(c2.pov).some((nm) => planPovMatch(x.pov, nm, names)));
    if (c) { x.ch = c.file.path; x.chAuto = true; used.add(c.file.path); n++; changed = true; }
  }
  if (changed) SG.saveSoon();
  return n;
}
/** the braid drawn as lanes: one row per thread, a mark for each section, and the meeting points */
function planBraid(p, v, names, color) {
  const seq = v.seq; if (!seq.length || !names.length) return el('div', { class: 'ds-hint' }, names.length ? 'Add sections to see the braid.' : 'Add threads first.');
  const W = 34, H = 28, pad = 110; const w = pad + seq.length * W + 20, h = names.length * H + 26;
  const sv = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [k, x] of Object.entries(a)) e.setAttribute(k, x); return e; };
  const svgEl = sv('svg', { width: w, height: h, viewBox: `0 0 ${w} ${h}`, class: 'ds-plan-braid' });
  names.forEach((nm, r) => { const y = 14 + r * H; const t = sv('text', { x: 4, y: y + 4, class: 'ds-plan-braid-name' }); t.textContent = nm; svgEl.append(t, sv('line', { x1: pad - 6, y1: y, x2: w - 10, y2: y, class: 'ds-plan-braid-lane' })); });
  // meeting points: a band across the threads that meet, placed by chapter or %
  const chs = planChapters(p).map((c) => c.file.path);
  for (const m of v.meets) { let at = null; const si = seq.findIndex((x) => x.ch && x.ch === m.ch); if (si >= 0) at = si; else if (m.pct !== '' && m.pct != null && isFinite(+m.pct)) at = Math.round((+m.pct / 100) * (seq.length - 1));
    if (at == null) continue; const rows = (m.who || []).map((nm) => names.indexOf(nm)).filter((r) => r >= 0); if (!rows.length) continue;
    const y1 = 14 + Math.min(...rows) * H - 8, y2 = 14 + Math.max(...rows) * H + 8; const x = pad + at * W + W / 2; const band = sv('rect', { x: x - 9, y: y1, width: 18, height: y2 - y1, rx: 9, class: 'ds-plan-braid-meet' }); const ti = sv('title', {}); ti.textContent = m.name || 'Meeting point'; band.append(ti); svgEl.append(band); }
  let last = {};
  seq.forEach((x, i) => { const r = names.indexOf(x.pov); if (r < 0) return; const cx = pad + i * W + W / 2, cy = 14 + r * H;
    if (last[x.pov] != null) svgEl.append(sv('line', { x1: last[x.pov], y1: cy, x2: cx, y2: cy, stroke: color(x.pov), 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.55 }));
    const c = sv('circle', { cx, cy, r: 6, fill: color(x.pov) }); const ti = sv('title', {}); ti.textContent = `${i + 1}. ${x.pov}${x.text ? ': ' + x.text : ''}`; c.append(ti); svgEl.append(c); last[x.pov] = cx; });
  return el('div', { class: 'ds-plan-braid-wrap' }, svgEl);
}
function planPovBalance(p, v, names, color) {
  const rows = names.map((nm) => { const idx = v.seq.map((x, i) => (x.pov === nm ? i : -1)).filter((i) => i >= 0); let gap = 0; for (let i = 1; i < idx.length; i++) gap = Math.max(gap, idx[i] - idx[i - 1] - 1); return { nm, n: idx.length, gap }; });
  const chs = planChapters(p); const byPov = {}; let tot = 0; for (const c of chs) { const pvs = planPovNames(c.pov); if (!pvs.length) continue; for (const pv0 of pvs) { const pv = names.find((nm) => nm.toLowerCase() === pv0.toLowerCase()) || names.find((nm) => planPovMatch(nm, pv0, names)) || pv0; byPov[pv] = (byPov[pv] || 0) + (c.words || 0) / pvs.length; } tot += c.words || 0; }
  const msRows = Object.entries(byPov).sort((a, b) => b[1] - a[1]);
  return card('Balance', el('div', { class: 'ds-plan-cols' },
    el('div', {}, el('small', { class: 'ds-plan-lab' }, 'In the plan'), rows.length && v.seq.length ? el('table', { class: 'ds-table' }, el('thead', {}, el('tr', {}, ['Thread', 'Sections', 'Longest absence'].map((t) => el('th', {}, t)))),
      el('tbody', {}, rows.map((r) => el('tr', {}, el('td', {}, el('span', { class: 'ds-plan-dotc', style: { background: color(r.nm) } }), r.nm), el('td', {}, String(r.n)), el('td', { class: r.gap > names.length * 2 ? 'ds-plan-warn' : '' }, r.gap ? `${r.gap} section${r.gap === 1 ? '' : 's'}` : '—'))))) : el('p', { class: 'ds-hint' }, 'Plan some sections to see how often each voice speaks.')),
    el('div', {}, el('small', { class: 'ds-plan-lab' }, 'In your chapters (their POV property)'), msRows.length ? el('div', { class: 'ds-plan-bars' }, msRows.map(([nm, w]) => el('div', { class: 'ds-plan-barrow' }, el('span', {}, nm), el('div', { class: 'ds-bar' }, el('i', { style: { width: (tot ? (w / tot) * 100 : 0) + '%', background: names.includes(nm) ? color(nm) : null } })), el('small', {}, `${tot ? Math.round((w / tot) * 100) : 0}% · ${fmtN(Math.round(w))} words`))))
      : el('p', { class: 'ds-hint' }, 'Set a POV on your chapters (in the Manuscript tab) to compare.'))),
    el('p', { class: 'ds-hint' }, 'A long absence is flagged when a voice is missing for more than two full rotations; readers may forget where they left that character.'));
}

/* ---------- The Fantasy Fiction Formula ---------- */
function planStepper(view, key) {
  const st = (view.state[key] ??= new Set(['1']));
  return (n, title, help, ...kids) => { const open = st.has(n); return el('div', { class: 'ds-plan-step' + (open ? ' is-open' : '') },
    el('button', { class: 'ds-plan-step-h', onclick: () => { if (open) st.delete(n); else st.add(n); view.render(); } }, el('span', { class: 'ds-plan-stepno' }, n), el('b', { class: 'ds-grow' }, title), el('span', {}, open ? '▾' : '▸')),
    open ? el('div', { class: 'ds-plan-step-b' }, el('p', { class: 'ds-hint' }, help), kids) : null); };
}
function planFFF(view, p, body) {
  const v = planV(p, 'fff'); v.pro = v.pro || {}; v.ant = v.ant || {}; v.open = v.open || {}; v.mid = v.mid || {}; v.end = v.end || {}; v.pairs = v.pairs || [];
  const step = planStepper(view, 'fff'); const f = (o, k, l, ph, rows = 2, help) => planField(l, planTA(o, k, ph, rows), help);
  const q = v.pro.name && v.goal ? `Will ${v.pro.name} ${v.goal.replace(/^to\s+/i, '')}?` : '';
  put(body, planCharList(p), el('p', { class: 'ds-hint' }, 'The plan follows the order of the book: plan the story, design the characters, then build it scene by scene through the middle to the climax. Wording here is Storyguild’s summary; the book itself explains each step in depth.'),
    step('1', 'Story plan', 'Stories are about change. Pin down what changes, who wants what, who stands in the way, and how it ends, before you write.',
      f(v, 'premise', 'Premise', 'What if…', 2, 'Test it: does it give a protagonist a goal worth fighting for, and an antagonist with reason to stop them?'),
      f(v, 'change', 'The change', 'The event that upsets the protagonist’s world and starts the story', 2),
      planField('Protagonist', planInput(v.pro, 'name', 'Name', 'ds-plan-chars')), f(v, 'goal', 'Story goal', 'What the protagonist must achieve, concrete and measurable', 2),
      planField('Antagonist', planInput(v.ant, 'name', 'Name', 'ds-plan-chars')), f(v, 'antgoal', 'What the antagonist wants', 'Their goal, which blocks the protagonist’s', 2),
      el('div', { class: 'ds-plan-out-sm' }, el('small', {}, 'Story question'), el('p', {}, q || 'Name the protagonist and the story goal to form it: “Will [hero] [achieve the goal]?”')),
      f(v, 'stakes', 'Stakes', 'What happens if the goal is not reached', 2), planField('Intended length', planInput(v, 'length', p.targetWords ? `${fmtN(p.targetWords)} words (Book details)` : 'e.g. 100,000 words')),
      f(v, 'start', 'Where it starts', '', 2), f(v, 'ending', 'Where it ends', 'The climax you are aiming for, even if it changes later', 2)),
    step('2', 'Character design', 'Give the protagonist a handful of good qualities and a couple of real flaws; the friction between a flaw and the situation makes them interesting. Do the same for the antagonist, who must be strong enough to win.',
      el('div', { class: 'ds-plan-cols' }, [[v.pro, 'Protagonist'], [v.ant, 'Antagonist']].map(([o, l]) => el('div', { class: 'ds-plan-char' }, el('b', {}, `${l}${o.name ? ': ' + o.name : ''}`),
        f(o, 'traits', 'Positive traits (four or five)', 'Loyal, resourceful, stubborn in a good way…', 2), f(o, 'flaws', 'Flaws (a couple)', '', 2), f(o, 'back', 'Backstory that matters', '', 2), f(o, 'nature', 'True nature', 'Who they really are when everything is at stake', 2),
        o.name ? btn('Open sheet', () => planOpenChar(o.name), 'ds-sm') : null)))),
    step('3', 'Viewpoint', 'Decide whose eyes tell the story. One viewpoint per scene; the scene belongs to whoever has the most to lose.',
      f(v, 'pov', 'Viewpoint character(s)', '', 2), f(v, 'povwhy', 'Why them', '', 2)),
    step('4', 'The opening', 'Put the protagonist in trouble from the first line. In the first pages show who they are, the story goal and the story question; set the scene, bring in an immediate antagonist and the first complications.',
      f(v.open, 'line', 'Opening line', 'Trouble, right away', 2), f(v.open, 'pages', 'The first pages', 'Viewpoint, place and time, the immediate antagonist, the first complication…', 3), f(v.open, 'hooks', 'Small hooks and hints', '', 2)),
    step('5', 'Scenes and sequels', 'A scene is a clash between characters who want different things, and it ends in a setback that takes options away. A sequel follows: the viewpoint character reacts, thinks it through, faces a dilemma and decides, which sets the next scene’s goal.',
      planFFFPairs(view, p, v)),
    step('6', 'The dark dismal middle', 'The middle is where books sag. Keep the story goal in sight, add more story questions, raise the stakes, and let the protagonist’s true nature start to show.',
      f(v.mid, 'central', 'The central story event', 'A big turn in the middle that changes the game', 2), f(v.mid, 'questions', 'More story questions and story lines', 'Subplots and questions that keep readers turning pages', 3),
      f(v.mid, 'reversals', 'Reversals and rising stakes', '', 2), f(v.mid, 'nature', 'Where true nature is unmasked', '', 2)),
    step('7', 'Pacing', 'Speed up with action scenes and short sequels; slow down with longer sequels, reflection and description. Vary the rhythm.', f(v, 'pacing', 'Where to speed up and slow down', '', 3)),
    step('8', 'The ending and climax', 'Corner the protagonist in a final dilemma where every choice is bad, and have them choose and act from their true nature. Answer the story question, then resolve.',
      f(v.end, 'dilemma', 'The final dilemma', 'Every option costs something', 2), f(v.end, 'choice', 'The choice and action', 'What they do, and how it shows who they are', 2),
      f(v.end, 'answer', 'Answer to the story question', q || '', 2), f(v.end, 'resolution', 'Resolution', 'The new normal; what has changed', 2)));
}
/** scene and sequel pairs */
function planFFFPairs(view, p, v) {
  const OUT = ['', 'Yes, but…', 'No', 'No, and…'];
  return el('div', {}, v.pairs.map((x, i) => {
    const o = el('select', { class: 'dropdown' }, OUT.map((t) => el('option', { selected: (x.outcome || '') === t }, t || 'Outcome…'))); o.addEventListener('change', () => { x.outcome = o.value === 'Outcome…' ? '' : o.value; SG.saveSoon(); });
    return el('div', { class: 'ds-plan-pair' }, el('div', { class: 'ds-row' }, el('b', {}, `Scene ${i + 1}`), planInput(x, 'title', 'What happens'), el('span', { class: 'ds-grow' }), planChapterSelect(p, x, view), btn('✕', () => { v.pairs.splice(i, 1); SG.saveSoon(); view.render(); }, 'clickable-icon ds-sm')),
      el('div', { class: 'ds-plan-cols' },
        el('div', {}, el('small', { class: 'ds-plan-lab' }, 'Scene'), planField('Viewpoint', planInput(x, 'pov', '', 'ds-plan-chars')), planField('Scene goal', planTA(x, 'goal', 'What the viewpoint character wants right now', 1)), planField('Conflict', planTA(x, 'conflict', 'Who opposes them, and how', 1)), planField('Outcome', o), planField('Setback', planTA(x, 'setback', 'How it ends worse, with fewer options', 1))),
        el('div', {}, el('small', { class: 'ds-plan-lab' }, 'Sequel'), planField('Emotion', planTA(x, 'emotion', 'The reaction', 1)), planField('Thought', planTA(x, 'thought', 'Making sense of it', 1)), planField('Dilemma', planTA(x, 'dilemma', 'The bad choices', 1)), planField('Decision', planTA(x, 'decision', 'What they’ll do next: the next scene’s goal', 1)))));
  }), el('div', { class: 'ds-row' }, btn('+ Scene and sequel', () => { v.pairs.push({ id: uid() }); SG.saveSoon(); view.render(); }, 'ds-sm'),
    btn('📄 Chapter notes from these', () => planMakeChapters(view, p, v.pairs.map((x) => ({ obj: x, title: x.title || 'Scene', text: [x.goal && `Goal: ${x.goal}`, x.conflict && `Conflict: ${x.conflict}`, x.setback && `Setback: ${x.setback}`, x.decision && `Then: ${x.decision}`].filter(Boolean).join(' · ') })), 'Fantasy Fiction Formula'), 'ds-sm')));
}

/* ---------- Story Grid ---------- */
function planStoryGrid(view, p, body) {
  const v = planV(p, 'storygrid'); v.parts = v.parts || {};
  const gs = el('select', { class: 'dropdown' }, el('option', { value: '' }, '— content genre —'), SG_GENRES.map((g) => el('option', { selected: v.genre === g }, g))); gs.addEventListener('change', () => { v.genre = gs.value; SG.saveSoon(); });
  put(body, card('The Foolscap', el('p', { class: 'ds-hint' }, 'One page that holds the whole story: its genre and what readers of that genre expect.'),
    planField('Content genre', gs), planField('Conventions', planTA(v, 'conventions', 'Settings, character roles and catalysts readers expect in this genre…', 3)),
    planField('Obligatory scenes', planTA(v, 'obligatory', 'The scenes this genre must have (e.g. the hero at the mercy of the villain)…', 3)),
    planField('Point of view', planInput(v, 'pov', 'First person, close third, omniscient…')), planField('Objects of desire', planTA(v, 'desire', 'What the hero wants (conscious) and what they need (unconscious)…', 2)),
    planField('Controlling idea', planTA(v, 'controlling', 'Life/value is won/lost when…', 2))));
  const FIVE = [['inciting', 'Inciting incident', 'What upsets the balance.'], ['complication', 'Progressive complication', 'Things get harder until a turning point.'], ['crisis', 'Crisis', 'A dilemma: best bad choice or irreconcilable goods.'], ['climax', 'Climax', 'The choice the character makes.'], ['resolution', 'Resolution', 'The result of that choice.']];
  for (const [k, l, d] of [['begin', 'Beginning hook', 'About the first quarter.'], ['middle', 'Middle build', 'About half the book.'], ['end', 'Ending payoff', 'The last quarter.']]) {
    const o = v.parts[k] = v.parts[k] || {};
    put(body, card(l, el('p', { class: 'ds-hint' }, `${d} Each part turns on the Five Commandments of storytelling.`), FIVE.map(([fk, fl, fd]) => planField(fl, planTA(o, fk, '', 2), fd))));
  }
}

/* ---------- tools ---------- */
function planLogline(view, p, body) {
  const v = planV(p, 'logline'); const out = el('p', { class: 'ds-plan-out' });
  const build = () => { const t = [v.hero && `When ${v.inciting || '…'}, ${v.hero}`, v.goal && `must ${v.goal}`, v.obstacle && `despite ${v.obstacle}`, v.stakes && `or ${v.stakes}`].filter(Boolean).join(' '); v.out = t ? t.replace(/\s+/g, ' ').trim().replace(/[^.!?]$/, (c) => c + '.') : ''; out.textContent = v.out || 'Fill in the parts to build your logline.'; };
  const f = (k, l, ph) => planField(l, planTA(v, k, ph, 1, () => build()));
  put(body, card('The parts', f('hero', 'Hero (who, with one telling detail)', 'a disgraced cartographer'), f('inciting', 'Inciting incident', 'her brother vanishes into a city that rearranges itself'), f('goal', 'Goal', 'map the city before dawn'),
    f('obstacle', 'Obstacle or antagonist', 'a guild that profits from the chaos'), f('stakes', 'Stakes (what happens if they fail)', 'lose him forever')));
  build();
  put(body, card('Your logline', out, el('div', { class: 'ds-row' }, btn('Use as the book’s logline', () => { build(); setProjectField(p, 'logline', v.out || ''); SG.saveSoon(); notice('Logline updated in Book details.'); }, 'mod-cta'), btn('Copy', () => { build(); navigator.clipboard.writeText(v.out || ''); notice('Copied'); }, '')),
    el('p', { class: 'ds-hint' }, 'Edit it freely once you paste it into Book details; this is a starting point.')));
}
function planTheme(view, p, body) {
  const v = planV(p, 'theme');
  put(body, card('Theme', planField('Theme in a word or phrase', planInput(v, 'theme', 'Belonging, the cost of ambition…')), planField('The question the book asks', planTA(v, 'question', 'Can you belong somewhere without giving up who you are?', 2)),
    planField('Controlling idea (the book’s answer)', planTA(v, 'controlling', 'Belonging comes when we stop performing for acceptance.', 2)),
    planField('The lie the hero believes', planTA(v, 'lie', '', 2)), planField('The truth they learn', planTA(v, 'truth', '', 2)),
    planField('How the theme shows up', planTA(v, 'motifs', 'Images, symbols, settings and subplots that echo it…', 3))));
}
function planArcs(view, p, body) {
  const v = planV(p, 'arcs'); v.list = v.list || [];
  const ARC = [['positive', 'Positive (lie → truth)'], ['flat', 'Flat (holds the truth, changes the world)'], ['negative', 'Negative (falls further into the lie)']];
  const api = typeof wkTabs === 'function' ? wkTabs() : null;
  const top = el('div', { class: 'ds-row ds-wrap' }, el('p', { class: 'ds-hint ds-grow' }, 'A character’s arc runs from the lie they believe to the truth they learn (or refuse). After K. M. Weiland’s character arc model. ' + (api ? 'Arcs for characters with a Worldkeeper sheet are the same as the Arc tab on their sheet: change one and the other follows.' : '')));
  put(body, planCharList(p), top);
  if (api) arcCharacters().then((fs) => { const have = new Set(v.list.map((c) => { const f = c.name && characterByName(c.name); return f ? f.path : ''; })); const miss = fs.filter((f) => !have.has(f.path));
    if (miss.length) put(top, btn(`🌀 Add characters with an Arc tab (${miss.length})`, () => { for (const f of miss) v.list.push({ id: uid(), name: f.basename }); SG.saveSoon(); view.render(); }, 'ds-sm', miss.map((f) => f.basename).join(', '))); });
  v.list.forEach((c, i) => {
    const f = api && c.name ? characterByName(c.name) : null;
    const head = el('div', { class: 'ds-row ds-plan-archead' }, planInput(c, 'name', 'Character', 'ds-plan-chars'), f ? el('span', { class: 'ds-plan-arclink', title: `Saved on ${f.basename}’s sheet (Arc tab)` }, `🌀 ${f.basename}’s sheet`) : null, el('span', { class: 'ds-grow' }), c.name ? btn('Open sheet', () => planOpenChar(c.name), 'ds-sm') : null, btn('✕', () => { v.list.splice(i, 1); SG.saveSoon(); view.render(); }, 'clickable-icon ds-sm'));
    head.querySelector('input').addEventListener('change', () => view.render());
    if (f) {
      const box = el('div', { class: 'wk ds-plan-arcbox' }, el('div', { class: 'ds-hint' }, 'Loading the arc…'));
      put(body, card(head, box));
      (async () => { if (!c.adopted && await arcAdoptPlan(f, c)) SG.saveSoon(); else if (!c.adopted) { c.adopted = true; SG.saveSoon(); } box.replaceChildren(); await renderArc(box, f, fmOf(f), api); })().catch((e) => { console.error(e); box.replaceChildren(el('div', { class: 'ds-hint' }, 'Couldn’t load this arc.')); });
      return;
    }
    const sel = el('select', { class: 'dropdown' }, ARC.map(([k, l]) => el('option', { value: k, selected: (c.type || 'positive') === k }, l))); sel.addEventListener('change', () => { c.type = sel.value; SG.saveSoon(); });
    head.insertBefore(sel, head.children[1]);
    put(body, card(head, c.name && api ? el('p', { class: 'ds-hint' }, `No character sheet for “${c.name}”. With one, this arc would live in its Arc tab.`) : null,
      el('div', { class: 'ds-plan-cols' }, [['ghost', 'Ghost (the wound in their past)'], ['lie', 'The lie they believe'], ['want', 'What they want'], ['need', 'What they need'], ['truth', 'The truth'], ['change', 'How it shows at the end']].map(([k, l]) => planField(l, planTA(c, k, '', 2))))));
  });
  put(body, btn('+ Character arc', () => { v.list.push({ id: uid(), type: 'positive' }); SG.saveSoon(); view.render(); }, 'mod-cta'));
}
/** the scene table, shared by the Scene list tool and Snowflake steps 8 and 9 */
function planSceneTable(view, p, descOnly) {
  const v = planV(p, 'scenes'); v.rows = v.rows || []; const rows = v.rows;
  const OUT = ['', 'Yes', 'Yes, but…', 'No', 'No, and…'];
  if (descOnly) return el('div', {}, rows.length ? rows.map((r, i) => planField(`${i + 1}. ${r.title || 'Untitled scene'}`, planTA(r, 'desc', r.summary || '', 3))) : el('p', { class: 'ds-hint' }, 'Add scenes in step 8 first.'));
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= rows.length) return; [rows[i], rows[j]] = [rows[j], rows[i]]; SG.saveSoon(); view.render(); };
  return el('div', {}, planCharList(p), el('div', { class: 'ds-table-wrap' }, el('table', { class: 'ds-table ds-plan-scenes' },
    el('thead', {}, el('tr', {}, ['#', 'Scene', 'POV', 'Goal', 'Conflict', 'Outcome', 'Chapter', ''].map((t) => el('th', {}, t)))),
    el('tbody', {}, rows.map((r, i) => { const o = el('select', { class: 'dropdown' }, OUT.map((x) => el('option', { selected: (r.outcome || '') === x }, x || '—'))); o.addEventListener('change', () => { r.outcome = o.value === '—' ? '' : o.value; SG.saveSoon(); });
      return el('tr', {}, el('td', {}, String(i + 1)), el('td', {}, planInput(r, 'title', 'What happens')), el('td', {}, planInput(r, 'pov', 'POV', 'ds-plan-chars')), el('td', {}, planInput(r, 'goal', 'Wants…')), el('td', {}, planInput(r, 'conflict', 'But…')), el('td', {}, o),
        el('td', {}, planChapterSelect(p, r, view)), el('td', { class: 'ds-nowrap' }, btn('↑', () => move(i, -1), 'clickable-icon ds-sm'), btn('↓', () => move(i, 1), 'clickable-icon ds-sm'), btn('✕', () => { rows.splice(i, 1); SG.saveSoon(); view.render(); }, 'clickable-icon ds-sm'))); })))),
    el('div', { class: 'ds-row' }, btn('+ Scene', () => { rows.push({ id: uid() }); SG.saveSoon(); view.render(); }, 'ds-sm'), el('span', { class: 'ds-hint ds-grow' }, 'Outcome, after Dwight Swain’s scene and sequel: does the character get what they wanted? “Yes, but…” and “No, and…” keep the story moving.')));
}
function planScenes(view, p, body) {
  put(body, card(el('div', { class: 'ds-row' }, el('h3', { class: 'ds-grow' }, 'Scenes'), btn('📄 Chapter notes from scenes', () => planMakeChapters(view, p, (planV(p, 'scenes').rows || []).map((r) => ({ obj: r, title: r.title || 'Scene', text: [r.goal && `Goal: ${r.goal}`, r.conflict && `Conflict: ${r.conflict}`, r.outcome && `Outcome: ${r.outcome}`, r.desc].filter(Boolean).join(' · ') })), 'Scene list'), 'ds-sm')), planSceneTable(view, p, false)));
}
function planMice(view, p, body) {
  const v = planV(p, 'mice'); v.list = v.list || []; const chs = planChapters(p); const idx = new Map(chs.map((c, i) => [c.file.path, i]));
  const TYPES = [['M', 'Milieu', 'A place: opens when they arrive, closes when they leave.'], ['I', 'Inquiry', 'A question: opens when it’s asked, closes when it’s answered.'], ['C', 'Character', 'An identity: opens with dissatisfaction, closes when they change (or don’t).'], ['E', 'Event', 'A disruption: opens when the world is upset, closes when order returns.']];
  // threads should close in the reverse order they opened (like brackets)
  const issues = []; const known = v.list.filter((t) => t.open && t.close && idx.has(t.open) && idx.has(t.close));
  for (const a of known) for (const b of known) if (a !== b && idx.get(a.open) < idx.get(b.open) && idx.get(b.open) < idx.get(a.close) && idx.get(a.close) < idx.get(b.close)) issues.push(`“${a.name || a.type}” opens before “${b.name || b.type}” but closes first: try closing them in reverse order.`);
  const chSel = (t, key) => { const s = el('select', { class: 'dropdown' }, el('option', { value: '' }, '—'), chs.map((c, i) => el('option', { value: c.file.path, selected: t[key] === c.file.path }, `${i + 1}. ${c.title}`))); s.addEventListener('change', () => { t[key] = s.value; SG.saveSoon(); view.render(); }); return s; };
  put(body, card('The four threads', el('div', { class: 'ds-plan-cols' }, TYPES.map(([k, n, d]) => el('div', { class: 'ds-plan-mice-k' }, el('b', {}, `${k} · ${n}`), el('span', { class: 'ds-hint' }, d))))));
  put(body, card(el('div', { class: 'ds-row' }, el('h3', { class: 'ds-grow' }, 'Your threads'), btn('+ Thread', () => { v.list.push({ id: uid(), type: 'I' }); SG.saveSoon(); view.render(); }, 'ds-sm')),
    el('div', { class: 'ds-table-wrap' }, el('table', { class: 'ds-table' }, el('thead', {}, el('tr', {}, ['Type', 'Thread', 'Opens in', 'Closes in', ''].map((t) => el('th', {}, t)))),
      el('tbody', {}, v.list.map((t, i) => { const ts = el('select', { class: 'dropdown' }, TYPES.map(([k, n]) => el('option', { value: k, selected: t.type === k }, n))); ts.addEventListener('change', () => { t.type = ts.value; SG.saveSoon(); });
        return el('tr', {}, el('td', {}, ts), el('td', {}, planInput(t, 'name', 'Who took the map?')), el('td', {}, chSel(t, 'open')), el('td', {}, chSel(t, 'close')), el('td', {}, btn('✕', () => { v.list.splice(i, 1); SG.saveSoon(); view.render(); }, 'clickable-icon ds-sm'))); })))),
    issues.length ? el('div', { class: 'ds-warn' }, issues.slice(0, 5).map((x) => el('div', {}, '⚠ ' + x))) : known.length > 1 ? el('p', { class: 'ds-hint' }, '✓ Your threads nest neatly.') : el('p', { class: 'ds-hint' }, 'Pick the chapters where threads open and close to check that they nest.')));
}
function planBrainstorm(view, p, body) {
  const v = planV(p, 'brainstorm'); v.list = v.list || []; const inp = el('input', { type: 'text', class: 'ds-plan-in ds-grow', placeholder: 'What if…' });
  const add = () => { const t = inp.value.trim(); if (!t) return; v.list.unshift({ id: uid(), t }); SG.saveSoon(); view.render(); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  const list = [...v.list].sort((a, b) => (b.star ? 1 : 0) - (a.star ? 1 : 0));
  put(body, card(null, el('div', { class: 'ds-row' }, inp, btn('Add', add, 'mod-cta')), el('p', { class: 'ds-hint' }, 'Quantity first; judge later. Star the ideas worth keeping.'),
    el('div', { class: 'ds-plan-ideas' }, list.map((x) => el('div', { class: 'ds-plan-idea' + (x.star ? ' is-star' : '') }, btn(x.star ? '★' : '☆', () => { x.star = !x.star; SG.saveSoon(); view.render(); }, 'clickable-icon'), el('span', { class: 'ds-grow' }, x.t),
      btn('✕', () => { v.list.splice(v.list.indexOf(x), 1); SG.saveSoon(); view.render(); }, 'clickable-icon ds-sm'))))));
}

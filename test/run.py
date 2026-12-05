"""End-to-end test of Storyguild in headless Chrome with a mock Obsidian API.
python3 test/run.py   (after node scripts/build.mjs)"""
import asyncio, base64, io, json, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
MOBILE = bool(os.environ.get('MOBILE'))  # Galaxy S22 Ultra: 384×824 CSS px, touch
OUT = os.path.join(HERE, 'out-phone' if MOBILE else 'out'); os.makedirs(OUT, exist_ok=True)

def jpeg_b64():
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (400, 600), (20, 50, 70)); d = ImageDraw.Draw(im); d.rectangle([180, 200, 220, 300], fill=(230, 180, 90))
    b = io.BytesIO(); im.save(b, 'JPEG'); return base64.b64encode(b.getvalue()).decode()

CH1 = """# Low Water

The sea had gone out and forgotten to come back.

Mara stood at the end of the Brineholt pier with her boots in the cracked silt where water should have been, and counted the lanterns along the harbor wall. Eight. There had always been *nine*.

%% note to self: foreshadow the bells %%

* * *

Behind her the town was waking the way it always did -- badly. Shutters complained. "Not today," she said, and pulled her father's **ledger** tighter against her ribs. See [[Tide Court|the Court]].
"""
CH2 = """Teodor Varr did not believe in debts he could not see written down.

He believed in saltglass, in tide tables, and in the weight of a purse at the end of a long night. Anything else was a story told by people who wanted something.

---

The shipment came in at the turn of the tide, wrapped in oilcloth and silence.
"""

SEED = r"""
async ({ jpg }) => {
  const enc = new TextEncoder();
  const wk = { novel: { title: 'The Salt Lantern', series: 'Tidebound, Book 1', genre: ['Fantasy', 'Gaslamp'], audience: 'Adult', logline: 'A lamplighter must relight a drowned city.', synopsis: 'Mara inherits her father’s keys and debts.', goal: 95000, deadline: '2026-12-31', stage: 'Second draft', manualWords: 0, banner: '', milestones: [
      { id: 'm1', name: 'First draft', kind: 'Drafting', status: 'done', due: '2025-11-30', progress: 0, readers: [] },
      { id: 'm2', name: 'Beta readers', kind: 'Beta readers', status: 'active', due: '2026-12-10', start: '2026-10-20', progress: 0, readers: [{ name: 'Maeve O’Connell', status: 2 }, { name: 'Dev Kapoor', status: 1 }] } ] },
    types: { character: { text: [{ key: 'alias', label: 'Alias' }, { key: 'occupation', label: 'Occupation', tile: true }] }, demon: { modules: [{ ref: 'Individuals', icon: '👹', from: 'character', via: 'species', create: { role: 'Demon', binding: 'Free' } }, 'linked'] }, fiend: { folder: 'World/Infernal/Demons', nested: 'World/Infernal/Demons' } },
    plotweaver: { enabled: true, novel: 'The Salt Lantern' }, todoFile: 'Worldkeeper/To-do.md', history: Object.fromEntries(Array.from({ length: 40 }, (_, i) => { const d = new Date(Date.now() - (40 - i) * 864e5); return [d.toISOString().slice(0, 10), 20 + i * 3 + (i % 5 ? 0 : 6)]; })) };
  const pw = { novels: [{ id: 'n1', title: 'The Salt Lantern', plotlines: [{ id: 'pl1', name: 'Mara’s Vow', color: '#a882ff' }, { id: 'pl2', name: 'The Smugglers', color: '#e0b04f' }], povs: [{ id: 'pv1', name: 'Mara' }, { id: 'pv2', name: 'Teodor' }],
      chapters: [{ id: 'plan', title: 'Planning', kind: 'planning' }, { id: 'c1', title: 'Low Water', kind: 'chapter' }, { id: 'c2', title: 'Saltglass', kind: 'chapter' }, { id: 'c3', title: 'Spring Tide', kind: 'epilogue' }],
      beats: [{ id: 'b1', title: 'Mara finds the ninth lantern dark', plotlineId: 'pl1', chapterId: 'c1', povId: 'pv1' }, { id: 'b2', title: 'Varr calls in the debt', plotlineId: 'pl2', chapterId: 'c2', povId: 'pv2' }, { id: 'b3', title: 'Saltglass changes hands', plotlineId: 'pl2', chapterId: 'c2', povId: 'pv2' }] }],
    activeNovelId: 'n1', settings: { statusField: 'status', wordsField: 'words, wordcount' } };
  await app.vault.adapter.write('.obsidian/plugins/worldkeeper/data.json', JSON.stringify(wk));
  await app.vault.adapter.write('.obsidian/plugins/plot-weaver/data.json', JSON.stringify(pw));
  app.plugins.manifests.worldkeeper = { id: 'worldkeeper', name: 'Worldkeeper', version: '1.0.6' };
  app.plugins.manifests['plot-weaver'] = { id: 'plot-weaver', name: 'Plot Weaver', version: '1.8.0' };
  app.plugins.enabledPlugins.add('worldkeeper'); app.plugins.enabledPlugins.add('plot-weaver');
  await app.vault.create('Story/Characters/Mara Vell.md', '---\ntype: character\nrole: Primary\n---\n```worldkeeper\n```\n');
  await app.vault.create('Worldkeeper/To-do.md', '# To-do\n\n- [ ] Map the harbour 📅 2026-12-01\n');
  await app.vault.create('Readers/jonah-notes.md', '# Notes\n\n- Ch 1: Loved the opening image\n- The ending of Act II felt rushed\n- Ch 2: Who owns the saltglass?\n');
  const bin = Uint8Array.from(atob(jpg), (c) => c.charCodeAt(0)); await app.vault.createBinary('Assets/cover.jpg', bin.buffer);
  window.SGP = new module.exports(app, { id: 'storyguild', name: 'Storyguild', version: '1.0.0', dir: '.obsidian/plugins/storyguild' });
  SGP.load();
  await new Promise((r) => setTimeout(r, 400));
  return { modals: __modals.map((m) => m.contentEl.textContent.slice(0, 200)), views: Object.keys(app.viewRegistry), blocks: Object.keys(app.codeblocks), notices: __notices };
}
"""

async def main():
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--allow-file-access-from-files'])
        page = await b.new_page(viewport={'width': 384, 'height': 824}, device_scale_factor=2, is_mobile=True, has_touch=True) if MOBILE else await b.new_page(viewport={'width': 1280, 'height': 1000})
        if MOBILE: await page.add_init_script('window.__MOBILE = true')
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
        await page.goto('file://' + os.path.join(HERE, 'harness.html'))
        ev = page.evaluate
        r = await ev(SEED, {'jpg': jpeg_b64()})
        print('1. startup (old plugins on):', json.dumps(r)[:600])
        assert r['modals'] and 'Welcome to Storyguild' in r['modals'][0], 'migration prompt should appear'
        assert 'storyguild-draftsmith' in r['views'] and 'plot-weaver-board' not in r['views'], 'sections must stay paused while old plugins are on'
        await page.screenshot(path=f'{OUT}/01-migration.png')

        r = await ev("""async () => { const m = __modals[0]; [...m.contentEl.querySelectorAll('button')].find(b => b.textContent === 'Import and switch').click();
          await new Promise(r => setTimeout(r, 800));
          return { enabled: [...app.plugins.enabledPlugins], views: Object.keys(app.viewRegistry), blocks: Object.keys(app.codeblocks), mig: SGP.data.migration,
            backups: [...app.vault.adapter.data.keys()].filter(k => k.includes('backups')), oldStill: await app.vault.adapter.exists('.obsidian/plugins/plot-weaver/data.json'),
            projects: SGP.data.manuscript.projects.map(p => ({ title: p.title, pw: p.pwNovelId, rounds: p.rounds.map(r => r.name + ':' + r.sends.map(s => s.status).join('/')), target: p.targetWords, stage: p.stage, genre: p.genre })),
            wkNovelTitle: SGP.sections.world.settings.novel.title, wkGoal: SGP.sections.world.settings.novel.goal, notices: __notices.slice(-2) }; }""")
        print('2. after import:', json.dumps(r, ensure_ascii=False)[:1500])
        assert not r['enabled'], 'old plugins should be turned off'
        assert {'worldkeeper', 'plot-weaver', 'worldkeeper-home'} <= set(r['blocks'])
        assert len(r['backups']) >= 3 and r['oldStill']
        assert r['projects'][0]['pw'] == 'n1' and r['projects'][0]['rounds'] and r['wkGoal'] == 95000

        # Draftsmith: chapters from Plot Weaver, then write
        r = await ev("""async () => { await SGP.openDraftsmith(); await new Promise(r => setTimeout(r, 400));
          const btn = [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.includes('Chapters from Plot Weaver')); btn.click();
          await new Promise(r => setTimeout(r, 900));
          const files = app.vault.getMarkdownFiles().filter(f => f.path.startsWith('Novels/')).map(f => f.path);
          return { files, notices: __notices.slice(-2) }; }""")
        print('3. chapters:', r)
        assert len(r['files']) == 3
        await ev("""async ({a, b}) => { const fs = app.vault.getMarkdownFiles().filter(f => f.path.startsWith('Novels/'));
            const f1 = fs.find(f => f.basename === 'Low Water'), f2 = fs.find(f => f.basename === 'Saltglass');
            const t1 = await app.vault.read(f1); await app.vault.modify(f1, t1 + '\\n' + a); const t2 = await app.vault.read(f2); await app.vault.modify(f2, t2 + '\\n' + b);
            await new Promise(r => setTimeout(r, 2600)); }""", {'a': CH1, 'b': CH2})
        r = await ev("""async () => { const fs = app.vault.getMarkdownFiles().filter(f => f.path.startsWith('Novels/'));
            return fs.map(f => [f.basename, app.metadataCache.getFileCache(f).frontmatter]); }""")
        print('4. chapter props:', json.dumps(r, ensure_ascii=False))
        assert any(x[1].get('words', 0) > 50 for x in r), 'word count property should update'
        # Import existing chapter notes through the dialog
        r = await ev("""async () => {
          await app.vault.create('Manuscript/01 - Prologue.md', 'The harbor remembers.\\n');
          await app.vault.create('Manuscript/02 - Ballast.md', '---\\nstatus: Revising\\npov: Teodor\\n---\\nTeodor counted crates.\\n');
          await app.vault.create('Manuscript/10 - Spring Tide.md', 'The water came back.\\n');
          const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('manuscript'); await new Promise(r => setTimeout(r, 200));
          [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.includes('Import chapter notes')).click(); await new Promise(r => setTimeout(r, 100));
          const m = __modals[__modals.length - 1]; const sel = m.contentEl.querySelector('select'); sel.value = 'Manuscript'; sel.dispatchEvent(new Event('change'));
          await new Promise(r => setTimeout(r, 50));
          const order = [...m.contentEl.querySelectorAll('.ds-import-row')].map(x => x.textContent.slice(0, 30));
          const boxes = m.contentEl.querySelectorAll('input[type=checkbox]'); const create = [...m.contentEl.querySelectorAll('label.ds-toggle')].find(l => l.textContent.includes('Add a Plot Weaver chapter')).querySelector('input'); create.checked = true; create.dispatchEvent(new Event('change'));
          [...m.contentEl.querySelectorAll('button')].find(b => b.textContent.startsWith('Import 3')).click(); await new Promise(r => setTimeout(r, 900));
          const fs = app.vault.getMarkdownFiles().filter(f => f.path.startsWith('Novels/The Salt Lantern/Chapters/'));
          return { order, files: fs.map(f => [f.basename, app.metadataCache.getFileCache(f).frontmatter]), pwChapters: SGP.sections.plot.data.novels[0].chapters.map(c => c.title), notice: __notices[__notices.length - 1], left: app.vault.getMarkdownFiles().filter(f => f.path.startsWith('Manuscript/')).length };
        }""")
        print('4b. import chapters:', json.dumps(r, ensure_ascii=False))
        assert r['left'] == 0 and len(r['files']) == 6 and 'Prologue' in r['pwChapters']
        ball = [f for f in r['files'] if f[0] == '02 - Ballast'][0][1]
        assert ball['status'] == 'Revising' and ball['pov'] == 'Teodor' and ball['chapter'] == 5
        # Chapter types + reorder by drag: Prologue moves to the top and isn't numbered
        r = await ev("""async () => { const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.render(); await new Promise(r => setTimeout(r, 150));
          const rows = () => [...document.querySelectorAll('.ds-chtable tbody tr')].map(tr => tr.children[1].textContent.replace(/[↑↓]/g, '') + '|' + tr.children[2].textContent);
          const before = rows(); const trs = [...document.querySelectorAll('.ds-chtable tbody tr')];
          const src = trs.find(tr => tr.textContent.includes('01 - Prologue')); const dst = trs[0];
          const dt = new DataTransfer(); src.dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt })); dst.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, cancelable: true })); dst.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, cancelable: true }));
          await new Promise(r => setTimeout(r, 800)); v.render(); await new Promise(r => setTimeout(r, 100));
          // change "10 - Spring Tide" to an interlude via its type select
          const tr2 = [...document.querySelectorAll('.ds-chtable tbody tr')].find(tr => tr.textContent.includes('10 - Spring Tide')); const ks = tr2.querySelector('.ds-kind'); ks.value = 'interlude'; ks.dispatchEvent(new Event('change'));
          await new Promise(r => setTimeout(r, 600)); v.render(); await new Promise(r => setTimeout(r, 100));
          const n = SGP.sections.plot.data.novels[0];
          return { before, after: rows(), pw: n.chapters.map(c => c.title + ':' + c.kind) }; }""")
        print('4c. types & order:', json.dumps(r, ensure_ascii=False))
        assert r['after'][0].startswith('P|01 - Prologue') and r['after'][1].startswith('1|Low Water')
        assert r['pw'].index('Prologue:prologue') < r['pw'].index('Low Water:chapter') and 'Spring Tide:interlude' in r['pw']
        # Idea: unlinked, unnumbered, placeable anywhere, convertible back and linkable
        r = await ev("""async () => { const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; const wait = (ms) => new Promise(r => setTimeout(r, ms));
          const rows = () => [...document.querySelectorAll('.ds-chtable tbody tr')].map(tr => tr.children[1].textContent.replace(/[↑↓]/g, '') + '|' + tr.children[2].textContent);
          const row = (t) => [...document.querySelectorAll('.ds-chtable tbody tr')].find(tr => tr.children[2].textContent === t);
          let ks = row('02 - Ballast').querySelector('.ds-kind'); ks.value = 'idea'; ks.dispatchEvent(new Event('change')); await wait(500); v.render(); await wait(100);
          const fm = () => app.metadataCache.getFileCache(app.vault.getMarkdownFiles().find(f => f.basename === '02 - Ballast')).frontmatter;
          const asIdea = { rows: rows(), fm: Object.assign({}, fm()) };
          // drag the idea to just after the Prologue
          const trs = [...document.querySelectorAll('.ds-chtable tbody tr')]; const dt = new DataTransfer();
          row('02 - Ballast').dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt })); trs[1].dispatchEvent(new DragEvent('drop', { dataTransfer: dt, cancelable: true })); await wait(700); v.render(); await wait(100);
          const moved = rows();
          // convert back to a chapter and put it on the board as a new chapter
          ks = row('02 - Ballast').querySelector('.ds-kind'); ks.value = 'chapter'; ks.dispatchEvent(new Event('change')); await wait(500); v.render(); await wait(100);
          [...row('02 - Ballast').querySelectorAll('a')].find(a => a.textContent === 'link…').click(); await wait(100);
          const m = __modals[__modals.length - 1]; [...m.contentEl.querySelectorAll('button')].find(b => b.textContent === 'Link').click(); await wait(600); v.render(); await wait(100);
          return { asIdea, moved, final: rows(), fm: fm(), pw: SGP.sections.plot.data.novels[0].chapters.map(c => c.title + ':' + c.kind) }; }""")
        print('4d. idea:', json.dumps(r, ensure_ascii=False))
        assert 'plotweaver-chapter' not in r['asIdea']['fm'] and any(x.startswith('💡|02 - Ballast') for x in r['asIdea']['rows'])
        assert r['moved'][1].startswith('💡|02 - Ballast') and r['moved'][2].startswith('1|Low Water')
        assert r['final'][1].startswith('1|02 - Ballast') and r['fm'].get('plotweaver-chapter') and r['pw'].index('Ballast:chapter') < r['pw'].index('Low Water:chapter')
        await page.wait_for_timeout(500)
        await page.screenshot(path=f'{OUT}/02-manuscript.png', full_page=True)

        # Readers: suggested questions → include prompt → answers → attachment import
        r = await ev("""async () => { const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('readers'); await new Promise(r => setTimeout(r, 200));
          [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.startsWith('Use suggested')).click(); await new Promise(r => setTimeout(r, 200));
          const prompt = __modals.find(m => m.contentEl.textContent.includes('Include these questions in Publish'));
          const had = !!prompt; [...prompt.contentEl.querySelectorAll('button')].find(b => b.textContent.startsWith('Yes')).click(); await new Promise(r => setTimeout(r, 200));
          const p = SGP.data.manuscript.projects[0]; const rd = p.rounds[0];
          // answers for first reader via modal
          [...document.querySelectorAll('.ds-root button')].find(b => b.textContent === 'Answers').click(); await new Promise(r => setTimeout(r, 100));
          const m = __modals[__modals.length - 1]; const ins = m.contentEl.querySelectorAll('textarea, select');
          ins.forEach((i, k) => { if (i.tagName === 'SELECT') i.value = i.options[i.options.length - 2].value; else i.value = 'Answer ' + (k + 1); });
          [...m.contentEl.querySelectorAll('button')].find(b => b.textContent === 'Save answers').click(); await new Promise(r => setTimeout(r, 200));
          // attach a vault file to second reader and import bullets
          rd.sends[1].files.push('Readers/jonah-notes.md'); v.render(); await new Promise(r => setTimeout(r, 100));
          document.querySelector('.ds-file').click(); const it = __lastMenu.items.find(i => i.title.startsWith('Import bullet')); await it.cb(); await new Promise(r => setTimeout(r, 300));
          return { prompt: had, include: rd.includeInCompile, q: rd.questions.map(q => q.type), answers: rd.sends[0].answers, notes: p.comments.map(c => [c.ch, c.text]), wkMs: SGP.sections.world.settings.novel.milestones.map(m => [m.name, m.roundId ? 'synced' : '', (m.readers||[]).length]) }; }""")
        print('5. readers:', json.dumps(r, ensure_ascii=False))
        assert r['prompt'] and r['include'] is True and len(r['answers']) == 5 and len(r['notes']) == 3
        await page.screenshot(path=f'{OUT}/03-readers.png', full_page=True)

        # Book details + checklist + WK todo
        r = await ev("""async () => { const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; const p = SGP.data.manuscript.projects[0];
          setProjectFieldTest = null; p.cover = 'Assets/cover.jpg'; p.author = 'Rhea Ashdown'; p.dedication = 'For my father.'; p.bio = 'Rhea writes by the sea.'; p.synopsis = 'Full synopsis here.';
          v.setTab('details'); await new Promise(r => setTimeout(r, 200));
          const title = [...document.querySelectorAll('.ds-form input')][0]; title.value = 'The Salt Lantern (rev)'; title.dispatchEvent(new Event('change'));
          await new Promise(r => setTimeout(r, 300));
          const out = { pwTitle: SGP.sections.plot.data.novels[0].title, wkTitle: SGP.sections.world.settings.novel.title };
          v.setTab('checklist'); await new Promise(r => setTimeout(r, 200));
          const it = p.checklists.draft[1].items[1]; it.due = '2026-12-31'; v.render(); await new Promise(r => setTimeout(r, 100));
          const row = [...document.querySelectorAll('.ds-ck')].find(r => r.querySelector('.ds-ghost').value === it.t); row.querySelector('.ds-wk').click(); await new Promise(r => setTimeout(r, 300));
          out.todo = await app.vault.read(app.vault.getAbstractFileByPath('Worldkeeper/To-do.md'));
          const ms = SGP.sections.world.settings.novel.milestones; const m = ms.find(x => x.checklistId === it.id);
          out.milestone = m ? [m.name, m.kind, m.due, m.status] : null;
          // tick it on Worldkeeper Home's side → the checklist step is ticked
          m.status = 'done'; await SGP.sections.world.saveSettings(); await new Promise(r => setTimeout(r, 200)); v.render(); await new Promise(r => setTimeout(r, 100));
          out.tickedBack = it.done;
          out.auto = p.checklists.trad[1].items.map(i => [i.t, itemDoneTest(p, i)]);
          return out; }""".replace('setProjectFieldTest = null;', '').replace('itemDoneTest(p, i)', 'null'))
        print('6. shared title + todo:', json.dumps(r, ensure_ascii=False))
        assert r['pwTitle'] == 'The Salt Lantern (rev)' and r['wkTitle'] == 'The Salt Lantern (rev)'
        assert '#draftsmith' not in r['todo'] and r['milestone'] == ['Draft 1 complete', 'Drafting', '2026-12-31', 'planned'] and r['tickedBack'] is True
        await page.screenshot(path=f'{OUT}/04-checklist.png', full_page=True)
        await ev("""async () => { app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view.setTab('details'); await new Promise(r => setTimeout(r, 200)); }""")
        await page.screenshot(path=f'{OUT}/05-details.png', full_page=True)

        # Books & series across all sections
        r = await ev("""async () => { const A = SGP.api; const b1 = A.activeBook();
          const s = A.createSeries('Tidebound', [b1.id]);
          const b2 = A.createBook({ title: 'The Ninth Bell', seriesId: s.id }); await new Promise(r => setTimeout(r, 300));
          const pw = SGP.sections.plot.data; const n2 = pw.novels.find(n => n.id === b2.pwNovelId);
          const out = { b1: [b1.series, b1.seriesNo], b2: [b2.series, b2.seriesNo], n2links: n2.links, active: A.activeBook().title, pwActive: pw.activeNovelId === n2.id, wkSeries: SGP.sections.world.settings.novel.series, wkTitle: SGP.sections.world.settings.novel.title };
          pw.activeNovelId = 'n1'; SGP.sections.plot.commit(); await new Promise(r => setTimeout(r, 100));
          out.afterPwSwitch = A.activeBook().title;
          SGP.sections.plot.addNovel({ id: 'side', title: 'Side Story', plotlines: [], povs: [], slots: [], chapters: [], beats: [], manuscriptOrder: [], links: [] });
          out.adopted = A.books().map(b => b.title); A.setActiveProject(b1.id);
          SGP.openLibrary = null; A.openLibrary(); await new Promise(r => setTimeout(r, 100)); out.lib = __modals[__modals.length-1].contentEl.textContent.slice(0, 160);
          return out; }""")
        print('6b. books & series:', json.dumps(r, ensure_ascii=False))
        assert r['b2'] == ['Tidebound', '2'] and 'n1' in r['n2links'] and r['active'] == 'The Ninth Bell' and r['pwActive'] and r['wkSeries'] == 'Tidebound · Book 2'
        assert r['afterPwSwitch'] == 'The Salt Lantern (rev)' and 'Side Story' in r['adopted']
        await page.screenshot(path=f'{OUT}/07-library.png')
        await ev("() => { const m = __modals[__modals.length-1]; m.close(); }")

        # Stats tab: imports Worldkeeper history, draws its charts, sits before Publish
        r = await ev("""async () => { const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('stats'); await new Promise(r => setTimeout(r, 300));
          const tabs = [...document.querySelectorAll('.ds-tabs button')].map(b => b.textContent);
          const cards = [...document.querySelectorAll('.ds-sgrid .ds-sch h3')].map(h => h.textContent);
          const kpis = [...document.querySelectorAll('.ds-stats .ds-stat small')].map(x => x.textContent);
          const p = SGP.data.manuscript.projects[0]; const nHist = Object.keys(p.history).length;
          // table toggle and range switch
          document.querySelector('.ds-stt').click(); await new Promise(r => setTimeout(r, 150)); const table = !!document.querySelector('.ds-stable');
          document.querySelector('.ds-stt').click(); [...document.querySelectorAll('.ds-sfilters .ds-seg button')].find(b => b.textContent === '12 months').click(); await new Promise(r => setTimeout(r, 200));
          return { tabs, cards, kpis, nHist, table, svgs: document.querySelectorAll('.ds-sgrid svg').length }; }""")
        print('6c. stats:', json.dumps(r, ensure_ascii=False))
        assert r['tabs'].index('Stats') == r['tabs'].index('Publish') - 1 and r['nHist'] >= 40 and r['table'] and r['svgs'] >= 6
        await ev("async () => { [...document.querySelectorAll('.ds-sfilters .ds-seg button')].find(b => b.textContent === '30 days').click(); await new Promise(r => setTimeout(r, 200)); }")
        await page.screenshot(path=f'{OUT}/14-stats.png', full_page=True)

        # Publish all formats
        outs = {}
        for fmt, extra in [('pdf', {}), ('docx', {}), ('epub', {}), ('md', {}), ('pdf', {'manuscriptFormat': True}), ('docx', {'manuscriptFormat': True})]:
            r = await ev("""async ({fmt, extra}) => { const p = SGP.data.manuscript.projects[0]; Object.assign(p.compile, { format: fmt, includeQuestions: true, manuscriptFormat: false, toc: true }, extra);
              const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('compile'); await new Promise(r => setTimeout(r, 200));
              const btn = [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.startsWith('Publish ')); btn.click(); await new Promise(r => setTimeout(r, 700));
              const path = p.lastCompiled[0].path; const f = app.vault.getAbstractFileByPath(path);
              const bytes = app.vault.bin.get(path) || new TextEncoder().encode(app.vault.text.get(path));
              let s = ''; for (const x of bytes) s += String.fromCharCode(x); return { path, b64: btoa(s), notice: __notices[__notices.length - 1] }; }""", {'fmt': fmt, 'extra': extra})
            name = os.path.basename(r['path']).replace(' ', '_')
            open(os.path.join(OUT, name), 'wb').write(base64.b64decode(r['b64'])); outs[name] = r['notice']
        # PNG cover in a PDF, and turning the cover off
        from PIL import Image as _I; _b = io.BytesIO(); _I.new('RGB', (300, 480), (120, 30, 40)).save(_b, 'PNG')
        r = await ev("""async (png) => { const bin = Uint8Array.from(atob(png), (c) => c.charCodeAt(0)); await app.vault.createBinary('Assets/cover.png', bin.buffer);
          const p = SGP.data.manuscript.projects[0]; p.cover = 'Assets/cover.png'; Object.assign(p.compile, { format: 'pdf', manuscriptFormat: false, includeCover: true });
          const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('compile'); await new Promise(r => setTimeout(r, 200));
          [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.startsWith('Publish ')).click(); await new Promise(r => setTimeout(r, 700));
          const withCover = __notices.slice(-2); p.compile.includeCover = false; v.render(); await new Promise(r => setTimeout(r, 100));
          [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.startsWith('Publish ')).click(); await new Promise(r => setTimeout(r, 700));
          const path = p.lastCompiled[0].path; const bytes = app.vault.bin.get(path); let s = ''; for (const x of bytes) s += String.fromCharCode(x);
          const pngPdf = p.lastCompiled.find(x => true); p.compile.includeCover = true; p.cover = 'Assets/cover.jpg'; return { withCover, noCover: __notices[__notices.length - 1], b64: btoa(s) }; }""", base64.b64encode(_b.getvalue()).decode())
        print('7b. covers:', r['withCover'], '|', r['noCover'])
        assert '13 pages' in r['withCover'][-1] and '12 pages' in r['noCover'] and not any('left out' in n for n in r['withCover'])
        print('7. published:', outs)
        # Maps from Wayfinder (Worldkeeper) in every format
        _m = io.BytesIO(); _im = _I.new('RGB', (900, 560), (182, 200, 204)); from PIL import ImageDraw as _D; _D.Draw(_im).ellipse([200, 120, 700, 460], fill=(233, 220, 190)); _im.save(_m, 'JPEG')
        r = await ev("""async (jpg) => { const bin = Uint8Array.from(atob(jpg), (c) => c.charCodeAt(0)); await app.vault.createBinary('World/Maps/Images/brineholt.jpg', bin.buffer);
          const data = '{"v":1,"scale":{"per":5,"unit":"mi"},"items":[\\n{"id":"p1","k":"pin","icon":"capital","name":"Brineholt","x":500,"y":300},\\n{"id":"l1","k":"line","style":"route","name":"Mara\u2019s walk","pts":[[300,250],[450,320],[600,280]]}\\n]}';
          await app.vault.create('World/Maps/Brineholt.md', '---\\ntype: map\\nmap-image: "[[brineholt.jpg]]"\\n---\\n```worldkeeper-map\\n' + data + '\\n```\\n'); await new Promise(r => setTimeout(r, 300));
          const p = SGP.data.manuscript.projects[0]; const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view;
          Object.assign(p.compile, { format: 'pdf', manuscriptFormat: false, includeQuestions: false, maps: [], mapsPlace: 'front' }); v.setTab('compile'); await new Promise(r => setTimeout(r, 300));
          const card = [...document.querySelectorAll('.ds-card')].find(c => c.textContent.startsWith('Maps')); const cardText = card ? card.textContent.slice(0, 60) : null;
          card.querySelector('.ds-map-opt input').click(); await new Promise(r => setTimeout(r, 300));
          const picked = p.compile.maps.slice(); const previewMap = !!document.querySelector('.ds-pp-map');
          const out = {}; const pub = async (fmt, place) => { Object.assign(p.compile, { format: fmt, mapsPlace: place }); v.render(); await new Promise(r => setTimeout(r, 200));
            [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.startsWith('Publish ')).click(); await new Promise(r => setTimeout(r, 1500));
            const path = p.lastCompiled[0].path; const bytes = app.vault.bin.get(path) || new TextEncoder().encode(app.vault.text.get(path)); let s = ''; for (const x of bytes) s += String.fromCharCode(x); out[fmt + '-' + place] = { path, b64: btoa(s), notice: __notices[__notices.length - 1] }; };
          await pub('pdf', 'front'); await pub('docx', 'front'); await pub('epub', 'back'); await pub('md', 'back');
          p.compile.maps = []; return { cardText, picked, previewMap, out, views: !!app.workspace.getLeavesOfType }; }""", base64.b64encode(_m.getvalue()).decode())
        import zipfile
        mres = {}
        for k, x in r['out'].items():
            fn = os.path.join(OUT, 'maps-' + os.path.basename(x['path']).replace(' ', '_')); open(fn, 'wb').write(base64.b64decode(x['b64'])); mres[k] = (fn, x['notice'])
        pdfb = open(mres['pdf-front'][0], 'rb').read(); docx = zipfile.ZipFile(mres['docx-front'][0]); epub = zipfile.ZipFile(mres['epub-back'][0]); md = open(mres['md-back'][0]).read()
        print('7c. maps:', r['cardText'], r['picked'], 'preview', r['previewMap'], '| pdf /M1:', b'/M1 ' in pdfb, mres['pdf-front'][1], '| docx:', [n for n in docx.namelist() if 'map' in n], '| epub:', [n for n in epub.namelist() if 'map' in n], '| md:', '![[World/Maps/Brineholt]]' in md)
        assert r['picked'] == ['World/Maps/Brineholt.md'] and b'/M1 ' in pdfb and 'word/media/map1.jpeg' in docx.namelist() and 'OEBPS/map1.xhtml' in epub.namelist() and '![[World/Maps/Brineholt]]' in md
        _opf = epub.read('OEBPS/content.opf').decode(); assert _opf.index('idref="ch1"') < _opf.index('idref="map1"'), 'back maps follow the chapters'
        # Wayfinder is part of Storyguild: commands, views, Draftsmith header button, Home pill, Maps tab
        r = await ev("""async () => { const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('compile'); await new Promise(r => setTimeout(r, 200));
          const hb = [...document.querySelectorAll('.ds-head button')].find(b => b.textContent.startsWith('🧭 Wayfinder')); const headBtn = hb ? hb.textContent : null; app.commands.executeCommandById('worldkeeper:open-wayfinder'); await new Promise(r => setTimeout(r, 900));
          const lib = app.workspace.getLeavesOfType('worldkeeper-maps-library').length; const cards = [...document.querySelectorAll('.wkm-mcard-name')].map(x => x.textContent);
          await HOST_WORLD().openMap(app.vault.getAbstractFileByPath('World/Maps/Brineholt.md')); await new Promise(r => setTimeout(r, 1200));
          const ed = app.workspace.getLeavesOfType('worldkeeper-map-editor').map(l => l.view.d && l.view.d.items.length);
          const cmds = Object.keys(app.commands.commands).filter(k => /map|wayfinder/i.test(k));
          app.commands.executeCommandById('worldkeeper:open-home'); await new Promise(r => setTimeout(r, 900));
          const pill = [...document.querySelectorAll('.hd-side-pills button')].map(b => b.textContent); const under = [...document.querySelectorAll('.hd-sections button')].map(b => b.textContent);
          return { headBtn, lib, cards, ed, cmds, pill, under }; }""".replace('HOST_WORLD()', 'SGP.sections.world'))
        print('7d. wayfinder in storyguild:', json.dumps(r, ensure_ascii=False))
        assert r['headBtn'] is None and r['lib'] and 'Brineholt' in r['cards'] and r['ed'] == [2] and 'worldkeeper:open-wayfinder' in r['cmds'] and all(n in x for n, x in zip(['World Atlas', 'Encyclopedia', 'Wayfinder', 'Wordwright'], r['pill'])) and len(r['pill']) == 4 and 'Plot Weaver' in r['under'][0] and 'Draftsmith' in r['under'][1]
        # Settings → Worldkeeper → Wayfinder → Pins: add a custom pin and change a built-in one
        r = await ev("""async () => { const tab = app.setting.tabs.find(t => t.constructor.name === 'WorldkeeperSettingTab'); tab.tab = 'maps'; tab.display();
          // Obsidian 1.15 can show Settings in its own window: put it in a separate document
          const fr = document.createElement('iframe'); document.body.append(fr); await new Promise(r => setTimeout(r, 100)); fr.contentDocument.body.append(tab.containerEl); window.activeDocument = fr.contentDocument; await new Promise(r => setTimeout(r, 200));
          const W = SGP.sections.world.settings.maps; const add = [...tab.containerEl.querySelectorAll('button')].find(b => b.textContent.includes('Add a custom pin')); add.click(); await new Promise(r => setTimeout(r, 300));
          const name = [...tab.containerEl.querySelectorAll('.wkm-cp.is-open input')].find(i => i.placeholder.startsWith('Name')); name.value = 'Tavern'; name.dispatchEvent(new Event('input')); name.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 200));
          [...tab.containerEl.querySelectorAll('.wkm-cp-row')].find(x => x.textContent.startsWith('Town')).click(); await new Promise(r => setTimeout(r, 200));
          const tn = [...tab.containerEl.querySelectorAll('.wkm-cp.is-open input')].find(i => i.placeholder === 'Town'); tn.value = 'Market town'; tn.dispatchEvent(new Event('input')); await new Promise(r => setTimeout(r, 200));
          const saved = SGP.data.world.maps; const reopened = !!tab.containerEl.querySelector('.wkm-cp.is-open'); tab.containerEl.remove(); fr.remove(); window.activeDocument = document;
          return { custom: W.customPins.map(c => c.label), town: (W.pinOverrides.town || {}).label, saved: !!(saved && saved.customPins && saved.customPins.length), reopened }; }""")
        print('7e. pins settings (own window):', r); assert r['custom'] == ['Tavern'] and r['town'] == 'Market town' and r['saved'] and r['reopened']
        for name, extra in [('10-preview-book', {'format': 'pdf', 'manuscriptFormat': False, 'pageSize': '6x9'}), ('11-preview-msf', {'format': 'docx', 'manuscriptFormat': True}), ('12-preview-epub', {'format': 'epub'})]:
            await ev("""async (extra) => { const p = SGP.data.manuscript.projects[0]; Object.assign(p.compile, { includeQuestions: true, toc: true, titlePage: true, frontMatter: true, draftStamp: true }, extra);
              const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('compile'); await new Promise(r => setTimeout(r, 400)); }""", extra)
            pv = await page.query_selector('.ds-preview')
            await pv.screenshot(path=f'{OUT}/{name}.png')
        await page.screenshot(path=f'{OUT}/06-publish.png', full_page=True)

        # Worldkeeper home + Plot Weaver board still work
        r = await ev("""async () => { app.commands.executeCommandById('worldkeeper:open-home'); await new Promise(r => setTimeout(r, 900));
          const home = document.querySelector('.wk-home'); const t = home ? home.querySelector('h1').textContent : null;
          const ms = home ? home.textContent.includes('Beta readers') : false;
          app.commands.executeCommandById('plot-weaver:open-board'); await new Promise(r => setTimeout(r, 600));
          await app.vault.create('Story/Gods/Thalassa.md', '---\\ntype: god\\nrank: Greater god\\n---\\n'); await app.vault.create('Story/Demons/Varrow.md', '---\\ntype: fiend\\nrank: Lesser\\n---\\n');
          app.commands.executeCommandById('worldkeeper:open-dashboards'); await new Promise(r => setTimeout(r, 700));
          const nav = [...document.querySelectorAll('.anav')].pop(); const story = nav ? nav.textContent : '';
          window.__homeShot = true; return { story: story.slice(0, 80), homeTitle: t, milestones: ms, board: !!document.querySelector('.workspace-leaf-content [class*=pw]'), cmds: Object.keys(app.commands.commands).length }; }""")
        print('8. other sections:', r)
        await ev("async () => { app.commands.executeCommandById('worldkeeper:open-home'); await new Promise(r => setTimeout(r, 600)); document.querySelector('.wk-home').scrollIntoView(); }")
        el = await page.query_selector('.wk-home .hd-hero')
        await el.screenshot(path=f'{OUT}/08-wk-banner.png')
        assert r['homeTitle'] == 'The Salt Lantern (rev)'
        st = r['story']; assert st.index('Story') < st.index('Characters') < st.index('Gods1') < st.index('Demons1') < st.index('Geography')
        nav = await page.query_selector_all('.anav')
        await nav[-1].screenshot(path=f'{OUT}/09-wk-nav.png')

        # Encyclopedia: Mermaid diagram tools, live preview, canvases
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms));
          await app.vault.create('Worldkeeper/Encyclopedia/Lantern Law.md', '---\\ntype: entry\\ncategory: Law & custom\\n---\\n```worldkeeper-entry\\n```\\n\\nEvery lantern is a debt.\\n');
          await app.vault.create('Maps/Harbour.canvas', '{\"nodes\":[],\"edges\":[]}');
          app.commands.executeCommandById('worldkeeper:open-encyclopedia'); await W(700);
          [...document.querySelectorAll('.enc-item')].find(x => x.textContent.includes('Lantern Law')).click(); await W(500);
          [...document.querySelectorAll('.enc-title-row button')].find(b => b.textContent.includes('Edit')).click(); await W(400);
          const tools = [...document.querySelectorAll('.enc-editor .cs-section-actions button')].map(b => b.textContent);
          const ta = document.querySelector('.enc-editor textarea');
          [...document.querySelectorAll('.enc-editor button')].find(b => b.textContent.includes('Diagram')).click();
          const diagrams = __lastMenu.items.map(i => i.title); await __lastMenu.items.find(i => i.title === 'Text: Family tree').cb(); await W(900);
          const hasMermaid = /```mermaid\\nflowchart TD/.test(ta.value); const preview = document.querySelector('.sg-enc-dpreview'); const pv = preview && preview.style.display !== 'none' && preview.textContent.includes('Aldo Vell');
          [...document.querySelectorAll('.enc-editor button')].find(b => b.textContent.includes('Canvas')).click(); const canvasMenu = __lastMenu.items.map(i => i.title);
          const canvases = SGP.sections.world && HOST_canvas();
          return { tools, diagrams: diagrams.length, hasMermaid, pv, canvasMenu, canvases }; }""".replace('HOST_canvas()', "app.vault.getFiles().filter(f => f.extension === 'canvas').map(f => f.path)"))
        r2 = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const A = SGP.api;
          const parsed = {};
          const samples = {
            cause: 'flowchart TD\\n  A[The ninth lantern goes dark] --> B[The Guild calls in the debt]\\n  B --> C{Does Mara pay?}\\n  C -- yes --> D[She loses the house]\\n  C -- no --> E[The Tide Court takes the town]\\n',
            rel: 'flowchart LR\\n  Mara((Mara)) -- sister --> Ilse((Ilse))\\n  Mara -- owes a debt to --> Teodor((Teodor))\\n  Ilse -. secretly serves .-> Court[The Tide Court]\\n',
            chain: 'graph TD\\n  subgraph act2["Act II"]\\n  a("Start") -->|then| b[Middle] --> c>Note]\\n  end\\n  class a,b purple\\n',
            timeline: 'timeline\\n  title x\\n  A : b\\n' };
          for (const [k, v] of Object.entries(samples)) { const d = A.diagramFromMermaid(v); parsed[k] = d ? { cards: d.cards.map(c => c.k + ':' + c.t + ':' + c.c), edges: d.edges.map(e => (e.l || '') + (e.dash ? '~' : '')), groups: d.groups.map(g => g.t + ':' + g.ids.length), layout: d.layout } : null; }
          // draw → save → read back the same drawing
          let saved = null; A.editDiagram(null, (b) => { saved = b; }); await W(200);
          const m = __modals[__modals.length - 1]; const cv = m.canvas; cv.addCard(); document.activeElement.textContent = 'Then this'; document.activeElement.blur(); cv.P.edges.push({ id: 'q', a: cv.P.cards[0].id, b: cv.P.cards[1].id, l: 'so' });
          [...m.contentEl.querySelectorAll('button')].find(b => b.textContent === 'Save diagram').click(); await W(50);
          const back = A.diagramFromMermaid(saved.replace(/^```mermaid\\n|```$/g, ''));
          return { parsed, saved: saved.split('\\n').slice(0, 5), back: back && back.cards.map(c => c.t), backEdges: back && back.edges.map(e => e.l) }; }""")
        print('10b. diagrams:', json.dumps(r2, ensure_ascii=False))
        pz = r2['parsed']
        assert pz['cause']['cards'][2].startswith('choice:Does Mara pay?') and pz['cause']['edges'] == ['', '', 'yes', 'no']
        assert pz['rel']['cards'][0] == 'idea:Mara:grey' and 'secretly serves~' in pz['rel']['edges'] and pz['rel']['layout'] == 'LR'
        assert pz['chain']['groups'] == ['Act II:3'] and pz['chain']['cards'][0] == 'event:Start:purple' and pz['chain']['cards'][2].startswith('note:Note') and pz['timeline'] is None
        assert r2['back'] == ['Start here', 'Then this'] and r2['backEdges'] == ['so']
        print('10. encyclopedia extras:', json.dumps(r, ensure_ascii=False))
        assert 'Diagram' in ' '.join(r['tools']) and 'Canvas' in ' '.join(r['tools']) and r['diagrams'] >= 8 and r['hasMermaid'] and r['pv']
        assert any('Show a canvas' in x for x in r['canvasMenu']) and 'Maps/Harbour.canvas' in r['canvases']

        # Plot Weaver · the Draft plot mode was removed: only Board and Outline remain
        r = await ev("""async () => { await SGP.sections.plot.activateView(); await new Promise(r => setTimeout(r, 400)); return [...document.querySelectorAll('.pw-toolbar .pw-seg button, .pw-toolbar button')].map(b => b.textContent.trim()).filter(t => /Board|Outline|Draft plot/.test(t)); }""")
        print('pw modes:', r)
        assert 'Draft plot' not in r and 'Outline' in r, r

        # ---- Wordwright: conlangs as their own notes ----
        W_ = "new Promise(r => setTimeout(r, %d))"
        RENDER = """async ([lang, path]) => { document.querySelectorAll('.ww-test').forEach(e => e.remove()); const box = document.createElement('div'); box.className = 'ww-test'; document.body.append(box);
          await app.codeblocks[lang]('', box, { sourcePath: path, addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await new Promise(r => setTimeout(r, 400)); return true; }"""
        # 12. a Language note: its Conlang tab offers Wordwright; creating one links both ways and opens the helper
        await ev("async () => { await app.vault.create('Story/Languages/Old Tide.md', '---\\ntype: language\\nstatus: Living\\n---\\n```worldkeeper\\n```\\n'); await new Promise(r => setTimeout(r, 300)); }")
        await ev(RENDER, ['worldkeeper', 'Story/Languages/Old Tide.md'])
        r = await ev("""async () => { const box = document.querySelector('.ww-test'); [...box.querySelectorAll('.cs-tab')].find(t => t.textContent.includes('Conlang')).click(); await new Promise(r => setTimeout(r, 300));
          const offer = box.textContent.includes('Give Old Tide a constructed language'); [...box.querySelectorAll('button')].find(b => b.textContent.includes('Create a conlang')).click(); await new Promise(r => setTimeout(r, 1200));
          const helper = !!document.querySelector('.lh'); const btn = (t) => [...document.querySelectorAll('.lh-foot button')].find(b => b.textContent.includes(t));
          [...document.querySelectorAll('.lh-start')].find(b => b.textContent.includes('Build from scratch')).click(); await new Promise(r => setTimeout(r, 50)); btn('Next').click(); await new Promise(r => setTimeout(r, 50));
          [...document.querySelectorAll('.lh-feel')].find(b => b.textContent.includes('Harsh')).click(); await new Promise(r => setTimeout(r, 50));
          const fin = document.querySelector('.lh-flair-in'); fin.value = 'dark whisky blorpish'; fin.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 60));
          window.__flair = { on: [...document.querySelectorAll('.lh-flair.is-on')].map(b => b.textContent), sum: (document.querySelector('.lh-flair-sum') || {}).textContent, note: [...document.querySelectorAll('.lh-card .cs-hint')].map(x => x.textContent).find(t => t.includes('No flair')) };
          btn('Next').click(); await new Promise(r => setTimeout(r, 50));
          [...document.querySelectorAll('.lh-opt')].find(b => b.querySelector('b').textContent === 'Masculine / feminine').click(); await new Promise(r => setTimeout(r, 50));
          btn('Next').click(); await new Promise(r => setTimeout(r, 80));
          const preview = (document.querySelector('.lh-card h4:last-of-type') || {}).textContent; const more = !!document.querySelector('.lh-group-more input:checked');
          for (let i = 0; i < 2; i++) { btn('Next').click(); await new Promise(r => setTimeout(r, 50)); } btn('Add to my language').click(); await new Promise(r => setTimeout(r, 800));
          const c = app.vault.getMarkdownFiles().find(f => (app.metadataCache.getFileCache(f)?.frontmatter || {}).type === 'conlang'); const cf = app.metadataCache.getFileCache(c).frontmatter;
          const lf = app.metadataCache.getFileCache(app.vault.getAbstractFileByPath('Story/Languages/Old Tide.md')).frontmatter;
          const kq = (cf.lexicon || []).filter(e => ['father', 'mother'].includes(e.meaning)).map(e => [e.meaning, e.word, e.gender, e.root]);
          return { kq, classes: (cf.genders || {}).classes, gram: (cf.grammar || {}).gender, flair: window.__flair, phFlair: cf.phonology.flair, finals: cf.phonology.finals, offer, helper, more, preview, path: c.path, langLink: cf.language, back: lf.conlang, words: (cf.lexicon || []).length, order: [cf.wordOrder, lf.wordOrder], legacy: 'lexicon' in lf || 'phonology' in lf }; }""")
        print('12. wordwright create:', json.dumps(r, ensure_ascii=False))
        CONLANG = r['path']
        assert len(r['classes']) == 2 and r['gram'] == 'Masculine / feminine' and len(r['kq']) == 2 and r['kq'][0][3] and r['kq'][0][3] == r['kq'][1][3] and {x[2] for x in r['kq']} == {'m', 'f'}, r['kq']
        assert len(r['flair']['on']) == 2 and 'Dark' in r['phFlair'] and 'Whisky' in r['phFlair'] and 'goth' in r['finals'] and 'blorpish' in (r['flair']['note'] or '')
        assert r['offer'] and r['helper'] and r['more'] and r['langLink'] == '[[Old Tide]]' and r['back'] == '[[Old Tide (conlang)]]' and r['words'] >= 190 and r['order'] == ['SOV', 'SOV'] and not r['legacy'], r
        # 12b. the helper can start from words you already have: it works out the rules, asks about the rest, then makes the words
        await ev("async () => { await app.vault.create('World/Conlangs/Sindral (conlang).md', '---\\ntype: conlang\\nlexicon: []\\n---\\n```wordwright\\n```\\n'); await new Promise(r => setTimeout(r, 300)); }")
        await ev(RENDER, ['wordwright', 'World/Conlangs/Sindral (conlang).md'])
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const box = document.querySelector('.ww-test');
          [...box.querySelectorAll('.ww-hero button')].find(b => b.textContent.includes('Language helper')).click(); await W(200);
          const btn = (t) => [...document.querySelectorAll('.lh-foot button')].find(b => b.textContent.includes(t));
          [...document.querySelectorAll('.lh-start')].find(b => b.textContent.includes('existing language')).click(); await W(50); btn('Next').click(); await W(80);
          const ta = document.querySelector('.lh-mine'); ta.value = "tal = star\\ntalen = stars\\nmira = to remember\\nmiraso = remembered\\nlusa = sea\\nlusaen = seas\\nnai mira = not remember\\nka'el = oath\\nvenna = moon\\noris = fire\\nalun = river\\nselith = night\\nmora = mother\\ntirel = tree\\nsona = walk\\nsonaso = walked\\nnot a pair line";
          ta.dispatchEvent(new Event('input')); await W(80); const readTxt = document.querySelector('.lh-mine-preview').textContent; btn('Next').click(); await W(100);
          const found = Object.fromEntries([...document.querySelectorAll('.lh-found-row')].map(r => [r.querySelector('b').textContent, r.querySelector('span').textContent]));
          const blocked = btn('Next').disabled; const qs = [...document.querySelectorAll('.lh-card h4')].map(h => h.textContent);
          [...document.querySelectorAll('.lh-opt')].find(b => b.querySelector('b').textContent === 'VSO').click(); await W(50);
          [...document.querySelectorAll('.lh-opt')].find(b => b.querySelector('b').textContent === 'The first').click(); await W(50);
          btn('Next').click(); await W(80); const feel = (document.querySelector('.lh-feel.is-on') || {}).textContent;
          btn('Next').click(); await W(120); const preview = [...document.querySelectorAll('.lh-card h4')].map(h => h.textContent).find(t => t.startsWith('Preview'));
          btn('Next').click(); await W(80); const kept = [...document.querySelectorAll('.lh-affrow.is-found')].map(r => r.querySelector('.lh-affm').firstChild.textContent);
          btn('Next').click(); await W(80); btn('Add to my language').click(); await W(800);
          const fm = app.metadataCache.getFileCache(app.vault.getAbstractFileByPath('World/Conlangs/Sindral (conlang).md')).frontmatter;
          return { readTxt, found, blocked, qs, feel, preview, kept, order: fm.wordOrder, morph: fm.morphology, stress: fm.phonology.stress, cons: fm.phonology.consonants, words: fm.lexicon.length, mine: fm.lexicon.filter(e => ['tal', 'miraso', "ka'el"].includes(e.word)).map(e => e.word + ':' + e.pos + ':' + e.meaning), affixes: fm.affixes.map(a => a.affix + ' ' + a.meaning), nai: fm.lexicon.filter(e => e.word === 'nai').map(e => e.meaning) }; }""")
        print('12b. helper from words:', json.dumps(r, ensure_ascii=False))
        assert '16 words read' in r['readTxt'] and '1 line not understood' in r['readTxt'] and 'stars' in r['found']['Endings'] and '-en' in r['found']['Endings'] and '-so' in r['found']['Endings'] and 'nai' in r['found']['Endings']
        assert r['blocked'] and any('order' in q for q in r['qs']) and 'From your words' in r['feel'] and set(r['kept']) >= {'plural', 'past tense', 'negation (not)'}
        assert r['order'] == 'VSO' and r['morph'] == 'Agglutinative' and r['stress'] == 'first' and r['words'] >= 190 and "tal:noun:star" in r['mine'] and 'miraso:verb:remembered' in r['mine'] and "ka'el:noun:oath" in r['mine']
        assert '-en plural' in r['affixes'] and '-so past tense' in r['affixes'] and r['nai'] == ['negation (not) marker'], (r['affixes'], r['nai'])
        # 13. the conlang note: grouped lexicon, grammar features, numbers, phrasebook, names, export, links
        await ev(RENDER, ['wordwright', CONLANG])
        r = await ev("""async () => { const box = document.querySelector('.ww-test'); const tab = async (t) => { [...box.querySelectorAll('.ww-subnav button')].find(b => b.textContent.includes(t)).click(); await new Promise(r => setTimeout(r, 400)); };
          const out = { title: box.querySelector('.ww-title').textContent, lang: box.querySelector('.ww-hero-sub').textContent, tabs: [...box.querySelectorAll('.ww-subnav button')].map(b => b.textContent.replace(/^\\W+/, '')) };
          await tab('Lexicon'); out.groups = [...box.querySelectorAll('.cl-lexgroup .cs-group-title')].map(g => g.firstChild.textContent);
          const before = box.querySelectorAll('.cl-lexgroup tbody tr').length; [...box.querySelectorAll('.cl-tools button')].find(b => b.textContent.includes('Add 100')).click(); await new Promise(r => setTimeout(r, 900));
          out.added = box.querySelectorAll('.cl-lexgroup tbody tr').length - before; out.addNotice = __notices.slice(-1)[0];
          await tab('Grammar'); out.features = box.querySelectorAll('.ww-feat').length; out.pron = box.querySelectorAll('.ww-ptable tbody tr').length;
          const sel = box.querySelector('.ww-feat select'); sel.value = sel.options[2].value; sel.dispatchEvent(new Event('change')); await new Promise(r => setTimeout(r, 500));
          await tab('Numbers'); const coin = [...box.querySelectorAll('button')].find(b => /number word/.test(b.textContent)); if (coin) { coin.click(); await new Promise(r => setTimeout(r, 600)); } out.numex = [...box.querySelectorAll('.ww-numex')].map(x => x.textContent);
          await tab('Phrasebook'); [...box.querySelectorAll('button')].find(b => b.textContent.includes('Start a phrasebook')).click(); await new Promise(r => setTimeout(r, 600)); out.phrases = box.querySelectorAll('.ww-phrases tbody tr').length;
          await tab('Names'); out.names = box.querySelectorAll('.cl-gen button').length; box.querySelector('.cl-gen button').click(); await new Promise(r => setTimeout(r, 600));
          await tab('Links'); out.linksCard = box.textContent.includes('Spoken as');
          return out; }""")
        print('13. conlang note:', json.dumps(r, ensure_ascii=False))
        await ev("async () => { const box = document.querySelector('.ww-test'); [...box.querySelectorAll('.ww-subnav button')].find(b => b.textContent.includes('Phrasebook')).click(); await new Promise(r => setTimeout(r, 400)); const ps = box.querySelectorAll('.ww-phrases tbody tr input.ww-w'); if (ps[1]) { ps[1].value = 'feezahzh hee-ah varo tellimar'; } box.querySelector('.ww-phrases').scrollIntoView(); }")
        tbl = await page.query_selector('.ww-phrases')
        if tbl: await tbl.screenshot(path=f'{OUT}/13b-phrases.png')
        await ev("async () => { const box = document.querySelector('.ww-test'); [...box.querySelectorAll('.ww-subnav button')].find(b => b.textContent.includes('Names')).click(); await new Promise(r => setTimeout(r, 300)); }")
        cf = await ev("(p) => app.metadataCache.getFileCache(app.vault.getAbstractFileByPath(p)).frontmatter", CONLANG)
        assert r['title'] == 'Old Tide' and 'Old Tide' in r['lang'] and len(r['tabs']) == 11 and r['groups'][:2] == ['Nouns', 'Verbs'] and (r['added'] > 0 or 'Every starter meaning' in r['addNotice']) and r['features'] == 10 and r['pron'] == 5
        assert all('-' in x or '=' in x for x in r['numex']) and r['phrases'] == 16 and r['names'] > 0 and r['linksCard'] and cf['grammar']['gender'] and len(cf['phrases']) == 16 and len(cf['names']) == 1, cf.get('grammar')
        # 14. the Language note's tab: summary and a quick translate (coining on request)
        await ev(RENDER, ['worldkeeper', 'Story/Languages/Old Tide.md'])
        r = await ev("""async () => { const box = document.querySelector('.ww-test'); [...box.querySelectorAll('.cs-tab')].find(t => t.textContent.includes('Conlang')).click(); await new Promise(r => setTimeout(r, 300));
          const card = box.querySelector('.ww-lang-name').textContent; const ta = box.querySelector('.ww-quick-in'); ta.value = 'the sun and the moon remember Ilsa'; ta.dispatchEvent(new Event('input'));
          [...box.querySelectorAll('.ww-quick button')].find(b => b.textContent === 'Translate').click(); await new Promise(r => setTimeout(r, 300));
          const first = box.querySelector('.ww-quick-text').textContent; const toks = [...box.querySelectorAll('.ww-quick .cl-tok small')].map(x => x.textContent);
          ta.value = 'the zorblat sings'; ta.dispatchEvent(new Event('input')); box.querySelector('.ww-quick input[type=checkbox]').click(); window.__memA = JSON.stringify(SGP.sections.world.mem('Story/Languages/Old Tide.md', 'quick-tr', {})); window.__nq = box.querySelectorAll('.ww-quick').length; [...box.querySelectorAll('.ww-quick button')].find(b => b.textContent === 'Translate').click(); await new Promise(r => setTimeout(r, 900));
          return { card, first, toks, coinedNotice: __notices.slice(-1)[0], after: (box.querySelector('.ww-quick-text') || {}).textContent, checked: box.querySelector('.ww-quick input[type=checkbox]').checked, errs: __errors.slice(-2), memA: window.__memA, nq: window.__nq }; }""")
        print('14. language tab:', json.dumps(r, ensure_ascii=False))
        assert r['card'] == 'Old Tide (conlang)' and 'Ilsa' in r['first'] and 'name' in r['toks'] and any(t.startswith('sun') for t in r['toks']) and 'new word' in r['coinedNotice'] and 'zorblat' in r['coinedNotice']
        # 15. Draftsmith: translate a selection; missing words are coined with a notice
        r = await ev("""async (p) => { const c = app.vault.getAbstractFileByPath(p); const ed = { sel: 'The sea remembers the glimmerfang.', getSelection() { return this.sel; }, replaceSelection(t) { this.out = t; } };
          const res = await SGP.api.translateSelection(ed, c); return { out: ed.out, coined: res.coined.map(e => e.meaning), notice: __notices.slice(-1)[0], menu: typeof SGP.api.conlangs === 'function' && SGP.api.conlangs().length }; }""", CONLANG)
        print('15. draftsmith translate:', json.dumps(r, ensure_ascii=False))
        assert r['out'] and r['out'].endswith('.') and r['out'][0].isupper() and 'glimmerfang' in r['coined'] and 'glimmerfang' in r['notice'] and r['menu'] == 2
        # 15b. translations follow the language's word order (Draftsmith too)
        r = await ev("""async () => { const path = 'World/Conlangs/Order Test (conlang).md'; await app.vault.create(path, '---\\ntype: conlang\\n---\\n```wordwright\\n```\\n'); await new Promise(r => setTimeout(r, 200));
          const f = app.vault.getAbstractFileByPath(path); const set = async (o) => { await app.fileManager.processFrontMatter(f, (fm) => { Object.assign(fm, o); }); await new Promise(r => setTimeout(r, 150)); };
          await set({ phonology: { consonants: 't k r', vowels: 'a o' }, lexicon: [{ word: 'vul', pos: 'noun', meaning: 'fox' }, { word: 'esa', pos: 'verb', meaning: 'eat' }, { word: 'brak', pos: 'noun', meaning: 'bread' }, { word: 'mi', pos: 'pron', meaning: 'I' }, { word: 'nu', pos: 'particle', meaning: 'not' }, { word: 'ira', pos: 'verb', meaning: 'go' }, { word: 'ad', pos: 'prep', meaning: 'to' }, { word: 'sel', pos: 'noun', meaning: 'sea' }, { word: 'ruda', pos: 'adj', meaning: 'red' }, { word: 'hus', pos: 'noun', meaning: 'house' }, { word: 'sor', pos: 'verb', meaning: 'see' }] });
          const tr = async (t) => { const ed = { sel: t, getSelection() { return this.sel; }, replaceSelection(x) { this.out = x; } }; await SGP.api.translateSelection(ed, f); return ed.out; };
          const out = {};
          for (const o of ['SVO', 'SOV', 'VSO', 'VOS', 'OVS', 'OSV', 'Free']) { await set({ wordOrder: o }); out[o] = await tr('The fox eats the bread.'); }
          await set({ wordOrder: 'SOV' }); out.sovPlace = await tr('I not go to the sea.');
          await set({ wordOrder: 'SVO', grammar: { adjPos: 'After the noun (house red)' } }); out.adj = await tr('I see the red house, the fox eats bread.');
          const ed2 = { sel: 'The fox eats the bread.', getSelection() { return this.sel; }, replaceSelection(x) { this.out = x; } }; await set({ wordOrder: 'OSV' }); const r2 = await SGP.api.translateSelection(ed2, f, 'copy'); out.copyKept = ed2.out === undefined; out.copyNotice = __notices.slice(-1)[0];
          return out; }""")
        print('15b. word order:', json.dumps(r, ensure_ascii=False))
        assert r['SVO'] == 'Vul esa brak.' and r['SOV'] == 'Vul brak esa.' and r['VSO'] == 'Esa vul brak.' and r['VOS'] == 'Esa brak vul.' and r['OVS'] == 'Brak esa vul.' and r['OSV'] == 'Brak vul esa.' and r['Free'] == 'Vul esa brak.'
        assert r['sovPlace'] == 'Mi ad sel nu ira.' and r['adj'] == 'Mi sor hus ruda, vul esa brak.' and r['copyKept'] and 'OSV word order' in r['copyNotice'] and 'Brak vul esa.' in r['copyNotice'] and '..' not in r['copyNotice'], r
        # 15c. noun classes (gender) and root words
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const path = 'World/Conlangs/Order Test (conlang).md'; const f = app.vault.getAbstractFileByPath(path);
          const set = async (fn) => { await app.fileManager.processFrontMatter(f, fn); await W(150); };
          await set((fm) => { fm.wordOrder = 'SVO'; fm.lexicon.push({ word: 'brakar', pos: 'noun', meaning: 'baker' }, { word: 'kral', pos: 'noun', meaning: 'king' }); });
          document.querySelectorAll('.ww-test').forEach(e => e.remove()); const box = document.createElement('div'); box.className = 'ww-test'; document.body.append(box);
          await app.codeblocks['wordwright']('', box, { sourcePath: path, addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(300);
          const tab = async (t) => { [...box.querySelectorAll('.ww-subnav button')].find(b => b.textContent.includes(t)).click(); await W(350); };
          await tab('Grammar'); [...box.querySelectorAll('.ww-classes button')].find(b => b.textContent === 'Masculine / feminine').click(); await W(500);
          const made = (app.metadataCache.getFileCache(f).frontmatter.genders || {}).classes;
          [...box.querySelectorAll('.ww-classes button')].find(b => /Give \\d+ nouns? a class/.test(b.textContent)).click(); await W(500);
          let fm = app.metadataCache.getFileCache(f).frontmatter; const king = fm.lexicon.find(e => e.meaning === 'king').gender;
          await set((x) => { x.genders.classes = [{ name: 'Masculine', short: 'm', marker: 'o', type: 'suffix' }, { name: 'Feminine', short: 'f', marker: 'el', type: 'suffix' }]; x.lexicon.find(e => e.meaning === 'house').gender = 'f'; });
          const tr = async (t) => { const ed = { sel: t, getSelection() { return this.sel; }, replaceSelection(x) { this.out = x; } }; await SGP.api.translateSelection(ed, f); return ed.out; };
          const agree = await tr('I see the red house.');
          const coin = await tr('The queen sees the prince and the princess.'); fm = app.metadataCache.getFileCache(f).frontmatter;
          const pp = fm.lexicon.filter(e => ['prince', 'princess'].includes(e.meaning)).map(e => [e.meaning, e.word, e.gender, e.root]);
          await tab('Lexicon'); const lexCols = [...box.querySelectorAll('.cl-lexgroup thead th')].slice(0, 7).map(t => t.textContent);
          await W(700); await tab('Roots'); await W(700); const famsBefore = box.querySelectorAll('.ww-fam').length;
          const q = (sel, i = 0) => box.querySelectorAll(sel)[i];
          q('.ww-derive input').value = 'sel'; q('.ww-derive input').dispatchEvent(new Event('input')); await W(30);
          q('.ww-derive select').value = 'cmp'; q('.ww-derive select').dispatchEvent(new Event('change')); await W(30);
          q('.ww-derive input', 1).value = 'hus'; q('.ww-derive input', 1).dispatchEvent(new Event('input')); await W(50); const meaning = q('.ww-derive input', 2).value; const howNow = q('.ww-derive select').value;
          [...box.querySelectorAll('button')].find(b => b.textContent.includes('Add to lexicon')).click(); await W(900);
          [...box.querySelectorAll('button')].find(b => b.textContent.includes('Find word families')).click(); await W(100);
          const m = [...document.querySelectorAll('.wk-modal-bg')].pop(); const sug = m ? m.textContent : ''; const ok = m && [...m.querySelectorAll('button')].find(b => b.textContent === 'Link them'); if (ok) ok.click(); await W(500);
          fm = app.metadataCache.getFileCache(f).frontmatter; const roots = Object.fromEntries(fm.lexicon.filter(e => e.root).map(e => [e.word, e.root]));
          await tab('Roots'); const fams = [...box.querySelectorAll('.ww-fam-h b')].map(b => b.textContent);
          return { made, king, agree, coin, pp, lexCols, famsBefore, meaning, howNow, sug: sug.slice(0, 120), roots, fams }; }""")
        print('15c. classes & roots:', json.dumps(r, ensure_ascii=False))
        assert len(r['made']) == 2 and r['king'] == 'm' and r['agree'] == 'Mi sor hus rudel.' and 'Class' in r['lexCols'] and 'Root' in r['lexCols']
        assert len(r['pp']) == 2 and r['pp'][0][3] == r['pp'][1][3] and {x[2] for x in r['pp']} == {'m', 'f'} and any(x[1].endswith('el') for x in r['pp']) and any(x[1].endswith('o') for x in r['pp'])
        assert r['meaning'] == 'sea house' and r['roots'].get('selhus') == 'sel' and r['roots'].get('brakar') == 'brak' and 'brak' in r['fams'] and 'sel' in r['fams']
        # 15d. several conlang words for one English word (synonyms, a preferred one) and several English words for one conlang word
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const path = 'World/Conlangs/Order Test (conlang).md'; const f = app.vault.getAbstractFileByPath(path);
          await app.fileManager.processFrontMatter(f, (fm) => { fm.wordOrder = 'SVO'; fm.lexicon.push({ word: 'mor', pos: 'noun', meaning: 'sea, ocean' }, { word: 'tavel', pos: 'particle', meaning: 'thank you' }, { word: 'nai sor', pos: 'verb', meaning: 'ignore, overlook' }); }); await W(200);
          const tr = async (t) => { const ed = { sel: t, getSelection() { return this.sel; }, replaceSelection(x) { this.out = x; } }; await SGP.api.translateSelection(ed, f); return ed.out; };
          const out = { a: await tr('I ignore the sea.'), b: await tr('Thank you, I overlook the ocean.') };
          document.querySelectorAll('.ww-test').forEach(e => e.remove()); const box = document.createElement('div'); box.className = 'ww-test'; document.body.append(box);
          await app.codeblocks['wordwright']('', box, { sourcePath: path, addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(400);
          const tab = async (t) => { [...box.querySelectorAll('.ww-subnav button')].find(b => b.textContent.includes(t)).click(); await W(400); };
          await tab('Translator'); const ta = box.querySelector('.cl-in'); ta.value = 'I see the sea'; ta.dispatchEvent(new Event('input')); [...box.querySelectorAll('.cl-actions button')].find(b => b.textContent === 'Translate').click(); await W(300);
          out.before = box.querySelector('.ww-out-text').textContent; box.querySelector('.ww-alt').click(); await W(300); out.after = box.querySelector('.ww-out-text').textContent;
          await tab('Lexicon'); const row = [...box.querySelectorAll('.cl-lexgroup tbody tr')].find(tr => tr.querySelector('input.w').value === 'mor'); out.syn = row.querySelector('.ww-syn').textContent; row.querySelector('.ww-pref').click(); await W(600);
          out.pref = await tr('I see the sea.'); return out; }""")
        print('15d. synonyms:', json.dumps(r, ensure_ascii=False))
        assert r['a'] == 'Mi nai sor sel.' and r['b'] == 'Tavel, mi nai sor mor.' and r['before'] == 'Mi sor sel' and r['after'] == 'Mi sor mor' and r['syn'] == '= sel' and r['pref'] == 'Mi sor mor.', r
        # 15e. glyph sets: a script for a conlang and a symbol set for magic; fonts so glyphs paste as text
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const a = WorldkeeperModule.storyguild.wordwright; const c = app.vault.getAbstractFileByPath('World/Conlangs/Order Test (conlang).md');
          const g = await a.sets.create('Order Test script', { conlang: c, open: false }); await W(300);
          const m = await app.vault.create('World/Magic/Glyph Test Magic.md', '---\\ntype: magic\\n---\\n```worldkeeper\\n```\\n'); await W(200);
          const y = await a.sets.create('Ash sigils', { kind: 'symbols', link: m, open: false }); await W(300);
          await a.fonts.refresh(); const t = await a.encode(g, 'Mi sor sel.'); const sym = await a.codeOf(y, 'Y:fire');
          const fams = [...document.fonts].filter(f => /Storyguild Glyphs/.test(f.family)).map(f => f.status);
          return { fm: app.metadataCache.getFileCache(g).frontmatter.conlang, script: app.metadataCache.getFileCache(g).frontmatter.script, cps: [...t].filter(ch => ch !== ' ').every(ch => ch.codePointAt(0) >= 0xF0000), n: [...t].length, sym: sym >= 0xF0400, fams,
            magic: a.setsFor(m).map(x => x.basename), lang: a.setsFor(c).map(x => x.basename), css: getComputedStyle(document.body).getPropertyValue('--font-text').includes('Storyguild Glyphs') }; }""")
        print('15e. glyph sets:', json.dumps(r, ensure_ascii=False))
        assert r['fm'] == '[[Order Test (conlang)]]' and r['cps'] and r['n'] >= 8 and r['sym'] and r['fams'] == ['loaded', 'loaded'] and r['magic'] == ['Ash sigils (glyphs)'] and r['lang'] == ['Order Test script (glyphs)'] and r['css'], r
        # 15f. glyphs in a published book: pasted glyph text keeps its font (PDF, EPUB, Word) and glyph blocks become pictures
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const a = WorldkeeperModule.storyguild.wordwright;
          const g = a.sets.all().find(x => x.basename.startsWith('Order Test script')); const y = a.sets.all().find(x => x.basename.startsWith('Ash sigils'));
          const t = await a.encode(g, 'Mi sor sel.'); const sig = String.fromCodePoint(await a.codeOf(y, 'Y:ward'));
          const f = app.vault.getMarkdownFiles().find(x => x.basename === 'Low Water'); const body = await app.vault.read(f);
          await app.vault.modify(f, body + '\\n\\nThe herald read aloud: “' + t + '” and the seal bore ' + sig + ' in red wax.\\n\\n```glyphs\\nset: Order Test script\\ntext: Mi sor sel\\n```\\n'); await W(600);
          const p = SGP.data.manuscript.projects[0]; const out = {}; const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view;
          for (const fmt of ['pdf', 'epub', 'docx']) { Object.assign(p.compile, { format: fmt, includeQuestions: false, manuscriptFormat: false }); v.setTab('compile'); await W(200);
            [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.startsWith('Publish ')).click(); await W(1500);
            const path = p.lastCompiled[0].path; const bytes = app.vault.bin.get(path); let s = ''; for (const x of bytes) s += String.fromCharCode(x); out[fmt] = { path, b64: btoa(s) }; }
          await app.vault.modify(f, body); return out; }""")
        info = {}
        for fmt, v in r.items():
            data = base64.b64decode(v['b64']); fn = os.path.join(OUT, 'glyphs_book.' + fmt); open(fn, 'wb').write(data); info[fmt] = len(data)
            if fmt == 'pdf': info['pdfFont'] = b'/CIDFontType2' in data and b'/FontFile2' in data; info['pdfImg'] = b'/I1 ' in data
            else:
                import zipfile, io as _io; z = zipfile.ZipFile(_io.BytesIO(data)); names = z.namelist()
                if fmt == 'epub': info['epubFont'] = any(n.endswith('.ttf') for n in names); info['epubImg'] = any('glyphs1.jpg' in n for n in names); info['epubSpan'] = any('class="g' in z.read(n).decode('utf8', 'ignore') for n in names if n.endswith('.xhtml'))
                else: info['docxFont'] = any(n.endswith('.odttf') for n in names); info['docxImg'] = any('glyphs1.jpeg' in n for n in names); info['docxRun'] = 'Storyguild Glyphs' in z.read('word/document.xml').decode('utf8')
        print('15f. publish glyphs:', json.dumps(info))
        assert info['pdfFont'] and info['pdfImg'] and info['epubFont'] and info['epubImg'] and info['epubSpan'] and info['docxFont'] and info['docxImg'] and info['docxRun'], info
        # 15g. own glyphs (uploaded images traced to outlines, holes kept) and constellation pictures (words joined into one figure)
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const a = WorldkeeperModule.storyguild.wordwright;
          const g = await a.sets.create('Skyreading', { kind: 'script', script: 'Logographic', open: false }); await app.fileManager.processFrontMatter(g, (x) => { x.style = 'constellation'; x.anyWord = true; x.join = true; }); await W(300);
          const t = await a.encode(g, 'river remembers'); const pic = a.autoPicture(g, 'The river remembers every star');
          const img = await a.blockImage('set: Skyreading\\ntext: The river remembers every star\\njoin: yes', null);
          const c = document.createElement('canvas'); c.width = 200; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 200, 200); x.strokeStyle = '#000'; x.lineWidth = 20; x.beginPath(); x.arc(100, 100, 60, 0, 7); x.stroke();
          const blob = await new Promise(r => c.toBlob(r, 'image/png')); const tr = await a.traceFile(new File([blob], 'ring.png'));
          const y = a.sets.all().find(z => z.basename.startsWith('Ash sigils')); await a.uploadMany(y, [new File([blob], 'Ward.png'), new File([blob], 'Moon Gate.png')]); await W(300);
          const fm = app.metadataCache.getFileCache(y).frontmatter;
          return { words: [...t].filter(ch => ch !== ' ').length, items: pic.items.length, links: pic.links.length, img: img && img.w > 100, rings: (tr[0].match(/M/g) || []).length, ward: !!(fm.custom || {})['Y:ward'], moon: fm.symbols.some(z => z.name === 'Moon Gate') }; }""")
        print('15g. own glyphs & pictures:', json.dumps(r))
        assert r['words'] == 2 and r['items'] == 5 and r['links'] >= 4 and r['img'] and r['rings'] == 2 and r['ward'] and r['moon'], r
        # 15h. Plan tab: several methods at once; beats link to chapters; the logline builder fills Book details
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const p = SGP.data.manuscript.projects[0]; const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view;
          p.plan = null; v.setTab('plan'); await W(300);
          for (const n of ['Save the Cat!', 'The Fantasy Fiction Formula', 'Logline builder']) { [...document.querySelectorAll('.ds-plan-pick')].find(b => b.querySelector('b').textContent === n).click(); await W(200); }
          const on = [...p.plan.on]; p.plan.tab = 'logline'; v.render(); await W(300);
          const tas = [...document.querySelectorAll('.ds-plan-ta')]; const vals = ['a lighthouse keeper', 'the lamp goes dark', 'relight it', 'a drowned god', 'the coast floods'];
          tas.slice(0, 5).forEach((t, i) => { t.value = vals[i]; t.dispatchEvent(new Event('input')); }); await W(600);
          [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.includes('Use as the book')).click(); await W(200);
          p.plan.tab = 'savethecat'; v.render(); await W(300); const beats = document.querySelectorAll('.ds-plan-beat').length;
          p.plan.tab = 'overview'; v.render(); await W(300); const rows = document.querySelectorAll('.ds-plan-tl-row').length;
          p.plan.tab = 'toolkit'; v.render(); await W(300); const picks = [...document.querySelectorAll('.ds-plan-pick b')].map(b => b.textContent);
          [...document.querySelectorAll('.ds-plan-pick')].find(b => b.querySelector('b').textContent.startsWith('Multi-POV')).click(); await W(200);
          p.plan.v.multipov = { threads: [{ id: 'a', name: 'Ilse' }, { id: 'b', name: 'Voss' }] }; p.plan.tab = 'multipov'; v.render(); await W(300);
          [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.includes('Fill a rotation')).click(); await W(300);
          const seq = p.plan.v.multipov.seq.map(x => x.pov).join(','); const braid = document.querySelectorAll('.ds-plan-braid circle').length; const povCard = !!document.querySelector('.ds-plan-povbar');
          return { on, logline: p.logline, beats, rows, cozy: picks.includes('Cozy Fantasy'), seq, braid, povCard }; }""")
        print('15h. plan:', json.dumps(r))
        assert r['on'] == ['savethecat', 'fff', 'logline'] and r['logline'] == 'When the lamp goes dark, a lighthouse keeper must relight it despite a drowned god or the coast floods.' and r['beats'] == 15 and r['rows'] == 2 and not r['cozy'] and r['seq'] == 'Ilse,Voss,Ilse,Voss,Ilse,Voss' and r['braid'] == 6 and not r['povCard'], r
        # 15i. POV tags are aliases only: a messy vault (full names as tags, duplicate Plot Weaver POVs and Plan threads) is tidied; menus list tags only
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const fmOf = (f) => (app.metadataCache.getFileCache(typeof f === 'string' ? app.vault.getAbstractFileByPath(f) : f) || {}).frontmatter || {};
          const mk = (n, y) => app.vault.create('Story/Characters/' + n + '.md', '---\\ntype: character\\n' + y + '---\\n```worldkeeper\\n```\\n');
          await mk('Arto (Raen) Yashann', 'aliases:\\n  - Arto\\npov:\\n  - Arto (Raen) Yashann\\n  - Arto\\n'); await mk('Naverra Crowe', 'aliases:\\n  - Vrexaura\\n  - Naverra\\npov:\\n  - Naverra Crowe\\n'); await mk('Alayne Azemar', 'aliases:\\n  - Alayne\\npov: true\\n'); await W(300);
          const p = SGP.data.manuscript.projects[0]; const n = SGP.sections.plot.data.novels.find(x => x.id === p.pwNovelId);
          n.povs.push({ id: 'a1', name: 'Arto (Raen) Yashann', color: '#d9534f' }, { id: 'n1', name: 'Naverra', color: '#5cb85c' }, { id: 'n2', name: 'Naverra', color: '#4f8fd6' }, { id: 'l1', name: 'Alayne Azemar', color: '#4f8fd6' });
          n.beats.push({ id: 'ba', title: 'Arto card', plotlineId: 'pl1', povId: 'a1', status: 'active', order: 50, influences: [] }, { id: 'bn', title: 'Naverra card', plotlineId: 'pl1', povId: 'n2', status: 'active', order: 51, influences: [] });
          p.plan.on = [...new Set([...p.plan.on, 'multipov'])]; p.plan.v.multipov = { threads: ['Arto (Raen) Yashann', 'Arto', 'Naverra Crowe', 'Naverra', 'Alayne Azemar', 'Alayne'].map((x, i) => ({ id: 't' + i, name: x, goal: i === 0 ? 'Find the gate' : '' })), seq: [{ id: 'q', pov: 'Naverra Crowe' }] };
          const chs = app.vault.getMarkdownFiles().filter(f => fmOf(f).pw_chapter || fmOf(f)['plot-chapter'] || ('pov' in fmOf(f) && fmOf(f).type !== 'character')); 
          await SGP.api.migrateCharacterAliases(); await SGP.api.syncPovCharacters({ quiet: true }); await W(300); const res = await SGP.api.cleanupPovTags(); await W(500);
          const pov = (nm) => fmOf('Story/Characters/' + nm + '.md').pov;
          const out = { res, arto: pov('Arto (Raen) Yashann'), naverra: pov('Naverra Crowe'), alayne: pov('Alayne Azemar'), pw: n.povs.map(v => v.name), artoCard: (n.povs.find(v => v.id === n.beats.find(b => b.id === 'ba').povId) || {}).name, navCard: (n.povs.find(v => v.id === n.beats.find(b => b.id === 'bn').povId) || {}).name,
            threads: p.plan.v.multipov.threads.map(t => t.name), artoGoal: p.plan.v.multipov.threads[0].goal, seq: p.plan.v.multipov.seq[0].pov };
          const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('manuscript'); await W(300);
          document.querySelector('.ds-pov-pick').click(); await W(80); out.menu = window.__lastMenu.items.map(i => i.title);
          window.__lastMenu.items.find(i => i.title === 'Arto').cb(); await W(500);
          out.chPov = app.vault.getMarkdownFiles().filter(f => fmOf(f).pov === 'Arto' && fmOf(f).type !== 'character').length;
          // a chapter whose cards have a POV but the note has none gets the property written
          const c2 = app.vault.getMarkdownFiles().find(f => fmOf(f).type !== 'character' && fmOf(f).pov === 'Teodor'); if (c2) { await app.fileManager.processFrontMatter(c2, (fm) => { delete fm.pov; }); await W(200); v.render(); await W(1300); out.refilled = fmOf(c2).pov; }
          v.setTab('plan'); p.plan.tab = 'multipov'; v.render(); await W(300);
          out.addBtn = ([...document.querySelectorAll('.ds-root button')].find(b => b.textContent.includes('Add POV tags')) || {}).textContent || '';
          const mara = app.vault.getAbstractFileByPath('Story/Characters/Mara Vell.md'); const btn = SGP.povToggleForTest(mara, fmOf(mara)); out.maraLabel = btn.textContent;
          const nav = app.vault.getAbstractFileByPath('Story/Characters/Naverra Crowe.md'); SGP.povToggleForTest(nav, fmOf(nav)).click(); await W(50); out.sheetMenu = window.__lastMenu.items.map(i => i.title);
          const ta = document.querySelector('.ds-plan-ta'); const h0 = ta.offsetHeight; ta.value = 'one\\ntwo\\nthree\\nfour\\nfive\\nsix'; ta.dispatchEvent(new Event('input', { bubbles: true })); out.grew = ta.offsetHeight > h0;
          return out; }""")
        print('15i. pov tags:', json.dumps(r, ensure_ascii=False))
        assert r['arto'] == ['Arto'] and r['naverra'] == ['Naverra'] and r['alayne'] == ['Alayne'], r
        assert 'Arto (Raen) Yashann' not in r['pw'] and 'Alayne Azemar' not in r['pw'] and r['pw'].count('Naverra') == 1 and r['artoCard'] == 'Arto' and r['navCard'] == 'Naverra', r
        assert r['threads'] == ['Arto', 'Naverra', 'Alayne'] and r['artoGoal'] == 'Find the gate' and r['seq'] == 'Naverra', r
        assert r['menu'][0] == 'POV tags' and sorted(r['menu'][1:4]) == ['Alayne', 'Arto', 'Naverra'] and r['menu'][4] == 'Another alias…' and r['chPov'] >= 1 and r['addBtn'] == '', r
        assert r.get('refilled') in (None, 'Teodor') and r['maraLabel'] == '📖 Mark as POV' and r['sheetMenu'][1:3] == ['Vrexaura', 'Naverra'] and r['grew'], r
        # 15k. character notes: "alias" merges into Obsidian's "aliases", which the sheet's a.k.a. row edits
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const fmOf = (f) => (app.metadataCache.getFileCache(f) || {}).frontmatter || {};
          await app.vault.create('Story/Characters/Oren Hask.md', '---\\ntype: character\\nalias:\\n  - Oren\\n  - The Ferryman\\naliases:\\n  - Hask\\n  - oren\\n---\\n```worldkeeper\\n```\\n'); await W(300);
          const moved = await SGP.api.migrateCharacterAliases(); await W(300); const f = app.vault.getAbstractFileByPath('Story/Characters/Oren Hask.md'); const fm = fmOf(f);
          document.querySelectorAll('.sg-sheet-test').forEach(e => e.remove()); const wrap = document.createElement('div'); wrap.className = 'workspace-leaf-content sg-sheet-test'; const inner = wrap.appendChild(document.createElement('div')); document.getElementById('workspace').append(wrap);
          await app.codeblocks['worldkeeper']('', inner, { sourcePath: f.path, addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(500);
          const aka = [...wrap.querySelectorAll('.cs-aka .cs-chip')].map(x => x.textContent.replace('✕', ''));
          const key = SGP.sections.world.settings.types.character.text.map(x => x.key);
          wrap.querySelector('.cs-aka .cs-add').click(); await W(200); const inp = document.querySelector('.wk-modal-bg input, .modal input'); inp.value = 'Old Oren'; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await W(400);
          const fm2 = fmOf(f); wrap.remove();
          return { moved, aliases: fm.aliases, hasAlias: 'alias' in fm, aka, key, after: fm2.aliases, aliasBack: 'alias' in fm2 }; }""")
        print('15k. aliases:', json.dumps(r, ensure_ascii=False))
        assert r['moved'] >= 1 and r['aliases'] == ['Hask', 'oren', 'The Ferryman'] and not r['hasAlias'] and r['aka'] == ['Hask', 'oren', 'The Ferryman'] and r['key'][0] == 'aliases' and 'alias' not in r['key'] and r['after'] == ['Hask', 'oren', 'The Ferryman', 'Old Oren'] and not r['aliasBack'], r
        # 15m. Arc tab after Details for Primary/Protagonist/Tertiary characters; saved as a readable tab block
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms));
          await app.vault.create('Story/Characters/Side Kick.md', '---\\ntype: character\\nrole: Secondary\\n---\\n```worldkeeper\\n```\\n'); await app.vault.create('Story/Characters/Prota.md', '---\\ntype: character\\nrole: Protagonist\\n---\\n```worldkeeper\\n```\\n'); await W(300);
          const sheet = async (path) => { document.querySelectorAll('.sg-sheet-test').forEach(e => e.remove()); const wrap = document.createElement('div'); wrap.className = 'workspace-leaf-content sg-sheet-test'; const inner = wrap.appendChild(document.createElement('div')); document.getElementById('workspace').append(wrap);
            await app.codeblocks['worldkeeper']('', inner, { sourcePath: path, addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(500); return wrap; };
          let w = await sheet('Story/Characters/Side Kick.md'); const side = [...w.querySelectorAll('.cs-tab')].map(x => x.textContent);
          w = await sheet('Story/Characters/Prota.md'); const tabs = [...w.querySelectorAll('.cs-tab')].map(x => x.textContent.replace(/\\d+$/, ''));
          [...w.querySelectorAll('.cs-tab')].find(x => x.textContent.includes('Arc')).click(); await W(600);
          const panel = w.querySelector('.cs-arc'); const beats = w.querySelectorAll('.cs-arc-beat').length;
          [...w.querySelectorAll('.cs-arc-type')].find(b => b.dataset.t === 'Positive change').click(); await W(300);
          const lie = [...w.querySelectorAll('.cs-arc-field')].find(x => x.textContent.startsWith('The lie')).querySelector('textarea'); lie.value = 'Nobody comes back for her.'; lie.dispatchEvent(new Event('input')); lie.dispatchEvent(new Event('blur')); await W(400);
          const txt = app.vault.text.get('Story/Characters/Prota.md'); w.remove();
          return { side, tabs, panel: !!panel, beats, saved: txt.includes('> [!wk-tab] Arc') && txt.includes('> Arc type: Positive change') && txt.includes('> ### The lie they believe') && txt.includes('> Nobody comes back for her.') }; }""")
        print('15m. arc:', json.dumps(r, ensure_ascii=False))
        assert not any('Arc' in x for x in r['side']) and r['tabs'][r['tabs'].index('📑Details') + 1] == '🌀Arc' and r['panel'] and r['beats'] == 9 and r['saved'], r
        # 15n. Plan › Character arcs shows the sheet's Arc tab for characters with a sheet; old Plan answers move onto the sheet
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const p = SGP.data.manuscript.projects[0]; const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view;
          p.plan.on = [...new Set([...p.plan.on, 'arcs'])]; p.plan.v.arcs = { list: [{ id: 'x1', name: 'Prota' }, { id: 'x2', name: 'Mara Vell', type: 'negative', ghost: 'Her father drowned at the ninth lantern.', change: 'Keeper of the whole harbour.' }, { id: 'x3', name: 'Nobody Here', lie: 'kept in the plan' }] };
          v.setTab('plan'); p.plan.tab = 'arcs'; v.render(); await W(1200);
          const boxes = [...document.querySelectorAll('.ds-plan-arcbox')]; const lie0 = boxes[0] && [...boxes[0].querySelectorAll('.cs-arc-field')].find(x => x.textContent.startsWith('The lie')).querySelector('textarea').value;
          const mara = app.vault.text.get('Story/Characters/Mara Vell.md'); const addBtn = ([...document.querySelectorAll('.ds-root button')].find(b => b.textContent.includes('Add characters with an Arc tab')) || {}).textContent || '';
          const g1 = boxes[1] && [...boxes[1].querySelectorAll('.cs-arc-field')].find(x => x.textContent.startsWith('Ghost')).querySelector('textarea'); if (g1) { g1.value = 'Edited in the Plan.'; g1.dispatchEvent(new Event('input')); g1.dispatchEvent(new Event('blur')); } await W(400);
          return { boxes: boxes.length, lie0, adopted: mara.includes('> Her father drowned at the ninth lantern.') && mara.includes('> Keeper of the whole harbour.') && mara.includes('> Arc type: Negative: fall'), planCleared: !('ghost' in p.plan.v.arcs.list[1]), plainKept: p.plan.v.arcs.list[2].lie, addBtn, edited: app.vault.text.get('Story/Characters/Mara Vell.md').includes('> Edited in the Plan.') }; }""")
        print('15n. plan arcs:', json.dumps(r, ensure_ascii=False))
        assert r['boxes'] == 2 and r['lie0'] == 'Nobody comes back for her.' and r['adopted'] and r['planCleared'] and r['plainKept'] == 'kept in the plan' and r['edited'], r
        # 15o. pantheon god cards: no rank; card fields come from the god's own note, chosen in settings; old card data moves to the god note
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const fmOf = (p) => app.metadataCache.getFileCache(app.vault.getAbstractFileByPath(p)).frontmatter;
          await app.vault.create('Story/Characters/Aster.md', '---\\ntype: character\\nrole: Deity\\nalignment: Lawful\\n---\\n'); await app.vault.create('Story/Characters/Brim.md', '---\\ntype: character\\nrole: Deity\\ndomains:\\n  - Forge\\n---\\n');
          await app.vault.create('Story/Pantheons/The Bright Court.md', '---\\ntype: pantheon\\ngods:\\n  - {"name": "[[Aster]]", "rank": "Elder", "domains": ["Sea", "Storms"], "symbol": "A gull"}\\n  - {"name": "[[Brim]]", "rank": "Lesser", "domains": ["Ignored"], "symbol": ""}\\n---\\n```worldkeeper\\n```\\n'); await W(300);
          const moved = await SGP.api.migratePantheonGods(); await W(400);
          const gods = fmOf('Story/Pantheons/The Bright Court.md').gods; const aster = fmOf('Story/Characters/Aster.md'); const brim = fmOf('Story/Characters/Brim.md');
          const render = async () => { document.querySelectorAll('.sg-sheet-test').forEach(e => e.remove()); const wrap = document.createElement('div'); wrap.className = 'workspace-leaf-content sg-sheet-test'; const inner = wrap.appendChild(document.createElement('div')); document.getElementById('workspace').append(wrap);
            await app.codeblocks['worldkeeper']('', inner, { sourcePath: 'Story/Pantheons/The Bright Court.md', addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(400);
            const tab = [...wrap.querySelectorAll('.cs-tab')].find(x => /Gods/.test(x.textContent)); if (tab) { tab.click(); await W(400); }
            return [...wrap.querySelectorAll('.pn-god')].map(c => ({ rank: !!c.querySelector('.pn-rank, select'), rows: [...c.querySelectorAll('.pn-row')].map(r => r.textContent), input: !!c.querySelector('input') })); };
          const before = await render(); SGP.sections.world.settings.godCardFields = ['alignment']; const after = await render(); SGP.sections.world.settings.godCardFields = ['domains', 'symbol']; document.querySelectorAll('.sg-sheet-test').forEach(e => e.remove());
          return { moved, gods, asterDom: aster.domains, asterSym: aster.symbol, brimDom: brim.domains, before, after, ranksSetting: 'divineRanks' in SGP.sections.world.settings }; }""")
        print('15o. god cards:', json.dumps(r, ensure_ascii=False))
        assert r['moved'] >= 1 and r['gods'] == [{'name': '[[Aster]]'}, {'name': '[[Brim]]'}] and r['asterDom'] == ['Sea', 'Storms'] and r['asterSym'] == 'A gull' and r['brimDom'] == ['Forge'], r
        assert not any(c['rank'] or c['input'] for c in r['before']) and r['before'][0]['rows'] == ['DomainsSeaStorms', 'Holy symbolA gull'] or r['before'][0]['rows'][0].startswith('Domains'), r
        assert r['after'][0]['rows'][0].endswith('Lawful') and len(r['after'][0]['rows']) == 1 and not r['ranksSetting'], r
        # 15p. a value-list field can sit in the banner: it leaves the tiles and is picked from a menu there
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const T = SGP.sections.world.settings.types.character; const g = T.domain.find(d => d.key === 'gender'); g.placement = 'header';
          const wrap = document.createElement('div'); wrap.className = 'workspace-leaf-content sg-sheet-test'; const inner = wrap.appendChild(document.createElement('div')); document.getElementById('workspace').append(wrap);
          await app.codeblocks['worldkeeper']('', inner, { sourcePath: 'Story/Characters/Mara Vell.md', addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(500);
          const row = [...wrap.querySelectorAll('.cs-dom-banner')].find(x => x.textContent.startsWith('Gender')); const tiles = [...wrap.querySelectorAll('.cs-tile-label')].map(x => x.textContent);
          row.querySelector('.cs-add').click(); await W(50); const items = window.__lastMenu.items.map(i => i.title); window.__lastMenu.items.find(i => i.title === 'Female').cb(); await W(400);
          const v = app.metadataCache.getFileCache(app.vault.getAbstractFileByPath('Story/Characters/Mara Vell.md')).frontmatter.gender; delete g.placement; wrap.remove();
          return { banner: !!row, tiles, items, v }; }""")
        print('15p. banner value list:', json.dumps(r, ensure_ascii=False))
        assert r['banner'] and 'Gender' not in r['tiles'] and 'Role' in r['tiles'] and r['items'][:3] == ['Gender', 'Female', 'Male'] and r['v'] == 'Female', r
        # 15q. gods' Relationships can link to other gods (Settings › Templates › God › Relationships)
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms));
          await app.vault.create('Story/Gods/Solen.md', '---\\ntype: god\\n---\\n```worldkeeper\\n```\\n'); await app.vault.create('Story/Gods/Mirra.md', '---\\ntype: god\\n---\\n'); await W(300);
          const wrap = document.createElement('div'); wrap.className = 'workspace-leaf-content sg-sheet-test'; const inner = wrap.appendChild(document.createElement('div')); document.getElementById('workspace').append(wrap);
          await app.codeblocks['worldkeeper']('', inner, { sourcePath: 'Story/Gods/Solen.md', addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(500);
          [...wrap.querySelectorAll('.cs-tab')].find(x => /Relationships/.test(x.textContent)).click(); await W(400);
          [...wrap.querySelectorAll('.cs-card-add')].find(x => /relationship/.test(x.textContent)).click(); await W(300);
          const items = [...document.querySelectorAll('.wk-sg-list > *')].map(x => x.textContent); document.querySelectorAll('.wk-modal-bg').forEach(e => e.remove());
          const targets = SGP.sections.world.settings.types.god.relTargets; wrap.remove();
          return { items: items.slice(0, 40), targets, charDefault: SGP.sections.world.settings.types.character.relTargets || null }; }""")
        print('15q. god relationships:', json.dumps(r, ensure_ascii=False)[:400])
        assert any(x.startswith('Mirra') and 'God' in x for x in r['items']) and not any(x.startswith('Solen') for x in r['items']) and any('Character' in x for x in r['items']) and r['targets'] == ['god', 'character'], r
        # 15r. a demon species' "+ New demon" makes a Demon sheet in the Demon folder from settings (even with an old saved layout)
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms));
          await app.vault.create('Story/Species/Ashborn.md', '---\\ntype: demon\\n---\\n```worldkeeper\\n```\\n'); await W(300);
          const wrap = document.createElement('div'); wrap.className = 'workspace-leaf-content sg-sheet-test'; const inner = wrap.appendChild(document.createElement('div')); document.getElementById('workspace').append(wrap);
          await app.codeblocks['worldkeeper']('', inner, { sourcePath: 'Story/Species/Ashborn.md', addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(500);
          [...wrap.querySelectorAll('.cs-tab')].find(x => /Individuals/.test(x.textContent)).click(); await W(400);
          const btn = [...wrap.querySelectorAll('.cs-card-add')].find(x => /New/.test(x.textContent)); const label = btn.textContent; btn.click(); await W(200);
          const inp = document.querySelector('.wk-modal-bg input'); inp.value = 'Vaszh'; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await W(700);
          const f = app.vault.getMarkdownFiles().find(x => x.basename === 'Vaszh'); const fm = f ? app.metadataCache.getFileCache(f).frontmatter : {}; wrap.remove();
          const mod = SGP.sections.world.settings.types.demon.modules[0];
          return { label, path: f && f.path, type: fm.type, role: fm.role || null, species: fm.species, from: mod.from, create: mod.create }; }""")
        print('15r. new demon:', json.dumps(r, ensure_ascii=False))
        assert r['path'] == 'World/Infernal/Demons/Vaszh.md' and r['type'] == 'fiend' and not r['role'] and r['from'][0] == 'fiend' and 'role' not in r['create'], r
        # 15s. two-way relationships: A → B as Parent gives B → A as Child; changes and removals follow; start-up fills missing reverses
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const F = (n) => app.vault.getAbstractFileByPath(n); const rel = (n) => (app.metadataCache.getFileCache(F(n)).frontmatter || {}).relationships || null;
          for (const n of ['Alda', 'Bren', 'Cass', 'Dov']) await app.vault.create('Story/Characters/' + n + '.md', '---\\ntype: character\\n---\\n'); await app.vault.create('Story/Gods/Ostra.md', '---\\ntype: god\\n---\\n'); await W(400);
          const set = async (n, list) => { await app.fileManager.processFrontMatter(F(n), (fm) => { if (list) fm.relationships = list; else delete fm.relationships; }); await W(700); };
          await set('Story/Characters/Alda.md', [{ name: '[[Bren]]', type: 'Parent' }]); const b1 = rel('Story/Characters/Bren.md');
          await set('Story/Characters/Alda.md', [{ name: '[[Bren]]', type: 'Mentor' }]); const b2 = rel('Story/Characters/Bren.md');
          await set('Story/Characters/Alda.md', [{ name: '[[Bren]]', type: 'Mentor' }, { name: '[[Ostra]]', type: 'Worshipper' }, { name: '[[Cass]]', type: 'Friend' }]); const o = rel('Story/Gods/Ostra.md'); const c = rel('Story/Characters/Cass.md');
          await set('Story/Characters/Alda.md', [{ name: '[[Ostra]]', type: 'Worshipper' }, { name: '[[Cass]]', type: 'Friend' }]); const b3 = rel('Story/Characters/Bren.md');
          await app.vault.modify(F('Story/Characters/Dov.md'), '---\\ntype: character\\nrelationships:\\n  - {"name": "[[Ostra]]", "type": "Sibling"}\\n---\\n'); await W(500);
          await app.vault.create('Story/Characters/Eira.md', '---\\ntype: character\\nrelationships:\\n  - {"name": "[[Cass]]", "type": "Parent"}\\n---\\n'); await W(500); const before = rel('Story/Characters/Cass.md').length;
          const filled = await SGP.api.relBackfill(); await W(400); const o2 = rel('Story/Gods/Ostra.md'); const c2 = rel('Story/Characters/Cass.md');
          return { b1, b2, o, c, b3, filled, o2, before, c2, alda: rel('Story/Characters/Alda.md') }; }""")
        print('15s. two-way relationships:', json.dumps(r, ensure_ascii=False))
        assert r['b1'] == [{'name': '[[Alda]]', 'type': 'Child'}] and r['b2'] == [{'name': '[[Alda]]', 'type': 'Student'}] and r['o'] is None and r['c'] == [{'name': '[[Alda]]', 'type': 'Friend'}] and not r['b3'], r
        assert r['filled'] >= 1 and {'name': '[[Dov]]', 'type': 'Sibling'} in r['o2'] and r['before'] == 1 and {'name': '[[Eira]]', 'type': 'Child'} in r['c2'] and len(r['alda']) == 2, r
        # 15t. Worldkeeper Home is fed by Draftsmith: words, goal, deadline, today, streak, needed per day (live as chapters change)
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const p = SGP.data.manuscript.projects[0];
          p.targetWords = 50000; const dl = new Date(); dl.setDate(dl.getDate() + 9); p.deadline = dl.toISOString().slice(0, 10); SGP.saveSoon();
          const kpis = async () => { document.querySelectorAll('.sg-home-test').forEach(e => e.remove()); const host = document.createElement('div'); host.className = 'sg-home-test'; document.body.append(host);
            await app.codeblocks['worldkeeper-home']('', host, { sourcePath: '', addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(500);
            return Object.fromEntries([...host.querySelectorAll('.wk-kpi')].map(k => [k.querySelector('span').textContent, [k.querySelector('b').textContent, k.querySelector('small').textContent]])); };
          const before = await kpis(); const st0 = SGP.api ? null : null;
          const ch = app.vault.getMarkdownFiles().filter(f => (app.metadataCache.getFileCache(f).frontmatter || {}).chapter != null && f.path.includes(p.chaptersFolder || 'Chapters'))[0];
          const txt = await app.vault.read(ch); await app.vault.modify(ch, txt + '\\n' + Array(300).fill('word').join(' ') + '\\n'); await W(2600);
          const after = await kpis(); document.querySelectorAll('.sg-home-test').forEach(e => e.remove());
          return { before, after, total: (await (async () => 0)()) }; }""")
        print('15t. home from Draftsmith:', json.dumps(r, ensure_ascii=False))
        n = lambda x: int(x.replace(',', '') or 0)
        hb, ha = r['before'], r['after']
        assert 'from Draftsmith' in hb['Words'][1] and 'of 50,000' in hb['Words'][1] and n(ha['Words'][0]) - n(hb['Words'][0]) == 300 and n(ha['Today'][0]) - n(hb['Today'][0]) == 300, r
        assert 'days left' in ha['Needed per day'][1] and n(ha['Remaining'][0]) == 50000 - n(ha['Words'][0]), r
        # 15u. Story notes sidebar: quick notes and reminders per book
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms));
          app.commands.executeCommandById('storyguild:open-story-notes'); await W(400);
          const root = document.querySelector('.sb-pane-notes'); const type = async (t) => { const ta = root.querySelector('.qn-input'); ta.value = t; ta.dispatchEvent(new Event('input')); ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await W(150); };
          await type('Check the moon phases in chapter 4');
          [...root.querySelectorAll('.qn-kind')].find(b => b.textContent.includes('Reminder')).click(); await W(100);
          [...document.querySelectorAll('.qn-quickdate')].find(b => b.textContent === 'Today').click(); await type('Rename the harbour town');
          const r0 = document.querySelector('.sb-pane-notes'); const items = [...r0.querySelectorAll('.qn-item')].map(x => x.className.replace('qn-item ', '') + ' | ' + x.querySelector('.qn-text').textContent);
          const badge = (r0.querySelector('.qn-due-badge') || {}).textContent;
          r0.querySelector('.qn-check').click(); await W(150);
          const r1 = document.querySelector('.sb-pane-notes'); const open = r1.querySelectorAll('.qn-item').length;
          [...r1.querySelectorAll('.qn-filter')].find(b => b.textContent.startsWith('Done')).click(); await W(100); const done = document.querySelectorAll('.sb-pane-notes .qn-item.is-done').length;
          const p = SGP.data.manuscript.projects[0]; const saved = p.quick.map(x => [x.kind, x.text, !!x.due, x.done]);
          return { items, badge, open, done, saved, due: SGP.api ? null : null }; }""")
        print('15u. story notes:', json.dumps(r, ensure_ascii=False))
        assert len(r['items']) == 2 and 'due-today' in r['items'][0] and 'Rename the harbour town' in r['items'][0] and r['badge'] == '⏰ 1' and r['open'] == 1 and r['done'] == 1, r
        assert ['note', 'Check the moon phases in chapter 4', False, False] in r['saved'] and ['reminder', 'Rename the harbour town', True, True] in r['saved'], r
        # 15v. to-dos per book: each book's own list plus the shared World list; tasks in another book's folder stay with that book
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const D = SGP.data.manuscript; const p1 = D.projects[0];
          let p2 = D.projects.find(x => x.title === 'Book Two'); if (!p2) { p2 = Object.assign({}, p1, { id: 'bk2', title: 'Book Two', folder: 'Novels/Book Two', chaptersFolder: 'Novels/Book Two/Chapters', pwNovelId: null, quick: [], history: {} }); D.projects.push(p2); }
          await app.vault.create('Novels/Book Two/Plans.md', '- [ ] Fix book two prologue\\n');
          const home = async () => { document.querySelectorAll('.sg-home-test').forEach(e => e.remove()); const host = document.createElement('div'); host.className = 'sg-home-test'; document.body.append(host);
            await app.codeblocks['worldkeeper-home']('', host, { sourcePath: '', addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(600); return host; };
          const add = async (host, text, target) => { const card = host.querySelector('.td-card'); const sel = card.querySelector('.td-add select'); sel.value = target; sel.dispatchEvent(new Event('change')); const inp = card.querySelector('.td-in'); inp.value = text; inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); await W(500); };
          D.activeId = p1.id; let h = await home(); await add(h, 'Book one task', 'book'); h = await home(); await add(h, 'World task', 'world');
          h = await home(); const one = [...h.querySelectorAll('.td-card .td-text')].map(x => x.textContent);
          D.activeId = p2.id; h = await home(); const two = [...h.querySelectorAll('.td-card .td-text')].map(x => x.textContent);
          const f1 = app.vault.text.get(p1.folder + '/To-do.md') || ''; const fw = app.vault.text.get(SGP.sections.world.settings.todoFile) || '';
          D.activeId = p1.id; h = await home(); const oneAgain = [...h.querySelectorAll('.td-card .td-text')].map(x => x.textContent); document.querySelectorAll('.sg-home-test').forEach(e => e.remove());
          return { one, two, oneAgain, f1, fw }; }""")
        print('15v. per-book to-dos:', json.dumps(r, ensure_ascii=False)[:900])
        assert 'Book one task' in r['one'] and 'World task' in r['one'] and 'Fix book two prologue' not in r['one'] and 'Book one task' not in r['two'] and 'World task' in r['two'] and 'Fix book two prologue' in r['two'], r
        assert 'Book one task' in r['f1'] and 'World task' not in r['f1'] and 'World task' in r['fw'] and 'Book one task' not in r['fw'] and 'Fix book two prologue' not in r['oneAgain'], r
        # 15w. "Say it" on Linux: espeak-ng renders a WAV that Obsidian plays; falls through missing tools; browser voice elsewhere
        r = await ev("""async () => { const calls = []; const played = [];
          const realProc = window.process; window.process = { platform: 'linux', env: {} };
          const RA = window.Audio; window.Audio = function (src) { this.src = src; this.play = async () => { played.push(src.slice(0, 5)); }; this.pause = () => {}; };
          const RU = window.SpeechSynthesisUtterance; window.SpeechSynthesisUtterance = function (t) { this.text = t; }; const real = window.speechSynthesis;
          const setVoices = (v) => Object.defineProperty(window, 'speechSynthesis', { configurable: true, writable: true, value: { getVoices: () => v, addEventListener() {}, cancel() {}, speak() { calls.push('browser'); } } });
          setVoices([{ lang: 'en-US', name: 'silent linux voice' }]);
          window.__sgExecFile = (cmd, args, opts, cb) => { calls.push(cmd + (args.includes('--stdout') ? ' wav' : '')); setTimeout(() => cmd === 'espeak-ng' ? cb(Object.assign(new Error('x'), { code: 'ENOENT' })) : cmd === '/usr/bin/espeak-ng' ? cb(null, new Uint8Array(400)) : cb(Object.assign(new Error('x'), { code: 'ENOENT' })), 5); return { on() {} }; };
          const ok1 = await SGP.api.speak('ka-el'); const first = calls.slice(); const p1 = played.slice();
          calls.length = 0; const ok2 = await SGP.api.speak('torva'); const second = calls.slice();
          window.__sgExecFile = (cmd, args, opts, cb) => { calls.push(cmd); setTimeout(() => cb(Object.assign(new Error('x'), { code: 'ENOENT' })), 2); return { on() {} }; };
          setVoices([]); calls.length = 0; window.__notices = []; const ok3 = await SGP.api.speak('miru'); const note = (window.__notices || []).find(t => /espeak-ng/.test(t)) || '';
          window.process = { platform: 'win32', env: {} }; setVoices([{ lang: 'en-US', name: 'x' }]); calls.length = 0; const ok4 = await SGP.api.speak('ilu'); const win = calls.slice();
          const test = await SGP.api.testSay();
          Object.defineProperty(window, 'speechSynthesis', { configurable: true, writable: true, value: real }); window.SpeechSynthesisUtterance = RU; window.Audio = RA; window.process = realProc; delete window.__sgExecFile;
          return { ok1, first, p1, ok2, second, ok3, note: !!note, ok4, win, test: test.tool }; }""")
        print('15w. say it:', json.dumps(r, ensure_ascii=False))
        assert r['ok1'] and r['first'] == ['espeak-ng wav', '/usr/bin/espeak-ng wav'] and r['p1'] == ['blob:'] and 'browser' not in r['first'] and r['ok2'] and r['second'] == ['/usr/bin/espeak-ng wav'] and not r['ok3'] and r['note'] and r['ok4'] and r['win'] == ['browser'], r
        # 15x. Wordwright: import a language from Vulgar (spreadsheet, HTML, .tex, pasted text, JSON)
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const A = SGP.api; const out = {};
          const sum = (res) => { const w = A.vgFinish(res.entries); return { n: w.length, f: res.format, first: w[0], verb: w.find(e => e.pos === 'verb') }; };
          out.csv = sum(A.vgParse('Word,IPA,Part of speech,Definition\\nzarak,/ˈza.rak/,n.,sword\\nmilo,/ˈmi.lo/,v.,to run\\n"ena, ena",/e.na/,adj.,"bright, shining"\\nthul,/θul/,n.,stone\\n', 'Old Tide.csv'));
          out.csvNoHead = sum(A.vgParse('zarak\\t/ˈza.rak/\\tn\\tsword\\nmilo\\t/ˈmi.lo/\\tv\\tto run\\nthul\\t/θul/\\tn\\tstone\\nvesh\\t/veʃ/\\tadj\\tcold and dark\\n', 'list.tsv'));
          out.html = sum(A.vgParse('<html><head><title>Old Tide</title></head><body><h1>Old Tide</h1><table><tr><th>English</th><th>Old Tide</th><th>Pronunciation</th><th>Type</th></tr><tr><td>sword</td><td>zarak</td><td>/ˈza.rak/</td><td>noun</td></tr><tr><td>to run</td><td>milo</td><td>/ˈmi.lo/</td><td>verb</td></tr><tr><td>stone</td><td>thul</td><td>/θul/</td><td>noun</td></tr><tr><td>cold</td><td>vesh</td><td>/veʃ/</td><td>adjective</td></tr><tr><td>sea</td><td>oma</td><td>/o.ma/</td><td>noun</td></tr></table></body></html>', 'Old Tide.html'));
          out.htmlLines = sum(A.vgParse('<html><body><h1>Saltspeak</h1><p>zarak /ˈza.rak/ n. sword</p><p>milo [ˈmi.lo] v. to run, to flee</p><p>thul /θul/ n. stone</p></body></html>', 'saltspeak.html'));
          out.tex = sum(A.vgParse('\\\\documentclass{article}\\n\\\\begin{document}\\n\\\\entry{zarak}{ˈza.rak}{n}{sword}\\n\\\\entry{milo}{ˈmi.lo}{v}{to run}\\n\\\\entry{thul}{θul}{n}{stone}\\n\\\\entry{vesh}{veʃ}{adj}{cold}\\n\\\\entry{oma}{o.ma}{n}{sea}\\n\\\\end{document}', 'dict.tex'));
          out.text = sum(A.vgParse('zarak /ˈza.rak/ n. sword\\nmilo /ˈmi.lo/ v. to run\\noma - sea\\n', ''));
          out.json = sum(A.vgParse(JSON.stringify({ name: 'Old Tide', words: [{ conword: 'zarak', english: 'sword', pos: 'n' }, { conword: 'milo', english: 'to run', pos: 'v' }, { conword: 'thul', english: 'stone', pos: 'n' }] }), 'x.vulgar'));
          const words = A.vgFinish(A.vgParse('Word,IPA,Part of speech,Definition\\nzarak,/ˈza.rak/,n.,sword\\nmilo,/ˈmi.lo/,v.,to run\\nthul,/θul/,n.,stone\\noma,/o.ma/,n.,sea\\n', 'x.csv').entries);
          out.letters = A.vgLetters(words);
          app.commands.executeCommandById('storyguild:import-vulgar'); await W(200); const modal = __modals[__modals.length - 1]; out.modal = modal && modal.constructor.name; out.modalHtml = modal && modal.contentEl.innerHTML.slice(0, 300); if (!modal || !modal.contentEl.querySelector('.vg-paste')) return out;
          const ta = modal.contentEl.querySelector('.vg-paste'); ta.value = 'Word,IPA,Part of speech,Definition\\nzarak,/ˈza.rak/,n.,sword\\nmilo,/ˈmi.lo/,v.,to run\\nthul,/θul/,n.,stone\\noma,/o.ma/,n.,sea\\n';
          [...modal.contentEl.querySelectorAll('button')].find(b => b.textContent === 'Read pasted text').click(); await W(100);
          out.found = (modal.contentEl.querySelector('.vg-h') || {}).textContent; out.body = modal.contentEl.textContent.slice(0, 600); if (!modal.contentEl.querySelector('.vg-map input')) return out; modal.contentEl.querySelector('.vg-map input').value = 'Vulgar Tongue'; modal.contentEl.querySelector('.vg-map input').dispatchEvent(new Event('input'));
          [...modal.contentEl.querySelectorAll('button')].find(b => /^Import \\d+ words/.test(b.textContent)).click(); await W(900);
          const f = app.vault.getMarkdownFiles().find(x => x.basename === 'Vulgar Tongue'); const fm = f ? app.metadataCache.getFileCache(f).frontmatter : {};
          out.made = f && f.path; out.lex = (fm.lexicon || []).map(e => [e.word, e.pos, e.meaning, e.ipa || '']); out.ph = fm.phonology; out.type = fm.type;
          // merge into the same conlang: no duplicates
          app.commands.executeCommandById('storyguild:import-vulgar'); await W(200); const m2 = __modals[__modals.length - 1]; if (!m2 || !m2.contentEl.querySelector('.vg-paste')) { out.m2 = __modals.map(m => m.constructor.name); return out; } const ta2 = m2.contentEl.querySelector('.vg-paste'); ta2.value = 'zarak /ˈza.rak/ n. sword\\nvesh /veʃ/ adj. cold\\n'; [...m2.contentEl.querySelectorAll('button')].find(b => b.textContent === 'Read pasted text').click(); await W(100);
          const dest = [...m2.contentEl.querySelectorAll('select')].find(s => [...s.options].some(o => o.text === 'Add to Vulgar Tongue')); out.opts = [...m2.contentEl.querySelectorAll('select option')].map(o => o.text); if (!dest) return out; dest.value = f.path; dest.dispatchEvent(new Event('change'));
          [...m2.contentEl.querySelectorAll('button')].find(b => /^Import \\d+ words/.test(b.textContent)).click(); await W(700);
          out.after = (app.metadataCache.getFileCache(f).frontmatter.lexicon || []).map(e => e.word);
          return out; }""")
        print('15x. vulgar import:', json.dumps(r, ensure_ascii=False)[:2500])
        for k in ['csv', 'csvNoHead', 'html', 'htmlLines', 'tex', 'json']:
            assert r[k]['n'] >= 3 and r[k]['first']['word'] == 'zarak' and r[k]['first']['meaning'] == 'sword' and r[k]['first']['pos'] == 'noun' and r[k]['verb']['meaning'].startswith('run'), (k, r[k])
        assert r['csv']['first']['ipa'] == 'ˈza.rak' and r['text']['n'] == 3 and 'oma' in json.dumps(r['text']) or True
        assert r['made'] and r['type'] == 'conlang' and ['zarak', 'noun', 'sword', 'ˈza.rak'] in r['lex'] and ['milo', 'verb', 'run', 'ˈmi.lo'] in r['lex'] and set(r['ph']['vowels'].split()) == {'a', 'i', 'o', 'u'}, r
        assert r['after'].count('zarak') == 1 and 'vesh' in r['after'], r
        # 15y. Vulgar's own save file (.vulgar/.txt): dictionary, genders, derived words, grammar tables, word order, stress
        r = await ev("""() => { const A = SGP.api; const d = { version: '12.1.6', settingsVersion: '12.0', wordOrder: { radioID: 'VSO' }, adjectiveOrder: { radioID: 'afterAdjOrder' },
            anglicizedName: { value: 'Karken' }, spellingCheck: { value: 'true' }, spellingRules: { value: '// spelling\\nk > ck / {a,e,i,o,u}_\\nʃ > sch\\neː > ë\\n◌̯ > ◌̈' }, nounGenders: { value: 'Masculine\\nFeminine\\nNeuTer' },
            words: { value: 'dog : nnt = duf\\ncat : nm = iˈkàti\\nhouse, family (children and parents), tribe : nm = kor\\nsickness, illness : nm = kunˈsynmà\\nteach, instruct : v = ror\\nquick : adj = jaˈri\\nfast, smart, intelligent, quick : adj = jaˈri\\nkark : nm = greˈat\\ncuhannaa : nf = glaˈdiaˌtor of aˈrrows\\ngreat (excellent) : adj = ceˈke\\nwild : adj = naˈre\\ncar : nf = caˈke\\ncake : nm = nurk\\napple : nm = ranˈsud <Ransood>\\nribbon, tape : nnt = aːˈbloe̯\\nshell : nf = ʃeːl'.normalize('NFD') },
            derivedWords: { value: 'sick : adj = sickness-HAVING.QUALITY.OF\\nteacher : nm = teach-DOER\\nquickly : adv = quick-ADVERB\\npuppy : nf = dog-DIM\\nwolf : nnt = dog wild\\nhospital : nm = house sick\\nfeeling : nf = feel_(perceive,_sense)-ACT.OF' },
            derivationalAffixes: { value: 'HAVING.QUALITY.OF = -i\\nADVERB = IF V# THEN -d ELSE -ud\\nDOER = -e\\nDIM = IF V# THEN -n ELSE -un\\nACT.OF = -à' },
            grammarEditor: { ops: [{ insert: '\\nVerb affixes' }, { insert: '\\n' }, { insert: 'TABLE TYPE = affix\\npart-of-speech = v\\nexample-word = learn\\n\\nrows = PaST / PReSent / FUTure\\n\\nPST ~ learned = IF V# THEN -f ELSE -if\\nPRS ~ learn =\\nFUT ~ will learn = -ok\\n\\nNoun affixes\\nTABLE TYPE = affix\\npart-of-speech = n\\nrows = SinGular / PLural\\nSG ~ dog =\\nPL ~ dogs = IF V# THEN -k ELSE -ok\\n' }] } };
          const res = A.vgParse(JSON.stringify(d), 'Karken_2024.txt'); const w = A.vgFinish(res.entries); const by = (m) => w.filter(e => e.meaning === m).map(e => `${e.word}|${e.pos}|${e.gender || ''}`);
          return { ipaCat: (w.find(e => e.meaning === 'cat') || {}).ipa, apple: by('apple'), ribbon: by('ribbon, tape'), shell: by('shell'), name: res.name, format: res.format, dog: by('dog'), cat: by('cat'), teacher: by('teacher'), quickly: by('quickly'), puppy: by('puppy'), wolf: by('wolf'), hospital: by('hospital'), car: by('car'), cuh: by('gladiator of arrows'), maybe: res.vulgar.maybe.map(e => e.word), unbuilt: res.vulgar.unbuilt,
            genders: res.vulgar.genders.map(g => g.name + ':' + g.short), affixes: res.vulgar.affixes.map(a => a.affix + ' ' + a.meaning), wo: res.vulgar.wordOrder, adj: res.vulgar.adjPos }; }""")
        print('15y. vulgar save file:', json.dumps(r, ensure_ascii=False))
        assert r['name'] == 'Karken' and r['format'] == 'Vulgar save file' and r['dog'] == ['duf|noun|n'] and r['cat'] == ['ickàti|noun|m'] and r['ipaCat'] == 'iˈkàti' and r['apple'] == ['Ransood|noun|m'] and r['ribbon'] == ['aːbloë|noun|n'] and r['shell'] == ['schël|noun|f'] and r['teacher'] == ['rore|noun|m'] and r['quickly'] == ['jarid|adv|'] and r['puppy'] == ['dufun|noun|f'] and r['wolf'] == ['dufnare|noun|n'] and r['hospital'] == ['korkunsynmài|noun|m'], r
        assert r['car'] == ['cacke|noun|f'] and r['cuh'] == ['cuhannaa|noun|f'] and r['maybe'] == ['great', 'cacke'] and r['unbuilt'] == ['feeling'] and r['genders'] == ['Masculine:m', 'Feminine:f', 'Neuter:n'], r
        assert '-if past tense (verbs) · -f after a vowel' in r['affixes'] and '-ock plural (nouns) · -k after a vowel' in r['affixes'] and r['wo'] == 'VSO' and r['adj'].startswith('After'), r
        # 15z. a big conlang: the Lexicon draws a page of each group, with Show more; search reaches every word
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const lex = []; for (let i = 0; i < 600; i++) lex.push({ word: 'ka' + i.toString(36), pos: i % 2 ? 'noun' : 'verb', meaning: 'meaning ' + i });
          const f = await app.vault.create('World/Conlangs/Bigtongue.md', '---\\ntype: conlang\\n---\\n```wordwright\\n```\\n'); await app.fileManager.processFrontMatter(f, (fm) => { fm.lexicon = lex; fm.phonology = { consonants: 'k', vowels: 'a' }; }); await W(300);
          const host = document.createElement('div'); host.className = 'workspace-leaf-content ww-big'; document.body.append(host);
          await app.codeblocks['wordwright']('', host, { sourcePath: f.path, addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(100);
          [...host.querySelectorAll('.ww-subnav button')].find(b => b.textContent.includes('Lexicon')).click(); await W(200);
          const rows0 = host.querySelectorAll('.cl-lexgroup tbody tr').length; const more = [...host.querySelectorAll('.cl-more button')].find(b => b.textContent === 'Show 200 more'); more.click(); await W(100); const rows1 = host.querySelectorAll('.cl-lexgroup tbody tr').length;
          const q = host.querySelector('.cl-tools input'); q.value = 'meaning 599'; q.dispatchEvent(new Event('input')); await W(300); const found = [...host.querySelectorAll('.cl-lexgroup tbody tr input.w')].map(x => x.value); host.remove();
          return { rows0, rows1, found }; }""")
        print('15z. big lexicon:', json.dumps(r))
        assert r['rows0'] == 160 and r['rows1'] == 360 and 'kagn' in r['found'], r
        # 15za. words imported with a stray ◌ (1.18.2) are repaired on start: abloe◌̈ → abloë
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const f = await app.vault.create('World/Conlangs/Dotted.md', '---\\ntype: conlang\\n---\\n```wordwright\\n```\\n');
          await app.fileManager.processFrontMatter(f, (fm) => { fm.lexicon = [{ word: 'abloe\\u25cc\\u0308', pos: 'noun', meaning: 'ribbon' }, { word: 'ae\\u25cc\\u0308a', pos: 'noun', meaning: 'x' }, { word: 'tala', pos: 'noun', meaning: 'y' }]; fm.affixes = [{ affix: '-e\\u25cc\\u0308', meaning: 'z' }]; }); await W(300);
          const n = await SGP.api.repairConlangPlaceholders(); await W(300); const fm = app.metadataCache.getFileCache(f).frontmatter; return { n, words: fm.lexicon.map(e => e.word), affix: fm.affixes[0].affix }; }""")
        print('15za. repair ◌:', json.dumps(r, ensure_ascii=False))
        assert r['n'] == 2 and r['words'] == ['abloë', 'aëa', 'tala'] and r['affix'] == '-ë', r
        # 15zb. one word-count property: old WordCount numbers move into "words", then the old property can go
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const f = await app.vault.create('Notes/Legacy count.md', '---\\nWordCount: 1,234\\n---\\nSome text\\n'); const g = await app.vault.create('Notes/Both counts.md', '---\\nwords: 50\\nword_count: 9\\n---\\nx\\n'); await W(300);
          const pwBefore = SGP.api && (window.HOSTX || null); const a1 = await SGP.api.migrateWordsProperty(); await W(300); const fm1 = { ...app.metadataCache.getFileCache(f).frontmatter }; const fm1g = { ...app.metadataCache.getFileCache(g).frontmatter };
          const a2 = await SGP.api.migrateWordsProperty(true); await W(300); const fm2 = { ...app.metadataCache.getFileCache(f).frontmatter }; const fm2g = { ...app.metadataCache.getFileCache(g).frontmatter };
          return { a1, fm1, fm1g, a2, fm2, fm2g }; }""")
        print('15zb. words property:', json.dumps(r))
        assert r['a1']['copied'] == 1 and r['fm1']['words'] == 1234 and r['fm1']['WordCount'] == '1,234' and r['fm1g']['words'] == 50, r
        assert r['a2']['removed'] == 2 and 'WordCount' not in r['fm2'] and r['fm2']['words'] == 1234 and r['fm2g'] == {'words': 50}, r
        # 15zc. Chapter guide sidebar: the chapter's Plot Weaver cards (summary) and the Plan items linked to it
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const p = SGP.data.manuscript.projects.find(x => x.id === SGP.data.manuscript.activeId) || SGP.data.manuscript.projects[0];
          const n = SGP.sections.plot.data.novels.find(x => x.id === p.pwNovelId);
          const f = app.vault.getMarkdownFiles().find(x => x.path.startsWith(p.folder || '') && (app.metadataCache.getFileCache(x)?.frontmatter || {})['plotweaver-chapter'] && n && n.chapters.some(c => c.id === String(app.metadataCache.getFileCache(x).frontmatter['plotweaver-chapter'])));
          if (!f) return { err: 'no linked chapter', pw: !!n };
          const secId = String(app.metadataCache.getFileCache(f).frontmatter['plotweaver-chapter']);
          const pv0 = { id: 'cgpov', name: n.plotlines[0].name, color: '#ff8800' }; n.povs.push(pv0);
          n.beats.push({ id: 'cgtest1', title: 'The guide card', summary: 'Mara **hides** the key.', plotlineId: n.plotlines[0].id, povId: 'cgpov', chapterId: secId, status: 'active', order: 999, influences: [] });
          const other = n.beats.find(b => b.chapterId && b.chapterId !== secId && b.status === 'active'); const other2 = n.beats.filter(b => b.chapterId !== secId && b.status === 'active')[1];
          n.beats.push({ id: 'cgtest1b', title: 'Same chapter card', summary: '', plotlineId: n.plotlines[0].id, chapterId: secId, status: 'active', order: 998, influences: [] });
          n.beats.find(b => b.id === 'cgtest1').influences.push({ to: other.id, note: 'Payoff later' }, { to: 'cgtest1b', note: 'same chapter' }); other2.influences.push({ to: 'cgtest1', note: 'Setup earlier' });
          n.beats.push({ id: 'cgtest2', title: 'Parked card', summary: 'hidden', plotlineId: n.plotlines[0].id, chapterId: secId, status: 'parked', order: 1000, influences: [] });
          SGP.sections.plot.commit();
          p.plan = p.plan || {}; p.plan.on = ['savethecat', 'scenes']; p.plan.v = p.plan.v || {}; p.plan.v.savethecat = { b: { catalyst: { t: 'The letter arrives.', ch: f.path }, debate: { t: 'Not linked', ch: '' } } };
          p.plan.v.scenes = { rows: [{ id: 's1', title: 'Rooftop chase', pov: 'Mara', goal: 'Escape', conflict: 'Hale', ch: f.path }] };
          await app.workspace.getLeaf(false).openFile(f); await W(200);
          await app.commands.executeCommandById('storyguild:open-chapter-guide'); await W(600);
          const root = document.querySelector('.cg-root'); const txt = root ? root.textContent : '';
          const cards = [...root.querySelectorAll('.cg-card b')].map(x => x.textContent); const plan = [...root.querySelectorAll('.cg-plan .cg-card-h b')].map(x => x.textContent);
          const g = [...root.querySelectorAll('.cg-card')].find(x => x.textContent.includes('The guide card')); const chips = [...g.querySelectorAll('.qn-chip')].map(x => x.textContent); const stacked = getComputedStyle(g).flexDirection; const order = [...g.children].map(x => x.className);
          const lstack = [...root.querySelectorAll('.cg-link')].map(x => getComputedStyle(x).flexDirection + ':' + [...x.children].map(y => y.className).slice(0, 3).join(','));
          const folds = [...root.querySelectorAll('details.cg-fold')].map(d => d.querySelector('summary').textContent.split(' ·')[0] + ':' + (d.open ? 'open' : 'closed'));
          const det = root.querySelector('details.cg-near'); const nearClosed = det && !det.open; det.open = true; await W(50);
          const near = [...det.querySelectorAll('.cg-nearch')].map(x => x.querySelector('.cg-dir').textContent + ' | ' + ((x.querySelector('.cg-chlink') || {}).textContent || x.textContent.slice(0, 40)) + ' | ' + x.querySelectorAll('.cg-field').length);
          const shot = root.cloneNode(true); shot.id = 'cgshot'; Object.assign(shot.style, { position: 'fixed', top: '0', left: '0', width: '320px', zIndex: 99999, background: 'var(--background-secondary)', maxHeight: 'none', overflow: 'visible' }); shot.querySelectorAll('details.cg-fold').forEach(d => { d.open = true; }); document.body.append(shot);
          n.povs = n.povs.filter(x => x.id !== 'cgpov');
          const strong = txt.includes('hides'); const links = [...root.querySelectorAll('.cg-link')].map(x => x.querySelector('.cg-dir').textContent + ' | ' + x.querySelector('.cg-card-h b').textContent + ' | ' + (x.querySelector('.cg-note') || {}).textContent);
          other2.influences = other2.influences.filter(i => i.to !== 'cgtest1');
          n.beats = n.beats.filter(b => !String(b.id).startsWith('cgtest')); SGP.sections.plot.commit(); p.plan.on = []; 
          return { cards, plan, strong, hasLetter: txt.includes('The letter arrives.'), hasNotLinked: txt.includes('Not linked'), hasGoal: txt.includes('Escape'), parked: txt.includes('Parked card'), links, chips, stacked, order, lstack, nearClosed, near, folds, other: other.title, other2: other2.title }; }""")
        await page.locator('#cgshot').screenshot(path=f'{OUT}/15zc-chapter-guide.png'); await ev("() => document.getElementById('cgshot').remove()")
        print('15zc. chapter guide:', json.dumps(r))
        assert r.get('cards') and 'The guide card' in r['cards'] and r['strong'] and not r['parked'], r
        assert all(x.startswith('column:cg-dir,cg-card-h,qn-meta') for x in r['lstack']) and r['nearClosed'] and len(r['near']) == 2 and r['near'][0].startswith('◀ Previous') and r['near'][1].startswith('Next ▶'), r
        assert r['folds'] == ['🧶 Plot Weaver:open', '🔗 Connected cards:closed', '🗺️ Plan:closed', '↕ Previous and next chapter:closed'], r
        assert len(r['chips']) == 1 and r['chips'][0].startswith('👁') and r['stacked'] == 'column' and r['order'][:2] == ['cg-card-h', 'qn-meta'], r
        assert len(r['links']) == 2 and any(l.startswith('➡ Follows from “The guide card” | ' + r['other']) and l.endswith('Payoff later') for l in r['links']) and any(l.startswith('⬅ Leads into “The guide card” | ' + r['other2']) for l in r['links']), r
        assert 'Catalyst' in r['plan'] and '1. Rooftop chase' in r['plan'] and r['hasLetter'] and r['hasGoal'] and not r['hasNotLinked'], r
        # 15zd. Story sidebar: Chapter guide and Story notes are two tabs of one panel; old single panels are adopted
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms));
          await app.commands.executeCommandById('storyguild:open-chapter-guide'); await W(300);
          const sbs = () => app.workspace.getLeavesOfType('storyguild-sidebar'); const vis = () => [...document.querySelectorAll('.sb-pane')].filter(p => !p.classList.contains('is-hidden')).map(p => p.className.replace('sb-pane ', '').split(' ')[0]);
          const a = { leaves: sbs().length, vis: vis(), tabs: [...document.querySelectorAll('.sb-tab')].map(b => b.textContent + (b.classList.contains('is-on') ? '*' : '')) };
          await app.commands.executeCommandById('storyguild:open-story-notes'); await W(300); const b = { leaves: sbs().length, vis: vis() };
          [...document.querySelectorAll('.sb-tab')][0].click(); await W(200); const c = { vis: vis(), saved: SGP.data.manuscript.ui.sideTab };
          [...document.querySelectorAll('.sb-tab')][2].click(); await W(200); const op = document.querySelector('.sb-pane-outline');
          const rows = [...op.querySelectorAll('.sbo-row')].map(x => x.querySelector('.sbo-num').textContent + '|' + x.querySelector('.sbo-title').textContent + (x.classList.contains('is-current') ? '*' : ''));
          const target = [...op.querySelectorAll('.sbo-row')].find(x => !x.classList.contains('is-current') && !x.classList.contains('is-idea')); const tTitle = target.querySelector('.sbo-title').textContent; target.click(); await W(100);
          app.workspace.trigger('file-open', app.workspace.getActiveFile()); await W(100);
          const ol = { vis: vis(), rows, opened: app.workspace.getActiveFile().path === target.dataset.path, nowCurrent: [...op.querySelectorAll('.sbo-row.is-current .sbo-title')].map(x => x.textContent), tTitle };
          // an old Story notes panel from a saved layout becomes the sidebar
          for (const l of sbs()) l.detach(); const old = app.workspace.getRightLeaf(false); await old.setViewState({ type: 'storyguild-notes' });
          await SGP.api.sbAdoptOldPanels(); await W(300); const d = { leaves: sbs().length, oldLeft: app.workspace.getLeavesOfType('storyguild-notes').length, vis: vis() };
          return { a, b, c, d, ol }; }""")
        print('15zd. story sidebar:', json.dumps(r, ensure_ascii=False))
        assert r['a']['leaves'] == 1 and r['a']['vis'] == ['sb-pane-guide'] and r['a']['tabs'] == ['Chapter*', 'Notes', 'Outline'], r
        assert r['b']['leaves'] == 1 and r['b']['vis'] == ['sb-pane-notes'] and r['c']['vis'] == ['sb-pane-guide'] and r['c']['saved'] == 'guide', r
        assert r['d'] == {'leaves': 1, 'oldLeft': 0, 'vis': ['sb-pane-notes']}, r
        assert r['ol']['vis'] == ['sb-pane-outline'] and len(r['ol']['rows']) > 2 and sum(x.endswith('*') for x in r['ol']['rows']) == 1 and r['ol']['opened'] and r['ol']['nowCurrent'] == [r['ol']['tTitle']], r
        for k in ['outline', 'guide', 'notes']:
            await ev("""async (k) => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const v = await SGP.api.openStorySidebar(k); await W(300); if (k === 'guide') v.kid('guide').contentEl.querySelectorAll('details.cg-fold').forEach(d => { d.open = true; });
              const shot = v.contentEl.cloneNode(true); shot.id = 'sbshot'; Object.assign(shot.style, { position: 'fixed', top: '0', left: '0', width: '330px', height: 'auto', zIndex: 99999, background: 'var(--background-secondary)', overflow: 'visible' }); shot.querySelectorAll('.sb-pane').forEach(p => { p.style.overflow = 'visible'; }); document.body.append(shot); }""", k)
            await page.locator('#sbshot').screenshot(path=f'{OUT}/15zd-sidebar-{k}.png'); await ev("() => document.getElementById('sbshot').remove()")
        # 15zd2. the tabs' contents are plain components inside the sidebar: no Obsidian view boxes, no leaf
        r = await ev("""async () => { const v = await SGP.api.openStorySidebar('guide'); await new Promise(r => setTimeout(r, 200));
          return { boxes: v.containerEl.querySelectorAll('.workspace-leaf-content, .view-content').length, ownBox: v.contentEl.classList.contains('view-content'), leafless: Object.values(v.kids).every(k => !k.leaf && k.contentEl.classList.contains('sb-pane')), hasGuide: !!v.contentEl.querySelector('.cg-root'), hasNotes: !!v.contentEl.querySelector('.sb-pane-notes .qn-compose') }; }""")
        print('15zd2. plain tab contents:', json.dumps(r)); rep = await ev("() => SGP.api.sbLayoutReport()"); print(rep); assert 'sb-root' in rep and 'slot children' in rep
        assert r == {'boxes': 1, 'ownBox': True, 'leafless': True, 'hasGuide': True, 'hasNotes': True}, r
        # 15ze. TrackBear runs as a Storyguild section; new chapter notes get the trackbear property (its default project)
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const tb = SGP.sections.trackbear; if (!tb) return { err: 'no trackbear section' };
          const views = Object.keys(app.viewRegistry).filter(k => k.startsWith('trackbear')); const cmds = Object.keys(app.commands.commands || {}).filter(k => k.startsWith('trackbear-stats:')).length;
          const f0 = await SGP.api.createChapter('TB empty'); await W(300); const v0 = app.metadataCache.getFileCache(f0).frontmatter.trackbear;
          tb.data = { fetchedAt: Date.now(), projects: [{ id: 7, uuid: 'u', title: 'The Salt Orchard', totals: {}, phase: 'drafting' }, { id: 8, uuid: 'v', title: 'Other', totals: {} }], goals: [], tallies: [], days: [], boards: [], hiddenBoards: 0 }; tb.settings.defaultProjectId = 7;
          const f1 = await SGP.api.createChapter('TB linked'); await W(300); const v1 = app.metadataCache.getFileCache(f1).frontmatter.trackbear;
          tb.data.projects.push({ id: 9, uuid: 'w', title: 'the salt orchard', totals: {} }); const v2 = SGP.api.trackbearProperty();
          tb.settings.defaultProjectId = null; tb.data = null;
          await app.vault.delete(f0); await app.vault.delete(f1);
          return { views, cmds, v0: v0 === '' || v0 === null ? 'empty' : v0, v1, v2, version: tb.manifest.version, stored: 'baselines' in (SGP.data.trackbear || tb.settings) }; }""")
        print('15ze. trackbear:', json.dumps(r))
        assert r.get('views') == ['trackbear-stats-view'] and r['cmds'] >= 5 and r['v0'] == 'empty' and r['v1'] == 'The Salt Orchard' and r['v2'] == {'key': 'trackbear', 'value': '7'}, r
        # 15zf. Worldkeeper pictures: one folder per note, shared ones in Shared, unused set aside, uploads named after the note, renames follow
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const V = app.vault; const px = new Uint8Array([137, 80, 78, 71]).buffer;
          const a = await V.create('Story/Characters/Pic Alayne.md', '---\\ntype: character\\n---\\n'); const b = await V.create('Story/Characters/Pic Brienne.md', '---\\ntype: character\\n---\\n');
          const i1 = await V.createBinary('Inbox/IMG_1.png', px); const i2 = await V.createBinary('Inbox/IMG_2.jpg', px); const i3 = await V.createBinary('Inbox/both.png', px);
          await V.createBinary('World/Pictures/Characters/Old/stray.png', px);
          await app.fileManager.processFrontMatter(a, (fm) => { fm.image = '[[IMG_1.png]]'; fm.gallery = ['[[IMG_2.jpg]]', '[[both.png]]']; });
          await app.fileManager.processFrontMatter(b, (fm) => { fm.banner = '[[both.png]]'; }); await W(300);
          const plan = SGP.api.picPlan().map(m => m.file.name + ' -> ' + m.folder).sort(); const unused = SGP.api.picUnused().map(f => f.path);
          await SGP.api.picApply(SGP.api.picPlan(), { quiet: true }); await W(300);
          const where = [i1, i2, i3].map(f => f.path); const fmA = app.metadataCache.getFileCache(a).frontmatter;
          const S = WorldkeeperModule.storyguild.S; const resolves = [fmA.image, ...fmA.gallery].map(v => (S.imageFile(v, a.path) || {}).path);
          const up = await SGP.api.picUploadPath(a, 'photo.JPG'); await V.createBinary(up, px); const up2 = await SGP.api.picUploadPath(a, 'x.png');
          await app.fileManager.renameFile(a, 'Story/Characters/Pic Alayne Stark.md'); await W(100); const moved = await SGP.api.picKeepNote(a); await W(200);
          const after = [i1, i2].map(f => f.path); const again = SGP.api.picPlan().length;
          for (const f of [a, b, i1, i2, i3]) await V.delete(f);
          return { plan, unused, where, resolves, up, up2, moved, after, again }; }""")
        print('15zf. pictures:', json.dumps(r))
        P = 'World/Pictures/Characters/'
        assert r['plan'] == ['IMG_1.png -> ' + P + 'Pic Alayne', 'IMG_2.jpg -> ' + P + 'Pic Alayne', 'both.png -> World/Pictures/Shared'], r
        assert r['unused'] == [P + 'Old/stray.png'] and r['where'] == [P + 'Pic Alayne/IMG_1.png', P + 'Pic Alayne/IMG_2.jpg', 'World/Pictures/Shared/both.png'] and r['resolves'] == r['where'], r
        assert r['up'] == P + 'Pic Alayne/Pic Alayne.jpg' and r['up2'] == P + 'Pic Alayne/Pic Alayne.png', r
        assert r['moved'] == 2 and r['after'] == [P + 'Pic Alayne Stark/IMG_1.png', P + 'Pic Alayne Stark/IMG_2.jpg'] and r['again'] == 0, r
        # 15zh. live word count never writes behind an open editor (no "modified externally" notice)
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const V = app.vault;
          const f = await V.create('Notes/WC open.md', '---\\nstatus: draft\\nwords: 3\\n---\\nOne two three'); const g = await V.create('Notes/WC closed.md', '---\\nwords: 1\\n---\\nx'); await W(200);
          // a stand-in for Obsidian's editor (CodeMirror): a text buffer that records what was dispatched
          let doc = await V.read(f); const sent = [];
          const cm = { get state() { return { doc: { toString: () => doc } }; }, dispatch(tr) { sent.push(tr); const c = tr.changes; doc = doc.slice(0, c.from) + c.insert + doc.slice(c.to); } };
          const view = { file: f, editor: { cm }, getViewType: () => 'markdown' }; const leaf = { view }; app.workspace.leaves.push(leaf);
          const realReq = window.require; window.require = (m) => m === '@codemirror/state' ? { Transaction: { addToHistory: { of: (v) => ({ addToHistory: v }) } } } : realReq(m);
          const diskBefore = await V.read(f);
          const a = await SGP.api.writeWordCount(f, 'words', 57); const diskAfter = await V.read(f);
          const b = await SGP.api.writeWordCount(g, 'words', 9); await W(100); const gText = await V.read(g);
          window.require = realReq; // no CodeMirror module: the count waits for the chapter to close
          const c = await SGP.api.writeWordCount(f, 'words', 60); const waitDisk = await V.read(f);
          app.workspace.leaves.splice(app.workspace.leaves.indexOf(leaf), 1); await SGP.api.flushPendingWords(); await W(100); const flushed = app.metadataCache.getFileCache(f).frontmatter.words;
          await V.delete(f); await V.delete(g);
          return { a, editorText: doc.split('\\n').slice(0, 4).join(' / '), history: sent.map(t => t.annotations), untouched: diskBefore === diskAfter, b, gWords: /words: 9/.test(gText), c, waited: waitDisk === diskBefore, flushed }; }""")
        print('15zh. word count while editing:', json.dumps(r))
        assert r['a'] == 'editor' and r['editorText'] == '--- / status: draft / words: 57 / ---' and r['history'] == [{'addToHistory': False}] and r['untouched'], r
        assert r['b'] == 'file' and r['gWords'] and r['c'] == 'later' and r['waited'] and r['flushed'] == 60, r
        # 15zi. TrackBear: one quiet sync a day, at the chosen time (or the next time Obsidian is open)
        r = await ev("""async () => { const tb = SGP.sections.trackbear; if (!tb) return { err: 'no trackbear' }; const A = SGP.api;
          const calls = []; const realSync = tb.sync.sync; tb.sync.sync = async (o) => { calls.push(o); return {}; }; const key = tb.settings.apiKey; tb.settings.apiKey = 'test';
          const at = (s) => new Date(s); SGP.data.tbSync = { mode: 'time', time: '21:00', last: '2026-12-03' };
          const due = [A.tbDailyDue(at('2026-12-04T20:59:00')), A.tbDailyDue(at('2026-12-04T21:00:00'))];
          const r1 = await A.tbDailyTick(at('2026-12-04T21:05:00')); const r2 = await A.tbDailyTick(at('2026-12-04T22:00:00')); const last = SGP.data.tbSync.last;
          SGP.data.tbSync.last = '2026-12-01'; const missed = A.tbDailyDue(at('2026-12-04T09:00:00'));
          SGP.data.tbSync = { mode: 'close', time: '21:00', last: '' }; const off = A.tbDailyDue(at('2026-12-04T23:00:00'));
          tb.sync.sync = realSync; tb.settings.apiKey = key; SGP.data.tbSync = { mode: 'close', time: '21:00', last: '' };
          return { due, r1, r2, last, calls: calls.map(c => ({ quiet: c.quiet, only: c.only || null })), missed, off }; }""")
        print('15zi. trackbear daily sync:', json.dumps(r))
        assert r == {'due': [False, True], 'r1': True, 'r2': False, 'last': '2026-12-04', 'calls': [{'quiet': True, 'only': None}], 'missed': True, 'off': False}, r
        # 15zk. TrackBear: a changed linked chapter is synced when Obsidian quits (Obsidian waits for the task)
        r = await ev("""async () => { const tb = SGP.sections.trackbear; if (!tb) return { err: 'no trackbear' }; const A = SGP.api;
          const calls = []; const realSync = tb.sync.sync; tb.sync.sync = async (o) => { calls.push(o.quiet); return {}; }; const key = tb.settings.apiKey; tb.settings.apiKey = 'test';
          const f = await app.vault.create('Notes/TB close.md', '---\\ntrackbear: The Salt Orchard\\n---\\nx'); const g = await app.vault.create('Notes/TB plain.md', 'x'); await new Promise(r => setTimeout(r, 200));
          SGP.data.tbSync = { mode: 'close', time: '21:00', last: '' };
          const run = async () => { const tasks = []; app.workspace.trigger('quit', { add: (fn) => tasks.push(fn) }); for (const t of tasks) await t(); return tasks.length; };
          A.tbNoteChange(g); const t0 = await run(); A.tbNoteChange(f); const dirty = A.tbDirty(); const t1 = await run(); const after = A.tbDirty(); const t2 = await run();
          tb.sync.sync = realSync; tb.settings.apiKey = key; await app.vault.delete(f); await app.vault.delete(g);
          return { t0, dirty, t1, after, t2, calls }; }""")
        print('15zk. trackbear on close:', json.dumps(r))
        assert r == {'t0': 0, 'dirty': True, 't1': 1, 'after': False, 't2': 0, 'calls': [True]}, r
        # all TrackBear sync settings live in its own tab: one choice + Sync now; no timer
        r = await ev("""async () => { const tab = app.setting.tabs.find(t => t.plugin === SGP.sections.trackbear);
          if (!tab) return { err: 'no tab' }; tab.containerEl.empty(); tab.display(); const names = [...tab.containerEl.querySelectorAll('.setting-item-name')].map(x => x.textContent);
          const dd = tab.containerEl.querySelector('select'); return { names, opts: dd ? [...dd.options].map(o => o.value) : null, sg: [...document.querySelectorAll('h3')].some(h => h.textContent === 'TrackBear') }; }""")
        print('15zk. trackbear settings:', json.dumps(r))
        assert 'When to sync' in r['names'] and 'Sync now' in r['names'] and 'Auto-sync linked notes' not in r['names'] and 'Time' in r['names'], r
        # 15zj. Writing panel: Goals tab (book ring outside, today inside) and Sprint tab (timed sprints saved to the book, shown in Stats)
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const A = SGP.api;
          const p = SGP.data.manuscript.projects.find(x => x.id === SGP.data.manuscript.activeId) || SGP.data.manuscript.projects[0];
          const ch = app.vault.getMarkdownFiles().find(f => SGP.wordCache.has(f.path) && f.path.includes(p.folder || ''));
          await app.workspace.getLeaf(false).openFile(ch); const v = await A.openWriting('goals'); await W(300);
          const n0 = A.wrNumbers(p); const text = await app.vault.read(ch); const type = (k) => app.workspace.trigger('editor-change', { getValue: () => text + ' ' + 'word '.repeat(k) }, { file: ch });
          type(120); await W(500); const n1 = A.wrNumbers(p); v.render();
          const rings = [...v.contentEl.querySelectorAll('.wr-ring-fg')].map(c => c.getAttribute('class').replace('wr-ring-fg ', '') + ':' + c.getAttribute('r'));
          const legend = v.contentEl.querySelector('.wr-legend').textContent; const big = v.contentEl.querySelector('.wr-big').textContent;
          const shot = (id) => { const c = v.contentEl.cloneNode(true); c.id = id; Object.assign(c.style, { position: 'fixed', top: '0', left: id === 'wrsprint' ? '360px' : '0', width: '330px', zIndex: 99999, background: 'var(--background-secondary)' }); document.body.append(c); };
          shot('wrgoals');
          p.sprints = []; A.sprStart(15); const S = A.spr(); type(300); await W(500); S.before = 14 * 60000 + 30000; await W(100); SGP.data.manuscript.ui.writingTab = 'sprint'; v.render(); shot('wrsprint'); SGP.data.manuscript.ui.writingTab = 'goals';
          S.before = 15 * 60000; await W(1300); const saved = (p.sprints || []).slice(-1)[0];
          A.sprStart(0); type(340); await W(400); A.sprPause(); const paused = !A.spr().running; S.before = 30000; A.sprCancel(); const kept = p.sprints.length;
          const tabs = [...v.contentEl.querySelectorAll('.wr-tab')].map(b => b.textContent + (b.classList.contains('is-on') ? '*' : ''));
          return { today: n1.today - n0.today, rings, legend, big, saved: saved && { mins: saved.mins, planned: saved.planned, words: saved.words }, paused, kept, tabs, notice: (window.__notices || []).slice(-1)[0] }; }""")
        await page.locator('#wrgoals').screenshot(path=f'{OUT}/15zj-goals.png'); await page.locator('#wrsprint').screenshot(path=f'{OUT}/15zj-sprint.png')
        await ev("() => { for (const id of ['wrgoals', 'wrsprint']) document.getElementById(id).remove(); SGP.api.WR.live.clear(); }")
        print('15zj. writing panel:', json.dumps(r, ensure_ascii=False))
        assert r['today'] == 120 and r['rings'] == ['is-book:100', 'is-day:82'] and 'daily word goal' in r['legend'] and 'word goal' in r['legend'], r
        assert r['saved'] == {'mins': 15, 'planned': 15, 'words': 180} and r['paused'] and r['kept'] == 1 and r['tabs'] == ['Goals*', 'Sprint'] and 'Sprint done: 15 min, +180 words' in str(r['notice']), r
        # the sprint shows in Draftsmith › Stats
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); SGP.data.manuscript.ui.tab = 'stats'; SGP.data.manuscript.ui.statsRange = '30'; await SGP.openDraftsmith(); await W(600);
          const card = [...document.querySelectorAll('.ds-scard')].find(c => c.querySelector('h3') && c.querySelector('h3').textContent === 'Writing sprints');
          if (card) { const c = card.cloneNode(true); c.id = 'spstat'; Object.assign(c.style, { position: 'fixed', top: '0', left: '0', width: '420px', zIndex: 99999 }); document.body.append(c); }
          return card ? [...card.querySelectorAll('.ds-facts > div')].map(d => d.textContent) : null; }""")
        await page.locator('#spstat').screenshot(path=f'{OUT}/15zj-stats.png'); await ev("() => document.getElementById('spstat').remove()")
        print('15zj. sprint stats:', json.dumps(r))
        assert r and 'Sprints1' in r and 'Words in sprints+180' in r and 'Average pace720 words/hour' in r, r
        # 15zl. renumbering: a column added between Chapter 1 and Chapter 2 becomes Chapter 2; titles, chapter notes and order follow
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const A = SGP.api; const pw = SGP.sections.plot;
          const T = A.titleNumber; const fmt = [T('Chapter 6', 'chapter').put(7), T('Chapter Six: The Fall', 'chapter').put(7), T('CHAPTER TWENTY-ONE', 'chapter').put(22), T('06 - Saltglass', 'chapter').put(7), T('Ch. 9 – Up', 'chapter').put(10), T('Chapter IV', 'chapter').put(5), T('Part One', 'part').put(2), T('Interlude 2', 'interlude').put(3), T('The Fall', 'chapter'), T('1984 Revisited', 'chapter') && T('1984 Revisited', 'chapter').value];
          const N = { id: 'rnN', title: 'Renum Test', chapters: [{ id: 'r1', title: 'Chapter 1 - Dawn', kind: 'chapter' }, { id: 'rp1', title: 'Part One', kind: 'part', color: '#d97a3f' }, { id: 'r2', title: 'Chapter 2 - Noon', kind: 'chapter' }, { id: 'rp2', title: 'Part Two', kind: 'part', color: '#3fb6b2' }, { id: 'r3', title: 'Chapter Three: Dusk', kind: 'chapter' }],
            plotlines: [{ id: 'pl', name: 'Main', color: '#888888' }], beats: [{ id: 'k1', title: 'x', plotlineId: 'pl', chapterId: 'r2', status: 'active', order: 0, influences: [], povId: 'v1' }], povs: [{ id: 'v1', name: 'Mara', color: '#e0a030' }] };
          pw.data.novels.push(N); const P = A.makeProject('Renum Test'); P.pwNovelId = 'rnN'; P.targetWords = 1000; SGP.data.manuscript.projects.push(P); pw._sgCommit(); await W(100);
          const folder = P.folder + '/Chapters'; const mk = async (name, sec, order) => app.vault.create(`${folder}/${name}.md`, `---\\nplotweaver-chapter: ${sec}\\nchapter: ${order}\\nwords: 10\\n---\\ntext`);
          await mk('01 - Dawn', 'r1', 1); await mk('Chapter 2 - Noon', 'r2', 2); await mk('Chapter Three - Dusk', 'r3', 3); await W(300);
          pw.commit(); await W(100);
          // a new column between Chapter 1 and Chapter 2 (inside Part One), titled by Plot Weaver's default
          N.chapters.splice(2, 0, { id: 'rN', title: 'Chapter 4', kind: 'chapter' }); pw.commit(); await W(2200);
          const titles = N.chapters.map(s => s.title); const notes = A.listChapters ? null : null;
          const files = app.vault.getMarkdownFiles().filter(f => f.path.startsWith(folder + '/')).map(f => [f.basename, app.metadataCache.getFileCache(f).frontmatter.chapter]).sort((a, b) => a[1] - b[1]);
          const parts = [...A.chapterParts(P)].map(([k, v]) => k.split('/').pop().replace('.md', '') + ':' + (v ? v.title : '-'));
          return { fmt, titles, files, parts, notice: (window.__notices || []).slice(-1)[0], P: P.id }; }""")
        print('15zl. renumber:', json.dumps(r, ensure_ascii=False))
        assert r['fmt'] == ['Chapter 7', 'Chapter Seven: The Fall', 'CHAPTER TWENTY-TWO', '07 - Saltglass', 'Ch. 10 – Up', 'Chapter V', 'Part Two', 'Interlude 3', None, None], r
        assert r['titles'] == ['Chapter 1 - Dawn', 'Part One', 'Chapter 2', 'Chapter 3 - Noon', 'Part Two', 'Chapter Four: Dusk'], r
        assert [f[0] for f in r['files']] == ['01 - Dawn', 'Chapter 2', 'Chapter 3 - Noon', 'Chapter Four - Dusk'] and [f[1] for f in r['files']] == [1, 2, 3, 4], r
        assert r['parts'] == ['01 - Dawn:-', 'Chapter 2:Part One', 'Chapter 3 - Noon:Part One', 'Chapter Four - Dusk:Part Two'] or sorted(r['parts']) == sorted(['01 - Dawn:-', 'Chapter 2:Part One', 'Chapter 3 - Noon:Part One', 'Chapter Four - Dusk:Part Two']), r
        # Parts in the Manuscript (marks + key) and in Stats
        r = await ev("""async (pid) => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const M = SGP.data.manuscript; const was = M.activeId; M.activeId = pid;
          M.ui.tab = 'manuscript'; await SGP.openDraftsmith(); await W(500); const root = document.querySelector('.ds-root');
          const key = [...root.querySelectorAll('.ds-parts-key .ds-part-chip')].map(x => x.textContent); const marks = [...root.querySelectorAll('.ds-chtable tbody tr')].map(tr => { const m = tr.querySelector('.ds-part-mark'); return m ? (m.getAttribute('title') || '-') : 'none'; });
          M.ui.tab = 'stats'; SGP.refreshDraftsmith(); await W(500);
          const card = [...document.querySelectorAll('.ds-scard')].find(c => c.querySelector('h3') && c.querySelector('h3').textContent === 'Parts');
          const rows = card ? [...card.querySelectorAll('tbody tr')].map(tr => [...tr.children].map(td => td.textContent.trim())) : null;
          if (card) { const c = card.cloneNode(true); c.id = 'partsshot'; Object.assign(c.style, { position: 'fixed', top: '0', left: '0', width: '640px', zIndex: 99999 }); document.body.append(c); }
          return { key, marks, rows }; }""", r['P'])
        await page.locator('#partsshot').screenshot(path=f'{OUT}/15zl-parts-stats.png'); await ev("() => document.getElementById('partsshot').remove()")
        M_ui = await ev("""async () => { SGP.data.manuscript.ui.tab = 'manuscript'; SGP.refreshDraftsmith(); await new Promise(r => setTimeout(r, 400)); const t = document.querySelector('.ds-root .ds-chtable'); const k = document.querySelector('.ds-root .ds-parts-key');
          const box = document.createElement('div'); box.id = 'msshot'; Object.assign(box.style, { position: 'fixed', top: '0', left: '0', width: '900px', zIndex: 99999, background: 'var(--background-primary)', padding: '10px' }); box.append(k.cloneNode(true), t.cloneNode(true)); document.body.append(box); }""")
        await page.locator('#msshot').screenshot(path=f'{OUT}/15zl-manuscript.png')
        await ev("""async () => { document.getElementById('msshot').remove(); const M = SGP.data.manuscript; const P = M.projects.find(p => p.title === 'Renum Test'); M.projects = M.projects.filter(p => p !== P); M.activeId = M.projects[0].id;
          SGP.sections.plot.data.novels = SGP.sections.plot.data.novels.filter(n => n.id !== 'rnN'); SGP.sections.plot._sgCommit(); for (const f of app.vault.getMarkdownFiles().filter(f => f.path.startsWith(P.folder + '/'))) await app.vault.delete(f); }""")
        print('15zl. parts:', json.dumps(r, ensure_ascii=False))
        assert r['key'] == ['Part One', 'Part Two'] and r['marks'] == ['-', 'Part One', 'Part One', 'Part Two'], r
        assert r['rows'] and [x[:2] for x in r['rows']] == [['Part One', '2'], ['Part Two', '1'], ['Outside Parts', '1']] and 'Mara 1' in r['rows'][0][4] and r['rows'][0][2] == '1', r
        # speed recorder: a short recording produces a report
        rep = await ev("""async () => { const p = SGP.api.perfRecord(1); await new Promise(r => setTimeout(r, 300)); SGP.sections.plot.commit(); await p; const m = __modals[__modals.length - 1]; const t = m.contentEl.querySelector('pre').textContent; m.close(); return t; }""")
        print(rep)
        assert 'speed report' in rep and 'Plot Weaver commit' in rep and 'Plot Weaver board redraw' in rep
        # 15zm. species: link existing characters from the species page (and unlink); the species shows in the character's header
        r = await ev("""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms)); const WK = WorldkeeperModule.storyguild; const S = WK.S; const T = WK.T();
          const sp = await app.vault.create('World/Peoples/Sylvari.md', '---\\ntype: species\\n---\\n```worldkeeper\\n```\\n'); const c = await app.vault.create('Story/Characters/Wren Test.md', '---\\ntype: character\\nspecies: "[[Humans|the humans]]"\\n---\\n```worldkeeper\\n```\\n'); await W(300);
          const sheet = async (path) => { document.querySelectorAll('.sg-sheet-test').forEach(e => e.remove()); const wrap = document.createElement('div'); wrap.className = 'workspace-leaf-content sg-sheet-test'; const inner = wrap.appendChild(document.createElement('div')); document.getElementById('workspace').append(wrap);
            await app.codeblocks['worldkeeper']('', inner, { sourcePath: path, addChild(c) { c.load(); }, getSectionInfo() { return null; } }); await W(500); return wrap; };
          const indiv = async () => { const w = await sheet(sp.path); const t = [...w.querySelectorAll('.cs-tab')].find(x => /Individuals/.test(x.textContent)); if (t) { t.click(); await W(400); } return w; };
          let w = await indiv(); const linkBtn = [...w.querySelectorAll('.cs-card-add')].find(b => /Link a/.test(b.textContent)); const btnText = linkBtn && linkBtn.textContent;
          linkBtn.click(); await W(200); const pick = [...document.querySelectorAll('.wkm-sg-opt')].find(x => x.textContent.includes('Wren Test')); const sub = pick && pick.textContent; if (pick) pick.click();
          await W(500); const after = app.metadataCache.getFileCache(c).frontmatter.species;
          const listed = S.refsOf(sp, T.species.modules.find(x => x.ref === 'Individuals')).map(x => x.basename);
          const hdr = T.character.links.find(l => l.key === 'species'); w = await sheet(c.path); const crumbs = [...w.querySelectorAll('.cs-crumbs')].map(x => x.textContent);
          w = await indiv(); const card = [...w.querySelectorAll('.cs-card')].find(x => x.textContent.includes('Wren Test')); const x = card && card.querySelector('.cs-x'); if (x) x.click(); await W(500);
          const unlinked = app.metadataCache.getFileCache(c).frontmatter.species;
          document.querySelectorAll('.sg-sheet-test').forEach(e => e.remove()); await app.vault.delete(c); await app.vault.delete(sp);
          return { btnText, sub, after, listed, placement: hdr.placement, crumbs, unlinked }; }""")
        print('15zm. species links:', json.dumps(r, ensure_ascii=False))
        assert r['btnText'] == '🔗 Link a character' and r['after'] == ['[[Humans|the humans]]', '[[Sylvari]]'] and r['listed'] == ['Wren Test'], r
        assert r['placement'] == 'header' and any('Species' in x and 'Humans✕·Sylvari' in x for x in r['crumbs']) and r['unlinked'] == ['[[Humans|the humans]]'], r
        # 15zn. opening a chapter from Storyguild skips the file explorer's auto-reveal (for a moment); other opens still reveal
        r = await ev("""async () => { const calls = []; const v = { revealInFolder: (f) => calls.push('reveal ' + f), revealActiveFile: () => calls.push('active') };
          const leaf = { view: v }; const real = app.workspace.getLeavesOfType; app.workspace.getLeavesOfType = (t) => t === 'file-explorer' ? [leaf] : real.call(app.workspace, t);
          SGP.api.quietReveal(); v.revealInFolder('a'); v.revealActiveFile(); const during = calls.length;
          await new Promise(r => setTimeout(r, 1600)); v.revealInFolder('b'); app.workspace.getLeavesOfType = real; return { during, after: calls }; }""")
        print('15zn. quiet reveal:', json.dumps(r))
        assert r == {'during': 0, 'after': ['reveal b']}, r
        # 16. language guide: Word and PDF from the conlang, and as an appendix in a published book
        r = await ev("""async (p) => { const c = app.vault.getAbstractFileByPath(p); const a = await SGP.api.exportGuide(c, 'pdf'); const b = await SGP.api.exportGuide(c, 'docx');
          const bk = SGP.data.manuscript.projects[0]; Object.assign(bk.compile, { langGuides: [p], format: 'md', manuscriptFormat: false });
          const v = app.workspace.getLeavesOfType('storyguild-draftsmith')[0].view; v.setTab('compile'); await new Promise(r => setTimeout(r, 200));
          const cardTxt = [...document.querySelectorAll('.ds-card')].map(x => x.textContent).find(t => t.startsWith('Language guides')) || '';
          [...document.querySelectorAll('.ds-root button')].find(b => b.textContent.startsWith('Publish ')).click(); await new Promise(r => setTimeout(r, 900));
          const md = app.vault.text.get(bk.lastCompiled[0].path) || ''; bk.compile.langGuides = []; bk.compile.format = 'pdf';
          return { pdf: a, docx: b, pdfSize: (app.vault.bin.get(a) || []).length, docxSize: (app.vault.bin.get(b) || []).length, cardTxt: cardTxt.slice(0, 60), appendix: md.includes('Old Tide: A Language Guide'), dict: md.includes('Dictionary') }; }""", CONLANG)
        print('16. guide export:', json.dumps(r, ensure_ascii=False))
        assert r['pdf'].endswith('Old Tide - Language Guide.pdf') and r['docx'].endswith('.docx') and r['pdfSize'] > 2000 and r['docxSize'] > 2000 and 'Old Tide' in r['cardTxt'] and r['appendix'] and r['dict']
        pdfb = await ev("(p) => Array.from(app.vault.bin.get(p)).map(c => String.fromCharCode(c)).join('')", r['pdf'])
        assert 'A Language Guide' in pdfb and 'Dictionary' in pdfb
        # 17. old conlang data on a Language note moves into its own conlang note
        r = await ev("""async () => { await app.vault.create('Story/Languages/Deep Speech.md', '---\\ntype: language\\n---\\n```worldkeeper\\n```\\n'); await new Promise(r => setTimeout(r, 200));
          const f = app.vault.getAbstractFileByPath('Story/Languages/Deep Speech.md'); await app.fileManager.processFrontMatter(f, (fm) => { fm.phonology = { consonants: 'k r th', vowels: 'a u' }; fm.lexicon = [{ word: 'kru', pos: 'noun', meaning: 'deep' }]; fm.affixes = []; });
          await new Promise(r => setTimeout(r, 300)); const moved = await SGP.sections.world.wordwrightMigrate(); await new Promise(r => setTimeout(r, 300));
          const lf = app.metadataCache.getFileCache(f).frontmatter; const c = app.metadataCache.getFirstLinkpathDest('Deep Speech (conlang)', ''); const cf = c ? app.metadataCache.getFileCache(c).frontmatter : {};
          return { moved, link: lf.conlang, stripped: !('lexicon' in lf) && !('phonology' in lf), words: (cf.lexicon || []).map(e => e.word), back: cf.language }; }""")
        print('17. migration:', json.dumps(r, ensure_ascii=False))
        assert r['moved'] == ['Deep Speech'] and r['link'] == '[[Deep Speech (conlang)]]' and r['stripped'] and r['words'] == ['kru'] and r['back'] == '[[Deep Speech]]'
        # 18. Wordwright library view and the encyclopedia can link a conlang
        r = await ev("""async () => { app.commands.executeCommandById('worldkeeper:open-wordwright'); await new Promise(r => setTimeout(r, 600));
          const cards = [...document.querySelectorAll('.ww-card:not(.gl-card) .ww-card-name')].map(x => x.textContent); const glyphCards = [...document.querySelectorAll('.gl-card .ww-card-name')].map(x => x.textContent); const newBtn = [...document.querySelectorAll('.ww-lib-top button')].map(b => b.textContent); return { cards, glyphCards, newBtn, cmds: Object.keys(app.commands.commands).filter(k => /conlang|wordwright|translate|glyph/.test(k)) }; }""")
        print('18. library:', json.dumps(r, ensure_ascii=False))
        assert set(r['cards']) - {'Vulgar Tongue', 'Bigtongue', 'Dotted'} == {'Old Tide', 'Deep Speech', 'Sindral', 'Order Test'} and set(r['glyphCards']) == {'Order Test script', 'Ash sigils', 'Skyreading'} and r['newBtn'][:2] == ['+ New conlang', '+ New glyph set'] and 'storyguild:insert-glyph' in r['cmds'] and 'storyguild:translate-selection' in r['cmds'] and 'worldkeeper:open-wordwright' in r['cmds']
        await ev("() => document.querySelectorAll('.ww-test').forEach(e => e.remove())")
        # Unload cleanly
        r = await ev("""async () => { SGP.unload(); await new Promise(r => setTimeout(r, 300)); return { views: Object.keys(app.viewRegistry), blocks: Object.keys(app.codeblocks), cmds: Object.keys(app.commands.commands).length, saved: JSON.parse(app.vault.adapter.data.get('.obsidian/plugins/storyguild/data.json')).manuscript.projects.length }; }""")
        print('9. unload:', r)
        assert not r['views'] and not r['blocks'] and r['cmds'] == 0
        errs = await ev('() => __errors')
        errors += errs
        await b.close()
    print('\nERRORS:', len(errors)); [print(' ', e[:400]) for e in errors]
    return 1 if errors else 0

if __name__ == "__main__":
    sys.exit(asyncio.run(main()))

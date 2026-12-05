"""Profile a Plot Weaver card move on a big book (CPU profile via Chrome DevTools).
python3 test/perf.py   (after node scripts/build.mjs)"""
import asyncio, json, os, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.async_api import async_playwright
import run as R

BIG = r"""async () => { const W = (ms) => new Promise(r => setTimeout(r, ms));
  const p = SGP.data.manuscript.projects[0]; const pw = SGP.sections.plot; const n = pw.data.novels.find(x => x.id === p.pwNovelId);
  // 40 chapters with notes, 6 plotlines, 240 cards
  const folder = (p.chaptersFolder || (p.folder + '/Chapters'));
  while (n.plotlines.length < 6) n.plotlines.push({ id: 'pl' + n.plotlines.length, name: 'Line ' + n.plotlines.length, color: '#' + (0x335577 + n.plotlines.length * 0x221100).toString(16).slice(0, 6) });
  for (let i = n.chapters.length; i < 40; i++) n.chapters.push({ id: 'c' + i, title: 'Chapter ' + (i + 1) + ' - Test ' + i });
  pw._sgCommit(); await W(300);
  await SGP.api.chaptersFromPlot ? SGP.api.chaptersFromPlot() : null;
  for (let i = 0; i < 40; i++) { const sec = n.chapters[i]; const path = `${folder}/${String(i + 1).padStart(2, '0')} - ${sec.title}.md`;
    if (!app.vault.getAbstractFileByPath(path)) await app.vault.create(path, `---\nplotweaver-chapter: ${sec.id}\nwords: ${800 + i}\n---\n` + 'word '.repeat(800 + i)); }
  n.povs = n.povs && n.povs.length ? n.povs : [{ id: 'v1', name: 'Mara', color: '#e0a030' }, { id: 'v2', name: 'Teodor', color: '#30a0e0' }];
  let k = 0; for (const pl of n.plotlines) for (let i = 0; i < 40; i++) n.beats.push({ id: 'b' + (k++), title: 'Beat ' + k, summary: 'Something **happens** here ' + k, plotlineId: pl.id, chapterId: n.chapters[i].id, status: 'active', order: i, influences: [], povId: n.povs[(i + k) % n.povs.length].id });
  pw._sgCommit(); await W(1500);
  await pw.openBoard(n.id); await SGP.openDraftsmith(); await SGP.api.openStorySidebar('guide'); await SGP.api.openWriting('goals'); await W(1500);
  return { chapters: n.chapters.length, beats: n.beats.length, files: app.vault.getMarkdownFiles().length };
}"""

MOVE = r"""async () => { const pw = SGP.sections.plot; const p = SGP.data.manuscript.projects[0]; const n = pw.data.novels.find(x => x.id === p.pwNovelId);
  const b = n.beats.find(x => x.id === 'b5'); b.chapterId = b.chapterId === n.chapters[6].id ? n.chapters[7].id : n.chapters[6].id;
  const log = []; const wrap = (o, k, tag) => { const f = o[k]; o['__' + k] = f; o[k] = function (...a) { log.push(tag + ' ' + (a[0] && (a[0].path || (typeof a[0] === 'string' ? a[0] : '')) || '')); return f.apply(this, a); }; };
  wrap(app.vault, 'modify', 'modify'); wrap(app.vault, 'process', 'process'); wrap(app.fileManager, 'processFrontMatter', 'frontmatter'); wrap(app.vault.adapter, 'write', 'write'); wrap(SGP, 'saveData', 'saveData');
  const t0 = performance.now(); pw.commit(); const sync = performance.now() - t0; await new Promise(r => setTimeout(r, 2500));
  for (const [o, k] of [[app.vault, 'modify'], [app.vault, 'process'], [app.fileManager, 'processFrontMatter'], [app.vault.adapter, 'write'], [SGP, 'saveData']]) { o[k] = o['__' + k]; delete o['__' + k]; }
  const size = JSON.stringify(SGP.data).length; const parts = Object.fromEntries(Object.entries(SGP.data).map(([k, v]) => [k, JSON.stringify(v || null).length]).sort((a, b) => b[1] - a[1]).slice(0, 6));
  return { sync: Math.round(sync), writes: log, dataSize: size, parts }; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--allow-file-access-from-files'])
        page = await b.new_page(viewport={'width': 1280, 'height': 1000})
        await page.goto('file://' + os.path.join(R.HERE, 'harness.html'))
        ev = page.evaluate
        await ev(R.SEED, {'jpg': R.jpeg_b64()})
        await ev("""async () => { const m = __modals[0]; [...m.contentEl.querySelectorAll('button')].find(b => b.textContent === 'Import and switch').click(); await new Promise(r => setTimeout(r, 800)); }""")
        print('big book:', await ev(BIG))
        cdp = await page.context.new_cdp_session(page)
        r = await ev("""async () => { const v = app.workspace.getLeavesOfType('plot-weaver-board')[0].view; const W = (ms) => new Promise(r => setTimeout(r, ms));
          const cells = [...v.contentEl.querySelectorAll('.pw-cell')].filter(c => c.querySelectorAll('.pw-card').length >= 1); const cell = cells[3]; const card = cells[0].querySelector('.pw-card'); const id = card.dataset.id;
          const dt = new DataTransfer(); card.dispatchEvent(new DragEvent('dragstart', { dataTransfer: dt, bubbles: true })); await W(20);
          let muts = 0; const mo = new MutationObserver((l) => { for (const m of l) for (const n of [...m.addedNodes]) if (n.classList && n.classList.contains('pw-drop-indicator')) muts++; }); mo.observe(v.contentEl, { childList: true, subtree: true });
          const r = cell.querySelector('.pw-card').getBoundingClientRect(); const t0 = performance.now();
          for (let i = 0; i < 40; i++) cell.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: r.left + 5, clientY: i < 30 ? r.top + 2 : r.bottom + 40 }));
          const ms = performance.now() - t0; await W(20); mo.disconnect();
          cell.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: r.left + 5, clientY: r.top + 2 })); await W(300);
          const n = SGP.sections.plot.data.novels.find(x => x.id === SGP.data.manuscript.projects[0].pwNovelId); const b = n.beats.find(x => x.id === id);
          const cellIds = [...app.workspace.getLeavesOfType('plot-weaver-board')[0].view.contentEl.querySelectorAll('.pw-cell')].map(c => [...c.querySelectorAll('.pw-card')].map(x => x.dataset.id));
          const at = cellIds.find(ids => ids.includes(id)); return { dragoverMs: Math.round(ms), markerMoves: muts, landedFirst: at && at[0] === id }; }""")
        print('drag:', r)
        r = await ev("""async () => { const v = app.workspace.getLeavesOfType('plot-weaver-board')[0].view; const n = v.novel; const W = (ms) => new Promise(r => setTimeout(r, ms));
          for (let i = 0; i < 30; i++) n.beats[i].influences.push({ to: n.beats[i + 40].id, note: i % 3 ? '' : 'leads to ' + i });
          v.ui.showArrows = true; v.render(); await W(300); const t0 = performance.now(); v.drawArrows(); const ms = performance.now() - t0;
          const arrows = v.svgEl.querySelectorAll('.pw-arrow').length, bgs = v.svgEl.querySelectorAll('.pw-arrow-label-bg').length;
          // each arrow's start dot sits on its card's edge
          const g = v.svgEl.querySelector('.pw-arrow'); const from = v.cardEls.get(g.dataset.from).getBoundingClientRect(); const gr = v.gridEl.getBoundingClientRect(); const cx = +g.querySelector('.pw-arrow-origin').getAttribute('cx') + gr.left;
          const onEdge = Math.abs(cx - from.right) < 1.5 || Math.abs(cx - from.left) < 1.5;
          for (let i = 0; i < 30; i++) n.beats[i].influences = []; return { arrows, bgs, ms: Math.round(ms), onEdge }; }""")
        print('arrows:', r)
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', {'interval': 200})
        await ev(MOVE)  # warm up
        await cdp.send('Profiler.start')
        r = await ev(MOVE)
        prof = (await cdp.send('Profiler.stop'))['profile']
        print('commit (sync part):', r)
        nodes = {nd['id']: nd for nd in prof['nodes']}
        dt = collections.Counter(); total = 0
        times = prof['timeDeltas']; samples = prof['samples']
        for sid, d in zip(samples, times): dt[sid] += d
        self_t = collections.Counter();
        for nid, t in dt.items():
            cf = nodes[nid]['callFrame']; name = f"{cf['functionName'] or '(anon)'} {os.path.basename(cf['url'])}:{cf['lineNumber']+1}"
            if cf['functionName'] in ('(idle)', '(program)', '(garbage collector)'): name = cf['functionName']
            self_t[name] += t
        busy = sum(t for k, t in self_t.items() if k != '(idle)')
        print(f'busy {busy/1000:.0f} ms of {sum(self_t.values())/1000:.0f} ms')
        for k, t in self_t.most_common(25): print(f'{t/1000:8.1f} ms  {k}')
        # inclusive time for a few named functions
        parent = {}
        for nd in prof['nodes']:
            for c in nd.get('children', []): parent[c] = nd['id']
        incl = collections.Counter()
        for nid, t in dt.items():
            seen = set(); x = nid
            while x is not None:
                cf = nodes[x]['callFrame']; nm = cf['functionName']
                if nm and nm not in seen: incl[nm] += t; seen.add(nm)
                x = parent.get(x)
        print('--- inclusive ---')
        for k, t in incl.most_common(40): print(f'{t/1000:8.1f} ms  {k}')
        await b.close()

asyncio.run(main())

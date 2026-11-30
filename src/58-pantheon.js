/* =====================================================================
   Pantheons: god cards no longer keep a rank, domains or symbol of their own
   ---------------------------------------------------------------------
   On start, each pantheon's "gods" entries are cut down to the god's link.
   Domains and a symbol typed on a card move onto the god's own note when
   that note doesn't have them yet; ranks are removed.
   ===================================================================== */
async function migratePantheonGods() {
  const S = wkS(); if (!S) return 0; let n = 0;
  const notes = [...new Set([...(S.notesOf('pantheon') || [])])];
  for (const f of notes) {
    const gods = [].concat(fmOf(f).gods || []); if (!gods.some((g) => g && typeof g === 'object' && ('rank' in g || 'domains' in g || 'symbol' in g))) continue;
    for (const g of gods) {
      if (!g || typeof g !== 'object') continue;
      const name = String(g.name || '').replace(/^\[\[|\]\]$/g, '').replace(/\|.*$/, '');
      const god = name && app().metadataCache.getFirstLinkpathDest(name, f.path); if (!(god instanceof TFile)) continue;
      const dom = [].concat(g.domains || []).map(String).filter((x) => x.trim()); const sym = String(g.symbol || '').trim();
      const gfm = fmOf(god); const needDom = dom.length && ![].concat(gfm.domains || []).length; const needSym = sym && !String(gfm.symbol || '').trim();
      if (needDom || needSym) await setFm(god, (x) => { if (needDom) x.domains = dom; if (needSym) x.symbol = sym; });
    }
    await setFm(f, (x) => { x.gods = [].concat(x.gods || []).map((g) => (g && typeof g === 'object' ? { name: g.name } : g)); });
    n++;
  }
  try { const st = HOST.world && HOST.world.settings; if (st && 'divineRanks' in st) { delete st.divineRanks; await HOST.world.saveSettingsQuiet(); } } catch (e) { console.error(e); }
  if (n && HOST.world) HOST.world.refreshSoon(200);
  return n;
}

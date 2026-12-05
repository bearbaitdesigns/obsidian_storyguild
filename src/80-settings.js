/* =====================================================================
   Storyguild settings tab (Worldkeeper and Plot Weaver keep their own tabs)
   ===================================================================== */
class StoryguildSettingTab extends PluginSettingTab {
  constructor(plugin) { super(plugin.app, plugin); this.plugin = plugin; }
  display() {
    const c = this.containerEl; c.empty(); c.addClass('ds-settings');
    const d = SG.data; const s = DSS(); const save = () => SG.saveSoon();
    c.createEl('h2', { text: 'Storyguild' });
    c.createEl('p', { cls: 'setting-item-description', text: 'Draftsmith, Worldkeeper and Plot Weaver in one plugin. Worldkeeper and Plot Weaver have their own settings tabs in the list on the left.' });

    c.createEl('h3', { text: 'Sections' });
    for (const [key, name, desc] of [['world', 'Worldkeeper', 'Worldbuilding sheets, dashboards, encyclopedia, Home, milestones, to-do list, and Wayfinder maps (settings and custom pins: Worldkeeper → 🧭 Wayfinder).'], ['plot', 'Plot Weaver', 'Plotlines × chapters board, POVs, off-screen events, cause and effect.'], ['trackbear', 'TrackBear', 'Your TrackBear stats, projects, goals and leaderboards; log or sync word counts from your chapters. New chapter notes get the “trackbear” property (settings: TrackBear Stats tab).']]) {
      const old = this.plugin.oldEnabled(key);
      const status = old ? `Paused: the separate ${key === 'trackbear' ? 'TrackBear Stats' : name} plugin is still turned on.` : HOST[key] ? 'Running.' : 'Off.';
      const row = new Setting(c).setName(name).setDesc(`${desc} ${status}`).addToggle((t) => t.setValue(!!d.modules[key]).setDisabled(old).onChange(async (v) => { d.modules[key] = v; await SG.saveNow(); if (v) await SG.loadSections(); else SG.unloadSection(key); this.display(); }));
      if (key === 'trackbear' && old) row.addButton((b) => b.setButtonText('Switch').setCta().setTooltip('Copy the TrackBear Stats plugin’s settings in and turn the separate plugin off').onClick(async () => { await adoptTrackBear(true); d.modules.trackbear = true; await SG.loadSections(); this.display(); }));
    }
    new Setting(c).setName('Import from the separate plugins').setDesc(d.migration.state === 'done' ? `Done ${d.migration.at ? new Date(d.migration.at).toLocaleString() : ''}${d.migration.backup ? ` · backup in ${d.migration.backup}` : ''}. Run it again to re-import (a new backup is made first).` : 'Copy settings and outlines from Worldkeeper and Plot Weaver into Storyguild. Notes are never changed.')
      .addButton((b) => b.setButtonText('Import…').onClick(async () => { const f = await detectOld(); if (!f.world && !f.plot) { notice('Worldkeeper and Plot Weaver were not found in this vault.'); return; } new MigrationModal(f, true).open(); }));

    c.createEl('h3', { text: 'Shared note properties' });
    c.createEl('p', { cls: 'setting-item-description', text: `All three sections read the same status and word-count properties. Status comes from Plot Weaver’s settings (now “${statusKey()}”); word counts are always kept in “words” and its status list (${statusDefs().map((x) => x.name).join(', ')}).` });
    const key = (k, name, desc) => new Setting(c).setName(name).setDesc(desc).addText((t) => t.setValue(s.keys[k] || '').onChange((v) => { s.keys[k] = v.trim(); save(); }));
    key('chapter', 'Chapter order property', 'A number that sets the order of chapters (when not following Plot Weaver).');
    key('kind', 'Chapter type property', 'chapter, prologue, interlude or epilogue. For chapters linked to Plot Weaver, the board’s section type is used.');
    key('draft', 'Chapter draft property', 'The draft number of each chapter.');
    key('pov', 'POV property', 'Optional. Shown on the Manuscript tab.');
    key('pwChapter', 'Plot Weaver chapter property', 'Links a chapter note to a chapter on the Plot Weaver board.');
    key('project', 'Project property', 'Added to new chapter notes, linking them to the book.');
    c.createEl('h3', { text: 'Chapter numbers' });
    const rn = renumSet();
    new Setting(c).setName('Renumber chapters when the board changes').setDesc('Add a column between Chapter 5 and Chapter 6 and it becomes Chapter 6; the old Chapter 6 becomes Chapter 7, and so on. Also when columns are moved or deleted, or chapters are reordered in Draftsmith. Only titles that carry a number change (“Chapter 6”, “Chapter Six: …”, “06 - …”); interludes and parts keep their own count.')
      .addToggle((t) => t.setValue(!!rn.auto).onChange((v) => { rn.auto = v; save(); }));
    new Setting(c).setName('Keep the manuscript in step').setDesc('Chapter notes are renamed to match (links to them are kept), and a new column gets a chapter note of its own, in its place in the manuscript.')
      .addToggle((t) => t.setValue(!!rn.notes).onChange((v) => { rn.notes = v; save(); }))
      .addButton((b) => b.setButtonText('Renumber now').onClick(() => renumberNow()));
    c.createEl('h3', { text: 'TrackBear' });
    const tbd = tbDailySet();
    new Setting(c).setName('Sync to TrackBear once a day').setDesc('At this time every chapter linked to a TrackBear project is synced, quietly: you only see a notice when words are logged. If Obsidian isn’t open then, it syncs the next time it is. Needs the TrackBear section and an API key.')
      .addToggle((t) => t.setValue(!!tbd.on).onChange((v) => { tbd.on = v; save(); }))
      .addText((t) => { t.inputEl.type = 'time'; t.setValue(tbd.time).onChange((v) => { if (/^\d{2}:\d{2}$/.test(v)) { tbd.time = v; save(); } }); });
    new Setting(c).setName('Sync to TrackBear when Obsidian closes').setDesc('When you quit Obsidian, chapters linked to TrackBear that changed since the last sync are synced first (Obsidian waits a few seconds for it). On a phone this happens when Obsidian goes to the background.')
      .addToggle((t) => t.setValue(!!tbd.onClose).onChange((v) => { tbd.onClose = v; save(); }));
    c.createEl('h3', { text: 'Worldkeeper pictures' });
    c.createEl('p', { cls: 'setting-item-description', text: 'Profile pictures, banners and gallery images of Worldkeeper notes, kept in one folder per note: Pictures/Characters/Alayne/… Pictures used by more than one note go into Pictures/Shared.' });
    const pic = picSet();
    new Setting(c).setName('Keep pictures organized').setDesc('New uploads are saved in the note’s folder and named after it; a picture picked from elsewhere is moved there; renaming a note or changing its type moves its pictures too.')
      .addToggle((t) => t.setValue(!!pic.auto).onChange((v) => { pic.auto = v; save(); }));
    new Setting(c).setName('Pictures folder').setDesc('{root} is Worldkeeper’s world folder.')
      .addText((t) => t.setPlaceholder(PIC_DEF.folder).setValue(pic.folder).onChange((v) => { pic.folder = v.trim() || PIC_DEF.folder; save(); }));
    new Setting(c).setName('Organize the pictures you already have').setDesc('Shows what will move before anything changes. Links follow the move; file names stay as they are.')
      .addButton((b) => b.setButtonText('Organize…').onClick(() => openPictureOrganizer()));
    c.createEl('h3', { text: 'Layout' });
    new Setting(c).setName('Phone layout').setDesc('A layout made for phones in all three sections: cards instead of wide tables, one Plot Weaver chapter at a time, bigger buttons. “Automatic” uses it on phones only; “Always” is handy in a narrow pane on a tablet or computer.')
      .addDropdown((d) => d.addOptions({ auto: 'Automatic', on: 'Always', off: 'Never' }).setValue(s.phoneLayout || 'auto').onChange((v) => { s.phoneLayout = v; save(); applyPhoneClass(); if (isPhone()) tapToHideTips(); else untapToHideTips(); decorateCollapsibles(document); SG.refreshDraftsmith(); for (const l of SG.app.workspace.getLeavesOfType('plot-weaver-board')) l.view.render && l.view.render(); }));
    new Setting(c).setName('Keep word counts up to date').setDesc(`Writes the word count of each chapter note into its “${wordsKey()}” property as you write, so Worldkeeper and Plot Weaver always see current numbers. Only notes in a project’s chapters folder are changed.`)
      .addToggle((t) => t.setValue(!!s.autoWords).onChange((v) => { s.autoWords = v; save(); }));
    new Setting(c).setName('Chapter order follows Plot Weaver').setDesc('When a project is linked to a Plot Weaver novel, chapters are listed in board order.').addToggle((t) => t.setValue(!!s.followPlotOrder).onChange((v) => { s.followPlotOrder = v; save(); SG.refreshDraftsmith(); }));
    new Setting(c).setName('One source for progress').setDesc('Worldkeeper’s Home and Plot Weaver read the current Draftsmith book: its words (counted from the chapters), goal and deadline (Book details) and its daily record (today, streak, words needed per day). Change them in Draftsmith.');

    c.createEl('h3', { text: 'Draftsmith folders' });
    c.createEl('p', { cls: 'setting-item-description', text: 'Inside each project’s folder (set per project in Book details).' });
    const folder = (k, name) => new Setting(c).setName(name).addText((t) => t.setValue(s[k]).onChange((v) => { s[k] = v.trim() || DEFAULT_DS_SETTINGS[k]; save(); }));
    folder('snapshotFolder', 'Draft snapshots'); folder('readersFolder', 'Readers’ files & exported rounds'); folder('assetsFolder', 'Images (cover)'); folder('compiledFolder', 'Published books');
    new Setting(c).setName('Chapter template').setDesc('Optional note used for new chapters. {{title}}, {{date}} and {{novel}} are filled in; Draftsmith adds its properties without overwriting yours.')
      .addText((t) => t.setPlaceholder('Templates/Chapter.md').setValue(s.chapterTemplate).onChange((v) => { s.chapterTemplate = v.trim(); save(); }));
  }
}

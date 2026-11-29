/* =====================================================================
   Text boxes grow with what's typed (Draftsmith, Worldkeeper, Plot Weaver)
   ---------------------------------------------------------------------
   Every multi-line box in Storyguild's views, sheets and dialogs starts at
   its usual size and grows taller as the text needs it (never shrinking
   below where it started). Opt out with data-no-grow on a textarea.
   ===================================================================== */
const GROW_SCOPE = '.wk, .ds-root, .ds-modal, .pw-modal, .workspace-leaf-content[data-type^="storyguild"], .workspace-leaf-content[data-type^="plot-weaver"], .workspace-leaf-content[data-type^="worldkeeper"]';
const growOk = (t) => t && t.tagName === 'TEXTAREA' && !t.hasAttribute('data-no-grow') && !!t.closest(GROW_SCOPE);
function growBox(t) {
  if (!t.isConnected || !t.offsetParent) return; // hidden: size it when shown or typed in
  if (!t._growMin) t._growMin = t.offsetHeight || 0;
  const max = Math.max(t._growMin, Math.round(window.innerHeight * 0.7));
  t.style.height = 'auto';
  const b = t.offsetHeight - t.clientHeight; // borders
  const want = Math.min(max, Math.max(t._growMin, t.scrollHeight + b));
  t.style.height = want + 'px';
  t.style.overflowY = t.scrollHeight + b > max ? 'auto' : 'hidden';
}
function startAutoGrow(plugin) {
  const onInput = (e) => { if (growOk(e.target)) growBox(e.target); };
  document.addEventListener('input', onInput, true);
  document.addEventListener('focusin', onInput, true);
  let queued = new Set(), raf = 0;
  const flush = () => { raf = 0; const q = queued; queued = new Set(); for (const t of q) if (growOk(t)) growBox(t); };
  const mo = new MutationObserver((ms) => {
    for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.tagName === 'TEXTAREA') queued.add(n); else if (n.firstElementChild) for (const t of n.getElementsByTagName('textarea')) queued.add(t); }
    if (queued.size && !raf) raf = requestAnimationFrame(flush);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  plugin.register(() => { document.removeEventListener('input', onInput, true); document.removeEventListener('focusin', onInput, true); mo.disconnect(); if (raf) cancelAnimationFrame(raf); });
}

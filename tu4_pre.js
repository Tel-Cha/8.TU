const rafOrig = window.requestAnimationFrame.bind(window), cafOrig = window.cancelAnimationFrame.bind(window);
const ora0 = performance.now.bind(performance);
const R = { manuale: false, coda: [], attesa: new Map() };
window.__tu4orologio = { virtuale: null, ora0 };
window.__tu4raf = R;
window.requestAnimationFrame = (cb) => {
  if (R.manuale) { R.coda.push(cb); return -R.coda.length; }
  const id = rafOrig((t) => { R.attesa.delete(id); cb(t); }); R.attesa.set(id, cb); return id;
};
window.cancelAnimationFrame = (id) => { if (id < 0) R.coda[-id - 1] = null; else { R.attesa.delete(id); cafOrig(id); } };
performance.now = () => (window.__tu4orologio.virtuale != null ? window.__tu4orologio.virtuale : ora0());
window.__tu4manuale = (si) => {
  if (si && !R.manuale) { R.manuale = true; for (const [id, cb] of R.attesa) { cafOrig(id); R.coda.push(cb); } R.attesa.clear(); }
  if (!si && R.manuale) { R.manuale = false; const c = R.coda; R.coda = []; window.__tu4orologio.virtuale = null; for (const f of c) if (f) window.requestAnimationFrame(f); }
};
window.__tu4quadro = (t) => { const c = R.coda; R.coda = []; let n = 0; for (const f of c) if (f) { f(t); n++; } return n; };

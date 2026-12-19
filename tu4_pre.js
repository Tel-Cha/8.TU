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
const aspetta = (k) => new Promise((r) => setTimeout(r, [400, 1000, 2500, 5000][k] || 5000));
window.__tu4ritenta = async (f) => { for (let k = 0; ; k++) try { return await f(k); } catch (e) { if (k >= 4) throw e; await aspetta(k); } };
const fetch0 = window.fetch.bind(window);
window.fetch = async (u, o) => {
  if (o && o.method && o.method !== 'GET') return fetch0(u, o);
  for (let k = 0; ; k++) {
    let r = null; try { r = await fetch0(u, k ? { ...o, cache: 'reload' } : o); } catch (e) { if (k >= 4) throw e; }
    if (r && (r.ok || k >= 4 || (r.status < 500 && r.status !== 429 && r.status !== 404))) return r;
    await aspetta(k);
  }
};
window.__tu4trama = (T, u, poi) => { let k = 0; const prova = () => { const im = new Image(); im.onload = () => { T.image = im; T.needsUpdate = true; if (poi) poi(T); };
  im.onerror = () => { if (k < 4) aspetta(k++).then(prova); else if (window.tuManca) window.tuManca(); }; im.src = k ? u + (u.includes('?') ? '&' : '?') + 'r=' + k : u; }; prova(); return T; };

// Tu · fuori (18/12/2026): le celle del testo lungo nella meta' di luce dell'ipersfera, calcolate a parte (worker).
// Diagramma di Voronoi pesato in S3 (coordinate della carta: x, y, z, w; luce = w > 0). Cella i: dove x·S_i + A_i e' il
// massimo, con w >= 0. Le facce sono pezzi di 2-sfere (x·(S_i - S_j) = A_j - A_i), ritagliate dagli altri semi e dalla
// parete (w = 0); gli spigoli sono i bordi dei ritagli. Stesso calcolo del bozzetto «fuori» del 17/12.
// Semi: la prima sezione accanto alla parete (si esce dalla stanza e il testo comincia), le ultime verso il «solo»
// (il punto all'infinito della carta); ogni seme a una distanza che racchiude la sua parte del volume; piu' testo, piu' spazio.
const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
function fib(n, i, off) { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), p = i * 2.399963 + off; return [r * Math.cos(p), y, r * Math.sin(p)]; }
function icosfera(liv) {
  const t = (1 + Math.sqrt(5)) / 2, nor = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(nor);
  let T = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
           [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let l = 0; l < liv; l++) {
    const mid = new Map(), m = (a, b) => {
      const k = a < b ? a * 1e6 + b : b * 1e6 + a; let i = mid.get(k);
      if (i === undefined) { const p = V[a], q = V[b]; i = V.length; V.push(nor([p[0] + q[0], p[1] + q[1], p[2] + q[2]])); mid.set(k, i); }
      return i;
    };
    const T2 = []; for (const [a, b, c] of T) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); T2.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    T = T2;
  }
  return { V, T };
}
function basePerp(n) {
  const out = [], cand = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]].sort((a, b) => Math.abs(dot4(a, n)) - Math.abs(dot4(b, n)));
  for (const c of cand) {
    const v = c.slice(), via = (u) => { const d = dot4(v, u); for (let r = 0; r < 4; r++) v[r] -= d * u[r]; };
    via(n); for (const u of out) via(u);
    const l = Math.hypot(v[0], v[1], v[2], v[3]); if (l > 1e-6) { out.push(v.map((x) => x / l)); if (out.length === 3) break; }
  }
  return out;
}
function costruisciCelle(S, A, liv) {
  const n = S.length, { V, T } = icosfera(liv), nv = V.length, P = new Float64Array(nv * 4), facce = [], fC = [], seg = [];
  let G = null;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    if (dot4(S[i], S[j]) < Math.cos(1.7)) continue;
    const nn = [0, 1, 2, 3].map((r) => S[i][r] - S[j][r]), ln = Math.hypot(...nn), h = (A[j] - A[i]) / ln;
    if (Math.abs(h) > 0.98) continue;
    const nh = nn.map((x) => x / ln), C = nh.map((x) => x * h), rho = Math.sqrt(1 - h * h), [e1, e2, e3] = basePerp(nh);
    for (let v = 0; v < nv; v++) { const [x, y, z] = V[v]; for (let r = 0; r < 4; r++) P[v * 4 + r] = C[r] + rho * (x * e1[r] + y * e2[r] + z * e3[r]); }
    const K = [];
    for (let k = 0; k < n; k++) if (k !== i && k !== j) K.push({ d: [0, 1, 2, 3].map((r) => S[i][r] - S[k][r]), e: A[i] - A[k], lab: k });
    K.push({ d: [0, 0, 0, 1], e: 0, lab: n });
    const nk = K.length; if (!G || G.length < nv * nk) G = new Float64Array(nv * nk);
    let vicino = false;
    for (let v = 0; v < nv; v++) {
      let mn = Infinity; const o = v * 4;
      for (let q = 0; q < nk; q++) { const d = K[q].d, g = P[o] * d[0] + P[o + 1] * d[1] + P[o + 2] * d[2] + P[o + 3] * d[3] + K[q].e; G[v * nk + q] = g; if (g < mn) mn = g; }
      if (mn > -0.05) vicino = true;
    }
    if (!vicino) continue;
    const sfera = (x) => { let l = 0; for (let r = 0; r < 4; r++) l += (x[r] - C[r]) ** 2; l = Math.sqrt(l); return x.map((y, r) => C[r] + rho * (y - C[r]) / l); };
    const taglia = (poly, k) => {
      const val = (x) => x[0] * k.d[0] + x[1] * k.d[1] + x[2] * k.d[2] + x[3] * k.d[3] + k.e, out = [];
      for (let m = 0; m < poly.length; m++) {
        const p = poly[m], q = poly[(m + 1) % poly.length], gp = val(p.x), gq = val(q.x);
        const tra = () => { const t = gp / (gp - gq); return sfera(p.x.map((y, r) => y + t * (q.x[r] - y))); };
        if (gp >= 0) { out.push(p); if (gq < 0) out.push({ x: tra(), l: k.lab }); }
        else if (gq >= 0) out.push({ x: tra(), l: p.l });
      }
      return out;
    };
    for (const [a, b, c] of T) {
      let via = false; const serve = [];
      for (let q = 0; q < nk; q++) {
        const ga = G[a * nk + q], gb = G[b * nk + q], gc = G[c * nk + q];
        if (ga < 0 && gb < 0 && gc < 0) { via = true; break; }
        if (ga < 0 || gb < 0 || gc < 0) serve.push(q);
      }
      if (via) continue;
      let poly = [a, b, c].map((v) => ({ x: [P[v * 4], P[v * 4 + 1], P[v * 4 + 2], P[v * 4 + 3]], l: -1 }));
      for (const q of serve) { poly = taglia(poly, K[q]); if (poly.length < 3) break; }
      if (poly.length < 3) continue;
      for (let m = 1; m < poly.length - 1; m++) { facce.push(poly[0].x, poly[m].x, poly[m + 1].x); fC.push(i, j); }
      for (let m = 0; m < poly.length; m++) { const l = poly[m].l; if (l === n || l > j) seg.push([poly[m].x, poly[(m + 1) % poly.length].x, l === n]); }
    }
  }
  return { facce, fC, seg };
}

self.onmessage = (ev) => {
  const t0 = performance.now(), { lun, liv } = ev.data, n = lun.length;
  const med = [...lun].sort((a, b) => a - b)[n >> 1], S = [], A = [];
  for (let i = 0; i < n; i++) {
    // distanza dal «solo» (polo di luce, w = 1) che racchiude la frazione q del volume della meta' di luce; la prima
    // sezione (i = 0) e' la piu' lontana dal «solo», cioe' accanto alla parete
    const q = 1 - (i + 0.5) / n; let lo = 0, hi = Math.PI / 2;
    for (let t = 0; t < 50; t++) { const m = (lo + hi) / 2; if ((2 * m - Math.sin(2 * m)) / Math.PI < q) lo = m; else hi = m; }
    const b = Math.min(lo, 1.48), v = fib(n, (i * 13) % n, 0.4);
    S.push([Math.sin(b) * v[0], Math.sin(b) * v[1], Math.sin(b) * v[2], Math.cos(b)]);
    A.push(Math.min(0.03, Math.max(-0.03, 0.02 * Math.log(lun[i] / med))));
  }
  const { facce, fC, seg } = costruisciCelle(S, A, liv);
  const F = new Float32Array(facce.length * 4); facce.forEach((x, k) => F.set(x, k * 4));
  const FC = new Float32Array(fC.length); FC.set(fC);
  const su = (x) => { const y = [x[0], x[1], x[2], x[3] + 0.004], l = Math.hypot(...y); return y.map((c) => c / l); };
  const SG = new Float32Array(seg.length * 8); seg.forEach(([a, b, muro], k) => { SG.set(muro ? su(a) : a, k * 8); SG.set(muro ? su(b) : b, k * 8 + 4); });
  self.postMessage({ S, A, F, FC, SG, ms: Math.round(performance.now() - t0) }, [F.buffer, FC.buffer, SG.buffer]);
};

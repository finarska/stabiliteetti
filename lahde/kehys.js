/* Seinäryhmän tasokehä: pielet pilareina, aukkopalkit palkkeina (leikkausmuodonmuutos mukana), liitokset jäykkinä.
   Yksiköt kN, m. Taso j = 0…n, kerros j on tasojen j−1 ja j välissä, sokkeli tason 0 alla. */
const Kehys = (() => {
  // Seinän ehjät osat kerroksessa j (0 = sokkeli): [alku, loppu] ryhmän koordinaatissa
  function osat(w, j) {
    if (j === 0) return w.f0 === 1 ? [[w.t0, w.t1]] : [];
    if (j < w.f0 || j > w.f1) return [];
    let out = [[w.t0, w.t1]];
    for (const o of w.op) if (j >= o.f0 && j <= o.f1) out = out.flatMap(([a, b]) => o.b <= a || o.a >= b ? [[a, b]] : [[a, o.a], [o.b, b]]).filter(([a, b]) => b - a > .1);
    return out.sort((a, b) => a[0] - b[0]);
  }
  function rakenna(W, h, hp) {
    const n = h.length, el = [], solmut = [], P = [];                      // P[j] = kerroksen j pielet
    for (let j = 0; j <= n; j++) { P.push([]); W.forEach((w, wi) => osat(w, j).forEach(([a, b]) => P[j].push({ wi, j, a, b, x: (a + b) / 2, L: b - a, b0: w.b, A: w.b * (b - a), I: w.b * (b - a) ** 3 / 12, k: w.k || 1 }))); }
    for (let j = 0; j <= n; j++) {                                         // solmut: päällekkäin osuvat pielet samaan jäykkään solmuun
      const items = [...P[j].map(p => [p, 'top']), ...(j < n ? P[j + 1].map(p => [p, 'bot']) : [])], par = items.map((_, i) => i), find = i => par[i] === i ? i : par[i] = find(par[i]);
      items.forEach(([p, s], i) => items.forEach(([q, r], k) => { if (s === 'top' && r === 'bot' && Math.min(p.b, q.b) - Math.max(p.a, q.a) > .05) par[find(i)] = find(k); }));
      const C = new Map();
      items.forEach(([p, s], i) => { const r = find(i); if (!C.has(r)) C.set(r, { j, a: 1e9, b: -1e9, below: [], above: [] }); const c = C.get(r); c.a = Math.min(c.a, p.a); c.b = Math.max(c.b, p.b); c[s === 'top' ? 'below' : 'above'].push(p); p[s] = c; });
      for (const c of C.values()) { c.x = (c.a + c.b) / 2; c.fix = !c.below.length; solmut.push(c); }
    }
    for (let j = 0; j <= n; j++) for (const p of P[j]) { const hh = j ? h[j - 1] : hp; if (hh > 1e-6) el.push({ t: 'p', p, h: hh, lo: j ? p.bot : null, hi: p.top }); else { p.top.fix = true; } }
    // aukkopalkit: aukon yläpuoli + ylemmän kerroksen aukon alapuoli
    W.forEach((w, wi) => { for (let j = w.f0; j <= w.f1; j++) { const q = P[j].filter(p => p.wi === wi); for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; if (a.top === b.top) continue;
      const mid = (a.b + b.a) / 2, o = w.op.find(o => j >= o.f0 && j <= o.f1 && o.a < mid && o.b > mid), u = w.op.find(o => j + 1 >= o.f0 && j + 1 <= o.f1 && o.a < mid && o.b > mid);
      const over = o ? h[j - 1] - o.s - o.h : 0, d = Math.max(0, over) + (u && j < w.f1 ? u.s : 0);
      if (d > .05) el.push({ t: 'l', wi, j, a: a.top, b: b.top, x1: a.b, x2: b.a, w: b.a - a.b, d, over, b0: w.b, A: w.b * d, I: w.b * d ** 3 / 12, k: w.k || 1 }); } } });
    return { W, P, solmut, el, n, hp };
  }
  function ratkaise(F, E, kl) {                                            // tiivistetty jäykkyys tasosiirtymille
    const l0 = F.hp > 1e-6 ? 0 : 1, nu = F.n + 1 - l0, free = F.solmut.filter(c => !c.fix); free.forEach((c, i) => c.d = nu + 2 * i); const N = nu + 2 * free.length;
    const K = Array.from({ length: N }, () => new Float64Array(N));
    for (const e of F.el) {
      let T, k;
      const nod = (c, x) => c && !c.fix ? { v: [[c.d, 1], [c.d + 1, x - c.x]], r: [[c.d + 1, 1]] } : { v: [], r: [] };
      if (e.t === 'p') {
        const { A, I, x } = e.p, h = e.h, ph = 34.56 * I / (A * h * h), EI = E * I * e.p.k / (h ** 3 * (1 + ph)), a = nod(e.lo, x), b = nod(e.hi, x), neg = q => q.map(([d, c]) => [d, -c]), lv = j => j >= l0 ? [[j - l0, 1]] : [];
        T = [e.p.j ? lv(e.p.j - 1) : [], neg(a.r), a.v, lv(e.p.j), neg(b.r), b.v];
        const q = E * A * e.p.k / h; k = [[12 * EI, 6 * h * EI, 0, -12 * EI, 6 * h * EI, 0], [6 * h * EI, (4 + ph) * h * h * EI, 0, -6 * h * EI, (2 - ph) * h * h * EI, 0], [0, 0, q, 0, 0, -q], [-12 * EI, -6 * h * EI, 0, 12 * EI, -6 * h * EI, 0], [6 * h * EI, (2 - ph) * h * h * EI, 0, -6 * h * EI, (4 + ph) * h * h * EI, 0], [0, 0, -q, 0, 0, q]];
      } else {
        const l = e.w, ph = 34.56 * e.I / (e.A * l * l), EI = E * e.I * kl * e.k / (l ** 3 * (1 + ph)), a = nod(e.a, e.x1), b = nod(e.b, e.x2);
        T = [a.v, a.r, b.v, b.r]; k = [[12 * EI, 6 * l * EI, -12 * EI, 6 * l * EI], [6 * l * EI, (4 + ph) * l * l * EI, -6 * l * EI, (2 - ph) * l * l * EI], [-12 * EI, -6 * l * EI, 12 * EI, -6 * l * EI], [6 * l * EI, (2 - ph) * l * l * EI, -6 * l * EI, (4 + ph) * l * l * EI]];
      }
      e.T = T; e.K = k;
      T.forEach((ti, i) => ti.forEach(([d, c]) => T.forEach((tj, j) => tj.forEach(([g, q]) => { K[d][g] += c * k[i][j] * q; }))));
    }
    const m = N - nu, L = Array.from({ length: m }, (_, i) => K[nu + i].slice(nu)), X = Array.from({ length: m }, (_, i) => Array.from(K[nu + i].slice(0, nu), v => -v));
    for (let i = 0; i < m; i++) { const p = L[i][i]; if (!(p > 0)) return null; for (let r = i + 1; r < m; r++) { const f = L[r][i] / p; if (!f) continue; for (let c = i + 1; c < m; c++) L[r][c] -= f * L[i][c]; L[r][i] = f; for (let c = 0; c < nu; c++) X[r][c] -= f * X[i][c]; } }
    for (let i = m - 1; i >= 0; i--) for (let c = 0; c < nu; c++) { let s = X[i][c]; for (let q = i + 1; q < m; q++) s -= L[i][q] * X[q][c]; X[i][c] = s / L[i][i]; }
    const Kc = Array.from({ length: nu }, (_, i) => Array.from({ length: nu }, (_, j) => { let s = K[i][j]; for (let q = 0; q < m; q++) s += K[i][nu + q] * X[q][j]; return s; }));
    // sauvavoimat yksikkösiirtymistä
    for (const e of F.el) { const B = e.T.map(t => Array.from({ length: nu }, (_, c) => t.reduce((s, [d, q]) => s + q * (d < nu ? +(d === c) : X[d - nu][c]), 0))); e.S = e.K.map(r => Array.from({ length: nu }, (_, c) => r.reduce((s, v, i) => s + v * B[i][c], 0))); }
    F.X = X; F.L = L; F.Kinv = inv(Kc);
    F.Kc = Kc; F.l0 = l0; F.nu = nu; return F;
  }
  const kay = (e, u) => e.S.map(r => r.reduce((s, v, i) => s + v * u[i], 0));
  // Solmukuormien (pystyvoima ja momentti) aiheuttamat sauvavoimat, tasot vapaat siirtymään. Palauttaa e → voimat
  function kuorma(F, f) {
    const { L, nu, X } = F, m = L.length, y = Float64Array.from(f); for (let i = 0; i < m; i++) for (let r = i + 1; r < m; r++) y[r] -= L[r][i] * y[i];
    for (let i = m - 1; i >= 0; i--) { for (let q = i + 1; q < m; q++) y[i] -= L[i][q] * y[q]; y[i] /= L[i][i]; }
    const rs = Array(nu).fill(0); for (let c = 0; c < nu; c++) for (let q = 0; q < m; q++) rs[c] += X[q][c] * f[q];   // Ksf·Kff⁻¹f = −Xᵀf
    const us = F.Kinv.map(r => r.reduce((a, v, i) => a + v * rs[i], 0)), d = [...us, ...Array.from(y, (v, q) => v + X[q].reduce((a, x, c) => a + x * us[c], 0))];
    return new Map(F.el.map(e => { const q = e.T.map(t => t.reduce((a, [g, c]) => a + c * d[g], 0)); return [e, e.K.map(r => r.reduce((a, v, i) => a + v * q[i], 0))]; }));
  }
  // Pystykuorma ylhäältä alas. slab(w,j) = viivakuorma tasolta j (kN/m), own(w) = seinän paino kN/m², gb(w) = alapohja kN/m
  function pysty(F, h, slab, own, gb) {
    const fk = F.L && F.W.some(w => w.op.length) ? new Float64Array(F.L.length) : null; let suora = true;   // aukollinen ryhmä: kuormat kehälle
    const st = new Map(), siirto = [], put = (p, N, x, M = 0) => { const q = st.get(p); q.N += N; q.M += M + N * (x - p.x); if (fk && suora && !p.top.fix) { const d = p.top.d - F.nu; fk[d] -= N; fk[d + 1] -= N * (x - p.top.x) + M; } };
    for (const r of F.P) for (const p of r) st.set(p, { N: 0, M: 0 });
    for (let j = F.n; j >= 0; j--) {
      F.W.forEach((w, wi) => { const q = F.P[j].filter(p => p.wi === wi); if (!q.length) return; const hh = j ? h[j - 1] : F.hp, line = j ? slab(w, j) : gb(w);
        q.forEach((p, i) => { const a = i ? (q[i - 1].b + p.a) / 2 : w.t0, b = i < q.length - 1 ? (p.b + q[i + 1].a) / 2 : w.t1; put(p, line * (b - a), (a + b) / 2); put(p, own(w) * p.L * hh, p.x); });
        for (const o of w.op) if (j && j >= o.f0 && j <= o.f1) { const G = own(w) * (o.b - o.a) * Math.max(0, hh - o.h) / 2; for (const p of [q.filter(p => p.b <= o.a + .11).at(-1), q.find(p => p.a >= o.b - .11)].filter((p, _, A) => p).flatMap((p, _, A) => A.length === 1 ? [p, p] : [p])) put(p, G, p.x); } });
      // alemmille pielille solmun kautta, tasopoikkileikkaus
      suora = false; if (j > 0) for (const c of F.solmut.filter(c => c.j === j - 1)) { let N = 0, m = 0; for (const p of c.above) { const q = st.get(p); N += q.N; m += q.M + q.N * p.x; } if (!c.above.length) continue;
        if (!c.below.length) { if (j > 1 || F.W[c.above[0].wi].f0 > 1) siirto.push({ wi: c.above[0].wi, j, N, x: N ? m / N : c.x }); continue; }
        const A = c.below.reduce((s, p) => s + p.A, 0), xc = c.below.reduce((s, p) => s + p.A * p.x, 0) / A, I = c.below.reduce((s, p) => s + p.I + p.A * (p.x - xc) ** 2, 0), M = m - N * xc;
        for (const p of c.below) put(p, N * p.A / A + M * (p.x - xc) * p.A / I, p.x, M * p.I / I); }
      suora = true;
    }
    const lin = new Map(); if (fk) for (const [e, q] of kuorma(F, fk)) if (e.t === 'p') st.set(e.p, { N: -q[5], M: -q[1], Mt: q[4], V: q[3] }); else lin.set(e, { V: Math.abs(q[0]), M: Math.max(Math.abs(q[1]), Math.abs(q[3])) });
    return { st, siirto, lin };
  }
  const inv = A => { const n = A.length, M = A.map((r, i) => [...r, ...r.map((_, j) => +(i === j))]); for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; if (Math.abs(M[p][i]) < 1e-12) return null;[M[i], M[p]] = [M[p], M[i]]; const d = M[i][i]; for (let c = i; c < 2 * n; c++) M[i][c] /= d; for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i]; if (f) for (let c = i; c < 2 * n; c++) M[r][c] -= f * M[i][c]; } } return M.map(r => r.slice(n)); };
  return { rakenna, ratkaise, pysty, kay, inv };
})();

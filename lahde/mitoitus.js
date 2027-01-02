/* Anturat, seinien raudoitus ja onnettomuustilanteen siteet Laskenta.calc-tuloksista. Yksiköt kN, m, mm². */
const Mitoitus = (() => {
  const A1 = f => Math.PI * f * f / 4, tangot = [12, 16, 20, 25, 32];
  const JAOT = [[8, 200], [8, 150], [10, 200], [10, 150], [12, 200], [12, 150], [16, 200], [16, 150], [20, 200], [20, 150], [20, 100], [25, 150], [25, 100]].map(([f, k]) => ({ f, k, A: A1(f) * 1e3 / k, t: `T${f} k${k}` })).sort((a, b) => a.A - b.A);
  const jako = (A, smax = 400) => JAOT.find(j => j.A >= A - 1e-9 && j.k <= smax) || null;
  const kpl = (A, max = 8) => { for (const f of tangot) { const n = Math.max(2, Math.ceil(A / A1(f) - 1e-9)); if (n <= (f < 20 ? 4 : max)) return { n, f, A: n * A1(f), t: `${n} T${f}` }; } return null; };
  const mat = p => ({ fcd: .85 * p.mat.fck / p.mat.gc * 1e3, fyd: p.mat.fyk / 1.15, fck: p.mat.fck, gc: p.mat.gc });
  const vRdc = (m, As, d, s = 0) => { const k = Math.min(2, 1 + Math.sqrt(.2 / d)), ro = Math.min(.02, As / 1e6 / d), v = Math.max(.18 / m.gc * k * Math.cbrt(100 * ro * m.fck), .035 * k ** 1.5 * Math.sqrt(m.fck)); return (v + .15 * Math.min(s, .2 * m.fcd / 1e3)) * d * 1e3; };   // kN/m

  // --- anturat: murtorajatilan tasainen pohjapaine teholliselle pituudelle
  function anturat(p, R) {
    const o = { sig: 600, h: 500, cover: 50, tan: .4, over: 0, ...(p.fnd || {}) }, m = mat(p), out = [];
    for (const w of R.walls) { if (w.f0 > 1) continue;
      const L = w.L + 2 * o.over / 1e3, cs = w.cases.map(c => ({ c: c.c, d: c.d, ...c.rows[R.n] })), M = cs.filter(c => c.c.t === 'MRT'), K = cs.filter(c => c.c.t === 'KRT');
      const pohja = (r, B, h) => { const W = 25 * B * L * h * (r.c.t === 'MRT' ? r.c.G : 1), N = r.N + W, Mb = r.M + r.V * h, e = N > 0 ? Mb / N : Infinity, Le = Math.max(0, L - 2 * e); return { W, N, Mb, e, Le, s: Le > .01 ? N / (B * Le) : Infinity, net: Le > .01 ? r.N / (B * Le) : Infinity }; };
      const pahin = (B, h) => M.reduce((a, r) => { const q = pohja(r, B, h); return !a || q.s > a.s ? { ...q, r } : a; }, null), man = w.w.bf > 0 ? w.w.bf / 1e3 : 0, B0 = Math.ceil((w.b + .2) * 10 - 1e-6) / 10;
      let h = Math.max(.2, o.h / 1e3), B, q, a, d, As, v, vr, j, ok = false;
      for (let it = 0; it < 40; it++, h = Math.round((h + .05) * 100) / 100) {
        B = man || B0; q = pahin(B, h); if (!man) while (q.s > o.sig && B < 8) { B = Math.round((B + .1) * 10) / 10; q = pahin(B, h); }
        d = h - o.cover / 1e3 - .01; a = Math.max(0, (B - w.b) / 2); const net = Math.max(0, ...M.map(r => { const x = pohja(r, B, h).net; return Number.isFinite(x) ? x : 0; }));
        const mEd = net * a * a / 2, mu = mEd / (d * d * m.fcd); q.m = mEd; q.netMax = net;
        As = Math.max(mu < .5 ? mEd / (d * (1 + Math.sqrt(Math.max(0, 1 - 2 * mu))) / 2 * m.fyd) * 1e3 : 1e9, Math.max(.26 * R.bet.fctm / p.mat.fyk, .0013) * d * 1e6);
        j = jako(As, 250); v = net * Math.max(0, a - d); vr = vRdc(m, As, d); ok = j && v <= vr; if (ok || !Number.isFinite(q.s)) break; }
      const ks = K.reduce((x, r) => Math.max(x, pohja(r, B, h).e / L), 0), liuku = Math.max(0, ...M.map(r => { const x = pohja(r, B, h); return x.N > 0 ? r.V / (x.N * o.tan / 1.1) : 9.99; }));
      // pituusteräkset: vähimmäismäärä tai ulokkeen taivutus
      const ol = o.over / 1e3, Apl = Math.max(.2 * As * B, Math.max(.26 * R.bet.fctm / p.mat.fyk, .0013) * d * 1e6 * B, q.netMax * ol * ol / 2 * B / (.9 * d * m.fyd) * 1e3), np = Math.max(2, Math.ceil((B - .1) / .25) + 1), pi = tangot.find(f => np * A1(f) >= Apl) || 32, pn = Math.max(np, Math.ceil(Apl / A1(pi)));
      out.push({ w, B, h, L, d, a, q, u: q.s / o.sig, uB: q.s <= o.sig * (1 + 1e-6), As, j, v, vr, ok: ok && q.s <= o.sig * (1 + 1e-6) && liuku <= 1, okS: ok, ks, liuku, pit: { n: pn, f: pi, A: Apl, t: `${pn} T${pi}` }, vol: B * L * h, man: !!man, r: q.r });
    }
    return { o, a: out, vol: out.reduce((s, x) => s + x.vol, 0) };
  }

  // --- seinän raudoitus
  // Kaistan (1 m) taivutuskestävyys normaalivoimalla n, teräkset As/2 kummassakin pinnassa
  function mKest(m, b, n, As, c = .035) {
    const d2 = Math.min(c, b * .3), d1 = b - d2, f = x => { const e = d => Math.max(-.01, Math.min(.0035, .0035 * (x - d) / x)), s = d => Math.max(-m.fyd, Math.min(m.fyd, e(d) * 2e5)) * As / 2 / 1e3, C = m.fcd * Math.min(.8 * x, b), y = Math.min(.8 * x, b) / 2; return { N: C + s(d2) + s(d1), M: C * (b / 2 - y) + (s(d2) - s(d1)) * (b / 2 - d2) }; };
    let a = 1e-4, z = 50 * b; if (f(z).N < n) return -1; for (let i = 0; i < 50; i++) { const x = (a + z) / 2; if (f(x).N < n) a = x; else z = x; } return f(z).M;
  }
  function hoikka(m, p, b, l0, n, m0, As, phi = 2) {                       // nimellinen kaarevuus (EC2 5.8.8)
    const Ac = b, nu = n / (Ac * m.fcd), w = As * m.fyd / 1e3 / (Ac * m.fcd), lam = l0 / (b / Math.sqrt(12)), d = b - .035, Kr = Math.min(1, Math.max(0, (1 + w - nu) / (1 + w - .4))), be = .35 + m.fck / 200 - lam / 150, Kf = Math.max(1, 1 + be * phi), r = Kr * Kf * m.fyd / 2e5 / (.45 * d);
    return n * Math.max(p.mat.e0 / 1e3 + l0 / 400, b / 30, .02) + m0 + n * r * l0 * l0 / 10;
  }
  function seinat(p, R) {
    const m = mat(p), fyd = m.fyd, KFI = p.mat.kfi, so = R.soil, g = p.geo;
    return R.walls.map(w => {
      const M = w.cases.filter(c => c.c.t === 'MRT'), b = w.b, smax = Math.min(3 * b * 1e3, 400), rows = [], t = b * 1e3;
      // onko seinä maata vasten
      const re = Math.abs(w.s) > .98 ? [[Math.abs(w.x - g.x0 / 1e3), so.x0], [Math.abs(w.x - (g.x0 + g.bx) / 1e3), so.x1]] : Math.abs(w.c) > .98 ? [[Math.abs(w.y - g.y0 / 1e3), so.y0], [Math.abs(w.y - (g.y0 + g.by) / 1e3), so.y1]] : [], maata = so.ng > 0 && re.some(([d, f]) => d < .6 && f === 1);
      R.secN.forEach((s, i) => { const Q = M.map(c => c.rows[i]); if (Q[0]?.no || !Q.length) return;
        const osat = Q[0].p.length ? Q[0].p.map((a, k) => ({ L: a.L, a: a.a, q: Q.map(r => ({ N: r.p[k].N - r.p[k].dN, N2: r.p[k].N + r.p[k].dN, M: r.p[k].M, V: r.p[k].V, qmax: r.p[k].qmax, uC: r.p[k].uC, uV: r.p[k].uV })) })) : [{ L: w.L, a: 0, q: Q.map(r => ({ N: r.N, N2: r.N, M: r.M, V: r.V, qmax: r.qmax, uC: r.uC, uV: r.uV })) }];
        // pystyverkko: vähimmäismäärä, hoikkuus ja maanpaine
        const l0 = s.l0, zb = i < R.n ? R.z[i] : 0, hh = i < R.n ? R.h[i] : R.z[0], pa = maata && hh > 0 ? so.ep(zb) : 0, pb = maata && hh > 0 ? so.ep(zb + hh) : 0, gE = Math.max(1.35, 1.15) * KFI, me = gE * (pa + pb) / 2 * hh * hh / 8, ve = gE * (2 * pa + pb) * hh / 6;
        const uC = Math.max(...osat.flatMap(o => o.q.map(x => x.uC))), nmax = Math.max(...osat.flatMap(o => o.q.map(x => x.qmax))), nmin = Math.max(0, Math.min(...Q.map(r => r.N / w.L)));
        let Asv = 2 * t, kest = true, tar = uC > 1 || me > 0, j = jako(Asv / 2, smax);
        if (tar) { kest = false; for (const k of JAOT) { if (k.A < Asv / 2 - 1e-9 || k.k > smax || 2 * k.A > .04 * t * 1e3) continue; if ([nmax, nmin].every(n => hoikka(m, p, b, l0, n, me, 2 * k.A) <= mKest(m, b, n, 2 * k.A))) { j = k; kest = true; break; } } }
        const Av = 2 * j.A, uM = tar ? Math.max(...[nmax, nmin].map(n => { const r = mKest(m, b, n, Av); return r > 0 ? hoikka(m, p, b, l0, n, me, Av) / r : 9.99; })) : uC;
        // vaakaverkko: 0,001Ac, 25 % pystystä, leikkaus
        const tx = Math.max(...osat.flatMap(o => o.q.map(x => x.uV > 1 ? x.V / (.8 * o.L * fyd) * 1e3 : 0))), vmax = Math.max(...osat.flatMap(o => o.q.map(x => x.V / (b * .8 * o.L * .6 * (1 - m.fck / 250) * m.fcd / 2)))), Ah = Math.max(t, Av > 4 * t ? .25 * Av : 0, tx), jh = jako(Ah / 2, 400);
        // pieliteräkset osan tasapainosta, suorakaidejakauma
        const reu = osat.map(o => { const d = o.L - Math.min(.1, o.L * .1); let As = 0, mu = 0; for (const x of o.q) { const Ms = x.M + x.N * (d - o.L / 2); const u = Math.max(0, Ms) / (b * d * d * m.fcd); mu = Math.max(mu, u); if (u >= .48) { As = Math.max(As, 1e9); continue; } const y = d * (1 - Math.sqrt(1 - 2 * u)); As = Math.max(As, (b * y * m.fcd - x.N) / fyd * 1e3); } const k = kpl(Math.max(0, As)); return { a: o.a, L: o.L, As: Math.max(0, As), k, mu }; });
        const vr = ve ? vRdc(m, j.A, b - .04, Math.max(0, nmin / b)) : 0;
        rows.push({ i, n: s.n, z: s.z, uC, j, Av, jh, Ah, tx, reu, me, ve, vr, uM, tar, ok: kest && !!jh && vmax <= 1 && reu.every(r => r.k) && (!ve || ve <= vr), h: hh }); });
      // aukkopalkit
      const lin = new Map(); for (const c of M) for (const l of c.lin) { const k = l.j + '|' + l.x.toFixed(3), q = lin.get(k); if (!q) lin.set(k, { ...l }); else { q.V = Math.max(q.V, l.V); q.M = Math.max(q.M, l.M); } }
      const pal = [...lin.values()].map(l => { const d = Math.max(.05, l.d - .05), z = Math.min(.9 * d, .2 * (l.w + 2 * l.d)), As = Math.max(l.M / (z * fyd) * 1e3, Math.max(.26 * R.bet.fctm / p.mat.fyk, .0013) * b * d * 1e6), k = kpl(As), vc = vRdc(m, As / b, d) * b, Vm = b * z * .6 * (1 - m.fck / 250) * m.fcd / 2, Asw = Math.max(l.V > vc ? l.V / (z * fyd) * 1e3 : 0, .08 * Math.sqrt(m.fck) / p.mat.fyk * b * 1e6), sl = Math.min(300, .75 * d * 1e3); let hk = null; for (const f of [8, 10, 12]) { const s = Math.min(Math.floor(2 * A1(f) * 1e3 / Asw / 25) * 25, Math.floor(sl / 25) * 25); if (s >= 75) { hk = { f, s, t: `T${f} k${s}` }; break; } } return { ...l, As, k, vc, Vm, Asw, hk, z, ok: !!k && !!hk && l.V <= Vm }; }).sort((x, y) => x.j - y.j || x.x - y.x);
      // teräsmäärä, kg: verkot, pielet ja palkit ilman jatkoksia
      let kg = 0; const nr = 7850 / 1e6; for (const r of rows) { const ar = r.reu.reduce((a, o) => a + o.L, 0) * r.h; kg += (r.Av + 2 * (r.jh?.A || 0)) * ar * nr + r.reu.reduce((a, o) => a + 2 * (o.k?.A || 0), 0) * r.h * nr; } for (const l of pal) kg += 2 * (l.k?.A || 0) * (l.w + 1) * nr + (l.hk ? 2 * A1(l.hk.f) * (l.d + b) * l.w / (l.hk.s / 1e3) * nr : 0);
      return { w, rows, pal, maata, kg, ok: rows.every(r => r.ok) && pal.every(l => l.ok) };
    });
  }

  // --- onnettomuustilanne: sidevoimat (SFS-EN 1991-1-7, kansallinen liite)
  const LK = { '2a': 'CC2a', '2b': 'CC2b', '3a': 'CC3a', '3b': 'CC3b' };
  function siteet(p, R, o) {                                              // o = laattojen suunta 'X' tai 'Y'
    const a = { cls: 'A', psi: .3, psis: .2, z: 0, ...(p.acc || {}) }, ns = R.n - R.soil.ng, auto = ns <= 4 ? '2a' : ns <= 8 ? '2b' : ns <= 15 ? '3a' : '3b', cls = a.cls === 'A' ? auto : a.cls, c3 = cls[0] === '3', Ft = Math.min(48, 16 + 2.1 * ns), fy = p.mat.fyk, g = p.geo;
    const q = R.n ? p.floors.map((f, i) => ({ n: f.n, i, g: f.g, q: (f.t === 'S' ? a.psis : a.psi) * (f.t === 'S' && R.sn ? R.sn.s : f.q) })) : [];
    // jännevälit kantavien seinien välillä kerroksittain
    const e = o === 'Y' ? 'c' : 's', at = o === 'Y' ? 'y' : 'x', al = o === 'Y' ? 'x' : 'y';
    const B = R.walls.filter(w => Math.abs(w[e]) > .98 && w.trib > 0), iv = w => [Math.min(w[al + '1'], w[al + '2']), Math.max(w[al + '1'], w[al + '2'])], lo = g[at + '0'] / 1e3, hi = lo + g['b' + at] / 1e3, lmax = (o === 'Y' ? g.by : g.bx) / 1e3;
    const jan = j => { if (a.z > 0) return a.z; let z = 0; const C = B.filter(w => w.f0 <= j && j <= w.f1); for (const w of C) { const [u0, u1] = iv(w); let su = 0, m = 0; for (let k = 0; k < 12; k++) { const u = u0 + (u1 - u0) * (k + .5) / 12; let d = 1e9; for (const v of C) { const [x0, x1] = iv(v); if (v !== w && u > x0 - .15 && u < x1 + .15 && v[at] - w[at] > .3) d = Math.min(d, v[at] - w[at]); } if (d <= 13) { su += d; m++; } } if (m) z = Math.max(z, su / m); } return z || Math.min(13, lmax); };   // yli 13 m väli: välissä oletetaan muu tuki
    const per = f => f.g >= 3 ? 20 : f.g <= 2 ? 3 : 3 + 17 * (f.g - 2), min = f => f.g >= 3 ? 70 : f.g <= 2 ? 10 : 10 + 60 * (f.g - 2);
    const kpl2 = T => { const As = T / fy * 1e3, t = [[2, 10], [2, 12], [2, 16], [3, 16], [4, 16], [4, 20], [6, 20], [6, 25]].find(([n, f]) => n * A1(f) >= As - 1e-9); return { T, As, t: t ? `${t[0]} T${t[1]}` : 'yli 6 T25' }; };
    const tasot = q.map(f => { const z = jan(f.i + 1), h = R.h[f.i], t1 = c3 ? Ft * Math.max(1, .8 * (f.g + f.q) / 6 * z / 5) : per(f), lin = s => Math.max(c3 ? 0 : min(f), t1 * s);
      return { ...f, z, t1, sis: ([[1, 10], [1, 12], [1, 16], [2, 16], [2, 20]].find(([n, d]) => n * A1(d) >= t1 * 1.2 / fy * 1e3) || ['yli 2', 20]).join(' T'), lin: kpl2(Math.max(70 * +!c3 * +(f.g >= 3), t1 * z)), paa: kpl2(lin(z / 2)), siv: kpl2(lin(1.2)), sei: c3 ? Math.min(Ft * h / 2.5, 2 * Ft) : per(f) }; });
    const pysty = R.walls.map(w => { let F = 0, k = 0; for (let j = w.f0; j <= w.f1; j++) { const f = q[j - 1], v = (f.g + f.q) * w.tr[j] + w.g * R.h[j - 1]; if (v > F) { F = v; k = j; } } const n = Math.max(2, Math.ceil(w.L / 6 - 1e-9)), T = F * w.L / n, hM = Math.max(...R.h.slice(w.f0 - 1, w.f1)); const d = tangot.find(x => A1(x) >= T / fy * 1e3);
      return { w, F, j: k, n, T, d, pois: Math.min(w.L, 2.25 * hM), avain: 34 * hM * hM / 8 }; });
    return { a, ns, auto, cls, nimi: LK[cls], c3, Ft, tasot, pysty, vert: cls !== '2a' };
  }
  return { anturat, seinat, siteet, JAOT, A1, mKest, hoikka };
})();

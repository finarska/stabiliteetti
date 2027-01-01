/* Laskentaydin. Yksiköt: kN, m, kN/m². Syötteessä mitat mm, lujuudet MPa. */
const Laskenta = (() => {
  function betoni(fck, gc) {
    const fcm = fck + 8;
    const fctm = fck <= 50 ? 0.3 * Math.pow(fck, 2 / 3) : 2.12 * Math.log(1 + fcm / 10);
    const fctk = 0.7 * fctm, Ecm = 22 * Math.pow(fcm / 10, 0.3);         // GPa
    const fcdpl = 0.8 * 0.85 * fck / gc, fctdpl = 0.6 * fctk / gc;        // EC2 12.3.1 + Suomen kans. liite
    const slim = fcdpl - 2 * Math.sqrt(fctdpl * (fctdpl + fcdpl));
    return { fcm, fctm, fctk, Ecm, fcdpl, fctdpl, slim };
  }
  function fcvd(b, s) {                                                   // EC2 12.6.3
    const a = b.fctdpl * b.fctdpl + s * b.fctdpl;
    const r = s <= b.slim ? a : a - Math.pow((s - b.slim) / 2, 2);
    return r > 0 ? Math.sqrt(r) : 0;
  }
  // --- tuuli: SFS-EN 1991-1-4 + Suomen kansallinen liite ---
  const MAASTO = { '0': [.003, 1], I: [.01, 1], II: [.05, 2], III: [.3, 5], IV: [1, 10] };   // z0, zmin (m)
  function qp(tc, vb, z) {                                                // puuskanopeuspaine kN/m²
    const [z0, zmin] = MAASTO[tc], ze = Math.max(z, zmin), kr = tc === '0' ? .18 : .19 * Math.pow(z0 / .05, .07);
    const ln = Math.log(ze / z0), vm = kr * ln * vb;
    return (1 + 7 / ln) * .5 * 1.25 * vm * vm / 1e3;
  }
  const lin = (x, t) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[t.length - 1][1]; };
  // RIL 201-1 taulukko 5.2S: voimakerroin cf(λ, d/b)
  const DB = [.1, .2, .5, .7, 1, 2, 5, 10, 50], CF = [[1, [1.2, 1.2, 1.37, 1.44, 1.28, .99, .6, .54, .54]], [3, [1.29, 1.29, 1.48, 1.55, 1.38, 1.07, .65, .58, .58]], [10, [1.4, 1.4, 1.6, 1.68, 1.49, 1.15, .7, .63, .63]]];
  function voimakerroin(h, b, dep) {
    const lam = lin(h, [[15, 2], [50, 1.4]]) * h / b;                    // taulukko 5.1S
    return { lam, cf: lin(lam, CF.map(([l, c]) => [l, lin(dep / b, DB.map((x, i) => [x, c[i]]))])) };
  }
  function tuuli(w, d, h, b, dep) {                                       // vyöhykkeet maanpinnasta: {a, y, ze, qp, w}
    if (w.mode !== 'n') return { zones: [{ a: 0, y: h, w: w[d.toLowerCase()] }], cd: .8, ce: .5, F: w[d.toLowerCase()] * h * b };
    const hd = h / dep, cd = lin(hd, [[.25, .7], [1, .8]]), ce = lin(hd, [[.25, .3], [1, .5], [5, .7]]), cor = lin(hd, [[1, .85], [5, 1]]);
    const tot = z => z.reduce((a, q) => a + q.w * (q.y - q.a), 0) * b;
    let cut;                                                              // 7.2.2, kuva 7.4
    if (h <= b) cut = [0, h]; else if (h <= 2 * b) cut = [0, b, h];
    else { const m = Math.max(1, Math.ceil((h - 2 * b) / 3 - 1e-9)); cut = [0, b]; for (let i = 1; i <= m; i++) cut.push(b + (h - 2 * b) * i / m); cut.push(h); }
    const zp = cut.slice(1).map((y, i) => { const q = qp(w.tc, w.vb, y); return { a: cut[i], y, ze: y, qp: q, w: w.cscd * cor * (cd + ce) * q }; });
    // voimakerroinmenetelmä: matala (h <= b tai h <= 15 m) kaava 5.3, korkea kaava 5.4S (paineen keskiarvo enintään 3 m kaistoilla)
    const { lam, cf } = voimakerroin(h, b, dep), low = h <= Math.max(b, 15), m = low ? 1 : Math.ceil(h / 3 - 1e-9);
    const zf = [...Array(m).keys()].map(i => { const a = h * i / m, y = h * (i + 1) / m; let q = 0; if (low) q = qp(w.tc, w.vb, h); else for (let k = 0; k < 20; k++) q += qp(w.tc, w.vb, a + (y - a) * (k + .5) / 20) / 20; return { a, y, ze: y, qp: q, w: w.cscd * cf * q }; });
    const Fp = tot(zp), Ff = tot(zf), useF = w.meth === 'cf' || (w.meth !== 'cp' && Ff > Fp);
    return { zones: useF ? zf : zp, meth: useF ? 'cf' : 'cp', F: useF ? Ff : Fp, Fp, Ff, lam, cf, hd, cd, ce, cor };
  }
  // --- lumi: SFS-EN 1991-1-3 + asetus 6/16 ---
  function lumi(s, bx, by) {
    const lo = Math.min(bx, by), hi = Math.max(bx, by), rt = Math.min(2, hi / lo);
    const mu = s.este ? .8 : lin(s.slope, [[30, .8], [60, 0]]);
    let ce = s.ce, k = 1;
    if (lo >= 50) { ce = Math.max(1, ce); const a = lin(lo, [[50, 1], [75, 1.1], [100, 1.2]]), b = lin(lo, [[50, 1.1], [75, 1.2], [100, 1.25]]); k = a + (b - a) * (rt - 1); }
    return { mu, ce: ce * k, s: mu * ce * k * s.sk };
  }
  // Kantavan seinän vähimmäispaksuus ja keskiöetäisyys, EN 1992-1-2 taulukko 5.4, μfi = 0,7: toiselta / molemmilta puolilta
  const PALO = { 30: [120, 10, 120, 10], 60: [130, 10, 140, 10], 90: [140, 25, 170, 25], 120: [160, 35, 220, 35], 180: [210, 50, 270, 55], 240: [270, 60, 350, 60] };
  function solve3(A, r) {
    const m = A.map((x, i) => [...x, r[i]]);
    for (let i = 0; i < 3; i++) {
      let p = i; for (let j = i + 1; j < 3; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
      [m[i], m[p]] = [m[p], m[i]];
      for (let j = 0; j < 3; j++) if (j !== i) { const f = m[j][i] / m[i][i]; for (let k = i; k < 4; k++) m[j][k] -= f * m[i][k]; }
    }
    return m.map((x, i) => x[3] / x[i]);
  }
  // Kuormitusleveydet laattojen kantosuunnasta: puolet välistä seuraavaan samansuuntaiseen seinään kummallakin puolella (m, kerroksittain)
  function leveydet(walls, geo, n, sp) {
    const o = sp === 'Y' ? 'c' : 's', at = sp === 'Y' ? 'y' : 'x', al = sp === 'Y' ? 'x' : 'y', e0 = geo[at + '0'] / 1e3, e1 = e0 + geo['b' + at] / 1e3;
    const B = walls.filter(w => Math.abs(w[o]) > .98 && w.L > 0), iv = w => [Math.min(w[al + '1'], w[al + '2']), Math.max(w[al + '1'], w[al + '2'])], out = new Map(walls.map(w => [w, Array(n + 1).fill(0)])); let area = 0, span = 0, len = 0;
    for (let j = 1; j <= n; j++) { const C = B.filter(w => w.f0 <= j && j <= w.f1); for (const w of C) { const [a, b] = iv(w); let t = 0;
      for (let k = 0; k < 24; k++) { const u = a + (b - a) * (k + .5) / 24; let up = 1e9, dn = 1e9; for (const q of C) { if (q === w) continue; const [c, d] = iv(q); if (u < c - .15 || u > d + .15) continue; const v = q[at] - w[at]; if (v > .3) up = Math.min(up, v); else if (v < -.3) dn = Math.min(dn, -v); }
        for (const [v, e] of [[up, e1 - w[at]], [dn, w[at] - e0]]) { if (v < 1e8) { t += v / 2 / 24; if (j === 1) { area += v / 2 * (b - a) / 24; span += v * (b - a) / 24; len += (b - a) / 24; } } else if (e > 0) t += (e > 1.5 ? e / 2 : e) / 24; } }
      out.get(w)[j] = t; } }
    return { out, area, span: len ? span / len : 1e9 };
  }
  // Maanpaine kellarin ulkoseinään, kN/m²: lepopaine, pintakuorma ja pohjavesi. Syvyys d maanpinnasta, vedenpinta dw.
  const maa = (o, zg) => z => { const d = zg - z; if (d <= 0) return 0; const dw = Math.max(0, d - Math.max(0, zg - o.gw)); return o.K0 * (o.gam * (d - dw) + (o.gam - 10) * dw + o.q) + 10 * dw; };
  function calc(p0) {
    let p = p0, sn = null;
    if (p.snow.mode === 'n') { sn = lumi(p.snow, p.geo.bx / 1e3, p.geo.by / 1e3); p = { ...p, floors: p.floors.map(f => f.t === 'S' ? { ...f, q: sn.s } : f) }; }
    const err = [], warn = [], bet = betoni(p.mat.fck, p.mat.gc);
    const E = bet.Ecm * 1e6 * p.mat.halk;
    const type = Object.fromEntries(p.types.map(t => [t.id, t]));
    const walls = p.walls.map(w => {
      const x1 = w.x1 / 1e3, y1 = w.y1 / 1e3, x2 = w.x2 / 1e3, y2 = w.y2 / 1e3, L = Math.hypot(x2 - x1, y2 - y1), b = w.b / 1e3;
      return { w, id: w.id, name: w.name, f0: Math.max(1, Math.round(w.f0 || 1)), f1: w.f1 > 0 ? Math.min(p.floors.length, Math.round(w.f1)) : p.floors.length, x1, y1, x2, y2, L, b, x: (x1 + x2) / 2, y: (y1 + y2) / 2, c: L ? (x2 - x1) / L : 0, s: L ? (y2 - y1) / L : 0,
        A: b * L, I: b * L ** 3 / 12, g: (type[w.type]?.g || 0) * (w.op?.length ? 1 : w.ehja / 100), trib: w.trib / 1e3 };
    });
    for (const w of walls) if (!(w.L > 0 && w.b > 0 && w.w.k > 0)) err.push(`Seinä ${w.name.replace(/^Seinä /, '')}: pituuden, paksuuden ja k*-kertoimen pitää olla suurempia kuin nolla.`);
    const n = p.floors.length, hp = p.geo.plinth / 1e3, par = p.geo.parapet / 1e3, h = p.floors.map(f => f.h / 1e3);
    if (!n) err.push('Lisää vähintään yksi kerros.');
    if (h.some(x => !(x > 0))) err.push('Jokaisen kerroksen korkeuden pitää olla suurempi kuin nolla.');
    if (!(p.geo.bx > 0 && p.geo.by > 0 && p.geo.area > 0)) err.push('Anna rakennuksen leveys, syvyys ja kerrosala.');
    if (walls.length < 3) err.push('Jäykistykseen tarvitaan vähintään kolme seinää.');
    for (const w of walls) { const nm = `Seinä ${w.name.replace(/^Seinä /, '')}`;
      w.op = (w.w.op || []).map(o => ({ a: o.x / 1e3, b: (o.x + o.w) / 1e3, s: o.s / 1e3, h: o.h / 1e3, f0: Math.max(w.f0, Math.round(o.f0 || 1)), f1: o.f1 > 0 ? Math.min(w.f1, Math.round(o.f1)) : w.f1 })).filter(o => o.b > o.a && o.h > 0 && o.f0 <= o.f1);
      if (w.f0 > w.f1) err.push(`${nm}: ylin kerros on alempana kuin alin kerros.`);
      for (const o of w.op) { if (o.a < -1e-6 || o.b > w.L + 1e-6) err.push(`${nm}: aukko menee seinän pään yli.`); for (let j = o.f0; j <= o.f1; j++) if (o.s + o.h > h[j - 1] + 1e-6) { err.push(`${nm}: aukko on korkeampi kuin kerros ${p.floors[j - 1].n}.`); break; } }
      w.op.forEach((a, i) => w.op.forEach((b, k) => { if (k > i && a.a < b.b && b.a < a.b && a.f0 <= b.f1 && b.f0 <= a.f1) err.push(`${nm}: aukot ovat päällekkäin.`); }));
      if (!err.length) for (let j = w.f0; j <= w.f1; j++) { const q = w.op.filter(o => j >= o.f0 && j <= o.f1).sort((a, b) => a.a - b.a); let u = 0, ok = false; for (const o of q) { if (o.a - u > .1) ok = true; u = o.b; } if (!(ok || w.L - u > .1)) { err.push(`${nm}: kerroksessa ${p.floors[j - 1].n} ei ole yhtään pieltä.`); break; } } }
    if (err.length) return { err, warn, bet };
    const z = [hp]; h.forEach(x => z.push(z[z.length - 1] + x));          // z[i] = kerroksen i katon korko, z[0] = sokkelin yläpinta
    const H = z[n];
    // --- jäykkyydet ja kiertokeskiö ---
    const vary = walls.some(w => w.f0 > 1 || w.f1 < n), mat = vary || p.mat.dist === 1, klin = p.mat.klin || .5;
    const has = (w, j) => w.f0 <= j && j <= w.f1;                         // onko seinä kerroksessa j
    for (const w of walls) { w.flip = 1; w.t0 = 0; w.t1 = w.L; w.Ie = w.I; }
    // ryhmät: päällekkäiset samansuuntaiset seinät samaan kehään (vain kerroksittaisessa mallissa)
    const gr = [], gOf = new Map();
    { const par = walls.map((_, i) => i), find = i => par[i] === i ? i : par[i] = find(par[i]);
      if (vary) walls.forEach((a, i) => walls.forEach((b, k) => { if (a.f1 + 1 !== b.f0 || Math.abs(a.c * b.s - a.s * b.c) > .02) return; const d = Math.abs((b.x - a.x) * a.s - (b.y - a.y) * a.c), u = (q, x, y) => (x - q.x1) * q.c + (y - q.y1) * q.s, t = [u(a, b.x1, b.y1), u(a, b.x2, b.y2)]; if (d < .3 && Math.min(a.L, Math.max(...t)) - Math.max(0, Math.min(...t)) > .05) par[find(k)] = find(i); }));
      const M = new Map(); walls.forEach((w, i) => { const q = find(i); if (!M.has(q)) M.set(q, []); M.get(q).push(i); });
      for (const ix of M.values()) { const W = ix.map(i => walls[i]), a = W[0], g = { ix, W, c: a.c, s: a.s, x: a.x, y: a.y };
        for (const w of W) { w.flip = a.c * w.c + a.s * w.s < 0 ? -1 : 1; const t = (w.x1 - a.x1) * a.c + (w.y1 - a.y1) * a.s; w.t0 = w.flip > 0 ? t : t - w.L; w.t1 = w.t0 + w.L; w.opo = w.op; }
        const K = W.map(w => ({ ...w, src: w, k: w.w.k, op: w.op.map(o => ({ ...o, a: w.flip > 0 ? w.t0 + o.a : w.t1 - o.b, b: w.flip > 0 ? w.t0 + o.b : w.t1 - o.a })) }));
        g.F = Kehys.rakenna(K, h, hp); g.fr = mat || W.some(w => w.op.length); if (g.fr && !Kehys.ratkaise(g.F, E, klin)) { err.push(`Seinä ${a.name}: aukkojen jäykkyyttä ei voi laskea.`); return { err, warn, bet }; }
        gr.push(g); ix.forEach(i => gOf.set(walls[i], g)); } }
    for (const w of walls) { const g = gOf.get(w), k0 = E / (H ** 3 / (3 * w.I) + 2 * (1 + 0.2) * 1.2 * H / w.A) * w.w.k; w.k = k0;
      if (!vary && g.fr && w.op.length) { g.flex = Kehys.inv(g.F.Kc); w.k = 1 / g.flex.at(-1).at(-1); w.Ie = w.I * w.w.k * Math.min(1, w.k / k0) / w.w.k; } w.kr = w.k / k0; }
    const cx = p.geo.x0 / 1e3 + p.geo.bx / 2e3, cy = p.geo.y0 / 1e3 + p.geo.by / 2e3;
    const S = f => walls.reduce((a, w) => a + f(w), 0);
    const kxx = S(w => w.k * w.c ** 2), kyy = S(w => w.k * w.s ** 2), kxy = S(w => w.k * w.c * w.s);
    const det = kxx * kyy - kxy * kxy, arm = w => w.x * w.s - w.y * w.c;  // origon suhteen
    if (!(kxx > 0 && kyy > 0) || det < 1e-9 * kxx * kyy) { err.push('Runko ei ole stabiili: molempiin suuntiin tarvitaan jäykistäviä seiniä.'); return { err, warn, bet }; }
    const kxt = S(w => w.k * w.c * arm(w)), kyt = S(w => w.k * w.s * arm(w));
    // kiertokeskiö (X,Y): puhdas kierto ei aiheuta resultanttivoimaa
    const Y = -( kxt * kyy - kyt * kxy) / det, X = (kyt * kxx - kxt * kxy) / det;
    for (const w of walls) w.r = (w.x - X) * w.s - (w.y - Y) * w.c;
    const J = S(w => w.k * w.r ** 2);
    if (J < 1e-6 * (kxx + kyy) * (p.geo.bx * p.geo.by / 1e6)) { err.push('Runko ei ole vääntöjäykkä: seinälinjat leikkaavat samassa pisteessä. Lisää seinä, joka ei kulje kiertokeskiön kautta.'); return { err, warn, bet }; }
    function share(Fx, Fy, px, py) {                                      // yksikkökuorman jakauma seinille
      const u = (Fx * kyy - Fy * kxy) / det, v = (Fy * kxx - Fx * kxy) / det;
      const M = (px - X) * Fy - (py - Y) * Fx, f = M / J;
      return walls.map(w => w.k * (w.c * u + w.s * v + f * w.r));
    }
    const ex = p.geo.ecc / 100 * p.geo.bx / 1e3, ey = p.geo.ecc / 100 * p.geo.by / 1e3;
    const sh = { X: share(1, 0, cx, cy), Y: share(0, 1, cx, cy) };
    const shd = { X: share(1, 0, X, Y), Y: share(0, 1, X, Y) };           // ilman kiertymää
    const shE = { X: [share(1, 0, cx, cy + ey), share(1, 0, cx, cy - ey)], Y: [share(0, 1, cx + ex, cy), share(0, 1, cx - ex, cy)] };
    // --- kuormat tasoittain, indeksi 0 = sokkelin yläpinta, i = kerroksen i katto ---
    const sl = p.slab || {}, auto = sl.auto === 1; let cov = null, span = sl.span === 'X' || sl.span === 'Y' ? sl.span : null;
    if (auto) { const t = { X: leveydet(walls, p.geo, n, 'X'), Y: leveydet(walls, p.geo, n, 'Y') }; if (!span) span = t.X.area > t.Y.area * 1.05 || (t.X.area > t.Y.area * .95 && t.X.span < t.Y.span) ? 'X' : 'Y'; cov = t[span]; }
    for (const w of walls) { w.man = !auto || w.w.tm === 1; w.tr = w.man ? Array(n + 1).fill(w.trib) : cov.out.get(w); w.trib = Math.max(...w.tr.filter((_, j) => has(w, j)), 0); }
    const A = p.geo.area, nb = p.other.reduce((a, o) => a + o.g * o.jm, 0), wm = (w, j) => w.g * (w.L - (w.op.reduce((a, o) => a + (j >= o.f0 && j <= o.f1 ? (o.b - o.a) * o.h : 0), 0)) / (h[j - 1] || 1));
    const wallm = S(w => w.f0 === 1 ? w.g * w.L : 0);
    const lev = [{ G: A * p.geo.gbase, Q: 0, S: 0 }];
    p.floors.forEach((f, i) => lev.push({ G: A * f.g + (S(w => has(w, i + 1) ? wm(w, i + 1) : 0) + nb) * h[i], Q: f.t === 'S' ? 0 : A * f.q, S: f.t === 'S' ? A * f.q : 0 }));
    const so = { nb: 0, gam: 18, K0: .5, q: 10, gw: 0, x0: 1, x1: 1, y0: 1, y1: 1, ...(p.soil || {}) }, ng = Math.max(0, Math.min(n - 1, Math.round(so.nb))), zg = z[ng];
    lev.forEach((l, i) => { l.z = z[i]; l.t = i < ng ? 0 : i === ng ? h[ng] / 2 : i === n ? h[n - 1] / 2 + par : (h[i - 1] + h[i]) / 2; });
    const tot = k => lev.reduce((a, l) => a + l[k], 0), sum = { G: tot('G') + wallm * hp, Q: tot('Q'), S: tot('S') };
    const sumQt = H - zg + par;
    // maanpaineen resultantti tasoille kN/m seinän leveyttä; paine jaetaan seinäkaistan tukireaktioina
    const ep = maa(so, zg), Ep = lev.map(() => 0); if (ng) for (let i = 0; i <= ng; i++) { const a = i ? z[i - 1] : 0, b = z[i]; if (b - a < 1e-6) continue; for (let k = 0; k < 20; k++) { const y = a + (b - a) * (k + .5) / 20, f = ep(y) * (b - a) / 20, t = (y - a) / (b - a); Ep[i] += f * t; if (i) Ep[i - 1] += f * (1 - t); } }
    const bal = { X: ng ? Math.abs(so.x0 - so.x1) : 0, Y: ng ? Math.abs(so.y0 - so.y1) : 0 };
    // tuulivyöhykkeet integroidaan kerrostasojen vaikutuskorkeuksille; maanpinta = sokkelin tai ylimmän kellarikerroksen yläpinta
    const bm = p.geo.bx / 1e3, dm = p.geo.by / 1e3, wz = { X: tuuli(p.wind, 'X', sumQt, dm, bm), Y: tuuli(p.wind, 'Y', sumQt, bm, dm) }, Wl = {}, Wk = {};
    for (const [d, wb] of [['X', dm], ['Y', bm]]) {
      let a = 0; Wl[d] = lev.map(l => { const y = a + l.t, f = wz[d].zones.reduce((s, q) => s + q.w * Math.max(0, Math.min(y, q.y) - Math.max(a, q.a)), 0) * wb; a = y; return f; });
      Wk[d] = Wl[d].reduce((x, y) => x + y, 0);
      if (p.wind.mode === 'n' && sumQt >= 15 && (sumQt >= 100 || sumQt >= 4 * (d === 'X' ? bm : dm))) warn.push(`Tuuli ${d}-suunnassa: rakennus on niin korkea tai hoikka, että rakennekerroin c_s c_d pitää laskea erikseen (SFS-EN 1991-1-4, 6.2).`);
    }
    if (sn && !p.floors.some(f => f.t === 'S')) warn.push('Lumikuorma lasketaan sijainnista, mutta minkään kerroksen kuorman laji ei ole Lumi. Lumikuorma ei ole mukana.');
    const Es = { X: Ep.map(f => f * dm * bal.X), Y: Ep.map(f => f * bm * bal.Y) };   // toispuoleinen maanpaine, ominaisarvo kN
    const ah = Math.min(1, Math.max(2 / 3, 2 / Math.sqrt(H + par)));
    for (const d of ['X', 'Y']) if (p.wind.mode === 'n') {
      const b = d === 'X' ? dm : bm, dep = d === 'X' ? bm : dm;
      if (wz[d].meth === 'cf' && wz[d].lam > 10) warn.push(`Tuuli ${d}-suunnassa: hoikkuus λ on ${wz[d].lam.toFixed(1).replace('.', ',')}. RIL 201-1:n voimakerrointaulukko on voimassa vain, kun λ ≤ 10.`);
      if (wz[d].meth === 'cp' && 2 * dep * sumQt + dep * b > 4 * 2 * b * sumQt) warn.push(`Tuuli ${d}-suunnassa: rakennus on niin pitkä tuulen suunnassa, että pintojen kitka pitää lisätä (SFS-EN 1991-1-4, 5.3). Voimakerroinmenetelmä sisältää kitkan.`);
    }
    const m = { X: gr.filter(w => Math.abs(w.c) > .5).length, Y: gr.filter(w => Math.abs(w.s) > .5).length };
    const th = {}; for (const d of ['X', 'Y']) th[d] = ah * Math.sqrt(.5 * (1 + 1 / m[d])) / 200;
    const KFI = p.mat.kfi;
    const comb = p.combos.map(c => { const u = c.t === 'MRT'; return { ...c, G: u && c.G > 1 ? c.G * KFI : c.G, Q: u ? c.Q * KFI : c.Q, S: u ? c.S * KFI : c.S, W: u ? c.W * KFI : c.W }; });
    // --- 2. kertaluku, EC2 5.8.3.3 ja liite H ---
    const Ecd = bet.Ecm / 1.2 * 1e6, ns = n, L0 = H;
    const Ic = { X: S(w => w.Ie * w.w.k * w.c ** 2), Y: S(w => w.Ie * w.w.k * w.s ** 2) };
    // --- kerroksittainen malli: jokaisella tasolla kaksi siirtymää ja kiertymä ---
    let glob = null;
    if (mat) { const l0 = hp > 1e-6 ? 0 : 1, nu = n + 1 - l0, K = Array.from({ length: 3 * nu }, () => new Float64Array(3 * nu)); for (const g of gr) { g.v = [g.c, g.s, ((g.x - cx) * g.s - (g.y - cy) * g.c) / 10]; for (let i = 0; i < nu; i++) for (let k = 0; k < nu; k++) { const q = g.F.Kc[i][k]; if (q) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) K[3 * i + a][3 * k + b] += q * g.v[a] * g.v[b]; } }
      const I = Kehys.inv(K.map(r => Array.from(r))); if (!I || I.some((r, i) => !(r[i] > 0))) { err.push('Runko ei ole stabiili kaikissa kerroksissa: jokaisessa kerroksessa pitää olla jäykistäviä seiniä molempiin suuntiin.'); return { err, warn, bet }; }
      glob = { l0, nu, solve: (F, d, e) => { const f = new Float64Array(3 * nu); for (let i = 0; i < nu; i++) { const q = F[i + l0]; f[3 * i + (d === 'X' ? 0 : 1)] = q; f[3 * i + 2] = (d === 'X' ? -q * e : q * e) / 10; } return I.map(r => r.reduce((a, v, i) => a + v * f[i], 0)); } };
      const un = lev.map((l, i) => i ? (i === n ? h[n - 1] / 2 : (h[i - 1] + h[i]) / 2) : 0);
      for (const d of ['X', 'Y']) { const U = glob.solve(un, d, 0), T = glob.solve(un.map(f => d === 'X' ? 0 : f), 'Y', 1), T0 = glob.solve(un, 'Y', 0), de = U[3 * (nu - 1) + (d === 'X' ? 0 : 1)], rot = glob.solve(un, 'Y', 1)[3 * nu - 1] - T0[3 * nu - 1], e = -U[3 * nu - 1] / rot;
        Ic[d] = H ** 4 / (8 * E * de); glob[d] = d === 'X' ? cy - e : cx + e; } }
    const RX = glob ? glob.Y : X, RY = glob ? glob.X : Y;
    const NEd = c => c.G * sum.G + c.Q * sum.Q + c.S * sum.S;
    const FV = Math.max(0, ...comb.filter(c => c.t === 'MRT').map(NEd));
    const sec = {}; for (const d of ['X', 'Y']) { const lim = .31 * ns / (ns + 1.6) * Ecd * Ic[d] / L0 ** 2; sec[d] = { lim, u: FV / lim, ok: FV <= lim }; }
    const amp = (c, d) => { if (sec[d].ok || c.t !== 'MRT') return 1; const r = NEd(c) / (10 * sec[d].lim); return r < 1 ? 1 / (1 - r) : Infinity; };
    for (const d of ['X', 'Y']) if (FV >= 10 * sec[d].lim) err.push(`Rungon kokonaisstabiliteetti ei riitä ${d}-suunnassa: pystykuorma ylittää nurjahduskuorman.`);
    if (err.length) return { err, warn, bet };
    const gE = c => c.t === 'MRT' ? Math.max(c.G, 1.15 * KFI) : 1;        // maanpaine on vaakavoimana epäedullinen
    const Fh = (c, d) => { const a = amp(c, d); return lev.map((l, i) => a * (th[d] * (c.G * l.G + c.Q * l.Q + c.S * l.S) + c.W * Wl[d][i]) + gE(c) * Es[d][i]); };
    // Kuormitustapaukset: koko vaakakuorma keskellä (± lisäepäkeskisyys) sekä epäsymmetrinen tuuli, kuva 7.1:
    // tuulen puolen paine kasvaa nollasta täyteen arvoon, imu on tasainen.
    const asym = {}; for (const [d, wb] of [['X', dm], ['Y', bm]]) { const { cd, ce } = wz[d], e = cd / 2 * wb / 6 / (cd / 2 + ce);
      asym[d] = p.wind.asym === 0 ? null : { r: (cd / 2 + ce) / (cd + ce), e, sh: d === 'X' ? [share(1, 0, cx, cy + e), share(1, 0, cx, cy - e)] : [share(0, 1, cx + e, cy), share(0, 1, cx - e, cy)] }; }
    const Fi = (c, d) => { const a = amp(c, d); return lev.map((l, i) => a * th[d] * (c.G * l.G + c.Q * l.Q + c.S * l.S) + gE(c) * Es[d][i]); };
    const secN = [...p.floors.map((f, i) => ({ n: f.n, z: z[i], i: i + 1, l0: h[i] })), { n: 'Perustus', z: 0, i: 0, l0: hp || .001 }];
    // Tapaus = summa (tasovoimat, epäkeskisyys). vast(c,d) antaa seinäryhmien tasosiirtymät tai -voimat.
    const eo = { X: ey, Y: ex }, cases = (c, d) => { const F = Fh(c, d), o = [[[F, eo[d]]], [[F, -eo[d]]]];
      if (asym[d] && c.W) { const I = Fi(c, d), a = amp(c, d), Fw = Wl[d].map(f => a * c.W * asym[d].r * f); for (const s of [1, -1]) o.push([[I, 0], [Fw, s * asym[d].e]]); } return o; };
    const shAt = (d, e) => d === 'X' ? share(1, 0, cx, cy + e) : share(0, 1, cx + e, cy), shC = new Map(), shm = (d, e) => { const k = d + e; if (!shC.has(k)) shC.set(k, shAt(d, e)); return shC.get(k); };
    const Rs = (ts, d) => { if (!glob) { const q = ts.map(([F, e]) => [F, shm(d, e)]); return { F: i => lev.map((_, j) => q.reduce((a, [F, s]) => a + F[j] * s[i], 0)) }; }
      const U = ts.map(([F, e]) => glob.solve(F, d, e)).reduce((a, b) => a.map((v, i) => v + b[i])), q = glob.l0 ? ts.map(([F, e]) => [F[0], shm(d, e)]) : [];
      return { U, u: g => Array.from({ length: glob.nu }, (_, i) => g.v[0] * U[3 * i] + g.v[1] * U[3 * i + 1] + g.v[2] * U[3 * i + 2]), F0: i => q.reduce((a, [f, s]) => a + f * s[i], 0) }; };
    const sets = (c, d) => cases(c, d).map(t => Rs(t, d));
    // Ryhmän sauvavoimat tasosiirtymistä u: seinän leikkaukset ja pielten voimat kerroksittain, etumerkki seinän omassa suunnassa
    const osavoimat = (g, w, u) => { const wi = g.W.indexOf(w), sec = Array.from({ length: n + 1 }, () => ({ V: 0, M: 0, p: [] })), lin = [], xm = (w.t0 + w.t1) / 2;
      for (const e of g.F.el) { if (e.t === 'p' ? e.p.wi !== wi : e.wi !== wi) continue; const q = Kehys.kay(e, u); if (e.t === 'l') { lin.push({ e, V: Math.abs(q[0]), M: Math.max(Math.abs(q[1]), Math.abs(q[3])) }); continue; }
        const s = sec[e.p.j ? e.p.j - 1 : n], f = w.flip, dN = -q[5]; s.V += f * q[3]; s.M += f * (-q[1] + dN * (e.p.x - xm)); s.p.push({ p: e.p, V: Math.abs(q[3]), M: Math.max(Math.abs(q[1]), Math.abs(q[4])), dN: Math.abs(dN) }); }
      if (hp <= 1e-6) sec[n] = { ...sec[0], p: [] }; return { sec, lin }; };
    const vaste = (r, i) => { const w = walls[i], g = gOf.get(w); if (glob) { const q = osavoimat(g, w, r.u(g)); if (w.f0 === 1 && glob.l0) q.sec[n] = { ...q.sec[n], V: q.sec[n].V + r.F0(i) * 1 }; return q; }
      const F = r.F(i), sec = secN.map(s => { let V = 0, M = 0; for (let j = s.i; j <= n; j++) { V += F[j]; M += F[j] * (z[j] - s.z); } return { V, M, p: [] }; });
      if (g.flex) { const q = osavoimat(g, w, g.flex.map(r => r.reduce((a, v, j) => a + v * F[j + g.F.l0], 0))); sec.forEach((s, k) => { s.p = k < n ? q.sec[k].p : []; }); return { sec, lin: q.lin }; }
      return { sec, lin: [] }; };
    // --- siirtymät käyttörajatilassa ---
    const top = H, G = E / 2.4;
    const dispOf = (w, F) => F.reduce((a, f, j) => a + f * (z[j] ** 2 * (3 * top - z[j]) / (6 * E * w.I) + 1.2 * z[j] / (G * w.A)), 0) / w.w.k;
    const tq = walls.map(w => w.k * w.r / J);
    const disp = {};
    for (const d of ['X', 'Y']) {
      let best = { v: 0 };
      for (const c of comb.filter(c => c.t === 'KRT')) for (const s of sets(c, d)) {
        let v, f; if (glob) { const q = 3 * (glob.nu - 1); v = Math.abs(s.U[q + (d === 'X' ? 0 : 1)]); f = Math.abs(s.U[q + 2]) / 10; }
        else { const di = walls.map((w, i) => { const F = s.F(i), g = gOf.get(w); return g.flex ? g.flex.at(-1).reduce((a, q, j) => a + q * F[j + g.F.l0], 0) : dispOf(w, F); });
          v = Math.abs(di.reduce((a, x, i) => a + x * sh[d][i], 0)); f = Math.abs(di.reduce((a, x, i) => a + x * tq[i], 0)); }
        const far = d === 'X' ? Math.max(Math.abs(p.geo.y0 / 1e3 - cy), 0) : Math.max(Math.abs(p.geo.x0 / 1e3 - cx), 0);
        const t = v + f * far; if (t > best.v) best = { v: t, mid: v, fi: f, combo: c.n };
      }
      best.lim = (H) / p.mat.dlim; best.u = best.v / best.lim; disp[d] = best;
    }
    // --- seinien voimasuureet: poikkileikkaus kerroksen alapinnassa ja anturan päällä ---
    const tyhja = s => ({ ...s, no: 1, q: 0, N: 0, V: 0, M: 0, e: 0, qmax: 0, qmin: 0, x0: 0, T: 0, Lef: 0, qef: 0, sc: 0, tau: 0, fv: 1, uV: 0, nrd: 0, uC: 0, tap: 0, muN: 0, vj: 0, As: 0, uK: 0, p: [] });
    // Poikkileikkauksen jännitykset: N puristus (pienin ja suurin), M, V, pituus L
    const jannitys = (N, N2, V, M, L, b, l0) => { const q = N / L, dq = 6 * M / L ** 2, qmax = N2 / L + dq, qmin = q - dq, x0 = qmin < 0 ? L * -qmin / (q + dq - qmin) : 0, T = -Math.min(0, qmin) * Math.min(x0, L) / 2, Ac = b * Math.max(.02 * L, L - x0), sc = Math.max(0, N + T) / Ac / 1e3, tau = 1.5 * V / Ac / 1e3, fv = fcvd(bet, sc);
      const et = p.mat.e0 / 1e3 + l0 / 400, r = 1 - 2 * et / b, fi = Math.max(0, Math.min(r, 1.14 * r - .02 * l0 / b)), nrd = fi * bet.fcdpl * 1e3 * b;
      return { qmax, qmin, x0, T, sc, tau, fv, uV: fv ? tau / fv : 9.99, nrd, uC: nrd ? qmax / nrd : 9.99, As: T / (p.mat.fyk / 1.15) * 1e3 }; };
    const siirrot = [];
    for (const g of gr) { const f = k => Kehys.pysty(g.F, h, (w, j) => { const fl = p.floors[j - 1]; return (k === 'G' ? fl.g : (fl.t === 'S') === (k === 'S') ? fl.q : 0) * w.src.tr[j]; }, w => k === 'G' ? w.g : 0, w => k === 'G' ? p.geo.gbase * w.src.trib : 0); g.pk = { G: f('G'), Q: f('Q'), S: f('S') };
      g.pk.G.siirto.forEach((t, i) => siirrot.push({ w: g.W[t.wi], j: t.j, G: t.N, Q: g.pk.Q.siirto[i]?.N || 0, S: g.pk.S.siirto[i]?.N || 0 })); }
    walls.forEach((w, wi) => {
      w.sX = sh.X[wi]; w.sY = sh.Y[wi]; w.dX = shd.X[wi]; w.dY = shd.Y[wi];
      const g = gOf.get(w), me = g.W.indexOf(w), xm = (w.t0 + w.t1) / 2, sj = secN.map((s, si) => si < n ? si + 1 : 0);
      const pie = sj.map(j => { let q = g.F.P[j].filter(p => p.wi === me); if (!j && hp <= 1e-6) q = g.F.P[1].filter(p => p.wi === me); return q; });
      const grav = k => pie.map(q => q.map(p => { const v = g.pk[k].st.get(p); return { N: v.N, M: v.M, Mt: v.Mt || 0, V: v.V || 0 }; })), pG = { G: grav('G'), Q: grav('Q'), S: grav('S') };
      const NN = (k, si) => pG[k][si].reduce((a, v) => a + v.N, 0), EE = (k, si) => pG[k][si].reduce((a, v, i) => a + v.M + v.N * (pie[si][i].x - xm), 0);
      for (const k of ['G', 'Q', 'S']) w['l' + k] = secN.map((_, si) => NN(k, si) / w.L);
      w.cases = [];
      for (const c of comb) for (const d of ['X', 'Y']) {
        // määräävä paikka kuormalle: suurin momentti seinän alapäässä
        const ib = w.f0 > 1 ? w.f0 - 1 : n; let best = -1, as = false, q = null; sets(c, d).forEach((s, k) => { const f = vaste(s, wi), v = Math.abs(f.sec[ib].M) + 1e-6 * Math.abs(f.sec[ib].V); if (v > best * (1 + 1e-9)) { best = v; q = f; as = k >= 2; } });
        const sg = Math.sign(q.sec[ib].M) || 1;                           // voiman suunta seinän alusta loppuun, kun tuuli on + suuntaan
        const rows = secN.map((s, si) => {
          const pc = pie[si]; if (!pc.length || (si < n && !has(w, si + 1)) || (si === n && w.f0 > 1)) return tyhja(s);
          const su = (f) => c.G * f('G') + c.Q * f('Q') + c.S * f('S'), N = su(k => NN(k, si)), Mg = su(k => EE(k, si)), V = Math.abs(q.sec[si].V), M = Math.abs(q.sec[si].M) + Math.abs(Mg);
          let t = jannitys(N, N, V, M, w.L, w.b, s.l0), ps = [];
          if (si < n && pc.length && (pc.length > 1 || pc[0].L < w.L - 1e-6)) {     // aukollinen kerros: jokainen pieli erikseen
            ps = pc.map((a, i) => { const f = q.sec[si].p.find(x => x.p === a || (x.p.a === a.a && x.p.j === a.j)) || { V: 0, M: 0, dN: 0 }, Ng = su(k => pG[k][si][i].N), mg = Math.max(Math.abs(su(k => pG[k][si][i].M)), Math.abs(su(k => pG[k][si][i].Mt))), m = f.M + mg, vv = f.V + Math.abs(su(k => pG[k][si][i].V)); return { a: w.flip > 0 ? a.a - w.t0 : w.t1 - a.b, L: a.L, N: Ng, dN: f.dN, V: vv, M: m, ...jannitys(Ng - f.dN, Ng + f.dN, vv, m, a.L, w.b, s.l0) }; });
            const mx = k => ps.reduce((a, b) => b[k] > a[k] ? b : a), v = mx('uV');
            t = { ...v, qmax: mx('qmax').qmax, qmin: Math.min(...ps.map(x => x.qmin)), T: mx('T').T, As: mx('As').As, uC: mx('uC').uC, nrd: mx('uC').nrd }; }
          const muN = p.mat.mu * N, xj = w.w.joint / 1e3; let vj = 0;
          if (xj > 0 && xj < w.L) vj = V * (xj * w.b * (w.L - xj) / 2) / w.I;
          return { ...s, q: N / w.L, N, V, M, e: N > 0 ? M / N : Infinity, qmax: t.qmax, qmin: t.qmin, x0: t.x0, T: t.T, Lef: N > 0 ? Math.max(0, w.L - 2 * M / N) : 0, qef: N > 0 && 2 * M / N < w.L ? N / (w.L - 2 * M / N) : Infinity, sc: t.sc, tau: t.tau, fv: t.fv, uV: t.uV, nrd: t.nrd, uC: t.uC, tap: Math.max(0, V - muN), muN, vj, As: t.As, uK: N > 0 ? M / (N * w.L / 2) : 9.99, p: ps };
        });
        const lin = q.lin.map(({ e, V, M }) => { const gq = k => g.pk[k].lin.get(e) || { V: 0, M: 0 }, gs = m => c.G * gq('G')[m] + c.Q * gq('Q')[m] + c.S * gq('S')[m], gl = { V: gs('V'), M: gs('M') }, j = e.j, fl = p.floors[j - 1], line = c.G * (fl.g * w.tr[j] + w.g * e.d) + (fl.t === 'S' ? c.S : c.Q) * fl.q * w.tr[j]; return { j, w: e.w, d: e.d, over: e.over, x: w.flip > 0 ? e.x1 - w.t0 : w.t1 - e.x2, V: V + gl.V + line * e.w / 2, M: M + gl.M + line * e.w ** 2 / 12, Vw: V }; });
        w.cases.push({ c, d, rows, as, sg, lin });
      }
      const mrt = w.cases.filter(x => x.c.t === 'MRT'), pick = f => { let b = null; for (const x of mrt) for (const r of x.rows) if (!b || f(r) > b.v) b = { v: f(r), c: x.c.n, d: x.d, r }; return b; };
      const ib = w.f0 > 1 ? w.f0 - 1 : n, base = f => { let b = null; for (const x of mrt) { const r = x.rows[ib]; if (!b || f(r) > b.v) b = { v: f(r), c: x.c.n, d: x.d, r }; } return b; };
      w.gov = { V: base(r => r.V), M: base(r => r.M), N: base(r => r.N), qmax: base(r => r.qmax), qmin: base(r => -r.qmin), K: base(r => r.uK), qef: base(r => r.qef), uV: pick(r => r.uV), uC: pick(r => r.uC), T: pick(r => r.T), tap: pick(r => r.tap), vj: pick(r => r.vj * (r.i ? r.l0 : 1)) };
      // KRT ominaisyhdistelmän vaakakuormat perustukselle
      const krt = w.cases.filter(x => x.c.t === 'KRT'); w.kV = Math.max(0, ...krt.map(x => x.rows[ib].V)); w.kM = Math.max(0, ...krt.map(x => x.rows[ib].M));
      const ks = krt.map(x => x.rows[ib]); w.kE = Math.max(0, ...ks.map(r => r.N > 0 ? r.M / r.N / w.L : Infinity));   // KRT e/L
      w.Asv = 2 * w.w.b; w.Ash = w.w.b;                                   // vähimmäisraudoitus mm²/m: 0,002Ac ja 0,001Ac
      const pr = PALO[p.mat.rei]; w.palo = pr ? { t1: pr[0], a1: pr[1], t2: pr[2], a2: pr[3], ok1: w.w.b >= pr[0], ok2: w.w.b >= pr[2] } : null;
      w.ok = w.gov.uV.v <= 1 && w.gov.uC.v <= 1;
      w.tie = w.gov.T.v > .05 || w.gov.tap.v > .05;
    });
    // --- välipohjalevyt: levy on vaakasuuntainen palkki, kuorma tasan leveydelle, tukina seinien reaktiot ---
    // seinän osuus tason j kuormasta (1 kN) epäkeskisyyksillä ±e; kerroksittaisessa mallissa todellisesta kuormituksesta
    const jaot = {}; if (glob) for (const d of ['X', 'Y']) { const c = comb.filter(c => c.t === 'MRT').reduce((a, b) => !a || Fh(b, d).reduce((x, y) => x + y, 0) > Fh(a, d).reduce((x, y) => x + y, 0) ? b : a, null) || comb[0], F = Fh(c, d);
      const r = [1, -1].map(k => { const q = Rs([[F, k * eo[d]]], d), o = walls.map(() => lev.map(() => 0)); for (const g of gr) { const u = q.u(g), f = g.F.Kc.map(x => x.reduce((a, v, i) => a + v * u[i], 0)); for (let j = 1; j <= n; j++) { let t = g.ix.filter(i => has(walls[i], j)); if (!t.length) t = g.ix.filter(i => has(walls[i], j + 1)); const LL = t.reduce((a, i) => a + walls[i].L, 0); for (const i of t) o[i][j] = walls[i].flip * f[j - glob.l0] * walls[i].L / LL / F[j]; } } return o; });
      jaot[d] = lev.map((_, j) => r.map(o => walls.map((_, i) => o[i][j]))); 
      const q = Rs([[F, 0]], d), tot = F.reduce((a, b) => a + b, 0); walls.forEach((w, i) => { if (w.f0 === 1) { const v = vaste(q, i).sec; w['s' + d] = (hp > 1e-6 ? v[n].V : v[0].V + F[0] * sh[d][i]) / tot; } else w['s' + d] = vaste(q, i).sec[w.f0 - 1].V / tot; }); }
    const diaDir = (d, SE) => {
      const X_ = d === 'Y', len = X_ ? bm : dm, dep = X_ ? dm : bm, o = X_ ? p.geo.x0 / 1e3 : p.geo.y0 / 1e3, ax = X_ ? 'x' : 'y';
      const NS = 200, xs = [...Array(NS + 1).keys()].map(i => o + len * i / NS);
      const res = SE.map((s, k) => {
        const e = (k ? -1 : 1) * (X_ ? ex : ey), V = [], M = [], N = [];
        for (const x of xs) {                                             // leikkauksen alkupuolen tasapaino, H = 1 kN
          const u = x - o, sl = 12 * e / len ** 3, q0 = 1 / len - sl * len / 2;
          let v = q0 * u + sl * u * u / 2, mo = q0 * u * u / 2 + sl * u ** 3 / 6, nn = 0;
          walls.forEach((w, i) => { const a = Math.min(w[ax + 1], w[ax + 2]), b = Math.max(w[ax + 1], w[ax + 2]), t = b - a > 1e-6 ? Math.max(0, Math.min(1, (x - a) / (b - a))) : x >= a ? 1 : 0; if (!t) return;
            const m1 = a + (b - a) * t / 2, r = s[i] * t, along = X_ ? w.s : w.c, ax2 = X_ ? w.c : w.s;   // voima tuulen suunnassa ja levyn pituussuunnassa
            // poikittaiskoordinaatti kuljetun osan keskellä, levyn keskilinjasta
            const c1 = X_ ? (w.x1 <= w.x2 ? [w.y1, w.y2] : [w.y2, w.y1]) : (w.y1 <= w.y2 ? [w.x1, w.x2] : [w.x2, w.x1]), y = c1[0] + (c1[1] - c1[0]) * t / 2 - (X_ ? cy : cx);
            v -= r * along; mo -= r * along * (x - m1) + r * ax2 * y; nn += r * ax2; });
          V.push(v); M.push(mo); N.push(nn);
        }
        let T = 0, Mm = 0, zz = 0; for (let i = 0; i <= NS;) {             // momentin nollakohtien välit
          let j = i; while (j < NS && M[j + 1] * M[i] > 0) j++;
          const l0 = Math.max(len / NS, (j - i + 2) * len / NS), za = Math.min(.8 * dep, .6 * l0);
          for (let k = i; k <= j; k++) { if (Math.abs(M[k]) > 1e-9) T = Math.max(T, Math.abs(M[k]) / za + Math.abs(N[k]) / 2); if (Math.abs(M[k]) > Mm) { Mm = Math.abs(M[k]); zz = za; } }
          i = j + 1;
        }
        return { V, M, N, T, Mm, z: zz, Vm: Math.max(...V.map(Math.abs)) / dep, end: [V[NS], M[NS], N[NS]], con: walls.map((w, i) => Math.abs(s[i]) / w.L) };
      });
      return { k: ['T', 'Mm', 'Vm'].reduce((a, q) => ({ ...a, [q]: Math.max(...res.map(r => r[q])) }), {}), con: walls.map((_, i) => Math.max(...res.map(r => r.con[i]))), res };
    };
    const dUs = glob ? lev.map((_, j) => j ? { X: diaDir('X', jaot.X[j]), Y: diaDir('Y', jaot.Y[j]) } : null) : null, dU = dUs ? dUs[1] : { X: diaDir('X', shE.X), Y: diaDir('Y', shE.Y) }, fyd = p.mat.fyk / 1.15 / 1e3, dia = [];
    // Raudoituslinjat: reunat (rengas) ja seinälinjat (kokoojateräs). Laatan leikkausvuo jakautuu tasan linjalle, seinä ottaa sen omalla pituudellaan.
    const x0 = p.geo.x0 / 1e3, y0 = p.geo.y0 / 1e3, lines = [];
    walls.forEach((w, i) => { const o = Math.abs(w.c) > .98 ? 'X' : Math.abs(w.s) > .98 ? 'Y' : null; if (!o) return;
      const at = o === 'X' ? w.y : w.x, len = o === 'X' ? bm : dm, st = o === 'X' ? x0 : y0, a = Math.min(w[o === 'X' ? 'x1' : 'y1'], w[o === 'X' ? 'x2' : 'y2']) - st;
      const g = lines.find(g => g.o === o && Math.abs(g.at - at) < .3); const it = { i, a, b: a + w.L, f: o === 'X' ? w.c : w.s };
      if (g) g.w.push(it); else lines.push({ o, at, len, w: [it] }); });
    for (const g of lines) { const lo = g.o === 'X' ? y0 : x0, hi = lo + (g.o === 'X' ? dm : bm); g.edge = g.at - lo < .6 ? 0 : hi - g.at < .6 ? 1 : null; const uu = E2 => { const o = {};
      for (const d of ['X', 'Y']) { let m = 0; for (const sh of E2[d]) { const R = g.w.map(q => sh[q.i] * Math.sign(q.f)), S = R.reduce((a, b) => a + b, 0);
        for (let k = 0; k <= 200; k++) { const u = g.len * k / 200; let v = S * u / g.len; g.w.forEach((q, j) => { v -= R[j] * Math.max(0, Math.min(1, (u - q.a) / (q.b - q.a))); }); m = Math.max(m, Math.abs(v)); } } o[d] = m; } return o; }; g.us = glob ? lev.map((_, j) => j ? uu({ X: jaot.X[j], Y: jaot.Y[j] }) : null) : null; g.u = g.us ? g.us[1] : uu(shE); }
    lines.sort((a, b) => (a.o < b.o ? -1 : a.o > b.o ? 1 : a.at - b.at));
    const Amin = 70 / (p.mat.fyk / 1e3);
    for (let i = 1; i <= n; i++) {
      const row = { n: p.floors[i - 1].n, z: z[i], T: 0 };
      for (const d of ['X', 'Y']) { let H = 0, cn = '';
        const tf = Math.min(1, Math.max(2 / 3, 2 / Math.sqrt(h[i - 1]))) * Math.sqrt(.5 * (1 + 1 / m[d])) / 200;   // EC2 5.2(6): l = kerroskorkeus
        for (const c of comb.filter(c => c.t === 'MRT')) { const f = l => c.G * l.G + c.Q * l.Q + c.S * l.S, Na = lev.slice(i + 1).reduce((a, l) => a + f(l), 0), Nb = Na + f(lev[i]);
          const v = amp(c, d) * (tf * (i === n ? Nb : (Na + Nb) / 2) + c.W * Wl[d][i]) + gE(c) * Es[d][i]; if (v > H) { H = v; cn = c.n; } }
        const u = (dUs ? dUs[i] : dU)[d], ci = u.con.indexOf(Math.max(...u.con)); row[d] = { H, c: cn, M: H * u.k.Mm, v: H * u.k.Vm, T: H * u.k.T, con: H * u.con[ci], w: walls[ci].name };
        if (row[d].T > row.T) row.T = row[d].T; }
      row.min = row.T * 1.15 <= 70; row.As = Math.max(row.T / fyd, 70 / (p.mat.fyk / 1e3)); const D = dUs ? dUs[i] : dU; row.con = walls.map((w, j) => Math.max(row.X.H * D.X.con[j], row.Y.H * D.Y.con[j]));
      const col = g => { const u = g.us ? g.us[i] : g.u; return Math.max(row.X.H * u.X, row.Y.H * u.Y); };        // kN
      row.edge = { X: [0, 1], Y: [0, 1] }; for (const o of ['X', 'Y']) row.edge[o] = [0, 1].map(e => { const g = lines.find(g => g.o === o && g.edge === e), Tc = row[o === 'X' ? 'Y' : 'X'].T, K = g ? col(g) : 0, F = Math.max(Tc, K); return { Tc, K, F, As: Math.max(F / fyd, Amin) }; });
      row.line = lines.map(g => ({ F: col(g), As: Math.max(col(g) / fyd, Amin) }));
      row.As = Math.max(row.As, ...['X', 'Y'].flatMap(o => row.edge[o].map(e => e.As)));
      dia.push(row);   // vähintään 70 kN ominaislujuudella
    }
    if (p.mat.rei && walls.some(w => w.palo && !w.palo.ok1)) warn.push(`Seinän paksuus ei riitä taulukkomitoituksella luokkaan REI ${p.mat.rei}: ${walls.filter(w => !w.palo.ok1).map(w => w.name).join(', ')}.`);
    // --- lähtötietojen tarkistus ---
    const bx0 = p.geo.x0, by0 = p.geo.y0, bx1 = bx0 + p.geo.bx, by1 = by0 + p.geo.by, tol = 50;
    const out = p.walls.filter(w => Math.min(w.x1, w.x2) < bx0 - tol || Math.max(w.x1, w.x2) > bx1 + tol || Math.min(w.y1, w.y2) < by0 - tol || Math.max(w.y1, w.y2) > by1 + tol).map(w => w.name);
    if (out.length) warn.push(`Rakennuksen ääriviivan ulkopuolella on seiniä: ${out.join(', ')}. Tarkista leveys, syvyys ja origo, koska ne määräävät tuulikuorman ja epäkeskisyyden.`);
    const ats = lev.map((_, j) => j ? S(w => has(w, j) ? w.tr[j] * w.L : 0) : 0), at = Math.max(...ats);
    if (at > 1.05 * A) warn.push(`Seinien kuormitusalat ovat yhteensä ${at.toFixed(0)} m², mutta kerrosala on ${A.toFixed(0)} m². Tasokuormia lasketaan seinille liikaa. Se on puristuksen kannalta varmalla puolella, mutta voi peittää vedon ja kaatumisen. Tarkista kuormitusleveydet.`);
    for (const w of walls) if (w.w.joint >= w.L * 1e3) warn.push(`Seinä ${w.name.replace(/^Seinä /, '')}: pystysauma on seinän ulkopuolella, joten sitä ei lasketa.`);
    for (const t of siirrot) warn.push(`Seinä ${t.w.name} alkaa kerroksesta ${p.floors[t.j - 1].n}, eikä sen alla ole samansuuntaista seinää. Kuorma ${(t.G + t.Q + t.S).toFixed(0)} kN (ominaisarvo) ja seinän momentti pitää siirtää alapuolisille rakenteille. Siirtorakennetta ei lasketa, eikä kuorma ole mukana perustuskuormissa.`);
    for (const w of walls) if (w.op.length && (w.w.k !== 1)) warn.push(`Seinä ${w.name}: aukot on annettu mitoilla, mutta jäykkyyskerroin k* on ${String(w.w.k).replace('.', ',')}. Aukkojen vaikutus lasketaan silloin kahteen kertaan.`);
    if (ng && (bal.X || bal.Y)) warn.push(`Maanpaine on toispuoleinen ${[bal.X && 'X', bal.Y && 'Y'].filter(Boolean).join('- ja ')}-suunnassa. Se on lisätty jäykistäville seinille vaakavoimana.`);
    const nMRT = comb.filter(c => c.t === 'MRT').length; if (!nMRT) warn.push('Kuormitusyhdistelmissä ei ole yhtään murtorajatilan yhdistelmää.');
    const comboSum = comb.map(c => ({ n: c.n, t: c.t, Fx: Fh(c, 'X').reduce((a, b) => a + b, 0), Fy: Fh(c, 'Y').reduce((a, b) => a + b, 0), N: NEd(c), ax: amp(c, 'X'), ay: amp(c, 'Y') }));
    return { err, warn, bet, walls, X: RX, Y: RY, mat, span, auto, siirrot, soil: { ...so, ng, zg, ep, Ep, bal, Es }, cov, ats, gE, h, z, cx, cy, J, kxx, kyy, lev, z, H, sum, Wk, th, ah, m, sec, FV, disp, comb, comboSum, secN, sh, at, n, Ic, wz, Wl, sn, hb: sumQt, asym, dia, dU, lines };
  }
  return { calc, betoni, qp, tuuli, lumi, voimakerroin };
})();

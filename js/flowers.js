/* flowers.js
 * The three flowers (and a little sprig for decoration), each built from code.
 * World units: the stem's base sits at (0, 0); up is negative y.
 */
(function (G) {
  'use strict';

  const PI = Math.PI, TAU = PI * 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = a - b; while (d > PI) d -= TAU; while (d < -PI) d += TAU; return d; };
  const normal = G.normal;

  function bez(p0, p1, p2, p3) {
    return t => {
      const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
      return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
    };
  }

  function offset(fn, d) {
    return t => { const p = fn(t), n = normal(fn, t); return [p[0] + n[0] * d, p[1] + n[1] * d]; };
  }

  /* a curve grown step by step from a heading that bends as it goes */
  function curl(x0, y0, h0, len, k, n) {
    n = n || 90;
    const pts = [[x0, y0]];
    let x = x0, y = y0, h = h0;
    const ds = len / n;
    for (let i = 0; i < n; i++) {
      h += k(i / n, h) * ds;
      x += Math.cos(h) * ds; y += Math.sin(h) * ds;
      pts.push([x, y]);
    }
    const fn = t => {
      const f = Math.max(0, Math.min(1, t)) * n, i = Math.min(n - 1, f | 0), r = f - i, a = pts[i], b = pts[i + 1];
      return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
    };
    fn.end = h; fn.last = pts[n];
    return fn;
  }

  /* the source each part is written in */
  const CODE = {
    stem: 'const garden = new Garden({ for: "Kaniakk" }); garden.plant(seed); while (time.passes) { seed.grow(); } export default garden;',
    rose: 'const petal = (light) => { if (light) return soft; } let bloom = new Rose({ color: "white" }); class Promise { constructor() { this.kept = true; } } import { gentle } from "./heart.js"; export const quiet = true; function hold(hand) { return hand; } <> {} ; => if() let return',
    leaf: 'leaf.unfold(); let green = 0x82977b; return light; => {} ; if(sun) grow(); const vein = []; <> let',
    lily: 'const dream = () => { return pink; } let morning = slow; class Lily extends Petal { } import { lavender } from "./sky"; export default softly; if (you) smile(); <> => {} ; function()',
    spider: '=> -> {} () ; if let fn && || :: ++ <> != ! [] ** ~ => () {} ; let',
    spiderPetal: 'return fire; let red = 0xc6283d; if(dusk) { burn(); } const ember = () => {} ; <> export',
    dust: 'const let => {} () ; return if() class import export function() <>'
  };

  /* ---------- shared parts ---------- */

  function ground(B, half, sz, cols) {
    const P = B.piece({ key: -200, T0: 0 });
    const next = G.words('. , ; _ . : , ` . ~ . ,', B.rand);
    for (let row = 0; row < 2; row++) {
      const y = 0.6 + row * 1.5;
      const gl = G.textOnPath(t => [lerp(-half, half, t), y + Math.sin(t * 11 + row * 2) * 0.3], {
        size: sz, gap: sz * 0.8, next, readable: false,
        paint: t => { const d = Math.abs(t - 0.5) * 2; return [cols[row], (1 - d * d) * (row ? 0.32 : 0.6)]; }
      });
      B.add(P, gl, { T0: 0, span: 0.7, tf: g => Math.abs(g.t - 0.5) * 2, D: 0.6, from: 'rise', dy: 0.8 });
    }
  }

  function stem(B, fn, o) {
    const P = B.piece({ key: o.key != null ? o.key : -100, T0: o.T0 });
    const next = G.words(o.code);
    o.offs.forEach((d, i) => {
      const gl = G.textOnPath(d ? offset(fn, d) : fn, { size: o.size, gap: o.size * 0.22, next, readable: false, paint: () => [o.colors[i % o.colors.length], 0.92] });
      B.add(P, gl, { T0: o.T0, span: o.span, D: 0.8, Dj: 0.3, from: 'rise', dy: 3 });
    });
    return P;
  }

  function bladePiece(B, spine, width, o) {
    const r = G.blade(spine, width, { size: o.size, wmax: o.wmax, next: o.next, paint: o.paint, lines: o.lines, gap: o.gap, inset: o.inset });
    const O = o.O || spine(0);
    const P = B.piece({ key: o.key, T0: o.T0, PD: o.PD || 1.4, poly: o.fill ? r.poly : null, fill: o.fill, fa: o.fa != null ? o.fa : 0.96, ox: O[0], oy: O[1], flutter: o.flutter || 0 });
    B.add(P, r.glyphs, Object.assign({ T0: o.T0, span: 1.0, jit: 0.35, D: 1.1, Dj: 0.4, from: 'unfurl', O, k: 0.2 }, o.motion));
    return P;
  }

  const leafPaint = cols => (t, u, edge, mid) =>
    mid ? [cols[0], 0.9] : edge ? [cols[1], 0.95] : [cols[2], 0.7 + 0.22 * (1 - Math.abs(u))];

  const leafW = (W, serr, p) => t =>
    W * Math.pow(Math.sin(PI * Math.pow(t, p || 0.8)), 0.85) * (1 + (serr || 0) * Math.abs(Math.sin(t * 24)));

  function leaf(B, base, ang, L, W, o) {
    const dx = Math.cos(ang), dy = Math.sin(ang), px = -dy, py = dx, bend = o.bend != null ? o.bend : 1;
    const spine = t => { const b = bend * Math.sin(PI * t); return [base[0] + dx * L * t + px * b, base[1] + dy * L * t + py * b]; };
    return bladePiece(B, spine, leafW(W, o.serr, o.p), Object.assign({ wmax: W }, o));
  }

  /* ---------- WHITE ROSE ---------- */

  function rosePetal(B, rg, ri, phc, o) {
    const sz = o.size;
    const pt = (v, f) => {
      const sv = Math.pow(Math.sin(PI * Math.max(0, Math.min(1, v))), 0.6);
      const rTop = rg.rb + (rg.rt - rg.rb) * (0.55 + 0.45 * sv);
      const zTop = rg.z0 + (rg.zt - rg.z0) * (0.45 + 0.55 * sv);
      let r = lerp(rg.rb, rTop, f), z = lerp(rg.z0, zTop, f);
      if (f > 0.7) { const c = Math.pow((f - 0.7) / 0.3, 2) * rg.curl * (0.35 + 0.65 * sv); r += c * 0.9; z -= c; }
      return o.proj(r, phc + (v - 0.5) * rg.span, z);
    };
    const a = pt(0.5, 0), b = pt(0.5, 1);
    const rows = Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (sz * 0.9)) + 1);
    const glyphs = [];
    for (let k = 0; k < rows; k++) {
      const f = 0.05 + 0.95 * k / (rows - 1), edge = k === rows - 1;
      G.textOnPath(v => pt(0.04 + v * 0.92, f), { size: sz, gap: sz * 0.2, next: o.next, out: glyphs, samples: 60, paint: () => o.paint(f, edge, ri, phc), tmap: () => f });
    }
    const poly = [];
    for (let i = 0; i <= 20; i++) poly.push(pt(i / 20, 0));
    for (let i = 20; i >= 0; i--) poly.push(pt(i / 20, 1.07));
    const P = B.piece({ key: o.key, T0: o.T0, PD: 1.5, poly, fill: rg.fill, fa: 0.97, ox: o.O[0], oy: o.O[1], flutter: 0.35 });
    B.add(P, glyphs, { T0: o.T0, span: 0.9, jit: 0.4, D: 1.2, Dj: 0.5, from: 'bloom', O: o.O });
  }

  function rose(q) {
    const B = new G.Builder(7), R = B.rand;
    const sz = rose.dims.base * q;
    ground(B, 30, sz * 0.9, ['#5d6660', '#4a524d']);

    const st = bez([0, 0], [3, -18], [-4, -36], [0, -56]);
    stem(B, st, { code: CODE.stem, size: sz * 0.95, offs: [-1.1, -0.37, 0.37, 1.1], colors: ['#9db394', '#7a8f72'], T0: 0.25, span: 1.9 });

    // thorns: < and > along the stem
    const thorns = [];
    [[0.17, 1], [0.31, -1], [0.47, 1], [0.64, -1]].forEach(([t, side]) => {
      const p = st(t), n = normal(st, t), tang = Math.atan2(-n[0], n[1]);
      thorns.push({ tok: side > 0 ? '>' : '<', color: '#b3a48e', al: 0.9, x: p[0] + n[0] * 1.7 * side, y: p[1] + n[1] * 1.7 * side, a: tang + PI / 2 + (side > 0 ? -0.35 : 0.35), s: sz * 0.95, t });
    });
    B.add(B.piece({ key: -99, T0: 0.5 }), thorns, { T0: 0.5, span: 1.9, D: 0.6, from: 'rise', dy: 1 });

    // compound rose leaves: a petiole with three serrated leaflets
    const lp = leafPaint(['#d3dfc6', '#a9bc9e', '#7f9577']);
    const ln = G.words(CODE.leaf, R);
    const compound = (t, ang, T0, key) => {
      const a0 = st(t), pl = 8.5, dx = Math.cos(ang), dy = Math.sin(ang);
      const pet = u => [a0[0] + dx * pl * u, a0[1] + dy * pl * u - Math.sin(PI * u) * 1.2];
      B.add(B.piece({ key, T0 }), G.textOnPath(pet, { size: sz * 0.8, gap: sz * 0.4, next: ln, paint: () => ['#93a98b', 0.9] }), { T0, span: 0.5, D: 0.6, from: 'rise', dy: 1 });
      const o = { size: sz * 0.85, next: ln, paint: lp, fill: '#151a17', serr: 0.07, flutter: 0.5 };
      const mid = pet(0.5), tip = pet(1);
      leaf(B, mid, ang - 0.95, 7.5, 2.7, Object.assign({ key: key + 0.1, T0: T0 + 0.35, bend: 0.8 }, o));
      leaf(B, mid, ang + 0.95, 7.5, 2.7, Object.assign({ key: key + 0.2, T0: T0 + 0.45, bend: -0.8 }, o));
      leaf(B, tip, ang, 10.5, 3.6, Object.assign({ key: key + 0.3, T0: T0 + 0.55, bend: 1 }, o));
    };
    compound(0.4, -0.45, 1.3, -80);
    compound(0.58, PI + 0.5, 1.7, -79);

    // sepals under the bloom
    const sn = G.words('; , ` ~ ^ ; ,', R);
    [0.5, 1.15, 1.95, 2.6].forEach((ang, i) => {
      const b0 = [Math.cos(ang) * 2, -52 + Math.sin(ang) * 1.5];
      leaf(B, b0, ang, 9, 1.3, { key: -60 + i * 0.1, T0: 2.1, size: sz * 0.8, next: sn, paint: lp, fill: '#151a17', lines: 2, bend: (ang > PI / 2 ? -1 : 1) * 1.2 });
    });

    // the bloom, seen slightly from above
    const C = [0, -62], KY = 0.42, KZ = 0.9;
    const proj = (r, ph, z) => [C[0] + r * Math.cos(ph), C[1] + r * Math.sin(ph) * KY - z * KZ];
    const RP = ['#747a86', '#9ba1ab', '#c3c7ce', '#e3e1dc', '#f5f1e8'];
    const paint = (f, edge, ri, phc) => {
      if (edge) return [ri >= 2 ? '#FFF9F0' : '#FDFDFD', 1];
      let s = 0.1 + f * 0.8 + ri * 0.07 - (Math.sin(phc) < 0 ? 0.1 : 0);
      s = Math.max(0, Math.min(0.999, s));
      return [RP[(s * 5) | 0], 0.42 + 0.55 * s];
    };
    const rings = [
      { n: 5, span: 1.95, off: 0.3, rb: 6, rt: 24, z0: -8, zt: 13, curl: 3, fill: '#1b1e24' },
      { n: 5, span: 1.8, off: 0.3 + TAU / 10, rb: 4.5, rt: 18, z0: -2, zt: 21, curl: 2.4, fill: '#1e2128' },
      { n: 4, span: 2.05, off: 0.9, rb: 3, rt: 12, z0: 6, zt: 27, curl: 1.4, fill: '#21252c' },
      { n: 3, span: 2.5, off: 0.2, rb: 1.8, rt: 7, z0: 14, zt: 31, curl: 0.6, fill: '#24282f' }
    ];
    const next = G.words(CODE.rose, R);
    const O = [C[0], C[1] - 14];
    rings.forEach((rg, ri) => {
      for (let i = 0; i < rg.n; i++) {
        const phc = rg.off + i * TAU / rg.n + (R() - 0.5) * 0.25;
        const key = Math.sin(phc) * (rg.rb + rg.rt) * 0.75 + ri * 3;
        rosePetal(B, rg, ri, phc, { size: sz, next, paint, proj, key, T0: 2.3 + (3 - ri) * 0.35, O });
      }
    });

    // the heart: a spiral of code, starting with her name
    const spiral = t => { const th = 1.1 + t * TAU * 2.4, r = 0.6 + th * sz * 1.12 / TAU; return proj(r, th + 0.4, 32 - r * 0.6); };
    const disk = [];
    for (let i = 0; i <= 28; i++) disk.push(proj(6.2, i / 28 * TAU, 28.5));
    const SP = B.piece({ key: 13, T0: 2.0, PD: 1.2, poly: disk, fill: '#262a32', fa: 0.98, ox: O[0], oy: O[1], flutter: 0.2 });
    B.add(SP, G.textOnPath(spiral, { size: sz * 0.95, gap: sz * 0.45, next: G.words('"kaniakk" ' + CODE.rose), samples: 160, paint: t => ['#FFF9F0', 0.6 + 0.4 * (1 - t)] }),
      { T0: 2.0, span: 1.0, jit: 0.3, D: 1.2, Dj: 0.4, from: 'bloom', O, far: 0.1 });

    return B.finish(Object.assign({ cx: 0, cy: -72,
      motes: { n: 46, colors: ['#fdfdfd', '#e7e9ee', '#fff1d6'], mode: 'float' },
      dust: { words: CODE.dust, color: '#c9ccd3' } }, rose.dims));
  }
  rose.dims = { w: 68, h: 96, base: 1.3 };

  /* ---------- PURPLE-PINK LILY ---------- */

  function lily(q) {
    const B = new G.Builder(19), R = B.rand;
    const sz = lily.dims.base * q;
    ground(B, 30, sz * 0.9, ['#5f5a68', '#4b4654']);

    const st = bez([0, 0], [-4, -20], [5, -42], [0, -64]);
    stem(B, st, { code: CODE.stem, size: sz * 0.95, offs: [-1.1, -0.37, 0.37, 1.1], colors: ['#a3b89a', '#7d9275'], T0: 0.25, span: 1.9 });

    const lp = leafPaint(['#d5e0c9', '#a8bb9c', '#7f9577']);
    const ln = G.words(CODE.leaf, R);
    [[0.2, 1, 21, 2.8], [0.33, -1, 20, 2.7], [0.48, 1, 17, 2.4], [0.62, -1, 14, 2.1]].forEach(([t, side, L, W], i) => {
      const ang = -PI / 2 + side * (1.05 - t * 0.7);
      leaf(B, st(t), ang, L, W, { key: -80 + i, T0: 1.1 + i * 0.3, size: sz * 0.9, next: ln, paint: lp, fill: '#18161c', bend: -side * 1.8, p: 0.7, flutter: 0.4 });
    });

    const C = [0, -68];
    const paint = (t, u, edge, mid) => {
      if (mid) return [t < 0.2 ? '#cdbde0' : '#8a63b8', 0.95];
      const a = Math.abs(u);
      if (t < 0.16) return ['#f1ebf3', 0.85];
      if (edge) return [t < 0.5 ? '#ddd0f0' : '#f6d2df', 0.95];
      if (a < 0.3 && t < 0.6) return ['#a283cb', 0.9];
      return [t < 0.42 ? '#B9A0D9' : t < 0.68 ? '#d6a5cd' : '#E8A6BD', 0.72 + 0.25 * (1 - a)];
    };
    const pn = G.words(CODE.lily, R);
    // six tepals: three narrower outer, three wider, ruffled inner
    const tep = [
      [-95, 37, 6.8, 0, 1.8], [25, 35, 6.8, 0, -1.8], [145, 35, 6.8, 0, 1.8],
      [-35, 36, 9, 1, -2.2], [85, 31, 9, 1, 2.2], [-155, 36, 9, 1, 2.2]
    ];
    tep.forEach(([deg, L0, W, inner, bend], i) => {
      const a = deg * PI / 180, dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
      const L = L0 * (1 - 0.2 * Math.max(0, dy));
      const spine = t => {
        const back = Math.max(0, t - 0.78) / 0.22;
        const along = 1.2 + L * t - back * back * L * 0.06, side = bend * t * t;
        return [C[0] + dx * along + px * side, C[1] + dy * along + py * side];
      };
      const width = t => W * Math.pow(t, 0.55) * Math.pow(1 - t, 0.85) / 0.391 * (inner ? 1 + 0.06 * Math.sin(t * 34) * t : 1);
      const T0 = inner ? 2.75 : 2.45;
      const P = bladePiece(B, spine, width, { key: inner ? 20 + i : 10 + i, T0, size: sz, wmax: W, next: pn, paint, fill: inner ? '#2a2033' : '#251c2e', O: C, flutter: 0.5, PD: 1.6, motion: { from: 'bloom', span: 1.3, D: 1.3, Dj: 0.6 } });
      // freckles near the throat
      const sp = [];
      for (let j = 0; j < 9; j++) {
        const t = 0.14 + R() * 0.36, u = (R() - 0.5) * 1.3, p = spine(t), n = normal(spine, t), w = width(t) * u;
        sp.push({ tok: R() < 0.7 ? '•' : ':', color: '#5d3b84', al: 0.95, x: p[0] + n[0] * w, y: p[1] + n[1] * w, a: R() * TAU, s: sz * 0.85, t });
      }
      B.add(P, sp, { T0: T0 + 0.7, span: 1.2, D: 0.8, from: 'rise', dy: 0 });
    });

    // stamens with anthers, and the pistil
    const sg = [];
    const sw = G.words('-> => :: .. ++ ~ ; =>', R);
    [-125, -62, -12, 38, 140, 196].forEach(deg => {
      const a = (deg + (R() - 0.5) * 14) * PI / 180;
      const fn = curl(C[0] + Math.cos(a) * 1.5, C[1] + Math.sin(a) * 1.5, a, 19 + R() * 4, (t, h) => 0.03 * angDiff(-PI / 2, h));
      G.textOnPath(fn, { size: sz * 0.66, gap: sz * 0.45, next: sw, out: sg, paint: () => ['#dfe7d1', 0.82] });
      const e = fn.last;
      sg.push({ tok: '{}', color: '#c9683f', al: 1, x: e[0], y: e[1], a: fn.end + PI / 2, s: sz * 1.1, t: 1.05 });
    });
    B.add(B.piece({ key: 40, T0: 4.0 }), sg, { T0: 4.0, span: 1.0, D: 0.9, Dj: 0.3, from: 'unfurl', O: C, k: 0.1 });
    const pf = curl(C[0], C[1], -PI / 2 + 0.75, 24, (t, h) => 0.02 * angDiff(-PI / 2, h));
    const pg = G.textOnPath(pf, { size: sz * 0.72, gap: sz * 0.4, next: G.words('bloom( for: kaniakk ) ; bloom( for: kaniakk )'), paint: () => ['#c9d8b0', 0.9] });
    const pe = pf.last;
    pg.push({ tok: '<o>', color: '#dbe8c2', al: 1, x: pe[0], y: pe[1], a: pf.end + PI / 2, s: sz * 0.95, t: 1.05 });
    B.add(B.piece({ key: 41, T0: 4.3 }), pg, { T0: 4.3, span: 0.9, D: 0.9, from: 'unfurl', O: C, k: 0.1 });

    return B.finish(Object.assign({ cx: 0, cy: -70,
      motes: { n: 40, colors: ['#d8c6f0', '#f0c6d8', '#fff0f6'], mode: 'float' },
      dust: { words: CODE.dust, color: '#b9a0d9' } }, lily.dims));
  }
  lily.dims = { w: 84, h: 110, base: 1.22 };

  /* ---------- RED SPIDER LILY ---------- */

  function spider(q) {
    const B = new G.Builder(31), R = B.rand;
    const sz = spider.dims.base * q;
    ground(B, 30, sz * 0.95, ['#5c3e42', '#472e33']);

    // leafless, as it is when it flowers
    const st = bez([0, 0], [3, -22], [-3.5, -44], [0, -63]);
    stem(B, st, { code: CODE.stem, size: sz * 1.05, offs: [-1.1, -0.37, 0.37, 1.1], colors: ['#6f956a', '#577c54'], T0: 0.25, span: 2.1 });

    const C = [0, -66];
    const florets = [];
    for (let k = 0; k < 6; k++) {
      const th = k * TAU / 6 + 0.42 + (R() - 0.5) * 0.2;
      florets.push({ th, ax: Math.cos(th), ay: Math.sin(th) * 0.42 - 0.3, depth: Math.sin(th) });
    }
    florets.sort((a, b) => a.depth - b.depth);
    const pn = G.words(CODE.spiderPetal, R), sn = G.words(CODE.spider, R);

    florets.forEach((F, fi) => {
      const plen = Math.hypot(F.ax, F.ay), ang = Math.atan2(F.ay, F.ax);
      const O = [C[0] + F.ax * 6.5, C[1] + F.ay * 6.5];
      const T0 = 2.4 + fi * 0.18, key = 10 + fi * 2;
      const dim = F.depth < 0 ? 0.55 + 0.45 * (1 + F.depth) : 1;
      B.add(B.piece({ key: key - 0.5, T0: T0 - 0.3 }), G.textOnPath(t => [C[0] + F.ax * 6.5 * t, C[1] + F.ay * 6.5 * t], { size: sz * 0.7, gap: sz * 0.3, next: G.words('-- => --'), paint: () => ['#5f8a5c', 0.9 * dim] }), { T0: T0 - 0.3, span: 0.3, D: 0.6, from: 'rise', dy: 1 });
      
      const spread = 0.85 + 1.3 * Math.max(0, 1 - plen);

      // six narrow, crinkled petals that curl back on themselves
      for (let j = 0; j < 6; j++) {
        const h0 = ang + (-1.25 + j * 0.5) * spread + (R() - 0.5) * 0.2;
        const sign = Math.cos(h0) >= 0 ? 1 : -1;
        const L = (17 + R() * 4) * (0.62 + 0.38 * Math.min(1, plen));
        const base = curl(O[0] + Math.cos(h0) * 0.8, O[1] + Math.sin(h0) * 0.8, h0, L, t => sign * (0.03 + 0.5 * t * t));
        const width = t => 1.15 * Math.min(1, t * 5) * (1 - t * 0.65) * (1 + 0.28 * Math.sin(t * 19 + j));
        const paint = (t, u) => [t < 0.28 ? (dim < 1 ? '#7d1626' : '#9B1C30') : t < 0.62 ? (dim < 1 ? '#b0263d' : '#d92f45') : '#ff4d58', (0.8 + 0.2 * (1 - Math.abs(u))) * dim];
        bladePiece(B, base, width, { key: key + j * 0.01, T0: T0 + 0.08 * j, size: sz * 0.92, wmax: 1.15, lines: 2, inset: 0.9, next: pn, paint, fill: '#220b11', fa: 0.8, O, flutter: 0.6, motion: { from: 'bloom', span: 0.9, D: 1.3, Dj: 0.6 } });
      }

      // long filaments sweeping out and up, tipped with pollen
      const sg = [];
      for (let j = 0; j < 6; j++) {
        const hx = F.ax * 1.1 + (j - 2.5) * 0.26, hy = F.ay + 0.32 + (R() - 0.5) * 0.2;
        const h0 = Math.atan2(hy, hx);
        const L = (38 + R() * 11) * (0.7 + 0.3 * Math.min(1, plen));
        const K = 0.03 + R() * 0.02;
        const fn = curl(O[0], O[1], h0, L, (t, h) => K * angDiff(-PI / 2, h));
        G.textOnPath(fn, { size: sz * 0.66, gap: sz * 0.55, next: sn, out: sg, paint: t => [t > 0.55 ? '#ff6b72' : '#E33B4C', (0.7 + 0.3 * t) * dim] });
        const e = fn.last;
        sg.push({ tok: '*', color: '#F2B866', al: dim, x: e[0], y: e[1], a: fn.end, s: sz * 0.9, t: 1.02 });
      }
      B.add(B.piece({ key: key + 1, T0: T0 + 1.2, flutter: 0.4 }), sg, { T0: T0 + 1.2, span: 1.3, D: 1.1, Dj: 0.4, from: 'unfurl', O, k: 0.15 });
    });

    return B.finish(Object.assign({ cx: 0, cy: -78,
      motes: { n: 60, colors: ['#ff4a55', '#ff7a5c', '#c6283d', '#ffb38a'], mode: 'ember' },
      dust: { words: CODE.dust, color: '#c6283d' } }, spider.dims));
  }
  spider.dims = { w: 96, h: 112, base: 1.02 };

  /* ---------- a sprig, for the corners of the page ---------- */

  function sprig(seed) {
    const B = new G.Builder(seed || 5), R = B.rand;
    const sz = 1.15;
    const st = bez([0, 0], [6, -16], [16, -30], [34, -42]);
    stem(B, st, { code: 'let green = grow(light); return leaf; const stem = true;', size: sz * 0.9, offs: [0], colors: ['#82977B'], T0: 0, span: 0 });
    const ln = G.words(CODE.leaf, R);
    const lp = leafPaint(['#6c8065', '#82977B', '#9aac92']);
    for (let i = 0; i < 7; i++) {
      const t = 0.14 + i * 0.12, p = st(t), n = normal(st, t), side = i % 2 ? 1 : -1;
      const tang = Math.atan2(-n[0], n[1]);
      leaf(B, p, tang + side * 0.85, 10 - i * 0.8, 2.9 - i * 0.2, { key: i, T0: 0, size: sz * 0.85, next: ln, paint: lp, bend: side * 0.8 });
    }
    return B.finish({ w: 40, h: 50, base: sz });
  }

  G.flowers = { rose, lily, spider, sprig };
})(window.Garden = window.Garden || {});

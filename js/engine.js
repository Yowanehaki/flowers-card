/* engine.js
 * A tiny renderer that draws flowers out of code tokens.
 * Every token is pre-rendered once to a sprite, then placed along curves
 * (stems, petal rows, filaments) and animated into place on a canvas.
 */
(function (G) {
  'use strict';

  const FPX = 32; // sprite font size in px
  const FAMILY = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const FONT = '500 ' + FPX + 'px ' + FAMILY;
  const mctx = document.createElement('canvas').getContext('2d');
  let widths = new Map();
  const sprites = new Map();
  const glows = new Map();

  /* width of a token, in em */
  function em(tok) {
    let w = widths.get(tok);
    if (w === undefined) {
      mctx.font = FONT;
      w = mctx.measureText(tok).width / FPX;
      widths.set(tok, w);
    }
    return w;
  }

  function sprite(tok, color) {
    const key = color + '|' + tok;
    let c = sprites.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil(em(tok) * FPX) + 6;
      c.height = Math.ceil(FPX * 1.3);
      const x = c.getContext('2d');
      x.font = FONT;
      x.fillStyle = color;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(tok, c.width / 2, c.height / 2 + 1);
      sprites.set(key, c);
    }
    return c;
  }

  /* soft round light, used for motes and embers */
  function glowSprite(color) {
    let c = glows.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, color);
      g.addColorStop(0.25, color + 'aa');
      g.addColorStop(1, color + '00');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      glows.set(color, c);
    }
    return c;
  }

  G.FPX = FPX;
  G.em = em;
  G.sprite = sprite;
  G.glowSprite = glowSprite;

  G.fontsReady = function () {
    let p = Promise.resolve();
    try { if (document.fonts && document.fonts.load) p = document.fonts.load(FONT, 'const => {}'); } catch (e) { /* ignore */ }
    return Promise.race([p, new Promise(r => setTimeout(r, 2500))])
      .catch(() => {})
      .then(() => { widths = new Map(); sprites.clear(); });
  };

  G.rng = function (seed) {
    let s = (seed >>> 0) % 2147483647 || 1;
    return () => (s = s * 16807 % 2147483647) / 2147483647;
  };

  /* endless stream of tokens from a source string */
  G.words = function (src, rand) {
    const w = src.trim().split(/\s+/);
    let i = rand ? Math.floor(rand() * w.length) : 0;
    return () => w[i++ % w.length];
  };

  /* ---------- curves ---------- */

  function sample(fn, n) {
    const pts = [], L = [0];
    let tot = 0, prev = null;
    for (let i = 0; i <= n; i++) {
      const p = fn(i / n);
      if (prev) { tot += Math.hypot(p[0] - prev[0], p[1] - prev[1]); L.push(tot); }
      pts.push(p);
      prev = p;
    }
    return { pts, L, tot, n };
  }

  function at(S, s) {
    let lo = 0, hi = S.n;
    if (s >= S.tot) lo = S.n - 1;
    else if (s > 0) {
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S.L[m] <= s) lo = m; else hi = m; }
    }
    const a = S.pts[lo], b = S.pts[lo + 1];
    const seg = (S.L[lo + 1] - S.L[lo]) || 1;
    const f = Math.max(0, Math.min(1, (s - S.L[lo]) / seg));
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, a: Math.atan2(b[1] - a[1], b[0] - a[0]), t: (lo + f) / S.n };
  }

  /* Lay tokens end to end along a curve. Returns glyphs in world units. */
  G.textOnPath = function (fn, o) {
    const out = o.out || [];
    const S = sample(fn, o.samples || 90);
    if (S.tot < o.size * 0.8) return out;
    const p0 = S.pts[0], p1 = S.pts[S.n];
    const flip = o.readable !== false && (p1[0] - p0[0]) < -0.15 * S.tot;
    const gap = o.gap != null ? o.gap : o.size * 0.5;
    let s = gap * 0.5, guard = 0;
    while (s < S.tot && guard++ < 500) {
      const tok = o.next();
      const w = em(tok) * o.size;
      if (s + w > S.tot + w * 0.35) break;
      const mid = flip ? S.tot - (s + w / 2) : s + w / 2;
      const q = at(S, Math.max(0, Math.min(mid, S.tot)));
      const pc = o.paint(q.t, tok);
      out.push({ tok, color: pc[0], al: pc[1], x: q.x, y: q.y, a: q.a + (flip ? Math.PI : 0), s: o.size, t: o.tmap ? o.tmap(q.t) : q.t });
      s += w + gap;
    }
    return out;
  };

  G.normal = function (fn, t) {
    const e = 0.002;
    const a = fn(Math.max(0, t - e)), b = fn(Math.min(1, t + e));
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };

  /* A blade (petal or leaf): lines of code running base to tip,
     spread across its width, plus an outline used to hide what is behind. */
  G.blade = function (spine, width, o) {
    const sz = o.size;
    const n = o.lines || Math.max(2, Math.round((2 * o.wmax) / (sz * 0.98)) + 1);
    const inset = o.inset != null ? o.inset : 0.9;
    const need = sz * 0.68 * (n - 1) / 2;
    let ta = 0.5, tb = 0.5;
    {
      let first = -1, last = -1;
      for (let i = 0; i <= 60; i++) { const t = i / 60; if (width(t) >= need) { if (first < 0) first = t; last = t; } }
      if (first >= 0) { ta = first; tb = last; }
    }
    const glyphs = [];
    for (let k = 0; k < n; k++) {
      const u = n === 1 ? 0 : -1 + 2 * k / (n - 1);
      const edge = k === 0 || k === n - 1, mid = Math.abs(u) < 1e-6;
      const a = edge || mid ? 0.02 : ta, b = edge || mid ? 1 : tb;
      if (b - a < 0.05) continue;
      const line = t => { const p = spine(t), nn = G.normal(spine, t), w = width(t) * inset * u; return [p[0] + nn[0] * w, p[1] + nn[1] * w]; };
      G.textOnPath(tt => line(a + tt * (b - a)), {
        size: sz, gap: o.gap != null ? o.gap : sz * 0.2, next: o.next, out: glyphs, samples: 60,
        paint: tt => o.paint(a + tt * (b - a), u, edge, mid),
        tmap: tt => a + tt * (b - a)
      });
    }
    const m = o.margin != null ? o.margin : sz * 0.55;
    const poly = [], back = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, p = spine(t), nn = G.normal(spine, t), w = width(t) + m;
      poly.push([p[0] + nn[0] * w, p[1] + nn[1] * w]);
      back.push([p[0] - nn[0] * w, p[1] - nn[1] * w]);
    }
    return { glyphs, poly: poly.concat(back.reverse()) };
  };

  /* ---------- building a flower ---------- */

  G.Builder = class {
    constructor(seed) { this.rand = G.rng(seed); this.pieces = []; }

    piece(o) {
      const P = Object.assign({ key: 0, T0: 0, PD: 1.3, poly: null, fill: null, fa: 0.96, ox: 0, oy: 0, flutter: 0, g: [] }, o);
      this.pieces.push(P);
      return P;
    }

    /* m: timing and where each token travels from
       from = 'rise'   : fades in just below its place
              'unfurl' : opens out from point O
              'bloom'  : gathers from the bud at O, some drift in from far away */
    add(P, glyphs, m) {
      const r = this.rand;
      for (const g of glyphs) {
        if (g.al < 0.03) continue;
        const f = m.tf ? m.tf(g) : g.t;
        g.T = m.T0 + f * (m.span || 0) + r() * (m.jit || 0);
        g.D = (m.D || 1) + r() * (m.Dj || 0);
        g.ph = r() * 6.283;
        if (m.from === 'rise') {
          g.sx = g.x; g.sy = g.y + (m.dy != null ? m.dy : 2.5); g.sa = g.a;
        } else if (m.from === 'unfurl') {
          const k = m.k != null ? m.k : 0.25;
          g.sx = m.O[0] + (g.x - m.O[0]) * k; g.sy = m.O[1] + (g.y - m.O[1]) * k; g.sa = g.a + (r() - 0.5) * 0.9;
        } else {
          if (r() < (m.far != null ? m.far : 0.22)) {
            const an = r() * 6.283, R = 18 + r() * 34;
            g.sx = g.x + Math.cos(an) * R; g.sy = g.y + Math.sin(an) * R * 0.8 + 12; g.D += 0.5;
          } else {
            const k = 0.08 + r() * 0.14;
            g.sx = m.O[0] + (g.x - m.O[0]) * k + (r() - 0.5) * 4;
            g.sy = m.O[1] + (g.y - m.O[1]) * k + (r() - 0.5) * 4;
          }
          g.sa = g.a + (r() - 0.5) * 2.6;
        }
        P.g.push(g);
      }
    }

    finish(meta) {
      this.pieces.forEach((p, i) => { p._i = i; });
      const ps = this.pieces.sort((a, b) => (a.key - b.key) || (a._i - b._i));
      let end = 0, count = 0;
      for (const P of ps) {
        for (const g of P.g) {
          g.spr = sprite(g.tok, g.color);
          g.hx = -g.spr.width / 2; g.hy = -g.spr.height / 2;
          g.c0 = Math.cos(g.a); g.s0 = Math.sin(g.a);
          if (g.al > 1) g.al = 1;
          end = Math.max(end, g.T + g.D);
          count++;
        }
      }
      return Object.assign({ pieces: ps, end, count }, meta);
    }
  };

  /* ---------- the stage: draws one flower, swaying ---------- */

  const NT = 96;

  G.Stage = class {
    constructor(canvas, o) {
      o = o || {};
      this.c = canvas; this.x = canvas.getContext('2d');
      this.glow = o.glow || null; this.gx = this.glow ? this.glow.getContext('2d') : null;
      this.preview = !!o.preview; this.speed = o.speed || 1; this.layout = o.layout;
      this.reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      this.f = null; this.t0 = 0; this.gust = 0; this.gv = 0;
      this.parts = []; this.dust = [];
      this.cs = new Float32Array(NT + 1); this.sn = new Float32Array(NT + 1);
      this.w = 0; this.h = 0; this.dpr = 1; this.frameN = 0;
    }

    resize() {
      const r = this.c.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = r.width; this.h = r.height; this.dpr = dpr;
      this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
      if (this.glow) { this.glow.width = Math.max(2, Math.round(r.width / 5)); this.glow.height = Math.max(2, Math.round(r.height / 5)); }
      this.fit();
      return true;
    }

    area() { return this.layout(this.w, this.h); }

    fit() {
      if (!this.f || !this.w) return;
      const b = this.area();
      this.S = Math.min((b.x1 - b.x0) / this.f.w, (b.y1 - b.y0) / this.f.h);
      this.ox = (b.x0 + b.x1) / 2; this.oy = b.y1;
      this.seed();
    }

    set(f, o) {
      o = o || {};
      this.f = f;
      this.t0 = performance.now() / 1000 + (this.reduced ? -999 : (o.delay || 0));
      this.gust = 0; this.gv = 0;
      this.fit();
    }

    swap(f) { this.f = f; this.fit(); }

    time(now) { return (now / 1000 - this.t0) * this.speed; }

    poke(dx) {
      if (this.reduced || !dx) return;
      this.gv = Math.max(-0.5, Math.min(0.5, this.gv + dx * 0.004));
    }

    /* particles live in screen space */
    seed() {
      const m = this.f.motes;
      this.parts = []; this.dust = [];
      if (!m) return;
      const area = this.w * this.h;
      const n = Math.round(Math.min(m.n * (this.preview ? 0.4 : 1), area / (this.preview ? 6000 : 12000)));
      for (let i = 0; i < n; i++) this.parts.push(this.mote(true));
      if (!this.preview && this.f.dust) {
        const nd = Math.round(Math.min(28, area / 36000));
        for (let i = 0; i < nd; i++) this.dust.push(this.mist(true));
      }
    }

    mote(any) {
      const m = this.f.motes, R = Math.random;
      const col = m.colors[(R() * m.colors.length) | 0];
      if (m.mode === 'ember') {
        const hx = this.ox + (this.f.cx || 0) * this.S, hy = this.oy + this.f.cy * this.S, sp = this.S * 26;
        return { x: hx + (R() - 0.5) * sp * 2.2, y: any ? hy + (R() - 0.5) * sp * 2.6 : hy + (R() - 0.1) * sp * 1.2,
          vx: (R() - 0.5) * 8, vy: -(8 + R() * 22), r: 0.7 + R() * 1.7, life: any ? R() * 4 : 0, max: 3 + R() * 4, col, ph: R() * 6.283 };
      }
      return { x: R() * this.w, y: any ? R() * this.h : this.h + 8, vx: 0, vy: -(3 + R() * 9), r: 0.7 + R() * 1.9, life: 0, max: 1e9, col, ph: R() * 6.283 };
    }

    mist(any) {
      const R = Math.random, d = this.f.dust;
      const tok = G.words(d.words, R)();
      return { x: R() * this.w, y: any ? R() * this.h : this.h + 20, vy: -(4 + R() * 7), a: 0.06 + R() * 0.1, s: 9 + R() * 4, ang: (R() - 0.5) * 0.5, spr: sprite(tok, d.color) };
    }

    particles(dt, tt) {
      const x = this.x, d = this.dpr;
      for (const p of this.dust) {
        p.y += p.vy * dt;
        if (p.y < -20) Object.assign(p, this.mist(false));
        const m = p.s * d / FPX, c = Math.cos(p.ang) * m, s = Math.sin(p.ang) * m;
        x.globalAlpha = p.a;
        x.setTransform(c, s, -s, c, p.x * d, p.y * d);
        x.drawImage(p.spr, -p.spr.width / 2, -p.spr.height / 2);
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalCompositeOperation = 'lighter';
      for (const p of this.parts) {
        p.x += (p.vx + Math.sin(tt * 0.6 + p.ph) * 4) * dt; p.y += p.vy * dt; p.life += dt;
        if (p.y < -10 || p.life > p.max) Object.assign(p, this.mote(false));
        let a = 0.35 + 0.3 * Math.sin(tt * 1.7 + p.ph * 3);
        if (p.max < 1e8) { const L = p.life / p.max; a *= Math.min(1, L * 4) * (1 - L) * 1.6; }
        if (a <= 0) continue;
        const s = glowSprite(p.col), z = p.r * 7 * d;
        x.globalAlpha = Math.min(1, a);
        x.drawImage(s, p.x * d - z / 2, p.y * d - z / 2, z, z);
      }
      x.globalCompositeOperation = 'source-over';
    }

    draw(now, dt) {
      const f = this.f;
      if (!f || !this.w) return;
      const x = this.x, dpr = this.dpr, S = this.S, ox = this.ox, oy = this.oy;
      const t = this.time(now), tt = now / 1000;
      const still = this.reduced;

      // a soft spring for touches and a slow breeze
      this.gv += (-7 * this.gust - 1.5 * this.gv) * dt;
      this.gust += this.gv * dt;
      const sw = still ? 0 : 0.028 * Math.sin(tt * 0.85) + 0.011 * Math.sin(tt * 2.1 + 1.3) + this.gust;

      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalAlpha = 1;
      x.clearRect(0, 0, this.c.width, this.c.height);
      this.particles(still ? 0 : dt, tt);

      // bending: higher tokens lean further, like a stem in wind
      const CS = this.cs, SN = this.sn, H = f.h;
      for (let i = 0; i <= NT; i++) { const hh = i / 80, th = sw * hh * Math.sqrt(hh); CS[i] = Math.cos(th); SN[i] = Math.sin(th); }

      for (const P of f.pieces) {
        if (t < P.T0) continue;
        if (P.poly) {
          let p = (t - P.T0) / P.PD; if (p > 1) p = 1;
          const e = 1 - Math.pow(1 - p, 3), sc = 0.12 + 0.88 * e;
          x.setTransform(dpr, 0, 0, dpr, 0, 0);
          x.globalAlpha = P.fa * e;
          x.fillStyle = P.fill;
          x.beginPath();
          const pl = P.poly;
          for (let i = 0; i < pl.length; i++) {
            const px = P.ox + (pl[i][0] - P.ox) * sc, py = P.oy + (pl[i][1] - P.oy) * sc;
            let k = (-py / H) * 80; k = k <= 0 ? 0 : k >= NT ? NT : k | 0;
            const X = ox + (px * CS[k] - py * SN[k]) * S, Y = oy + (px * SN[k] + py * CS[k]) * S;
            if (i) x.lineTo(X, Y); else x.moveTo(X, Y);
          }
          x.closePath();
          x.fill();
        }
        const fl = still ? 0 : P.flutter;
        const g0 = P.g;
        for (let i = 0; i < g0.length; i++) {
          const g = g0[i];
          if (t < g.T) continue;
          let gx, gy, ca, sa, al;
          const p = (t - g.T) / g.D;
          if (p >= 1) { gx = g.x; gy = g.y; ca = g.c0; sa = g.s0; al = g.al; }
          else {
            const e = 1 - Math.pow(1 - p, 3);
            gx = g.sx + (g.x - g.sx) * e; gy = g.sy + (g.y - g.sy) * e;
            const a = g.sa + (g.a - g.sa) * e;
            ca = Math.cos(a); sa = Math.sin(a);
            al = g.al * Math.min(1, p * 2.5);
          }
          if (fl) { const w = Math.sin(tt * 1.4 + g.ph) * fl; gx += w * 0.22; gy += w * 0.1; }
          let k = (-gy / H) * 80; k = k <= 0 ? 0 : k >= NT ? NT : k | 0;
          const c = CS[k], s = SN[k];
          const X = (ox + (gx * c - gy * s) * S) * dpr, Y = (oy + (gx * s + gy * c) * S) * dpr;
          const m = g.s * S * dpr / FPX;
          const A = (ca * c - sa * s) * m, B = (sa * c + ca * s) * m;
          x.globalAlpha = al;
          x.setTransform(A, B, -B, A, X, Y);
          x.drawImage(g.spr, g.hx, g.hy);
        }
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalAlpha = 1;

      if (this.gx) {
        this.gx.clearRect(0, 0, this.glow.width, this.glow.height);
        this.gx.drawImage(this.c, 0, 0, this.glow.width, this.glow.height);
      }
    }
  };

  /* draw a built flower once, without animation (used for small decorations) */
  G.paintStatic = function (canvas, f, o) {
    o = o || {};
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(r.width * d); canvas.height = Math.round(r.height * d);
    const x = canvas.getContext('2d');
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const P of f.pieces) for (const g of P.g) { x0 = Math.min(x0, g.x); y0 = Math.min(y0, g.y); x1 = Math.max(x1, g.x); y1 = Math.max(y1, g.y); }
    const pad = 6;
    const S = Math.min((r.width - pad * 2) / ((x1 - x0) || 1), (r.height - pad * 2) / ((y1 - y0) || 1));
    const ox = (r.width - (x1 - x0) * S) / 2 - x0 * S, oy = (r.height - (y1 - y0) * S) / 2 - y0 * S;
    for (const P of f.pieces) for (const g of P.g) {
      const m = g.s * S * d / FPX;
      x.globalAlpha = g.al * (o.alpha || 1);
      x.setTransform(g.c0 * m, g.s0 * m, -g.s0 * m, g.c0 * m, (ox + g.x * S) * d, (oy + g.y * S) * d);
      x.drawImage(g.spr, g.hx, g.hy);
    }
  };
})(window.Garden = window.Garden || {});

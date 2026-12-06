/* zonk.js
 * The unlucky card: instead of a flower, a cat made entirely of code.
 * The grid of colours comes from catart.js (sampled from the picture);
 * each cell is drawn as a code character, denser where the fur is darker.
 */
(function (G) {
  'use strict';

  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const DARK = '{}#%&@$[]'.split('');
  const MID = '=+<>()/\\*|'.split('');
  const LIGHT = ';:,.\'`~-_'.split('');
  const FONT = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

  G.zonkScene = function (canvas) {
    const x = canvas.getContext('2d');
    const offs = [0, 1, 2].map(() => document.createElement('canvas'));
    const S = { t0: 0, w: 0, h: 0, dpr: 1, ready: false, motes: [], box: null };

    function rank(L, v) {
      let lo = 0, hi = L.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (L[m] < v) lo = m + 1; else hi = m; }
      return lo / L.length;
    }

    function pick(lum, i, j, v) {
      const h = (i * 7919 + j * 104729 + v * 40503) % 97 / 97;
      const set = lum < 0.28 ? LIGHT : lum < 0.58 ? MID : DARK;
      return set[(h * set.length) | 0];
    }

    /* which picture to draw: an object from catart.js / roseart.js */
    S.setArt = function (a) {
      S.art = a; S.ready = false;
      const L = [];
      a.rows_.forEach(line => line.split(' ').forEach(hex => {
        if (hex === '-') return;
        L.push((0.3 * parseInt(hex.slice(0, 2), 16) + 0.59 * parseInt(hex.slice(2, 4), 16) + 0.11 * parseInt(hex.slice(4, 6), 16)) / 255);
      }));
      L.sort((u, v) => u - v);
      a.sorted = L;
    };

    S.resize = function (cssW, cssH) {
      const A = S.art;
      if (!A || !cssW || !cssH) return false;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      S.w = cssW; S.h = cssH; S.dpr = dpr;
      canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
      canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
      canvas.style.marginLeft = (-cssW / 2) + 'px';

      const top = S.top || 64, pad = 12;
      const cw = Math.max(3, Math.min((cssW - pad * 2) / A.cols, (cssH - top - pad) / (A.rows * 2)));
      const ch = cw * 2, f = cw / 0.6;
      const bw = cw * A.cols, bh = ch * A.rows;
      const ox = (cssW - bw) / 2, oy = top + Math.max(0, (cssH - top - pad - bh) / 2);
      S.box = { ox, oy, bw, bh };

      // paint three versions of the same picture, each with different characters
      const rowPx = Math.round(ch * dpr);
      offs.forEach((off, v) => {
        off.width = Math.ceil(bw * dpr); off.height = rowPx * A.rows;
        const o = off.getContext('2d');
        o.scale(dpr, rowPx / ch);
        o.font = '700 ' + f.toFixed(2) + 'px ' + FONT;
        o.textAlign = 'center'; o.textBaseline = 'middle';
        A.rows_.forEach((line, j) => {
          line.split(' ').forEach((hex, i) => {
            if (hex === '-') return;
            let r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
            const raw = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
            const lum = rank(A.sorted, raw);                       // evened out, so every tone shows
            const m3 = (r + g + b) / 3;                            // push the colour further from grey
            r = Math.max(0, m3 + (r - m3) * 1.5); g = Math.max(0, m3 + (g - m3) * 1.5); b = Math.max(0, m3 + (b - m3) * 1.5);
            const mx = Math.max(r, g, b, 20);
            let k = 255 * (A.floor + (1 - A.floor) * lum) / mx;
            if (A.leaf && g > r * 1.05 && g > b * 1.05) k *= A.leaf; // leaves and stems sit back, flowers come forward
            r = Math.min(255, r * k); g = Math.min(255, g * k); b = Math.min(255, b * k);
            o.fillStyle = 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
            o.fillText(pick(lum, i, j, v), (i + 0.5) * cw, (j + 0.5) * ch + 1);
          });
        });
      });
      S.cw = cw; S.ch = ch; S.rowPx = rowPx;

      S.f = f;
      S.motes = [];
      const n = Math.round(Math.min(40, cssW * cssH / 20000));
      for (let i = 0; i < n; i++) S.motes.push(mote(true));
      S.ready = true;
      return true;
    };

    function mote(any) {
      const R = Math.random, set = DARK.concat(MID, LIGHT);
      return { x: R() * S.w, y: any ? R() * S.h : S.h + 10, vy: -(5 + R() * 9), a: 0.05 + R() * 0.1, s: 9 + R() * 5, ch: set[(R() * set.length) | 0] };
    }

    S.start = function (now, delay) { S.t0 = now / 1000 + (delay || 0); };
    S.age = function (now) { return now / 1000 - S.t0; };

    S.draw = function (now, dt) {
      if (!S.ready) return;
      const d = S.dpr, t = now / 1000, B = S.box;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, canvas.width, canvas.height);

      // quiet code drifting up behind
      x.setTransform(d, 0, 0, d, 0, 0);
      x.fillStyle = '#7fa38a';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      for (const m of S.motes) {
        if (!reduced) m.y += m.vy * dt;
        if (m.y < -10) Object.assign(m, mote(false));
        x.globalAlpha = m.a;
        x.font = '500 ' + m.s.toFixed(1) + 'px ' + FONT;
        x.fillText(m.ch, m.x, m.y);
      }
      x.globalAlpha = 1;

      // the cat types itself in from the top
      const age = S.age(now);
      if (age < 0) return;
      const p = reduced ? 1 : Math.min(1, age / 3.4), e = 1 - Math.pow(1 - p, 2);
      const rev = B.bh * e;
      const bob = reduced ? 0 : Math.sin(t * 1.3) * 1.2;
      x.setTransform(1, 0, 0, 1, 0, 0);
      // the code runs: every row keeps swapping its characters, sways a little,
      // and a wave of light travels up the picture
      const rows = S.art.rows, A_swing = S.art.swing || 0, shown = Math.min(rows, Math.ceil(rev / S.ch));
      for (let j = 0; j < shown; j++) {
        const v = reduced ? 0 : ((t * 6 + j * 0.37 + (j % 5) * 0.8) | 0) % 3;
        // a plain picture ripples a little; a flower with `swing` bends left and right from its stem
        const sway = reduced ? 0 : A_swing
          ? (Math.sin(t * 1.25) * A_swing * Math.pow((rows - j) / rows, 1.7) + Math.sin(t * 2.3 + j * 0.2) * 0.3) * S.cw
          : Math.sin(t * 1.7 + j * 0.28) * S.cw * 0.28;
        x.globalAlpha = reduced ? 1 : 0.8 + 0.2 * Math.sin(t * 2.4 - j * 0.22);
        x.drawImage(offs[v], 0, j * S.rowPx, offs[v].width, S.rowPx,
          Math.round((B.ox + sway) * d), Math.round((B.oy + bob + j * S.ch) * d), offs[v].width, S.rowPx);
      }
      x.globalAlpha = 1;
      if (p < 1) {                                                // the cursor line
        x.setTransform(d, 0, 0, d, 0, 0);
        const y = B.oy + rev + bob;
        const g = x.createLinearGradient(B.ox, 0, B.ox + B.bw, 0);
        g.addColorStop(0, 'rgba(140,255,190,0)'); g.addColorStop(0.5, 'rgba(140,255,190,.9)'); g.addColorStop(1, 'rgba(140,255,190,0)');
        x.fillStyle = g; x.fillRect(B.ox, y, B.bw, 2);
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
    };

    return S;
  };
})(window.Garden = window.Garden || {});

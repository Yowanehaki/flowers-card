/* app.js
 * The landing page (four hidden cards), the confirmation, and opening a card full screen.
 */
(function (G) {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const root = document.documentElement;
  const reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  const FL = {
    'white-rose': { name: 'Mawar Merah', latin: 'Rosa rubra', note: 'Merah yang nggak perlu banyak bicara. Seikat mawar ini cuma mau bilang: kamu istimewa.', art: 'roseArt', pixel: true },
    'pink-lily': { name: 'Lily Merah Muda', latin: 'Lilium, hibrida Asiatik', note: 'Merona di ujung, lembut di tengah, seperti pagi yang pelan dan nggak ingin cepat selesai.', art: 'lilyArt', pixel: true },
    'spider-lily': { name: 'Red Spider Lily', latin: 'Lycoris radiata', note: 'Halus seperti renda, merah seperti korek yang baru dinyalakan. Mekarnya sekaligus, kesannya lama.', art: 'spiderArt', pixel: true },
    'zonk': { name: 'Zonk!', latin: 'kucing, bukan bunga', note: 'WKWKWK kok bisa salah pilih sih?', art: 'catArt', pixel: true }
  };
  const SORRY = 'Yaudah deh, karena Kania pengen liat bunga yang lain, aku izinin pilih lagi.';
  G.catArt.floor = 0.28; G.roseArt.floor = 0.72; G.lilyArt.floor = 0.8; G.spiderArt.floor = 0.85;
  G.roseArt.leaf = 0.55; G.lilyArt.leaf = 0.3; G.spiderArt.leaf = 0.6; G.spiderArt.swing = 3.2;
  const KEY = 'little-garden:chosen';

  /* flowers are rebuilt per token size so text stays legible on any screen */
  const cache = new Map();
  function flower(id, q) {
    q = Math.round(q * 10) / 10;
    const k = id + '@' + q;
    let f = cache.get(k);
    if (!f) { f = FL[id].make(q); cache.set(k, f); }
    return f;
  }
  function qFor(id, st, px) {
    const d = FL[id].make.dims, a = st.area();
    const S = Math.min((a.x1 - a.x0) / d.w, (a.y1 - a.y0) / d.h);
    return Math.round(Math.max(0.9, Math.min(px < 7 ? 1.9 : 2.1, px / (d.base * S))) * 10) / 10;
  }

  /* ---------- light drifting over the ivory page ---------- */
  class Air {
    constructor(c) { this.c = c; this.x = c.getContext('2d'); this.p = []; this.resize(); }
    resize() {
      const d = Math.min(2, window.devicePixelRatio || 1);
      this.d = d; this.w = window.innerWidth; this.h = window.innerHeight;
      this.c.width = Math.round(this.w * d); this.c.height = Math.round(this.h * d);
      const n = Math.round(Math.min(64, Math.max(22, this.w * this.h / 20000)));
      this.p = [];
      for (let i = 0; i < n; i++) this.p.push(this.spawn(true));
      if (reduced) this.draw(performance.now(), 0);
    }
    spawn(any) {
      const R = Math.random;
      return { x: R() * this.w, y: any ? R() * this.h : this.h + 12, r: 0.9 + R() * 2.3, vy: -(4 + R() * 10), ph: R() * 6.283, star: R() < 0.26 };
    }
    draw(now, dt) {
      const x = this.x, d = this.d, t = now / 1000, gold = G.glowSprite('#d2a960');
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.clearRect(0, 0, this.c.width, this.c.height);
      for (const p of this.p) {
        p.y += p.vy * dt; p.x += Math.sin(t * 0.4 + p.ph) * 6 * dt;
        if (p.y < -12) Object.assign(p, this.spawn(false));
        const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + p.ph * 2);
        if (p.star) {
          const s = p.r * 2.6 * (0.7 + 0.3 * tw);
          x.setTransform(d, 0, 0, d, p.x * d, p.y * d);
          x.globalAlpha = 0.25 + 0.5 * tw;
          x.fillStyle = '#c99a4e';
          x.beginPath();
          x.moveTo(0, -s); x.quadraticCurveTo(0, 0, s, 0); x.quadraticCurveTo(0, 0, 0, s);
          x.quadraticCurveTo(0, 0, -s, 0); x.quadraticCurveTo(0, 0, 0, -s);
          x.fill();
        } else {
          const z = p.r * 6 * d;
          x.setTransform(1, 0, 0, 1, 0, 0);
          x.globalAlpha = 0.18 + 0.32 * tw;
          x.drawImage(gold, p.x * d - z / 2, p.y * d - z / 2, z, z);
        }
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalAlpha = 1;
    }
  }

  function trackGust(el, stageOf) {
    let lx = null;
    el.addEventListener('pointermove', e => { if (lx != null) { const st = stageOf(); if (st) st.poke(e.clientX - lx); } lx = e.clientX; });
    el.addEventListener('pointerleave', () => { lx = null; });
    el.addEventListener('pointerup', () => { lx = null; });
  }

  function init() {
    const air = new Air($('#air'));

    /* ---------- the four cards: nothing inside them is drawn yet ---------- */
    const cards = [...document.querySelectorAll('.card')].map(card => ({ id: card.dataset.f, card }));

    let chosen = null;
    try { const v = localStorage.getItem(KEY); if (FL[v]) chosen = v; } catch (e) { /* ignore */ }
    function paintLocks() {
      for (const c of cards) {
        const mine = chosen === c.id, locked = !!chosen && !mine, b = $('.choose', c.card);
        c.card.classList.toggle('is-chosen', mine);
        c.card.classList.toggle('is-locked', locked);
        b.textContent = mine ? 'Buka lagi' : locked ? 'Terkunci' : 'Pilih kartu ini';
        b.setAttribute('aria-disabled', locked ? 'true' : 'false');
      }
    }
    function setChosen(id) {
      chosen = id;
      try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      paintLocks();
    }
    paintLocks();
    cards.forEach(c => $('.choose', c.card).addEventListener('click', () => pick(c.id)));

    /* corner sprigs */
    const sprigA = G.flowers.sprig(5), sprigB = G.flowers.sprig(9);
    const paintSprigs = () => {
      G.paintStatic($('.sprig-a'), sprigA, { alpha: 0.7 });
      G.paintStatic($('.sprig-b'), sprigB, { alpha: 0.7 });
    };
    paintSprigs();

    /* ---------- the full-screen card ---------- */
    const view = $('#view'), note = $('#note'), vtop = $('.vtop', view), vname = $('#vname');
    const noteText = $('p', note), cap = $('#cap');
    const pix = G.zonkScene($('#pix'));
    let ground = 0, topPad = 64;
    const stage = new G.Stage($('#stage'), {
      glow: $('#glow'),
      layout: (w) => ({ x0: 14, x1: w - 14, y0: topPad, y1: ground })
    });
    trackGust(view, () => stage);

    function layoutView() {
      const h = view.clientHeight || window.innerHeight;
      topPad = vtop.offsetHeight + 10;
      ground = Math.round(Math.min(h * 0.7, h - note.offsetHeight - 2));
      ground = Math.max(ground, topPad + 180);
      view.style.setProperty('--ground', ground + 'px');
    }
    function sizePix() {
      const h = view.clientHeight || window.innerHeight;
      const ct = vtop.offsetHeight + 4;
      cap.style.setProperty('--captop', ct + 'px');
      pix.top = ct + (cap.textContent ? cap.offsetHeight + 12 : 6);
      pix.resize(view.clientWidth || window.innerWidth, Math.round(h - note.offsetHeight - 12));
    }

    const FULL = 'inset(0px 0px 0px 0px round 0px 0px 0px 0px)';
    const clipOf = r => {
      const R = r.width / 2;
      return 'inset(' + r.top + 'px ' + (window.innerWidth - r.right) + 'px ' + (window.innerHeight - r.bottom) + 'px ' + r.left + 'px round ' + R + 'px ' + R + 'px 6px 6px)';
    };
    const cardOf = id => cards.find(p => p.id === id).card;

    let current = null, closing = false, ready = false, shown = false, pushed = false, timer = 0;

    function open(id, fromCard) {
      if (!FL[id]) return;
      clearTimeout(timer);
      closing = false; ready = false; shown = false; current = id;
      const isPix = !!FL[id].pixel;
      view.dataset.f = id;
      view.classList.toggle('is-pix', isPix);
      vname.firstChild.textContent = FL[id].name;
      vname.lastChild.textContent = FL[id].latin;
      noteText.textContent = FL[id].note;
      cap.classList.remove('show');
      cap.textContent = id === 'zonk' ? FL[id].note : '';
      note.classList.remove('show');
      view.classList.remove('fade', 'clip');
      view.hidden = false;
      root.classList.add('lock');
      layoutView();
      const anim = fromCard && !reduced;
      if (isPix) { pix.setArt(G[FL[id].art]); sizePix(); pix.start(performance.now(), anim ? 0.85 : 0.1); }
      else { stage.resize(); stage.set(flower(id, qFor(id, stage, 6.4)), { delay: anim ? 0.85 : 0.3 }); }
      if (anim) {
        view.style.clipPath = clipOf($('.win', cardOf(id)).getBoundingClientRect());
        void view.offsetWidth;
        view.classList.add('clip');
        view.style.clipPath = FULL;
      } else view.style.clipPath = '';
      timer = setTimeout(() => { ready = true; view.classList.remove('clip'); }, anim ? 1150 : 0);
      $('#home').focus({ preventScroll: true });
    }

    function close() {
      if (!current || closing) return;
      closing = true; ready = false;
      clearTimeout(timer);
      const card = cardOf(current), r = $('.win', card).getBoundingClientRect();
      const seen = r.bottom > 0 && r.top < window.innerHeight;
      if (!reduced && seen) {
        view.classList.remove('fade');
        view.style.clipPath = FULL;
        void view.offsetWidth;
        view.classList.add('clip');
        view.style.clipPath = clipOf(r);
      } else if (!reduced) view.classList.add('fade');
      timer = setTimeout(() => {
        view.hidden = true;
        view.classList.remove('clip', 'fade');
        view.style.clipPath = '';
        root.classList.remove('lock');
        current = null; closing = false;
        $('.choose', card).focus({ preventScroll: true });
      }, reduced ? 0 : 1080);
    }

    /* each card has its own address, but only the one she picked will open */
    function go(id) {
      open(id, true);
      try { history.pushState({ f: id }, '', '#' + id); pushed = true; } catch (e) { pushed = false; }
    }
    function back() {
      if (!current || closing) return;
      if (pushed) {
        pushed = false;
        try { history.back(); setTimeout(() => { if (current && !closing) close(); }, 400); return; } catch (e) { /* fall through */ }
      }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
      close();
    }
    function route() {
      const id = location.hash.slice(1);
      if (FL[id] && chosen === id) { if (current !== id) open(id, false); return; }
      if (FL[id]) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ } }
      if (current) { pushed = false; close(); }
    }

    /* ---------- the confirmation, with a heart that lets her choose again ---------- */
    const ask = $('#ask'), askT = $('#ask-t'), askS = $('#ask-s'), askOk = $('#ask-ok'), askHeart = $('#ask-heart');
    let askMode = '', askId = '', askTimer = 0, askFrom = null;

    function openAsk(mode, id) {
      clearTimeout(askTimer);
      askMode = mode; askId = id; askFrom = document.activeElement;
      ask.classList.remove('relent');
      if (mode === 'locked') {
        askT.textContent = 'Eh, kamu sudah memilih satu.';
        askS.textContent = 'Cuma boleh satu bunga ya, jadi kartu yang lain nggak bisa dibuka.';
        askOk.textContent = 'Lihat pilihanku lagi';
      } else {
        askT.textContent = 'Yakin pilih kartu ini?';
        askS.textContent = 'Kamu cuma boleh memilih satu bunga. Kalau sudah dibuka, nggak bisa pilih bunga yang lain lagi.';
        askOk.textContent = 'Iya, buka kartunya';
      }
      ask.hidden = false;
      root.classList.add('lock');
      void ask.offsetWidth;
      ask.classList.add('on');
      askOk.focus({ preventScroll: true });
    }
    function closeAsk(restoreFocus) {
      clearTimeout(askTimer);
      ask.classList.remove('on', 'relent');
      ask.hidden = true;
      if (!current) root.classList.remove('lock');
      askMode = '';
      if (restoreFocus !== false && askFrom && askFrom.focus) { try { askFrom.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    }
    function pick(id) {
      if (chosen === id) { go(id); return; }
      openAsk(chosen ? 'locked' : 'confirm', id);
    }
    askOk.addEventListener('click', () => {
      const mode = askMode, id = askId;
      closeAsk(false);
      if (mode === 'locked') go(chosen);
      else { setChosen(id); go(id); }
    });
    askHeart.addEventListener('click', () => {
      if (ask.classList.contains('relent')) return;
      ask.classList.add('relent');
      askT.textContent = SORRY;
      askS.textContent = '';
      askTimer = setTimeout(() => {
        setChosen(null);
        closeAsk(false);
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      }, 3200);
    });
    ask.addEventListener('pointerdown', e => { if (e.target === ask && !ask.classList.contains('relent')) closeAsk(); });

    window.addEventListener('popstate', route);
    window.addEventListener('hashchange', route);
    $('#back').addEventListener('click', back);
    $('#home').addEventListener('click', back);
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (!ask.hidden) { if (!ask.classList.contains('relent')) closeAsk(); return; }
      if (current) back();
    });

    /* ---------- one loop for everything ---------- */
    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const landing = !current || closing || !ready;
      if (landing && !reduced) air.draw(now, dt);
      if (current) {
        if (FL[current].pixel) {
          pix.draw(now, dt);
          if (!shown && pix.age(now) > 1.6) { shown = true; cap.classList.add('show'); }
        } else {
          stage.draw(now, dt);
          if (!shown && stage.f && stage.time(now) > stage.f.end + 0.2) { shown = true; note.classList.add('show'); }
        }
      }
    }
    requestAnimationFrame(frame);

    let rt = 0;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        air.resize();
        paintSprigs();
        if (current) {
          layoutView();
          if (FL[current].pixel) sizePix();
          else if (stage.resize()) stage.swap(flower(current, qFor(current, stage, 6.4)));
        }
      }, 140);
    });

    route();
  }

  G.fontsReady().then(init);
})(window.Garden);

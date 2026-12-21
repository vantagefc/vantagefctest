/* ==========================================================================
   Vantage FC - pixelfigures.js
   Shared Pixel Striker FC player model used by the goal celebrations, the
   full-time cutscene and the penalty shootout scene.
   ========================================================================== */
(function () {
  "use strict";

  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const SKINS = ['#f6d1a8', '#e8b98a', '#c98f5f', '#9b6a43', '#6b4328'];
  const HAIRS = ['#1b1410', '#3b2412', '#7a4a21', '#d8b25a', '#b5452c', '#d9d9d9'];
  const SC = new Map();

  function shade(h, f) {
    const n = parseInt(h.slice(1), 16);
    return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255]
      .map(v => clamp(Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f), 0, 255).toString(16).padStart(2, '0'))
      .join('');
  }

  function colorOf(value, list, fallback) {
    if (typeof value === 'number' && isFinite(value)) {
      return list[clamp(value | 0, 0, list.length - 1)];
    }
    const text = String(value == null ? '' : value).trim();
    return /^#[0-9a-f]{6}$/i.test(text) ? text : fallback;
  }

  function kitOf(K) {
    K = K || {};
    return {
      s: /^#[0-9a-f]{6}$/i.test(String(K.s || '')) ? K.s : '#2f6fe4',
      p: /^#[0-9a-f]{6}$/i.test(String(K.p || '')) ? K.p : '#f2f2f2'
    };
  }

  function normalAppearance(A) {
    A = A || [];
    return [colorOf(A[0], SKINS, SKINS[0]), colorOf(A[1], HAIRS, HAIRS[0])];
  }

  function model(pose, A, K) {
    const app = normalAppearance(A);
    const S = app[0], Hc = app[1];
    const Sd = shade(S, .78), Sl = shade(S, 1.14), Hd = shade(Hc, .7), Hl = shade(Hc, 1.3);
    const kit = kitOf(K);
    const k = kit.s, kd = shade(k, .7), kl = shade(k, 1.25);
    const p = kit.p, pd = shade(p, .72), bo = '#1a1620', ey = '#1a1420';
    const side = 'rRW'.includes(pose[0]), tors = pose === 'Fd' || pose === 'Fu', kn = pose === 'kn' || pose === 'ku';
    const c = document.createElement('canvas');
    c.width = 16; c.height = tors ? 15 : kn ? 20 : 24;
    const g = c.getContext('2d');
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const up = pose === 'u' || pose === 'ku' || pose === 'Fu', out = pose === 'w';
    if (!side) {
      if (up) { R(2, 2, 2, 6, S); R(2, 2, 2, 1, Sl); R(2, 8, 2, 3, k); R(2, 8, 1, 3, kl); R(12, 2, 2, 6, Sd); R(12, 2, 2, 1, S); R(12, 8, 2, 3, kd); }
      else if (out) { R(0, 9, 4, 2, S); R(0, 9, 4, 1, Sl); R(2, 9, 2, 2, k); R(12, 9, 4, 2, Sd); R(12, 9, 2, 2, kd); }
      else { R(2, 8, 2, 3, k); R(2, 8, 1, 3, kl); R(2, 11, 2, 3, S); R(2, 13, 2, 1, Sd); R(12, 8, 2, 3, kd); R(12, 11, 2, 3, Sd); R(12, 13, 2, 1, shade(S, .65)); }
      if (!tors) {
        R(4, 15, 8, 3, p); R(4, 15, 1, 3, shade(p, 1.15)); R(11, 15, 1, 3, pd); R(7, 16, 2, 2, pd);
        if (kn) { R(4, 18, 3, 1, k); R(9, 18, 3, 1, k); R(3, 19, 5, 1, bo); R(8, 19, 5, 1, bo); }
        else {
          const lf = (x, bx, e) => {
            R(x, 18, 3, 2, S); R(x, 18, 1, 2, Sl);
            R(x, 20, 3, 2 - e, k); R(x, 20, 3, 1, kl);
            R(bx, 22 - e, 4, 2, bo); R(bx, 22 - e, 4, 1, '#3a3445');
          };
          lf(4, 4, pose === 'f1' ? 1 : 0); lf(9, 8, pose === 'f3' ? 1 : 0);
        }
      }
      R(7, 7, 2, 1, Sd); R(4, 8, 8, 7, k); R(4, 8, 1, 7, kl); R(11, 8, 1, 7, kd); R(4, 13, 8, 1, kd); R(5, 11, 6, 1, shade(k, 1.1));
      R(5, 9, 1, 2, kl); R(10, 9, 1, 2, kd); R(6, 10, 2, 1, shade(k, 1.18));
      R(6, 8, 4, 1, S); R(7, 9, 2, 1, S); R(5, 8, 1, 1, kl); R(10, 8, 1, 1, kl); R(9, 10, 1, 1, p);
      R(6, 12, 4, 1, shade(k, .55)); R(5, 14, 6, 1, bo);
      R(4, 0, 8, 2, Hc); R(5, 0, 3, 1, Hl); R(4, 2, 1, 2, Hc); R(11, 2, 1, 2, Hd); R(5, 2, 6, 1, Hc);
      R(5, 3, 6, 4, S); R(5, 3, 1, 4, Sl); R(10, 3, 1, 4, Sd); R(4, 3, 1, 2, Sd); R(11, 3, 1, 2, Sd);
      R(6, 4, 2, 1, '#fff'); R(7, 4, 1, 1, ey); R(9, 4, 2, 1, '#fff'); R(9, 4, 1, 1, ey); R(8, 5, 1, 1, Sd); R(7, 6, 2, 1, Sd);
      R(6, 3, 1, 1, Hl); R(5, 6, 1, 1, Sd); R(10, 6, 1, 1, Sd);
    } else {
      const cy = pose[0] === 'R' || pose[0] === 'W', ph = cy ? (+pose[1]) / 8 * TAU : 0, Am = pose[0] === 'R' ? 1 : pose[0] === 'W' ? .55 : 0;
      const L = (x, y, len, ang, t, col) => {
        g.fillStyle = col;
        for (let i = 0; i <= len * 2; i++) g.fillRect(Math.round(x + Math.sin(ang) * i / 2 - t / 2), Math.round(y + Math.cos(ang) * i / 2), t, 1);
        return [x + Math.sin(ang) * len, y + Math.cos(ang) * len];
      };
      const fy = o => { const a = Am * .85 * Math.sin(ph + o); return 15 + 3 * Math.cos(a) + 4 * Math.cos(a - Am * 1.15 * Math.max(0, Math.cos(ph + o))); };
      const dyv = Math.max(0, Math.round(22 - Math.max(fy(0), fy(Math.PI)))); g.translate(0, dyv); c.dy = dyv;
      const lg = (hx, o, sk, sc, bt) => {
        const a = Am * .85 * Math.sin(ph + o), b = a - Am * 1.15 * Math.max(0, Math.cos(ph + o)), kp = L(hx, 15, 3, a, 3, sk), ft = L(kp[0], kp[1], 4, b, 3, sc);
        R(Math.round(ft[0] - 1), Math.round(ft[1]), 4, 2, bt); R(Math.round(ft[0] - 1), Math.round(ft[1]), 4, 1, '#3a3445');
      };
      const am = (sx, o, sl, sk) => { const a = -Am * .85 * Math.sin(ph + o), e = L(sx, 9, 3, a, 2, sl); L(e[0], e[1], 3, a + Am * .95, 2, sk); };
      am(6, 0, kd, Sd); lg(6, Math.PI, Sd, kd, '#0e0c12'); lg(8, 0, S, k, bo);
      R(5, 7, 4, 1, Sd); R(4, 8, 7, 7, k); R(4, 8, 2, 7, kd); R(9, 8, 1, 7, kl); R(4, 13, 7, 1, kd); R(8, 8, 2, 1, S);
      R(4, 15, 7, 3, p); R(4, 15, 2, 3, pd); R(10, 15, 1, 3, shade(p, 1.15)); R(6, 12, 4, 1, shade(k, .55)); R(5, 14, 5, 1, bo);
      am(8, Math.PI, k, S);
      R(5, 0, 6, 2, Hc); R(5, 2, 2, 3, Hc); R(6, 0, 3, 1, Hl); R(5, 4, 1, 1, Hd); R(6, 5, 1, 2, Sd);
      R(7, 2, 4, 5, S); R(7, 2, 1, 5, Sd); R(7, 2, 4, 1, Hc); R(6, 3, 1, 2, Sd);
      R(9, 3, 1, 1, '#fff'); R(10, 3, 1, 1, ey); R(11, 4, 1, 1, Sl); R(10, 5, 1, 1, Sd); R(8, 6, 3, 1, Sd); R(8, 3, 1, 1, Sl);
    }
    return c;
  }

  function fin(c) {
    const w = c.width + 2, h = c.height + 2, o = document.createElement('canvas');
    o.width = w; o.height = h;
    const g = o.getContext('2d'); g.drawImage(c, 1, 1);
    const im = g.getImageData(0, 0, w, h), d = im.data, so = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) so[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (so[i]) continue;
      if ((x > 0 && so[i - 1]) || (x < w - 1 && so[i + 1]) || (y > 0 && so[i - w]) || (y < h - 1 && so[i + w])) {
        d[i * 4] = 18; d[i * 4 + 1] = 14; d[i * 4 + 2] = 24; d[i * 4 + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0); return o;
  }

  const hx = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  function hi(c, A, K, pose) {
    const app = normalAppearance(A);
    const W = 32, H = c.height * 2, o = document.createElement('canvas');
    o.width = W; o.height = H;
    const g = o.getContext('2d');
    g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, W, H); g.translate(0, (c.dy || 0) * 2);
    const S = app[0], Hc = app[1], kit = kitOf(K);
    const Sd = shade(S, .8), Dk = shade(S, .55), Hd = shade(Hc, .55), Hl = shade(Hc, 1.6), ey = '#1a1420', k = kit.s, p = kit.p;
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if ('rRW'.includes(pose[0])) {
      R(11, 0, 4, 1, Hl); R(10, 2, 2, 1, Hl); R(10, 6, 1, 3, Hd); R(18, 6, 3, 2, '#fff'); R(20, 6, 2, 2, ey); R(17, 4, 5, 1, Hd); R(13, 7, 1, 2, Dk); R(21, 12, 3, 1, Dk);
      R(9, 19, 3, 1, p); R(11, 20, 1, 2, p); R(10, 22, 1, 2, p);
    } else {
      R(10, 0, 6, 1, Hl); R(18, 1, 1, 2, Hd); R(12, 2, 1, 2, Hd); R(21, 0, 2, 1, Hl);
      R(12, 6, 4, 1, Hd); R(18, 6, 4, 1, Hd); R(12, 8, 4, 2, '#fff'); R(18, 8, 4, 2, '#fff'); R(13, 8, 2, 2, ey); R(19, 8, 2, 2, ey);
      R(15, 10, 2, 2, Sd); R(14, 13, 4, 1, Dk); R(11, 11, 2, 1, shade(S, 1.12)); R(19, 11, 2, 1, shade(S, 1.12));
      R(8, 17, 1, 12, shade(k, .8)); R(18, 19, 3, 3, p); R(8, 30, 16, 1, shade(p, .8));
      if (!'uw'.includes(pose[pose.length - 1]) || pose === 'f') { R(4, 21, 4, 1, p); R(24, 21, 4, 1, p); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    const im = g.getImageData(0, 0, W, H), d = im.data, s = new Uint8ClampedArray(d), kk = hx(k);
    const al = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : s[(y * W + x) * 4 + 3];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4; if (!s[i + 3]) continue;
      if (y === 41 && Math.abs(s[i] - kk[0]) + Math.abs(s[i + 1] - kk[1]) + Math.abs(s[i + 2] - kk[2]) < 30) {
        const q = hx(p); s[i] = d[i] = q[0]; s[i + 1] = d[i + 1] = q[1]; s[i + 2] = d[i + 2] = q[2];
      }
      let f = 1 - y / H * .14;
      if (!al(x, y - 1)) f *= 1.2; if (!al(x - 1, y)) f *= 1.1; if (!al(x, y + 1) || !al(x + 1, y)) f *= .8;
      if (al(x + 1, y)) {
        const j = i + 4;
        if (Math.abs(s[i] - s[j]) + Math.abs(s[i + 1] - s[j + 1]) + Math.abs(s[i + 2] - s[j + 2]) > 70) f *= .86;
      }
      d[i] = clamp(d[i] * f, 0, 255); d[i + 1] = clamp(d[i + 1] * f, 0, 255); d[i + 2] = clamp(d[i + 2] * f, 0, 255);
    }
    g.putImageData(im, 0, 0); return o;
  }

  function sprite(A, K, pose) {
    pose = pose || 'f';
    const app = normalAppearance(A), kit = kitOf(K);
    const key = app[0] + '|' + app[1] + '|' + pose + '|' + kit.s + '|' + kit.p;
    let c = SC.get(key); if (c) return c;
    const m = model(pose, A, K);
    c = fin(pose[0] === 'F' ? m : hi(m, A, K, pose));
    SC.set(key, c); return c;
  }

  function draw(ctx, A, K, pose, x, y, sc, o) {
    if (!ctx) return;
    o = o || {};
    const scale = (sc == null ? 3 : sc) / 3;
    const s = sprite(A, K, pose), w = s.width * scale, h = s.height * scale;
    ctx.globalAlpha = o.al === undefined ? 1 : o.al;
    if (!o.ns) {
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(Math.round(x - w * .4), Math.round(y - scale / 2), Math.round(w * .8), Math.round(scale * 1.3));
    }
    const pz = pose[0] === 'R' ? [0, 1, 2, 1, 0, 1, 2, 1][+pose[1]] * 1.5 : pose[0] === 'W' ? [0, .5, 1, .5, 0, .5, 1, .5][+pose[1]] * 1.5 : 0;
    const rr = (o.rot || 0) + (pose[0] === 'R' ? .07 : 0);
    ctx.save(); ctx.translate(Math.round(x), Math.round(y - (o.z || 0) - pz));
    if (o.sx !== undefined) ctx.scale(o.sx, 1); else if (o.fl) ctx.scale(-1, 1);
    if (o.sq) ctx.scale(1 + o.sq * .5, 1 - o.sq);
    if (o.vs !== undefined && o.vs !== 1) ctx.scale(1, o.vs);
    if (rr) { ctx.translate(0, -h / 2); ctx.rotate(rr); ctx.translate(0, h / 2); }
    ctx.drawImage(s, -w / 2, -h, w, h);
    ctx.restore(); ctx.globalAlpha = 1;
  }

  function drawScaled(ctx, A, K, pose, x, y, sc, o) {
    if (!ctx) return;
    o = o || {};
    const old = sc == null ? 3 : sc;
    draw(ctx, A, K, pose, x, y, old * 1.8, {
      fl: o.flip,
      al: o.al,
      z: (o.z || 0) * old / 3,
      rot: o.rot,
      ns: o.ns
    });
  }

  function ball() {
    const rows = ['..wwww..', '.wwkkww.', 'wwkkkkwg', 'wwwkkwwg', 'wkwwwwgg', 'wkkwwwgg', '.wkwwgg.', '..gggg..'];
    const pal = { w: '#f6f6f6', k: '#26262e', g: '#b9bccb' };
    const h = rows.length, w = rows[0].length, Wd = w + 2, Hd = h + 2, c = document.createElement('canvas');
    c.width = Wd; c.height = Hd;
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = rows[y][x]; if (ch !== '.' && pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x + 1, y + 1, 1, 1); }
    }
    const im = g.getImageData(0, 0, Wd, Hd), d = im.data, so = new Uint8Array(Wd * Hd);
    for (let i = 0; i < Wd * Hd; i++) so[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
      const i = y * Wd + x; if (so[i]) continue;
      if ((x > 0 && so[i - 1]) || (x < Wd - 1 && so[i + 1]) || (y > 0 && so[i - Wd]) || (y < Hd - 1 && so[i + Wd])) {
        d[i * 4] = 18; d[i * 4 + 1] = 14; d[i * 4 + 2] = 24; d[i * 4 + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0); return c;
  }

  window.PixelStriker = {
    SKINS: SKINS,
    HAIRS: HAIRS,
    TAU: TAU,
    shade: shade,
    colorOf: colorOf,
    model: model,
    fin: fin,
    hi: hi,
    sprite: sprite,
    draw: draw,
    drawScaled: drawScaled,
    ball: ball
  };
})();

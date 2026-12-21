/* ==========================================================================
   Vantage FC - goalcelebrations.js
   --------------------------------------------------------------------------
   The seven goal celebrations from Pixel Striker FC - Goal Celebrations.html.

   Like lastminutewinner.js this is a PURE renderer: PSMatch owns the goal clock
   and calls goalCelebrationsDraw(g, t, opts) each frame. The renderer draws
   straight into the match's 480x270 canvas.

   opts = {
     index, team, home, away, kitHome, kitHomeShorts, kitAway, kitAwayShorts,
     scoreA, scoreB, minute, scorerName, scorerSkin, scorerHair
   }
   ========================================================================== */
(function () {
  "use strict";

  const W = 480, H = 270, WW = 640, TAU = Math.PI * 2, PI = Math.PI;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const ez = u => u * u * (3 - 2 * u);
  const lerp = (a, b, u) => a + (b - a) * u;
  function rng(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  const PS = window.PixelStriker;
  if (!PS) {
    window.goalCelebrationsDraw = function () {};
    window.GOAL_CELEBRATIONS_END = 10.4;
    window.GOAL_CELEBRATIONS_COUNT = 7;
    return;
  }

  const F = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110', '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001110', '-': '000000111000000', "'": '010010000000000', '#': '101111101111101', '!': '010010010000010', '?': '110001010000010', '.': '000000000000010', ':': '000010000010000', '%': '101001010100101', '+': '000010111010000', '/': '001001010100100' };
  function txt(g, str, x, y, col, s, al, sh) {
    str = String(str).toUpperCase();
    const w = str.length * 4 * s - s; x = Math.round(al === 'c' ? x - w / 2 : al === 'r' ? x - w : x); y = Math.round(y);
    for (const pair of sh ? [[sh, s], [col, 0]] : [[col, 0]]) {
      const c = pair[0], o = pair[1];
      g.fillStyle = c; g.beginPath();
      for (let i = 0; i < str.length; i++) {
        const gl = F[str[i]]; if (!gl) continue;
        for (let k = 0; k < 15; k++) if (gl[k] === '1') g.rect(x + o + i * 4 * s + (k % 3) * s, y + o + ((k / 3) | 0) * s, s, s);
      }
      g.fill();
    }
  }

  function txtFit(g, str, x, y, col, s, al, sh, maxW) {
    str = String(str).toUpperCase();
    const fit = Math.max(1, Math.min(s, Math.floor((maxW + 1) / (4 * Math.max(1, str.length)))));
    txt(g, str, x, y, col, fit, al, sh);
  }

  function mk(rows, pal) {
    const h = rows.length, w = rows[0].length, Wd = w + 2, Hd = h + 2, c = document.createElement('canvas');
    c.width = Wd; c.height = Hd;
    const g = c.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ch = rows[y][x]; if (ch !== '.' && pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x + 1, y + 1, 1, 1); } }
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

  const BD = ['..hhhh..', '.hhhhhh.', '.hssssh.', '.sesses.', '..ssss..', '.kkkkkk.', 'skkkkkks', 'skkkkkks', '.kkkkkk.', '.pppppp.'];
  const BS = ['..hhhh..', '.hhhhhh.', '.hhhsss.', '.hhhsse.', '..hsss..', '.kkkkkk.', '.kkkkks.', '.kkkkks.', '.kkkkkk.', '.pppppp.'];
  const LS = { 0: ['..pppp..', '..oooo..', '..oooo..', '..bbbbb.'], 1: ['..pppp..', '.oo..oo.', '.oo..oo.', '.bbb.bbb'], 3: ['..pppp..', '..oo.oo.', '..oo.oo.', '..bbbbbb'] };
  const pad = (a, n) => a.map(s => '.'.repeat(n) + s + '.'.repeat(n));
  const legsFB = fr => {
    const n = ['p', 'o', 'o', 'b'], l = ['p', 'o', 'b', '.'], r = [];
    for (let i = 0; i < 4; i++) { const a = fr === 1 ? l[i] : n[i], b = fr === 3 ? l[i] : n[i]; r.push('.' + a + a + '..' + b + b + '.'); }
    return r;
  };
  const WB = (() => {
    const r = BD.map(s => ('...' + s + '...').split(''));
    r[6] = 'sskkkkkkkkkkss'.split(''); r[7] = '...kkkkkkkk...'.split('');
    return r.map(a => a.join('')).concat(pad(legsFB(0), 3));
  })();
  const FU = (() => {
    const r = BD.slice(0, 9).map(s => ('.' + s + '.').split(''));
    for (const i of [6, 7]) { r[i][1] = '.'; r[i][8] = '.'; }
    for (let i = 0; i <= 5; i++) { r[i][1] = i ? 'k' : 's'; r[i][8] = i ? 'k' : 's'; }
    return r.map(a => a.join(''));
  })();
  function rowsFor(p) {
    if (p === 'f' || p === 'f1' || p === 'f3') return BD.concat(legsFB(+p[1] || 0));
    if (p === 'w') return WB;
    if (p === 'Fd') return BD.slice(0, 9);
    if (p === 'Fu') return FU;
    if (p === 'u') return FU.concat(pad([BD[9]].concat(legsFB(0)), 1));
    if (p === 'kn') return BD.concat(['.oooooo.', '.bbbbbb.']);
    if (p === 'ku') return FU.concat(pad([BD[9], '.oooooo.', '.bbbbbb.'], 1));
    return BS.concat(LS[+p[1]]);
  }

  const SKINS = ['#f6d1a8', '#e8b98a', '#c98f5f', '#9b6a43', '#6b4328'];
  const HAIRS = ['#1b1410', '#3b2412', '#7a4a21', '#d8b25a', '#b5452c', '#d9d9d9'];
  let KITS = [{ t: 'PIXEL FC', s: '#2f6fe4', p: '#f2f2f2' }, { t: 'RETRO UTD', s: '#d83a3a', p: '#f2f2f2' }];
  let kitKey = null;
  function ensureKits(opts) {
    const key = [opts.home, opts.away, opts.kitHome, opts.kitHomeShorts, opts.kitAway, opts.kitAwayShorts].join('|');
    if (key === kitKey) return;
    KITS = [
      { t: opts.home || 'HOME', s: opts.kitHome || '#2f6fe4', p: opts.kitHomeShorts || '#f2f2f2' },
      { t: opts.away || 'AWAY', s: opts.kitAway || '#d83a3a', p: opts.kitAwayShorts || '#f2f2f2' }
    ];
    kitKey = key;
  }
  const kitOf = k => k === 'a' ? KITS[1] : KITS[0];
  const SC = new Map();
  function spr(a, pose, kk) {
    return PS.sprite(a, kitOf(kk), pose);
  }

  const cc = ['#d94f4f', '#e8c24a', '#4a90d9', '#e8e8e8', '#7bd96a', '#c86ad9', '#e8914a', '#9ad9d6'];
  function crowd(g, R, x0, y0, x1, y1, p) {
    for (let y = y0; y < y1; y += 4) for (let x = x0 + ((y & 4) ? 2 : 0); x < x1; x += 4) if (R() < p) {
      g.fillStyle = cc[(R() * 8) | 0]; g.fillRect(x, y, 2, 2);
    }
  }
  function ads(g, w, y, h) {
    const ad = ['PIXEL', 'RETRO', 'BYTE', 'VOXEL', 'ARCADE', 'SPRITE'], ac = ['#c8321f', '#1f5fc8', '#e8b81f', '#1f9a5a', '#8a3fc8', '#e8701f'];
    for (let x = 0, i = 0; x < w; x += 80, i++) {
      g.fillStyle = ac[i % 6]; g.fillRect(x, y, 80, h);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 78, y, 2, h);
      txt(g, ad[i % 6], x + 40, y + (h - 5 >> 1), '#fff', 1, 'c');
    }
  }
  const bgW = (() => {
    const c = document.createElement('canvas'); c.width = WW; c.height = H;
    const g = c.getContext('2d'), R = rng(3);
    g.fillStyle = '#0b0e17'; g.fillRect(0, 0, WW, 128);
    for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(40,55,95,' + (.06 * k).toFixed(2) + ')'; g.fillRect(0, k * 6, WW, 6); }
    crowd(g, R, 0, 40, WW, 112, .4);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 40, WW, 12);
    for (const x of [80, 300, 520]) {
      g.fillStyle = 'rgba(255,250,220,.5)'; g.fillRect(x - 6, 8, 12, 5);
      g.fillStyle = 'rgba(255,250,220,.06)'; g.beginPath();
      g.moveTo(x - 8, 12); g.lineTo(x + 8, 12); g.lineTo(x + 70, 128); g.lineTo(x - 70, 128); g.fill();
    }
    ads(g, WW, 114, 14);
    for (let x = 0, k = 0; x < WW; x += 40, k++) { g.fillStyle = k & 1 ? '#2f7a33' : '#37873c'; g.fillRect(x, 128, 40, H - 128); }
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 134, WW, 1); g.fillRect(0, 246, WW, 1); g.fillRect(320, 134, 1, 113); g.fillRect(520, 134, 1, 113);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(320.5, 190.5, 44, 18, 0, 0, TAU); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(319, 189, 3, 3);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 247, WW, 23);
    g.fillStyle = 'rgba(255,255,255,.18)';
    for (let y = 152; y < 216; y += 4) g.fillRect(598, y, 42, 1);
    for (let x = 600; x < WW; x += 4) g.fillRect(x, 152, 1, 64);
    g.fillStyle = '#f4f4f4'; g.fillRect(596, 150, 2, 66); g.fillRect(596, 150, 44, 2);
    return c;
  })();

  const fans = [];
  (() => {
    const r = rng(77);
    [58, 84, 110].forEach((y, ri) => {
      for (let x = 8 + (ri & 1) * 11; x < WW; x += 22) {
        fans.push({ x: x + ((r() * 5) | 0), y: y, kk: x < 320 ? 'h' : 'a', a: [(r() * 5) | 0, (r() * 6) | 0], ph: r() * 6 });
      }
    });
  })();
  function drawFans(T) {
    for (const f of fans) {
      const j = Math.round(Math.abs(Math.sin(T * 8 + f.ph)) * 3);
      const s = spr(f.a, Math.sin(T * 8 + f.ph) > -.3 ? 'Fu' : 'Fd', f.kk);
      ctx.drawImage(s, Math.round(f.x - s.width / 2), f.y - s.height - j, s.width, s.height);
    }
  }

  function bub(x, y, s) {
    const w = s.length * 4 + 7; x = Math.round(x - w / 2); y = Math.round(y);
    ctx.fillStyle = '#120e18'; ctx.fillRect(x - 1, y - 1, w + 2, 11); ctx.fillRect(Math.round(x + w / 2 - 2), y + 10, 5, 3);
    ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, 9); ctx.fillRect(Math.round(x + w / 2 - 1), y + 9, 3, 3);
    txt(ctx, s, x + 3, y + 2, '#10141f', 1);
  }
  function P(a, pose, kk, x, y, sc, o) {
    o = o || {};
    PS.draw(ctx, a, kitOf(kk), pose, x, y, sc, Object.assign({}, o, { vs: o.vs === undefined ? VS : o.vs }));
  }
  let LIST = [];
  const Q = (a, p, k, x, y, sc, o) => LIST.push({ y: (o && o.gy) || y, f: () => P(a, p, k, x, y, sc, o) });
  const B = (x, y, s) => LIST.push({ y: 999, f: () => bub(x, y, s) });
  const flush = () => { LIST.sort((a, b) => a.y - b.y); for (const e of LIST) e.f(); LIST = []; };
  const rn = (t, i) => 'R' + (((Math.floor(t * 19 + (i || 0) * 3)) % 8 + 8) % 8);
  const MATES = [[0, 1], [3, 2], [1, 4], [4, 3], [2, 0], [0, 5]];
  let VS = 1;
  function shk(T, amp) {
    amp = amp === undefined ? 1 : amp;
    return [(Math.sin(T * 9.1) * 1.2 + Math.sin(T * 17.3 + 1) * .7 + Math.sin(T * 29) * .3) * amp,
      (Math.sin(T * 8.3 + 2) * 1.2 + Math.sin(T * 19.1) * .6 + Math.sin(T * 27 + 4) * .3) * amp,
      Math.sin(T * 5.7) * .004 * amp];
  }
  function world(cx, cy, z, T, roll, amp) {
    const s = shk(T, amp), rl = (roll || 0) + s[2], zz = z * (1 + Math.abs(rl) * 2.5 + .012);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.translate(240 + s[0], 135 + s[1]); ctx.rotate(rl); ctx.scale(zz, zz); ctx.translate(-(cx + W / z / 2), -(cy + H / z / 2));
    ctx.drawImage(bgW, 0, 0); drawFans(T);
  }
  function blades(off) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let x = -4; x < W + 4; x += 3) {
      const k = Math.floor((x + off * 1.8) / 3), n = Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1, h = 5 + ((n * (12 + (Math.sin(k * .17) + 1) * 5)) | 0);
      ctx.fillStyle = k & 1 ? '#2f7a33' : '#1f5a26'; ctx.fillRect(x, H - h, 3, h); ctx.fillStyle = '#4aa84a'; ctx.fillRect(x + 1, H - h - 2, 1, 2);
    }
    ctx.fillStyle = '#123a18'; ctx.fillRect(0, H - 5, W, 5);
  }

  const sx0 = t => t < 3 ? lerp(590, 380, t / 3) : 380 - 45 * (1 - Math.pow(1 - seg(t, 3, 4.6), 2));
  const xj = t => t < 1.8 ? lerp(560, 430, t / 1.8) : t < 3 ? 430 - 18 * seg(t, 1.8, 3) : 412;
  const xa = t => lerp(580, 60, seg(t, 0, 6));
  const BEAMS = ['#ff3d7f', '#3dd5ff', '#ffe45e', '#7bff6a'];
  const CAPS = [
    'SLIDES ON HIS KNEES',
    'STARTS THE DOG PILE',
    'FLIPS FOR JOY',
    'STARTS THE SHUFFLE',
    'LEAPS AND SPINS IN MID AIR',
    'TAKES OFF WITH THE SQUAD',
    'LINES UP THE HIGH FIVES'
  ];
  const CEL = [
    { n: 'KNEE SLIDE', cap: CAPS[0], a: [1, 1],
      cam: t => {
        if (t < 2.6) return [lerp(385, 372, t / 2.6), 121, 2.6, .05, 1.7, 1.12];
        if (t < 4.4) return [clamp(sx0(t - .2) - 110, 0, 400), 115, 2, -.025, .9, 1];
        const u = ez(seg(t, 4.4, 6)); return [lerp(225, 135, u), lerp(115, 40, u), lerp(2, 1.2, u), lerp(-.025, 0, u), .8, 1];
      },
      cuts: [2.6, 4.4, 3.0],
      fg(t, a) { const u = seg(t, 1.3, 2.3); if (u > 0 && u < 1) fgRun(MATES[5], lerp(600, -120, u), t, a); },
      draw(t) {
        const x = sx0(t), y = 210, sl = t >= 3;
        if (sl && t < 5) for (let i = 0; i < 12; i++) { const g = ((t - 3) * 2.5 + i * .17) % 1; LIST.push({ y: y + 1, f: () => { ctx.fillStyle = i & 1 ? '#5fb84f' : '#d9f0c8'; ctx.fillRect(Math.round(x + 8 + i * 2 + g * 14), Math.round(y - 3 - Math.sin(g * PI) * (6 + i % 4 * 3)), 2, 2); } }); }
        for (let i = 0; i < 4; i++) { const u = seg(t, .3 + i * .15, 4.2); Q(MATES[i], u < 1 ? rn(t, i) : 'u', MK, lerp(610 + i * 16, 330 + i * 36, u), 186 + i * 11, 3, { fl: true, z: u < 1 ? 0 : Math.abs(Math.sin(t * 5 + i)) * 5 }); }
        Q(this.a, sl ? (t < 4.4 ? 'kn' : 'ku') : rn(t), MK, x, y, 3, { fl: true, rot: sl && t < 4.4 ? -.5 * (1 - seg(t, 3.8, 4.4)) : 0 });
        if (t > 4.6) B(x, y - 66, 'YESSS!');
      } },
    { n: 'DOG PILE', cap: CAPS[1], a: [3, 3],
      cam: t => {
        if (t < 2.2) return [lerp(430, 440, t / 2.2), 140, 2.4, -.04, 1.6, 1.1];
        if (t >= 3.2 && t < 5.4) return [455, 150, 2.6, .05, 1.4, 1.12];
        const u = ez(seg(t, 0, 6)); return [lerp(330, 350, u), lerp(80, 92, u), lerp(1.5, 1.75, u), 0, .9, 1];
      },
      cuts: [2.2, 3.2, 5.4, 2.5, 3, 3.5, 4, 4.5, 5],
      draw(t) {
        const TA = i => 2.5 + i * .5, SL = [590, 598, 606, 590, 598, 606], SY = i => 232 + (i % 2 ? 3 : -3), RF = i => (i % 2 ? 1 : -1) * (1.2 + i * .08);
        const E = i => { let e = 0; for (let j = i + 1; j < 6; j++) { const d = t - TA(j); if (d > 0) e += Math.exp(-d * 7); } return Math.min(e, 1.5); };
        LIST.push({ y: 0, f: () => { ctx.fillStyle = '#ddd'; ctx.fillRect(612, 206, 1, 32); ctx.fillStyle = '#ffe45e'; ctx.fillRect(613, 206, 7, 5); } });
        const u = seg(t, 0, 1.4), fall = ez(seg(t, TA(0) - .1, TA(0) + .45));
        Q(this.a, t < 1.4 ? rn(t) : t < TA(0) - .1 ? 'u' : 'w', MK, (t < 1.4 ? lerp(540, 600, u) : 600) + Math.sin(t * 40) * 1.3 * E(-1), lerp(190, 232, u), 3, { z: t > 1.4 && t < TA(0) ? Math.abs(Math.sin((t - 1.4) * 7)) * 5 : 0, rot: 1.5 * fall, gy: 226, ns: fall > .5 });
        for (let i = 0; i < 6; i++) {
          const ta = TA(i), tj = ta - .6, sx = SL[i], sy = SY(i), fz = (i >> 1) * 7, rf = RF(i), tx0 = sx - 38, y0 = 176 + (i * 11) % 36, ty0 = sy - 4;
          if (t < tj - 1.7) continue;
          if (t < tj - .14) { const r = seg(t, tj - 1.7, tj - .14); Q(MATES[i], rn(t, i), MK, lerp(330, tx0, r), lerp(y0, ty0, r), 3); }
          else if (t < tj) Q(MATES[i], 'f', MK, tx0, ty0, 3, { sq: .22 * seg(t, tj - .14, tj) });
          else if (t < ta) { const v = (t - tj) / .6; Q(MATES[i], v < .5 ? 'u' : 'w', MK, lerp(tx0, sx, v), lerp(ty0, sy, v), 3, { z: fz * v * v + Math.sin(v * PI) * 24, rot: rf * ez(seg(v, .25, 1)), sq: -.14 * Math.max(0, 1 - v / .25), gy: sy + i + 8 }); }
          else { const lt = t - ta, dc = Math.max(0, 1 - lt / .4); Q(MATES[i], i % 2 ? 'w' : 'f', MK, sx + Math.sin(t * 40 + i) * 1.3 * E(i), sy, 3, { rot: rf + Math.sin(lt * 20) * .08 * dc, z: fz + Math.abs(Math.sin(lt * 13)) * 3 * dc, sq: .22 * Math.max(0, 1 - lt / .28) * Math.abs(Math.cos(lt * 16)), gy: 230 + i, ns: 1 }); if (lt < .5) LIST.push({ y: 234, f: () => { ctx.fillStyle = 'rgba(222,205,160,' + (1 - lt / .5).toFixed(2) + ')'; const r = lt * 46; for (let k = 0; k < 8; k++) { const an = k / 8 * TAU, sz = Math.round(2 + (1 - lt * 2) * 2); ctx.fillRect(Math.round(sx + Math.cos(an) * r), Math.round(233 - Math.abs(Math.sin(an)) * r * .5), sz, sz); } } }); }
        }
        if (t > 5.2) B(598, 150, 'MY RIBS');
      } },
    { n: 'BACKFLIP', cap: CAPS[2], a: [2, 3],
      cam: t => {
        if (t < 1.6) return [lerp(380, 372, t / 1.6), 117, 2.6, .05, 1.6, 1.12];
        if (t < 3) { const u = ez(seg(t, 1.6, 3)); return [lerp(325, 335, u), 100, lerp(2.4, 2.8, u), lerp(-.03, 0, u), 1, 1]; }
        const u = ez(seg(t, 3, 6)); return [lerp(320, 290, u), lerp(100, 20, u), lerp(2.4, 1.4, u), 0, .9, 1];
      },
      cuts: [1.6, 3, 2.7],
      draw(t) {
        const u = seg(t, 1.6, 2.7), run = t < 1.6, x = run ? lerp(530, 420, t / 1.6) : 420 - 26 * u;
        for (let i = 0; i < 3; i++) Q(MATES[i + 1], t > 1.9 && (((t * 3) | 0) + i & 1) ? 'u' : 'f', MK, 340 + i * 26, [212, 200, 208][i], 3);
        Q(this.a, run ? rn(t) : (t < 2.7 ? 'f' : 'u'), MK, x, 205, 3, { fl: run, rot: t < 2.7 && !run ? -u * TAU : 0, z: run ? 0 : (t < 2.7 ? Math.sin(u * PI) * 38 : Math.abs(Math.sin(t * 6)) * 3) });
        const FX = [360, 450, 400, 500], FY = [55, 45, 70, 52];
        for (let k = 0; k < 4; k++) { const v = t - (2.6 + k * .8); if (v > 0 && v < 1.3) LIST.push({ y: 0, f: () => { ctx.globalAlpha = 1 - v / 1.3; ctx.fillStyle = BEAMS[k]; for (let i = 0; i < 16; i++) { const an = i / 16 * TAU, r = 6 + v * 38; ctx.fillRect(Math.round(FX[k] + Math.cos(an) * r), Math.round(FY[k] + Math.sin(an) * r + v * v * 14), 2, 2); } ctx.globalAlpha = 1; } }); }
      } },
    { n: 'THE SHUFFLE', cap: CAPS[3], a: [3, 0],
      cam: t => {
        if (t < 2) return [lerp(330, 322, t / 2), 110, 2.3, .05, 1.5, 1.12];
        if (t < 4.5) { const u = ez(seg(t, 2, 4.5)); return [lerp(318, 345, u), lerp(100, 95, u), lerp(1.8, 2.1, u), lerp(-.03, .03, u), 1, 1]; }
        const u = ez(seg(t, 4.5, 5.3)); return [lerp(345, 370, u), lerp(95, 129, u), lerp(2.1, 3.4, u), 0, 1.1, 1];
      },
      cuts: [2, 4.5],
      draw(t) {
        const b = t * 2.4, bi = Math.floor(b), f = b % 1, PS = ['u', 'f', 'w', 'f'];
        [380, 410, 440, 470, 500].forEach((x, i) => { const m = i === 2; Q(m ? this.a : MATES[i], PS[(bi + (i % 2) * 2) % 4], MK, x, 206, m ? 4 : 3, { z: f < .3 ? 3 : 0 }); });
        if (t > .4) B(440, 126, ['SHAKE!', 'LEFT!', 'RIGHT!', 'POSE!'][bi % 4]);
      },
      fx(t) { ctx.globalAlpha = .1; BEAMS.forEach((c, k) => { const sw = Math.sin(t * 3 + k * 1.7) * 50, x = 60 + k * 120; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 40 + sw, H); ctx.lineTo(x + 40 + sw, H); ctx.fill(); }); ctx.globalAlpha = 1; } },
    { n: 'BIG LEAP', cap: CAPS[4], a: [4, 4],
      cam: t => {
        if (t < 1.8) return [lerp(390, 382, t / 1.8), 117, 2.6, .05, 1.6, 1.12];
        const a = ez(seg(t, 1.8, 3.4)), b = ez(seg(t, 3.4, 4.8)), z = lerp(lerp(1.5, 2.2, a), 1.7, b), x = xj(t);
        return [clamp(x - W / z / 2, 0, 640 - W / z), lerp(lerp(70, 110, a), 45, b), z, lerp(-.04, 0, a), 1, 1];
      },
      cuts: [1.8, 3.0],
      draw(t) {
        const x = xj(t), u = seg(t, 1.8, 3), air = t > 1.8 && t < 3;
        for (let i = 0; i < 3; i++) { const m = seg(t, .5 + i * .2, 3.6); Q(MATES[i], m < 1 ? rn(t, i) : 'u', MK, lerp(640, 470 + i * 24, m), 200 + i * 8, 3, { fl: true, z: m < 1 ? 0 : Math.abs(Math.sin(t * 5 + i)) * 5 }); }
        Q(this.a, t < 1.8 ? rn(t) : air ? 'u' : 'w', MK, x, 205, 3, { fl: t < 1.8, sx: air ? -Math.cos(u * PI) : undefined, z: air ? Math.sin(u * PI) * 42 : 0 });
        if (t > 3) {
          const r = (t - 3) * 60;
          LIST.push({ y: 0, f: () => { ctx.strokeStyle = 'rgba(255,255,255,' + clamp(1 - (t - 3) / 1.2, 0, 1) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, 206, r, r * .3, 0, 0, TAU); ctx.stroke(); } });
          B(x - 90, 52, 'OLE'); B(x, 38, 'OLE OLE'); B(x + 90, 52, 'OLE');
        }
      } },
    { n: 'AIRPLANE', cap: CAPS[5], a: [0, 5],
      cam: t => {
        if (t < 2) return [clamp(xa(t - .3) - 110, 0, 430), 135, 2.4, .04, 1.6, 1.1];
        if (t < 4.5) return [clamp(xa(t) - 200, 0, 297), 60, 1.4, 0, .9, 1];
        const u = ez(seg(t, 4.5, 6)); return [clamp(xa(t) - 200, 0, lerp(297, 183, u)), lerp(60, 10, u), lerp(1.4, 1.05, u), 0, .9, 1];
      },
      cuts: [2, 4.5],
      draw(t) {
        const x = xa(t);
        LIST.push({ y: 0, f: () => { ctx.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 14; i++) ctx.fillRect(((i * 97 - t * 260) % 700 + 700) % 700, 130 + (i * 29) % 110, 14 + i % 3 * 6, 1); } });
        [[26, -14], [26, 14], [52, -26], [52, 26]].forEach((o, i) => Q(MATES[i], 'w', MK, x + o[0], 205 + o[1], 3, { z: Math.abs(Math.sin(t * 6 + i)) * 2 }));
        Q(this.a, 'w', MK, x, 205, 3, { z: Math.abs(Math.sin(t * 6)) * 3 });
        if (t > .8 && t < 3) B(x, 140, 'NEEEOWWW!');
      } },
    { n: 'HIGH FIVES', cap: CAPS[6], a: [2, 2],
      cam: t => {
        if (t < 2.2) return [lerp(425, 418, t / 2.2), 126, 2.6, .05, 1.6, 1.1];
        if (t < 5) return [clamp(lerp(580, 250, seg(t, 0, 5)) - 120, 0, 400), 85, 2, -.02, 1, 1];
        const u = ez(seg(t, 5, 6)); return [lerp(130, 90, u), lerp(85, 65, u), lerp(2, 1.5, u), 0, .9, 1];
      },
      cuts: [2.2, 5],
      draw(t) {
        const x = lerp(580, 250, seg(t, 0, 5)), MX = [520, 470, 420, 370, 320, 270], MY = [200, 212, 203, 214, 201, 210];
        MX.forEach((mx, i) => {
          const d = Math.abs(x - mx), hit = d < 26;
          Q(MATES[i], hit ? 'u' : 'f', MK, mx, MY[i], 3, { z: hit ? 3 : Math.abs(Math.sin(t * 4 + i)) * 1.5 });
          if (d < 14) LIST.push({ y: 999, f: () => { ctx.fillStyle = '#ffe45e'; const sy = 150 - (i % 2) * 4; ctx.fillRect(Math.round(mx + 8), sy, 2, 8); ctx.fillRect(Math.round(mx + 5), sy + 3, 8, 2); ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(mx + 8), sy + 3, 2, 2); } });
        });
        Q(this.a, t < 5 ? rn(t * .8) : 'u', MK, x, 207, 3, { fl: t < 5, z: t < 5 ? 0 : Math.abs(Math.sin(t * 6)) * 3 });
        if (t > .4 && t < 2) B(x, 134, 'THANKS LADS!');
        if (t > 5) B(MX[5], 138, 'WHAT A GOAL!');
      } }
  ];
  function fgRun(a, x, t, amp) {
    const s = shk(T, amp * 2.2), f = Math.floor(t * 19), sp = spr(a, 'R' + ((f % 8 + 8) % 8), 'h'), sc = 5, w = sp.width * sc, h = sp.height * sc;
    for (let k = 3; k >= 0; k--) { ctx.save(); ctx.globalAlpha = k ? .22 / k : 1; ctx.translate(Math.round(x + k * 30 + s[0]), Math.round(312 + s[1])); ctx.scale(-1, 1); ctx.drawImage(sp, -w / 2, -h, w, h); ctx.restore(); }
  }

  const SH = [0, 1.6, 7.6, 10], END = 10.4, NAMES = ['THE GOAL', 'CELEBRATION', 'GOAL CARD'];
  let ctx = null, T = 0, CI = 0, MK = 'h', OK = 'a', SCORE = [0, 0], GOAL_TEAM = 0, MINUTE = "90'", SCORER = 'GOALSCORER', SCORER_A = [SKINS[0], HAIRS[0]];

  function goalShot(t, c) {
    world(lerp(372, 415, t / 1.6), 95, lerp(1.8, 2.25, ez(t / 1.6)), T, 0, 1 + (t > .7 ? 3 * Math.exp(-(t - .7) * 7) : 0));
    Q(c.a, t < .3 ? 'R2' : 'R5', MK, 455, 205, 3);
    Q([3, 2], 'w', OK, 612, 212, 3, { rot: -seg(t, .25, .8) * 1.3, z: seg(t, .25, .6) * 10 });
    flush();
    const u = seg(t, .1, .7), bx = t < .1 ? 468 : lerp(470, 618, u);
    const by = t < .7 ? lerp(200, 184, u) - Math.sin(u * PI) * 10 : Math.min(210, 188 + (t - .7) * 40);
    if (t >= .1 && t < .7) for (let k = 1; k < 4; k++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (.4 - k * .1) + ')';
      ctx.fillRect(Math.round(bx - k * 9 - 2), Math.round(by - 2 + k), 4, 4);
    }
    ctx.fillStyle = '#120e18'; ctx.fillRect(Math.round(bx) - 3, Math.round(by) - 3, 6, 6);
    ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(bx) - 2, Math.round(by) - 2, 4, 4);
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    const bl = t > .7 ? Math.max(0, 1 - (t - .7) * 2.2) * 7 : 0;
    for (let y = 152; y < 216; y += 4) { const o = bl * (1 - Math.min(1, Math.abs(y - by) / 36)); ctx.fillRect(Math.round(598 + o), y, 42, 1); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (t > .7) {
      const j = Math.round(Math.sin(t * 60) * 2);
      txt(ctx, 'GOAL!', 240 + j, 86, '#ffe45e', 9, 'c', '#6b3300');
      txtFit(ctx, c.who, 240, 168, '#fff', 3, 'c', '#000', 440);
    }
  }

  function card(t, c) {
    const h = KITS[0], a = KITS[1], u = ez(seg(t, 0, .6));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0a0e18'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = .25; ctx.fillStyle = h.s; ctx.fillRect(0, 0, 240, H); ctx.fillStyle = a.s; ctx.fillRect(240, 0, 240, H); ctx.globalAlpha = 1;
    txt(ctx, 'GOAL!', 240, 12, '#ffe45e', 5, 'c', '#6b3300');
    const s = spr(c.a, 'u', MK), k = 3;
    ctx.drawImage(s, 40, Math.round(lerp(290, 64, u)), s.width * k, s.height * k);
    txtFit(ctx, c.who, 190, 78, '#fff', 4, 'l', '#000', 280);
    txt(ctx, c.min + ' GOAL', 190, 108, '#ffe45e', 2, 'l', '#000');
    txt(ctx, h.t + ' ' + SCORE[0] + ' - ' + SCORE[1] + ' ' + a.t, 330, 146, '#fff', 1, 'c');
    txt(ctx, 'GOAL CELEBRATION', 330, 176, '#9fc3ad', 1, 'c');
    txt(ctx, 'WHAT A MOMENT', 330, 188, '#fff', 3, 'c', '#000');
    txt(ctx, 'VANTAGE FC', 240, 240, '#8fb7a0', 1, 'c');
  }

  function overlay(si, c, fl) {
    const home = KITS[0], away = KITS[1];
    const late = T >= .7;
    const sa = Math.max(0, SCORE[0] - (late ? 0 : GOAL_TEAM === 0 ? 1 : 0));
    const sb = Math.max(0, SCORE[1] - (late ? 0 : GOAL_TEAM === 1 ? 1 : 0));
    ctx.fillStyle = 'rgba(8,14,12,.82)'; ctx.fillRect(96, 3, 288, 17);
    ctx.fillStyle = home.s; ctx.fillRect(96, 3, 5, 17);
    ctx.fillStyle = away.s; ctx.fillRect(379, 3, 5, 17);
    txt(ctx, home.t, 106, 9, '#e8f3ec', 1); txt(ctx, away.t, 374, 9, '#e8f3ec', 1, 'r');
    txt(ctx, sa, 214, 5, '#fff', 2, 'c'); txt(ctx, '-', 240, 5, '#8fb7a0', 2, 'c'); txt(ctx, sb, 266, 5, '#fff', 2, 'c');
    ctx.fillStyle = 'rgba(8,14,12,.82)'; ctx.fillRect(216, 20, 48, 10); txt(ctx, c.min, 240, 23, '#ffe45e', 1, 'c');
    ctx.fillStyle = 'rgba(8,14,12,.82)'; ctx.fillRect(4, 3, 86, 14); txt(ctx, 'CAM ' + (si + 1) + ' ' + NAMES[si], 8, 6, '#ffe45e', 1);
    if (si < 2) {
      const msg = si ? c.cap : 'AND IT IS IN! WHAT A STRIKE';
      ctx.fillStyle = 'rgba(8,14,12,.82)'; ctx.fillRect(4, 236, msg.length * 4 + 14, 13);
      ctx.fillStyle = home.s; ctx.fillRect(4, 236, 4, 13); txt(ctx, msg, 13, 240, '#fff', 1);
    }
    for (let i = 0; i < CEL.length; i++) { ctx.fillStyle = i === CI ? '#ffe45e' : 'rgba(255,255,255,.3)'; ctx.fillRect(W - CEL.length * 9 - 1 + i * 9, 254, 7, 7); }
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(0, 266, W, 4);
    ctx.fillStyle = '#ffe45e'; ctx.fillRect(0, 266, Math.round(clamp(T / END, 0, 1) * W), 4);
    ctx.fillStyle = '#000'; for (const s of SH) ctx.fillRect(Math.round(s / END * W), 266, 1, 4);
    if (fl > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (fl / .14 * .7).toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
  }

  let _prevT = 0, _lastShot = -1, _flash = 0;
  function goalCelebrationsDraw(g, t, opts) {
    if (!g) return;
    opts = opts || {};
    t = Math.max(0, +t || 0);
    if (t < _prevT) { _prevT = 0; _lastShot = -1; _flash = 0; }
    let prev = _prevT;
    if (!_prevT) prev = -1;
    let dt = t - _prevT; if (!(dt > 0) || dt > .1) dt = 1 / 60;
    _prevT = t;

    ensureKits(opts);
    CI = ((opts.index | 0) % CEL.length + CEL.length) % CEL.length;
    GOAL_TEAM = opts.team === 1 ? 1 : 0;
    MK = GOAL_TEAM === 0 ? 'h' : 'a'; OK = GOAL_TEAM === 0 ? 'a' : 'h';
    SCORE = [Math.max(0, opts.scoreA | 0), Math.max(0, opts.scoreB | 0)];
    MINUTE = String(opts.minute == null ? "90'" : opts.minute);
    SCORER = String(opts.scorerName || 'GOALSCORER').toUpperCase().trim();
    SCORER_A = [opts.scorerSkin || SKINS[0], opts.scorerHair || HAIRS[0]];

    T = t;
    ctx = g;
    LIST = [];
    const c = CEL[CI];
    c.who = SCORER; c.min = MINUTE; c.a = SCORER_A;
    c.cap = SCORER + ' ' + CAPS[CI];

    const si = T < SH[1] ? 0 : T < SH[2] ? 1 : 2;
    if (si !== _lastShot) { _flash = .14; } else { _flash = Math.max(0, _flash - dt); }
    _lastShot = si;
    if (prev < .7 && T >= .7) _flash = .14;

    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (si === 0) goalShot(T, c);
    else if (si === 1) {
      const ct = T - SH[1], cm = c.cam(ct);
      let e = 0; (c.cuts || []).forEach(k => { const d = ct - k; if (d > 0) e += Math.exp(-d * 9); });
      const amp = (cm[4] === undefined ? 1 : cm[4]) + 2.5 * Math.min(e, 1);
      VS = cm[5] || 1;
      world(cm[0], cm[1], cm[2], T, cm[3], amp); c.draw(ct); flush(); VS = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0); if (c.fg) c.fg(ct, amp); if (cm[5] > 1.05) blades(cm[0] * cm[2]); if (c.fx) c.fx(ct);
    } else card(T - SH[2], c);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    overlay(si, c, _flash);
  }

  window.goalCelebrationsDraw = goalCelebrationsDraw;
  window.GOAL_CELEBRATIONS_END = END;
  window.GOAL_CELEBRATIONS_COUNT = CEL.length;
})();

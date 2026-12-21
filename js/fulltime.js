(function () {
  "use strict";

  var cv = document.getElementById("fullTimeCanvas");
  if (!cv) return;
  var ctx = cv.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  var W = 480, H = 270, WW = 640, TAU = Math.PI * 2, PI = Math.PI;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var ez = function (u) { return u * u * (3 - 2 * u); };
  var lerp = function (a, b, u) { return a + (b - a) * u; };
  function rng(s) { return function () { return (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }; }
  function nowMs() { return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(); }
  var PS = window.PixelStriker;

  var F = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
    E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
    I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111', '0': '111101101101111', '1': '010110010010111',
    '2': '110001010100111', '3': '110001010001110', '4': '101101111001001', '5': '111100110001110',
    '6': '011100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001110',
    '-': '000000111000000', "'": '010010000000000', '#': '101111101111101', '!': '010010010000010',
    '?': '110001010000010', '.': '000000000000010', ':': '000010000010000', '%': '101001010100101',
    '+': '000010111010000', '/': '001001010100100'
  };
  function txt(g, str, x, y, col, s, al, sh) {
    str = String(str).toUpperCase();
    var w = str.length * 4 * s - s;
    x = Math.round(al === 'c' ? x - w / 2 : al === 'r' ? x - w : x);
    y = Math.round(y);
    var layers = sh ? [[sh, s], [col, 0]] : [[col, 0]];
    for (var li = 0; li < layers.length; li++) {
      var c = layers[li][0], o = layers[li][1];
      g.fillStyle = c;
      g.beginPath();
      for (var i = 0; i < str.length; i++) {
        var gl = F[str[i]];
        if (!gl) continue;
        for (var k = 0; k < 15; k++) if (gl[k] === '1') g.rect(x + o + i * 4 * s + (k % 3) * s, y + o + ((k / 3) | 0) * s, s, s);
      }
      g.fill();
    }
  }
  function txtFit(g, str, x, y, col, s, al, sh, maxW) {
    str = String(str).toUpperCase();
    var fit = Math.max(1, Math.min(s, Math.floor((maxW + 1) / (4 * Math.max(1, str.length)))));
    txt(g, str, x, y, col, fit, al, sh);
  }
  function mk(rows, pal) {
    var h = rows.length, w = rows[0].length, Wd = w + 2, Hd = h + 2;
    var c = document.createElement('canvas');
    c.width = Wd; c.height = Hd;
    var g = c.getContext('2d');
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var ch = rows[y][x];
      if (ch !== '.' && pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x + 1, y + 1, 1, 1); }
    }
    var im = g.getImageData(0, 0, Wd, Hd), d = im.data, so = new Uint8Array(Wd * Hd);
    for (var i = 0; i < Wd * Hd; i++) so[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    for (var yy = 0; yy < Hd; yy++) for (var xx = 0; xx < Wd; xx++) {
      var idx = yy * Wd + xx;
      if (so[idx]) continue;
      if ((xx > 0 && so[idx - 1]) || (xx < Wd - 1 && so[idx + 1]) || (yy > 0 && so[idx - Wd]) || (yy < Hd - 1 && so[idx + Wd])) {
        d[idx * 4] = 18; d[idx * 4 + 1] = 14; d[idx * 4 + 2] = 24; d[idx * 4 + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  var BD = ['..hhhh..', '.hhhhhh.', '.hssssh.', '.sesses.', '..ssss..', '.kkkkkk.', 'skkkkkks', 'skkkkkks', '.kkkkkk.', '.pppppp.'];
  var BS = ['..hhhh..', '.hhhhhh.', '.hhhsss.', '.hhhsse.', '..hsss..', '.kkkkkk.', '.kkkkks.', '.kkkkks.', '.kkkkkk.', '.pppppp.'];
  var LS = {
    0: ['..pppp..', '..oooo..', '..oooo..', '..bbbbb.'],
    1: ['..pppp..', '.oo..oo.', '.oo..oo.', '.bbb.bbb'],
    3: ['..pppp..', '..oo.oo.', '..oo.oo.', '..bbbbbb']
  };
  var pad = function (a, n) { return a.map(function (s) { return '.'.repeat(n) + s + '.'.repeat(n); }); };
  var legsFB = function (fr) {
    var n = ['p', 'o', 'o', 'b'], l = ['p', 'o', 'b', '.'], r = [];
    for (var i = 0; i < 4; i++) {
      var a = fr === 1 ? l[i] : n[i], b = fr === 3 ? l[i] : n[i];
      r.push('.' + a + a + '..' + b + b + '.');
    }
    return r;
  };
  var WB = (function () {
    var r = BD.map(function (s) { return ('...' + s + '...').split(''); });
    r[6] = 'sskkkkkkkkkkss'.split('');
    r[7] = '...kkkkkkkk...'.split('');
    return r.map(function (a) { return a.join(''); }).concat(pad(legsFB(0), 3));
  })();
  var FU = (function () {
    var r = BD.slice(0, 9).map(function (s) { return ('.' + s + '.').split(''); });
    for (var i = 0; i < 6; i++) { r[i][1] = i ? 'k' : 's'; r[i][8] = i ? 'k' : 's'; }
    return r.map(function (a) { return a.join(''); });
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

  var KITS = [
    { t: 'HOME', badge: 'HOM', s: '#2f6fe4', p: '#f2f2f2' },
    { t: 'AWAY', badge: 'AWY', s: '#d83a3a', p: '#f2f2f2' },
    { t: 'REF', badge: 'REF', s: '#e8d020', p: '#15151a' }
  ];
  var kitOf = function (k) { return k === 'a' ? KITS[1] : k === 'r' ? KITS[2] : KITS[0]; };
  var SKINS = ['#f6d1a8', '#e8b98a', '#c98f5f', '#9b6a43', '#6b4328'];
  var HAIRS = ['#1b1410', '#3b2412', '#7a4a21', '#d8b25a', '#b5452c', '#d9d9d9'];
  var SC = new Map();
  function spr(a, pose, kk) {
    return PS ? PS.sprite(a, kitOf(kk), pose) : mk(rowsFor(pose), { h: HAIRS[a[1]], s: SKINS[a[0]], e: '#1a1420', k: kitOf(kk).s, p: kitOf(kk).p, o: kitOf(kk).s, b: '#15131c' });
  }

  var cc = ['#d94f4f', '#e8c24a', '#4a90d9', '#e8e8e8', '#7bd96a', '#c86ad9', '#e8914a', '#9ad9d6'];
  function crowd(g, R, x0, y0, x1, y1, p) {
    for (var y = y0; y < y1; y += 4) for (var x = x0 + ((y & 4) ? 2 : 0); x < x1; x += 4) {
      if (R() < p) { g.fillStyle = cc[(R() * 8) | 0]; g.fillRect(x, y, 2, 2); }
    }
  }
  function ads(g, w, y, h) {
    var ad = ['PIXEL', 'RETRO', 'BYTE', 'VOXEL', 'ARCADE', 'SPRITE'];
    var ac = ['#c8321f', '#1f5fc8', '#e8b81f', '#1f9a5a', '#8a3fc8', '#e8701f'];
    for (var x = 0, i = 0; x < w; x += 80, i++) {
      g.fillStyle = ac[i % 6]; g.fillRect(x, y, 80, h);
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 78, y, 2, h);
      txt(g, ad[i % 6], x + 40, y + ((h - 5) >> 1), '#fff', 1, 'c');
    }
  }
  var bgW = (function () {
    var c = document.createElement('canvas');
    c.width = WW; c.height = H;
    var g = c.getContext('2d'), R = rng(3);
    g.fillStyle = '#0b0e17'; g.fillRect(0, 0, WW, 128);
    for (var k = 0; k < 5; k++) {
      g.fillStyle = 'rgba(40,55,95,' + (0.06 * k).toFixed(2) + ')';
      g.fillRect(0, k * 6, WW, 6);
    }
    crowd(g, R, 0, 40, WW, 112, 0.4);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 40, WW, 12);
    for (var xi = 0, xs = [80, 300, 520]; xi < xs.length; xi++) {
      var x = xs[xi];
      g.fillStyle = 'rgba(255,250,220,.5)'; g.fillRect(x - 6, 8, 12, 5);
      g.fillStyle = 'rgba(255,250,220,.06)';
      g.beginPath(); g.moveTo(x - 8, 12); g.lineTo(x + 8, 12); g.lineTo(x + 70, 128); g.lineTo(x - 70, 128); g.fill();
    }
    ads(g, WW, 114, 14);
    for (var gx = 0, gi = 0; gx < WW; gx += 40, gi++) {
      g.fillStyle = gi & 1 ? '#2f7a33' : '#37873c';
      g.fillRect(gx, 128, 40, H - 128);
    }
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.fillRect(0, 134, WW, 1); g.fillRect(0, 246, WW, 1);
    g.fillRect(320, 134, 1, 113); g.fillRect(520, 134, 1, 113);
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.beginPath(); g.ellipse(320.5, 190.5, 44, 18, 0, 0, TAU); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(319, 189, 3, 3);
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 247, WW, 23);
    g.fillStyle = 'rgba(255,255,255,.18)';
    for (var y = 152; y < 216; y += 4) g.fillRect(598, y, 42, 1);
    for (var gx2 = 600; gx2 < WW; gx2 += 4) g.fillRect(gx2, 152, 1, 64);
    g.fillStyle = '#f4f4f4';
    g.fillRect(596, 150, 2, 66); g.fillRect(596, 150, 44, 2);
    return c;
  })();

  var fans = [];
  (function () {
    var r = rng(77);
    [58, 84, 110].forEach(function (y, ri) {
      for (var x = 8 + (ri & 1) * 11; x < WW; x += 22) {
        fans.push({ x: x + ((r() * 5) | 0), y: y, kk: x < 320 ? 'h' : 'a', a: [(r() * 5) | 0, (r() * 6) | 0], ph: r() * 6 });
      }
    });
  })();
  var PHASE = 0;
  function drawFans(T) {
    for (var i = 0; i < fans.length; i++) {
      var f = fans[i], L = f.x < 320;
      var amp = PHASE === 0 ? (L ? 3 : 0) : PHASE === 3 ? (L ? 3 : 1) : 1.5;
      var sn = Math.sin(T * (L ? 8 : 5) + f.ph);
      var j = Math.round(Math.abs(sn) * amp);
      var s = spr(f.a, amp > 1 && sn > -0.3 ? 'Fu' : 'Fd', f.kk);
      ctx.drawImage(s, Math.round(f.x - s.width / 2), f.y - s.height - j, s.width, s.height);
    }
  }
  function bub(x, y, s) {
    var w = s.length * 4 + 7;
    x = Math.round(x - w / 2); y = Math.round(y);
    ctx.fillStyle = '#120e18';
    ctx.fillRect(x - 1, y - 1, w + 2, 11);
    ctx.fillRect(Math.round(x + w / 2 - 2), y + 10, 5, 3);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, w, 9);
    ctx.fillRect(Math.round(x + w / 2 - 1), y + 9, 3, 3);
    txt(ctx, s, x + 3, y + 2, '#10141f', 1);
  }
  function P(a, pose, kk, x, y, sc, o) {
    o = o || {};
    if (PS) { PS.draw(ctx, a, kitOf(kk), pose, x, y, sc, Object.assign({}, o, { vs: o.vs === undefined ? VS : o.vs })); return; }
    var s = spr(a, pose, kk), w = s.width * sc, h = s.height * sc;
    ctx.globalAlpha = o.al === undefined ? 1 : o.al;
    if (!o.ns) {
      ctx.fillStyle = 'rgba(0,0,0,.28)';
      ctx.fillRect(Math.round(x - w * 0.4), Math.round(y - sc / 2), Math.round(w * 0.8), Math.round(sc * 1.3));
    }
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y - (o.z || 0)));
    if (o.sx !== undefined) ctx.scale(o.sx, 1); else if (o.fl) ctx.scale(-1, 1);
    if (o.rot) { ctx.translate(0, -h / 2); ctx.rotate(o.rot); ctx.translate(0, h / 2); }
    ctx.drawImage(s, -w / 2, -h, w, h);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  var LIST = [];
  var Q = function (a, p, k, x, y, sc, o) { LIST.push({ y: (o && o.gy) || y, f: function () { P(a, p, k, x, y, sc, o); } }); };
  var B = function (x, y, s) { LIST.push({ y: 999, f: function () { bub(x, y, s); } }); };
  var flush = function () { LIST.sort(function (a, b) { return a.y - b.y; }); for (var i = 0; i < LIST.length; i++) LIST[i].f(); LIST = []; };
  var rn = function (t, i) { return 'R' + ((((Math.floor(t * 19 + (i || 0) * 3)) % 8) + 8) % 8); };
  var MATES = [[0, 1], [3, 2], [1, 4], [4, 3], [2, 0], [0, 5]];
  var VS = 1;
  function shk(T, amp) {
    amp = amp === undefined ? 1 : amp;
    return [(Math.sin(T * 9.1) * 1.2 + Math.sin(T * 17.3 + 1) * .7 + Math.sin(T * 29) * .3) * amp,
      (Math.sin(T * 8.3 + 2) * 1.2 + Math.sin(T * 19.1) * .6 + Math.sin(T * 27 + 4) * .3) * amp,
      Math.sin(T * 5.7) * .004 * amp];
  }
  function world(cx, cy, z, T, roll, amp) {
    var s = shk(T, amp), rl = (roll || 0) + s[2], zz = z * (1 + Math.abs(rl) * 2.5 + .012);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(240 + s[0], 135 + s[1]);
    ctx.rotate(rl);
    ctx.scale(zz, zz);
    ctx.translate(-(cx + W / z / 2), -(cy + H / z / 2));
    ctx.drawImage(bgW, 0, 0);
    drawFans(T);
  }

  var ASP = [[0, 1], [3, 2], [1, 4], [4, 3], [2, 0]];
  var PSP = [[2, 5], [0, 3], [3, 1], [1, 0], [4, 2]];
  var END = 32, PH = [0, 6, 16, 26];
  var PN = ['THE PITCH', 'HANDSHAKES', 'TUNNEL', 'STADIUM'];
  var CAPTIONS = ['FULL TIME', 'PLAYERS SHAKE HANDS', 'DOWN THE TUNNEL', 'FULL TIME'];
  var GOALS = [[], []];
  var SCORE = [0, 0];
  var BALL = mk(['..wwww..', '.wwkkww.', 'wwkkkkwg', 'wwwkkwwg', 'wkwwwwgg', 'wkkwwwgg', '.wkwwgg.', '..gggg..'], { w: '#f6f6f6', k: '#26262e', g: '#b9bccb' });
  var wk = function (t, i) { return 'W' + ((((Math.floor(t * 12 + i * 3)) % 8) + 8) % 8); };
  var T = 0, last = 0, lastPh = -1, fl = 0;
  function cam0(t) {
    var z, cx;
    if (t < 6) { z = 1; cx = lerp(160, 100, ez(seg(t, 0, 6))); }
    else if (t < 16) { z = 1.3; cx = 110; }
    else if (t < 26) { z = 1.3; cx = lerp(200, 0, ez(seg(t, 16, 26))); }
    else { z = lerp(1.2, 1.5, seg(t, 26, 32)); cx = clamp(320 - W / z / 2, 0, WW - W / z); }
    return [cx, 206 - 150 / z, z];
  }
  function cam(t) {
    var c = cam0(t);
    if (t < 2.6) return [lerp(290, 315, t / 2.6), 125, 2.2, .045, 1.5, 1.1];
    if (t >= 6 && t < 11.5) return [lerp(190, 208, seg(t, 6, 11.5)), 125, 2.2, -.04, 1.5, 1.1];
    if (t >= 20 && t < 24) return [lerp(120, 0, seg(t, 20, 24)), 125, 2.2, .04, 1.5, 1.1];
    return [c[0], c[1], c[2], 0, .8, 1];
  }
  function scene(t) {
    if (t < 6) {
      ASP.forEach(function (a, i) {
        Q(a, 'u', 'h', [330, 365, 300, 405, 275][i], [198, 212, 206, 194, 216][i], 3, { z: Math.abs(Math.sin(t * 5 + i)) * 6 });
      });
      PSP.forEach(function (a, i) {
        Q(a, i % 2 ? 'kn' : 'f', 'a', [385, 425, 345, 455, 315][i], [204, 196, 214, 208, 190][i], 3, { fl: !!(i & 1) });
      });
      Q([2, 3], 'u', 'r', 320, 224, 3);
      if ((t > 0.2 && t < 1.4) || (t > 2 && t < 2.8)) B(320, 158, 'PHWEEET!');
    } else if (t < 16) {
      var u = t - 6, sp = 60;
      ASP.forEach(function (a, i) { Q(a, wk(t, i), 'h', 100 - 36 * i + sp * u, 204, 3); });
      PSP.forEach(function (a, j) { Q(a, wk(t, j), 'a', 490 + 36 * j - sp * u, 212, 3, { fl: true }); });
      Q([2, 3], 'f', 'r', 300, 226, 3);
      ASP.forEach(function (a, i) {
        PSP.forEach(function (b, j) {
          var xa = 100 - 36 * i + sp * u, xp = 490 + 36 * j - sp * u, d = xp - xa;
          if (d > 6 && d < 32) LIST.push({
            y: 999,
            f: function () {
              var my = 188, mx = (xa + xp) / 2;
              ctx.fillStyle = KITS[0].s; ctx.fillRect(Math.round(xa + 14), my, Math.max(0, Math.round(mx - xa - 14)), 2);
              ctx.fillStyle = KITS[1].s; ctx.fillRect(Math.round(mx), my, Math.max(0, Math.round(xp - 14 - mx)), 2);
              ctx.fillStyle = SKINS[a[0]]; ctx.fillRect(Math.round(mx - 3), my - 1, 3, 3);
              ctx.fillStyle = SKINS[b[0]]; ctx.fillRect(Math.round(mx), my - 1, 3, 3);
              if (d < 20) {
                ctx.fillStyle = '#ffe45e';
                ctx.fillRect(Math.round(mx - 1), my - 7, 2, 3);
                ctx.fillRect(Math.round(mx - 5), my - 4, 2, 2);
                ctx.fillRect(Math.round(mx + 4), my - 4, 2, 2);
              }
            }
          });
        });
      });
    } else if (t < 26) {
      var u2 = t - 16, YS = [196, 206, 200, 212, 204, 198, 208, 202, 214, 206];
      LIST.push({
        y: 0,
        f: function () {
          ctx.fillStyle = '#07090f'; ctx.fillRect(0, 142, 44, 70);
          ctx.fillStyle = '#161d2e'; ctx.fillRect(0, 150, 38, 62);
          ctx.fillStyle = '#2a3550'; ctx.fillRect(0, 150, 38, 2);
          txt(ctx, 'TUNNEL', 22, 134, '#ffe45e', 1, 'c');
        }
      });
      for (var k = 0; k < 10; k++) {
        var x = 300 + k * 16 - 44 * u2, a2 = k < 5 ? ASP[k] : PSP[k - 5];
        if (x > 12) Q(a2, wk(t, k), k < 5 ? 'h' : 'a', x, YS[k], 3, { fl: true, al: clamp((x - 12) / 26, 0, 1) });
      }
      var wx = u2 < 4 ? 250 : 250 - 44 * (u2 - 4);
      if (wx > 12) Q([3, 0], u2 < 4 ? 'u' : wk(t, 3), 'h', wx, 204, 3, { fl: true, z: u2 < 4 ? Math.abs(Math.sin(t * 5)) * 4 : 0, al: clamp((wx - 12) / 26, 0, 1) });
      var rx = 380 - 44 * u2;
      if (rx > 12) Q([2, 3], wk(t, 1), 'r', rx, 222, 3, { fl: true, al: clamp((rx - 12) / 26, 0, 1) });
    } else {
      var u3 = t - 26, R = rng(11);
      LIST.push({
        y: 0,
        f: function () {
          ctx.drawImage(BALL, 315, 195, 10, 10);
          var C = [KITS[0].s, '#f2f2f2', KITS[1].s, '#ffe45e'];
          for (var i = 0; i < 40; i++) {
            var x = R() * WW, y = ((u3 * 22 + R() * 260) % 230) - 10;
            ctx.fillStyle = C[i & 3];
            ctx.fillRect(Math.round(x + Math.sin(u3 * 2 + i) * 5), Math.round(y), 2, 3);
          }
        }
      });
    }
  }
  function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function panel() {
    var px = 70, py = 204 + (1 - ez(seg(T, 0.5, 1.8))) * 72, pw = 340, ph = 66;
    ctx.fillStyle = '#000'; ctx.fillRect(px, py, pw, ph + 10);
    ctx.fillStyle = '#5c5c5c'; ctx.fillRect(px + 3, py + 3, pw - 6, ph + 10);
    ctx.fillStyle = '#7d7d7d'; ctx.fillRect(px + pw / 2 - 1, py + 8, 3, ph - 14);
    [[px + 30, KITS[0], 0], [px + pw - 30, KITS[1], 1]].forEach(function (c) {
      ctx.fillStyle = '#000'; circ(c[0], py + 22, 15);
      ctx.fillStyle = c[1].s; circ(c[0], py + 22, 12);
      txt(ctx, c[1].badge, c[0], py + 17, '#fff', c[1].badge.length > 3 ? 1 : 2, 'c');
      txt(ctx, SCORE[c[2]], c[0], py + 40, '#fff', 4, 'c', '#222');
    });
    [[GOALS[0], px + 54], [GOALS[1], px + pw / 2 + 10]].forEach(function (entry) {
      var list = entry[0], x = entry[1];
      if (!list.length) { txt(ctx, 'NO GOALS', x, py + 14, '#c5cec8', 1, 'l', '#222'); return; }
      for (var i = 0; i < Math.min(3, list.length); i++) txt(ctx, list[i], x, py + 14 + i * 10, '#fff', 1, 'l', '#222');
      if (list.length > 3) txt(ctx, '+' + (list.length - 3) + ' MORE', x, py + 44, '#ffe45e', 1, 'l', '#222');
    });
  }
  function phOf(t) { var p = 0; PH.forEach(function (s, i) { if (t >= s) p = i; }); return p; }
  function overlay(ph) {
    ctx.fillStyle = 'rgba(8,14,12,.82)'; ctx.fillRect(96, 3, 288, 17);
    ctx.fillStyle = KITS[0].s; ctx.fillRect(96, 3, 5, 17);
    ctx.fillStyle = KITS[1].s; ctx.fillRect(379, 3, 5, 17);
    txtFit(ctx, KITS[0].badge, 106, 9, '#e8f3ec', 1, null, null, 80);
    txtFit(ctx, KITS[1].badge, 374, 9, '#e8f3ec', 1, 'r', null, 80);
    txt(ctx, SCORE[0], 214, 5, '#fff', 2, 'c');
    txt(ctx, '-', 240, 5, '#8fb7a0', 2, 'c');
    txt(ctx, SCORE[1], 266, 5, '#fff', 2, 'c');
    ctx.fillStyle = 'rgba(8,14,12,.82)'; ctx.fillRect(216, 20, 48, 10);
    txt(ctx, 'FT', 240, 23, '#ffe45e', 1, 'c');
    ctx.fillRect(4, 3, 86, 14);
    txt(ctx, 'CAM ' + (ph + 1) + ' ' + PN[ph], 8, 6, '#ffe45e', 1);
    if (ph === 0 && T < 3.6) {
      ctx.globalAlpha = T < 3 ? 1 : 1 - (T - 3) / 0.6;
      txt(ctx, 'FULL TIME', 240 + Math.round(Math.sin(T * 50) * (T < 0.6 ? 2 : 0)), 62, '#ffe45e', 6, 'c', '#6b3300');
      ctx.globalAlpha = 1;
    }
    if (ph === 3 && T > 27) {
      ctx.globalAlpha = seg(T, 27, 28.5);
      txtFit(ctx, KITS[0].badge + ' ' + SCORE[0] + ' - ' + SCORE[1] + ' ' + KITS[1].badge, 240, 62, '#fff', 5, 'c', '#222', 360);
      ctx.globalAlpha = 1;
    }
    panel();
    var m = CAPTIONS[ph] || '';
    ctx.fillStyle = 'rgba(8,14,12,.82)'; ctx.fillRect(4, 188, Math.min(380, m.length * 4 + 14), 13);
    ctx.fillStyle = KITS[0].s; ctx.fillRect(4, 188, 4, 13);
    txtFit(ctx, m, 13, 192, '#fff', 1, null, null, 370);
    for (var i = 0; i < PH.length; i++) {
      ctx.fillStyle = i === ph ? '#ffe45e' : 'rgba(255,255,255,.3)';
      ctx.fillRect(W - PH.length * 9 - 1 + i * 9, 254, 7, 7);
    }
    ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(0, 266, W, 4);
    ctx.fillStyle = '#ffe45e'; ctx.fillRect(0, 266, Math.round(T / END * W), 4);
    ctx.fillStyle = '#000';
    for (var j = 0; j < PH.length; j++) ctx.fillRect(Math.round(PH[j] / END * W), 266, 1, 4);
    if (fl > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (fl / 0.14 * 0.6).toFixed(2) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }
  var active = false, raf = 0, onDone = null, skipAt = 0;
  function frame(now) {
    if (!active) return;
    var dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now; T += dt;
    if (T > END) { fullTimeContinue(); return; }
    var ph = phOf(T);
    PHASE = ph;
    if (ph !== lastPh) { lastPh = ph; fl = 0.12; } else fl = Math.max(0, fl - dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    var c = cam(T);
    VS = c[5] || 1;
    world(c[0], c[1], c[2], T, c[3], c[4]);
    scene(T);
    flush();
    VS = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    overlay(ph);
    var fa = T < 1 ? 1 - T : T > 31 ? T - 31 : 0;
    if (fa > 0) { ctx.fillStyle = 'rgba(0,0,0,' + fa.toFixed(2) + ')'; ctx.fillRect(0, 0, W, H); }
    raf = requestAnimationFrame(frame);
  }
  function fit() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var k = Math.min(vw / W, vh / H);
    cv.width = W; cv.height = H;
    cv.style.width = Math.floor(W * k) + 'px';
    cv.style.height = Math.floor(H * k) + 'px';
    ctx.imageSmoothingEnabled = false;
  }
  function badgeFor(name) {
    var code = (typeof FIFA_CODES !== 'undefined' && FIFA_CODES) ? FIFA_CODES[name] : null;
    if (code) return String(code).toUpperCase();
    var clean = String(name || 'TEAM').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return clean.slice(0, 3) || 'TEAM';
  }
  function colorFor(name, fallback) {
    if (typeof teamColors !== 'undefined' && teamColors && teamColors[name]) return teamColors[name];
    return fallback;
  }
  function showFullTimeCutscene(opts, done) {
    if (active) return;
    opts = opts || {};
    var home = opts.home || (typeof selectedTeam !== 'undefined' ? selectedTeam : 'HOME');
    var away = opts.away || (typeof getOpponentTeam === 'function' ? getOpponentTeam() : 'AWAY');
    var score = opts.score || [typeof blueScore !== 'undefined' ? blueScore : 0, typeof redScore !== 'undefined' ? redScore : 0];
    SCORE = [Math.max(0, Number(score[0]) || 0), Math.max(0, Number(score[1]) || 0)];
    KITS[0] = { t: String(home).toUpperCase(), badge: badgeFor(home), s: colorFor(home, '#2f6fe4'), p: '#f2f2f2' };
    KITS[1] = { t: String(away).toUpperCase(), badge: badgeFor(away), s: colorFor(away, '#d83a3a'), p: '#f2f2f2' };
    KITS[2] = { t: 'REF', badge: 'REF', s: '#e8d020', p: '#15151a' };
    var gl = opts.goals || (typeof goalLog !== 'undefined' && goalLog) || [];
    GOALS = [[], []];
    for (var i = 0; i < gl.length; i++) {
      var g = gl[i] || {};
      var idx = (g.team === 'blue' || g.team === 0 || g.team === home) ? 0 : 1;
      var min = String(g.minute || '').replace(/'+$/, '');
      var name = String(g.name || 'Unknown').replace(/'s$/, '');
      GOALS[idx].push((min ? min + "' " : '') + name.slice(0, 18).toUpperCase());
    }
    var leader = SCORE[0] === SCORE[1] ? 'DRAW' : (SCORE[0] > SCORE[1] ? KITS[0].badge + ' WIN' : KITS[1].badge + ' WIN');
    CAPTIONS = [
      'FULL TIME ' + SCORE[0] + '-' + SCORE[1],
      'PLAYERS SHAKE HANDS AFTER THE WHISTLE',
      'THE PLAYERS HEAD DOWN THE TUNNEL',
      leader
    ];
    onDone = typeof done === 'function' ? done : null;
    var screen = document.getElementById('fullTimeScreen');
    if (screen) screen.style.display = 'flex';
    SC.clear();
    T = 0; last = 0; lastPh = -1; fl = 0;
    fit();
    active = true;
    skipAt = nowMs() + 1000;
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }
  function fullTimeContinue() {
    if (!active) return false;
    if (nowMs() < skipAt) return false;
    active = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    var screen = document.getElementById('fullTimeScreen');
    if (screen) screen.style.display = 'none';
    var cb = onDone; onDone = null;
    if (cb) cb();
    return true;
  }
  function hideFullTimeCutscene() {
    if (!active) return;
    active = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    var screen = document.getElementById('fullTimeScreen');
    if (screen) screen.style.display = 'none';
    onDone = null;
  }
  addEventListener('resize', function () { if (active) fit(); });
  addEventListener('keydown', function (e) {
    if (!active) return;
    if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
      e.preventDefault(); e.stopPropagation(); fullTimeContinue();
    }
  }, true);
  var screenEl = document.getElementById('fullTimeScreen');
  if (screenEl) screenEl.addEventListener('pointerdown', function (e) {
    if (!active) return;
    if (e.target && e.target.id === 'fullTimeContinue') return;
    e.preventDefault(); e.stopPropagation(); fullTimeContinue();
  });

  window.showFullTimeCutscene = showFullTimeCutscene;
  window.fullTimeContinue = fullTimeContinue;
  window.hideFullTimeCutscene = hideFullTimeCutscene;
  window.fullTimeActive = function () { return active; };
  if (window.psSkip && typeof window.psSkip.register === 'function') {
    window.psSkip.register({
      id: 'fulltime',
      skipAfter: 1000,
      active: function () { return active; },
      skip: function () { return fullTimeContinue(); }
    });
  }
})();

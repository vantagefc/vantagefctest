/* ==========================================================================
   Vantage FC - penaltyscene.js
   Pixel-art penalty shootout presentation for the interactive shootout.
   ========================================================================== */
(function () {
  "use strict";

  var PS = window.PixelStriker;
  if (!PS) { window.penaltySceneDraw = function () { return false; }; return; }

  var W = 560, H = 300;
  var GX = 382, GY = 68, GW = 156, GH = 124;
  var SPOT_X = 262, SPOT_Y = 248;
  var TAKER_X = 176, TAKER_Y = 250;
  var KEEPER_X = 460, KEEPER_Y = 228;
  var BALL = PS.ball();
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var seg = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var ez = function (u) { return u * u * (3 - 2 * u); };
  var lerp = function (a, b, u) { return a + (b - a) * u; };

  var BG = (function () {
    var c = document.createElement("canvas");
    c.width = W; c.height = H;
    var g = c.getContext("2d");
    g.imageSmoothingEnabled = false;

    var sky = g.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, "#070a14");
    sky.addColorStop(1, "#182746");
    g.fillStyle = sky; g.fillRect(0, 0, W, 128);

    g.fillStyle = "#0d1322"; g.fillRect(0, 24, W, 100);
    var seed = 9;
    var rand = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var colors = ["#d94f4f", "#e8c24a", "#4a90d9", "#e8e8e8", "#7bd96a", "#c86ad9", "#e8914a", "#9ad9d6"];
    for (var y = 34; y < 108; y += 4) {
      for (var x = (y & 4) ? 2 : 0; x < W; x += 4) {
        if (rand() < 0.55) { g.fillStyle = colors[(rand() * 8) | 0]; g.fillRect(x, y, 2, 2); }
      }
    }
    g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, 110, W, 14);

    var ads = ["PIXEL", "RETRO", "BYTE", "VOXEL", "ARCADE", "SPRITE"];
    var ac = ["#c8321f", "#1f5fc8", "#e8b81f", "#1f9a5a", "#8a3fc8", "#e8701f"];
    for (var ax = 0, ai = 0; ax < W; ax += 80, ai++) {
      g.fillStyle = ac[ai % 6]; g.fillRect(ax, 112, 80, 14);
      g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(ax + 78, 112, 2, 14);
    }

    for (var px = 0, pi = 0; px < W; px += 40, pi++) {
      g.fillStyle = pi & 1 ? "#2f7a33" : "#37873c";
      g.fillRect(px, 126, 40, H - 126);
    }
    g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(0, 128, W, 1);
    g.fillRect(0, 252, W, 1);
    g.fillStyle = "rgba(0,0,0,.16)"; g.fillRect(0, 253, W, H - 253);
    g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = 1;
    g.beginPath(); g.ellipse(SPOT_X + 8, 248, 48, 13, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#fff"; g.fillRect(SPOT_X + 6, 246, 3, 3);

    g.fillStyle = "rgba(255,255,255,.16)";
    for (var ny = GY + 2; ny < GY + GH; ny += 4) g.fillRect(GX, ny, GW, 1);
    for (var nx = GX + 2; nx < GX + GW; nx += 4) g.fillRect(nx, GY, 1, GH);
    g.fillStyle = "#f4f4f4";
    g.fillRect(GX - 2, GY, 3, GH); g.fillRect(GX + GW - 1, GY, 3, GH);
    g.fillRect(GX - 2, GY - 2, GW + 5, 3);
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(GX + 2, GY + GH, GW - 4, 4);
    return c;
  })();

  function normKit(k, fallback) {
    k = k || {};
    return {
      s: /^#[0-9a-f]{6}$/i.test(String(k.shirt || "")) ? k.shirt : fallback,
      p: /^#[0-9a-f]{6}$/i.test(String(k.shorts || "")) ? k.shorts : "#1c1c22"
    };
  }

  function appearance(team, keeper) {
    if (keeper) return team === "blue" ? [2, 2] : [1, 4];
    return team === "blue" ? [1, 1] : [3, 3];
  }

  function poseRun(t, offset) {
    return "R" + (((Math.floor(t * 19 + offset * 3)) % 8 + 8) % 8);
  }

  function drawPlayer(ctx, team, keeper, x, y, pose, opts) {
    opts = opts || {};
    var K = kitFor(team, keeper);
    var A = appearance(team, keeper);
    PS.draw(ctx, A, K, pose, x, y, opts.sc || 6, {
      fl: opts.fl, rot: opts.rot, z: opts.z, ns: opts.ns, al: opts.al
    });
  }

  var kitCache = {};
  function kitFor(team, keeper) {
    var key = team + (keeper ? "k" : "");
    return kitCache[key] || kitCache.blue || { s: "#2f6fe4", p: "#f2f2f2" };
  }
  function setKits(opts) {
    opts = opts || {};
    var home = normKit(opts.home, "#2f6fe4");
    var away = normKit(opts.away, "#d83a3a");
    var hg = normKit(opts.homeGk, "#f2c21b");
    var ag = normKit(opts.awayGk, "#2b2b33");
    kitCache = {
      blue: home, red: away,
      bluek: hg, redk: ag
    };
  }

  window.penaltySceneDraw = function (ctx, state, opts) {
    if (!ctx) return false;
    var cw = ctx.canvas && ctx.canvas.width ? ctx.canvas.width : W;
    var ch = ctx.canvas && ctx.canvas.height ? ctx.canvas.height : H;
    setKits(opts || {});
    ctx.setTransform(cw / W, 0, 0, ch / H, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);

    var anim = state && state.anim;
    var u = anim ? clamp(anim.t / Math.max(0.01, anim.dur), 0, 1) : 0;
    var phase = state && state.phase;
    var takerTeam = anim ? anim.taker : (phase === "playerSave" ? "red" : "blue");
    var keeperTeam = anim ? anim.keep : (takerTeam === "blue" ? "red" : "blue");
    var now = (typeof performance !== "undefined" && performance.now) ? performance.now() / 1000 : Date.now() / 1000;

    var shake = anim ? (anim.t < 0.12 ? 3 * (1 - anim.t / 0.12) : (anim.outcome === "goal" && u > 0.55 && u < 1 ? 2 * (1 - u) : 0)) : 0;
    var ox = shake ? Math.sin(now * 70) * shake : 0;
    var oy = shake ? Math.cos(now * 83) * shake * 0.6 : 0;
    ctx.save();
    ctx.translate(ox, oy);

    ctx.drawImage(BG, 0, 0);

    var kickU = anim ? seg(u, 0.02, 0.42) : 0;
    var runPose = anim && u < 0.5 ? poseRun(now * 2.4, 1) : null;
    var takerX = anim ? lerp(TAKER_X, SPOT_X - 34, ez(kickU)) : TAKER_X;
    var takerY = TAKER_Y;
    var takerPose = runPose || (anim && u >= 0.5 ? (u < 0.68 ? "f1" : "f") : "r0");

    var kx = KEEPER_X, ky = KEEPER_Y, kpose = "r0", krot = 0;
    if (anim && u > 0.12) {
      var dp = ez(seg(u, 0.12, 0.78));
      var side = anim.dive || "MID";
      var dx = (side === "TL" || side === "BL") ? -1 : (side === "TR" || side === "BR") ? 1 : 0;
      var dy = (side === "TL" || side === "TR") ? -1 : (side === "BL" || side === "BR") ? 1 : 0;
      kx = KEEPER_X + dx * 56 * dp;
      ky = KEEPER_Y + dy * 10 * dp - (dy < 0 ? 22 * dp : 0);
      krot = dx * 0.55 * dp + (dy < 0 ? -0.18 : 0.18) * dp;
      kpose = dp > 0.2 ? "u" : "r0";
    }

    var ballX = SPOT_X, ballY = SPOT_Y - 6;
    if (anim) {
      var su = ez(seg(u, 0.16, 0.82));
      var bside = anim.side || "MID";
      var tx = GX + GW / 2 + (bside === "TL" || bside === "BL" ? -GW * 0.3 : bside === "TR" || bside === "BR" ? GW * 0.3 : 0);
      var ty = GY + GH * 0.5 + (bside === "TL" || bside === "TR" ? -GH * 0.27 : bside === "BL" || bside === "BR" ? GH * 0.27 : 0);
      if (anim.outcome === "miss") {
        tx += (bside === "TL" || bside === "BL" ? -1 : 1) * 62;
        ty -= 22;
      }
      ballX = lerp(SPOT_X, tx, su);
      ballY = lerp(SPOT_Y - 6, ty, su) - Math.sin(su * Math.PI) * 26;
    }

    drawPlayer(ctx, keeperTeam, true, kx, ky, kpose, { fl: true, rot: krot, sc: 6 });
    drawPlayer(ctx, takerTeam, false, takerX, takerY, takerPose, { sc: 6 });

    if (anim && u > 0.14 && u < 0.5) {
      ctx.fillStyle = "rgba(255,255,255,.35)";
      for (var ti = 1; ti < 4; ti++) {
        var tu = seg(u, 0.14, 0.5) - ti * 0.07;
        if (tu > 0) {
          ctx.fillRect(Math.round(lerp(SPOT_X, ballX, tu)) - 1, Math.round(lerp(SPOT_Y - 6, ballY, tu)) - 1, 2, 2);
        }
      }
    }

    ctx.drawImage(BALL, Math.round(ballX) - 5, Math.round(ballY) - 5, 10, 10);

    if (anim && u > 0.56) {
      var fl = anim.outcome === "goal" ? clamp(1 - (u - 0.56) * 3.2, 0, 1) : 0;
      if (fl > 0) {
        ctx.fillStyle = "rgba(255,244,180," + (fl * 0.55).toFixed(2) + ")";
        ctx.fillRect(0, 0, W, H);
      }
    }

    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var vig = ctx.createRadialGradient(W / 2, H / 2, 140, W / 2, H / 2, 330);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,.32)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    var flash = anim ? Math.max(0, 1 - anim.t * 4.5) : 0;
    if (flash > 0) {
      ctx.fillStyle = "rgba(255,255,255," + (flash * 0.45).toFixed(2) + ")";
      ctx.fillRect(0, 0, W, H);
    }
    return true;
  };
})();

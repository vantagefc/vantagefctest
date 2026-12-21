/* -------------------------------------------------------------------------
   Generic line-up editor
   -------------------------------------------------------------------------
   A single, config-driven version of the My Club squad editor reused by
   Manager Career and the base modes (Champions League / World Cup). It renders
   the same pitch, match-bench, preview panel and card list, and supports
   click-to-select + click-a-slot, drag & drop, formation buttons and Best XI /
   Best Bench. Each caller supplies an adapter describing how to read and write
   its own roster; the editor only owns the presentation and interaction state.

   Adapter contract (all optional unless noted):
     mount          element id the editor renders its wrap into            (req)
     slots()        [{ key, role, label }]                                  (req)
     slotCard(key)  card in that slot, or null                              (req)
     bench()        [card]  up to 7 on the match bench
     pool()         [card]  selectable cards not in the XI or bench
     place(key,id)  put card `id` into `slotKey`; return error string|null  (req)
     benchAdd(id)   add a card to the match bench; return boolean
     benchRemove(id) remove a card from the match bench; return boolean
     bestXI()       fill the XI with the best available players
     bestBench()    fill the match bench with the best available players
     revert(key)    restore a slot to its default (enables "Reset slot")
     ovr()          team overall for the header badge
     formation()    current formation key
     setFormation(key)
     formations()   list of formation keys (defaults to MY_CLUB_FORMATION_ORDER)
     clubName() / clubColor()
     roleOf(card) / ovrOf(card,role) / posOf(card) / tierLabelOf(card,ovr)
     oopOf(card, role) -> boolean
     poolTitle      string label for the card list heading
     searchPlaceholder
     msg(text)      write a status line
     refresh()      re-render the host (defaults to leRender())
   ------------------------------------------------------------------------- */
(function () {
  "use strict";

  var LE = {
    cfg: null,
    selId: null,
    selSlot: null,
    hover: null,
    sort: null,
    sortDesc: true,
    search: "",
    byId: {},
    wm: (typeof WeakMap === "function") ? new WeakMap() : null,
    seq: 0
  };

  function leFormationOrder() {
    if (typeof MY_CLUB_FORMATION_ORDER !== "undefined" && MY_CLUB_FORMATION_ORDER && MY_CLUB_FORMATION_ORDER.length) {
      return MY_CLUB_FORMATION_ORDER;
    }
    return ["4-3-3", "4-4-2", "3-5-2", "5-3-2", "3-4-3", "4-5-1"];
  }

  function leIdOf(card) {
    if (!card) return null;
    if (card.__cid != null && card.__cid !== "") return String(card.__cid);
    if (card.cid != null && card.cid !== "") return String(card.cid);
    if (!LE.wm) return null;
    var id = LE.wm.get(card);
    if (!id) { id = "p" + (++LE.seq); LE.wm.set(card, id); }
    return id;
  }

  function leCardById(id) {
    if (id == null) return null;
    return LE.byId[String(id)] || null;
  }

  function leRegister(card) {
    var id = leIdOf(card);
    if (id && card) LE.byId[id] = card;
    return id;
  }

  function leEsc(s) {
    return (typeof escapeHtml === "function") ? escapeHtml(s) : String(s == null ? "" : s);
  }

  function leRoleLabel(role) {
    if (typeof normalizePlayerPos === "function") return normalizePlayerPos("", role);
    if (role === "goalkeeper") return "GK";
    if (role === "defender") return "CB";
    if (role === "midfielder") return "CM";
    if (role === "attacker") return "ST";
    return "CM";
  }

  function leRoleOf(card) {
    var cfg = LE.cfg;
    if (cfg && cfg.roleOf) return cfg.roleOf(card);
    return (card && card.role) || (typeof cardNaturalRole === "function" ? cardNaturalRole(card) : "player");
  }

  function leOvrOf(card, role) {
    var cfg = LE.cfg;
    if (cfg && cfg.ovrOf) return cfg.ovrOf(card, role);
    return Math.round(calculateOverall(card, role || leRoleOf(card)));
  }

  function lePosOf(card) {
    var cfg = LE.cfg;
    if (cfg && cfg.posOf) return cfg.posOf(card);
    var role = leRoleOf(card);
    if (typeof normalizePlayerPos === "function") return normalizePlayerPos(card && card.pos, role);
    if (card && card.pos) return card.pos;
    return (typeof myClubFallbackPos === "function") ? myClubFallbackPos(role) : "";
  }

  function leTierOf(card, ovr) {
    var cfg = LE.cfg;
    if (cfg && cfg.tierLabelOf) return cfg.tierLabelOf(card, ovr);
    var info = (typeof fcTierInfo === "function") ? fcTierInfo(card, ovr) : null;
    return (info && info.label) || (ovr >= 85 ? "Gold" : ovr >= 75 ? "Silver" : "Bronze");
  }

  function leOopOf(card, role) {
    var cfg = LE.cfg;
    if (cfg && cfg.oopOf) return !!cfg.oopOf(card, role);
    return role ? leRoleOf(card) !== role : false;
  }

  function leStats(card) {
    return [card.pace, card.shooting, card.passing, card.dribbling, card.defending, card.physical];
  }

  function leCardInner(card, role, posLabel) {
    var cfg = LE.cfg;
    var ovr = leOvrOf(card, role);
    return fcCardInner(card, {
      ovr: ovr,
      pos: posLabel,
      stats: leStats(card),
      clubColor: cfg.clubColor ? cfg.clubColor() : "#168cff",
      clubName: cfg.clubName ? cfg.clubName() : "Team"
    });
  }

  function leBadges(card) {
    var out = "";
    try { if (typeof cardIsSuspended === "function" && cardIsSuspended(card)) out += suspBadgeHTML(); } catch (e) {}
    try { if (typeof cardIsInjured === "function" && cardIsInjured(card)) out += injBadgeHTML(); } catch (e) {}
    return out;
  }

  function leSpreadX(count) {
    if (count <= 1) return [50];
    if (count === 2) return [34, 66];
    if (count === 3) return [22, 50, 78];
    if (count === 4) return [15, 38, 62, 85];
    return [10, 30, 50, 70, 90];
  }

  /* ---------- preview panel ---------- */

  function leSlotPreview(slotKey) {
    var slot = LE.cfg.slots().find(function (s) { return s.key === slotKey; });
    if (!slot) return null;
    var card = LE.cfg.slotCard(slotKey);
    if (!card) return null;
    return { id: leRegister(card), card: card, role: slot.role, pos: slot.label, from: "xi", slotKey: slotKey };
  }

  function leCardPreview(id) {
    var card = leCardById(id);
    if (!card) return null;
    var bench = LE.cfg.bench ? (LE.cfg.bench() || []) : [];
    var onBench = bench.some(function (p) { return leIdOf(p) === String(id); });
    return {
      id: String(id), card: card, role: leRoleOf(card), pos: lePosOf(card),
      from: onBench ? "bench" : "pool", slotKey: null
    };
  }

  function lePreviewTarget() {
    if (LE.hover) {
      var hit = LE.hover.type === "slot" ? leSlotPreview(LE.hover.id) : leCardPreview(LE.hover.id);
      if (hit) return hit;
    }
    if (LE.selSlot) { var s = leSlotPreview(LE.selSlot); if (s) return s; }
    if (LE.selId) { var c = leCardPreview(LE.selId); if (c) return c; }
    var slots = LE.cfg.slots();
    for (var i = 0; i < slots.length; i++) {
      var f = leSlotPreview(slots[i].key);
      if (f) return f;
    }
    return null;
  }

  function leStatBars(card) {
    var names = [["PAC", card.pace], ["SHO", card.shooting], ["PAS", card.passing], ["DRI", card.dribbling], ["DEF", card.defending], ["PHY", card.physical]];
    return names.map(function (s) {
      var v = (s[1] == null) ? 0 : s[1];
      var w = Math.max(4, Math.round((v / 99) * 100));
      return '<div class="lcStat"><span class="lsKey">' + s[0] + '</span>' +
        '<span class="lcBar"><i style="width:' + w + '%"></i></span>' +
        '<b>' + (s[1] == null ? "\u2013" : s[1]) + '</b></div>';
    }).join("");
  }

  function lePreviewPanelHTML() {
    var cfg = LE.cfg;
    var target = lePreviewTarget();
    if (!target) {
      return '<aside class="mcEditorLeft" id="' + cfg.mount + 'Preview">' +
        '<div class="mcPreviewEmpty"><b>No player selected</b><span>Hover or select any card to inspect it here.</span></div>' +
        '</aside>';
    }
    var card = target.card;
    var ovr = leOvrOf(card, target.role);
    var color = cfg.clubColor ? cfg.clubColor() : "#168cff";
    var pos = target.pos || lePosOf(card);
    var tierLabel = leTierOf(card, ovr);
    var oop = target.from === "xi" && leOopOf(card, target.role);
    var sourceLabel = target.from === "xi" ? "Starting XI" : (target.from === "bench" ? "Match Bench" : (cfg.poolTitle || "Squad"));
    var actions = "";
    if (cfg.details) actions += '<button class="mcPreviewBtn" type="button" onclick="leDetails(\'' + leEsc(target.id) + '\')">View details</button>';
    if (target.from === "xi" && cfg.revert) {
      actions += '<button class="mcPreviewBtn" type="button" onclick="leRevertSlot(\'' + leEsc(target.slotKey) + '\')">Reset slot</button>';
    } else if (target.from === "bench" && cfg.benchRemove) {
      actions += '<button class="mcPreviewBtn mcPreviewBtnDanger" type="button" onclick="leBenchRemove(\'' + leEsc(target.id) + '\')">Remove from match bench</button>';
    } else if (target.from === "pool" && cfg.benchAdd) {
      actions += '<button class="mcPreviewBtn mcPreviewBtnGold" type="button" onclick="leBenchAdd(\'' + leEsc(target.id) + '\')">Add to match bench</button>';
    }
    if (LE.selId || LE.selSlot) {
      actions += '<button class="mcPreviewBtn mcPreviewBtnQuiet" type="button" onclick="leClearSelection()">Clear selection</button>';
    }
    return '<aside class="mcEditorLeft" id="' + cfg.mount + 'Preview">' +
      '<div class="mcPreviewCardWrap"><div class="lineupCard fcCard mcPreviewCard" style="--club:' + color + '">' +
        leCardInner(card, target.role, pos) +
      '</div></div>' +
      '<div class="mcPreviewName">' + leEsc(card.name || "Unknown player") + '</div>' +
      '<div class="mcPreviewSub">' + leEsc(tierLabel) + (card.nation ? ' \u00b7 ' + leEsc(card.nation) : "") + '</div>' +
      (oop ? '<div class="mcPreviewOop">Out of position</div>' : '') +
      '<div class="mcPreviewMeta">' +
        '<div><span>Overall</span><b>' + ovr + '</b></div>' +
        '<div><span>Position</span><b>' + leEsc(pos) + '</b></div>' +
        '<div><span>Role</span><b>' + leEsc(leRoleLabel(target.role)) + '</b></div>' +
        '<div><span>Source</span><b>' + sourceLabel + '</b></div>' +
      '</div>' +
      '<div class="mcPreviewStatsTitle">Attributes</div>' +
      '<div class="mcPreviewStats">' + leStatBars(card) + '</div>' +
      '<div class="mcPreviewActions">' + actions + '</div>' +
      '</aside>';
  }

  /* ---------- pitch / bench / pool ---------- */

  function lePitchHTML() {
    var cfg = LE.cfg;
    var slotList = cfg.slots();
    var bandKeys = ["a", "m", "d", "gk"];
    var bandY = { a: 15, m: 39, d: 63, gk: 86 };
    var color = cfg.clubColor ? cfg.clubColor() : "#168cff";
    var html = '<div class="lineupPitch mcPitch">';
    for (var b = 0; b < bandKeys.length; b++) {
      var band = bandKeys[b];
      var slots = slotList.filter(function (s) { return s.key === band || (band !== "gk" && s.key[0] === band); });
      if (!slots.length) continue;
      var xs = leSpreadX(slots.length);
      if (band === "a" || band === "d") xs = xs.slice().reverse();
      for (var i = 0; i < slots.length; i++) {
        var s = slots[i];
        var pd = cfg.slotCard(s.key);
        var selected = LE.selSlot === s.key;
        var inner = "";
        if (pd) {
          leRegister(pd);
          var oopActive = leOopOf(pd, s.role);
          inner += '<div class="lineupCard fcCard ' + (oopActive ? "oop" : "") + '" draggable="true"' +
            ' ondragstart="leDragStart(event, \'slot\', \'' + leEsc(s.key) + '\')" style="--club:' + color + '">' +
            leCardInner(pd, s.role, s.label) +
            leBadges(pd) +
            (oopActive ? '<div class="lcOop">OUT OF POSITION</div>' : "") +
            '</div>';
        } else {
          inner += '<span class="lineupSlotLabel">' + s.label + '</span><span class="mcEmptyPlus">+</span>';
        }
        html += '<div class="lineupSlot mcPitchSlot' + (selected ? " selSlot" : "") + '" data-slot="' + leEsc(s.key) + '"' +
          ' style="--x:' + xs[i] + '%;--y:' + bandY[band] + '%"' +
          ' onclick="leClickSlot(\'' + leEsc(s.key) + '\')"' +
          ' onmouseenter="leHover(\'slot\',\'' + leEsc(s.key) + '\')" onmouseleave="leHoverClear()"' +
          ' ondragover="leDragOver(event)" ondragleave="leDragLeave(event)"' +
          ' ondrop="leDropSlot(event, \'' + leEsc(s.key) + '\')">' + inner + '</div>';
      }
    }
    html += '</div>';
    return html;
  }

  function leBenchHTML() {
    var cfg = LE.cfg;
    var bench = (cfg.bench ? (cfg.bench() || []) : []).filter(Boolean);
    var html = '<div class="matchBench">';
    html += '<div class="matchBenchHead"><div class="matchBenchTitleRow"><span class="matchBenchTitle">Match Bench</span>' +
      '<span class="matchBenchCount">' + bench.length + '/7 available for substitutions</span></div>' +
      (cfg.bestBench ? '<button class="lineupBestBtn" onclick="leBestBench()">Best Players</button>' : "") + '</div>';
    html += '<div class="matchBenchGrid" ondragover="leDragOver(event)" ondragleave="leDragLeave(event)">';
    for (var i = 0; i < 7; i++) {
      var bc = bench[i];
      var filled = !!bc;
      var ovr = bc ? leOvrOf(bc, leRoleOf(bc)) : 0;
      var posLabel = bc ? lePosOf(bc) : "";
      html += '<div class="matchBenchSlot' + (filled ? " filled" : "") + (LE.selId && !filled && bench.length < 7 ? " selHold" : "") + '"' +
        ' onclick="leBenchClick(' + i + ')"' +
        (bc ? ' onmouseenter="leHover(\'card\',\'' + leEsc(leIdOf(bc)) + '\')" onmouseleave="leHoverClear()"' : "") +
        ' ondragover="leDragOver(event)" ondragleave="leDragLeave(event)"' +
        ' ondrop="leBenchDrop(event,' + i + ')">';
      if (bc) {
        leRegister(bc);
        html += '<button class="mbX" title="Remove from match bench" onclick="event.stopPropagation(); leBenchClick(' + i + ')">\u00d7</button>';
        html += '<div class="mbCard">' +
          '<span class="mbOvr">' + ovr + '</span>' +
          (posLabel ? '<span class="mbPos">' + leEsc(posLabel) + '</span>' : "") +
          '<span class="mbName">' + leEsc(bc.name) + '</span>' +
          (bc.tag ? '<span class="mbTier">' + leEsc(bc.tag) + '</span>' : "") +
          '</div>';
      } else {
        html += '<span class="mbPlus">+</span><span class="mbEmptyHint">add</span>';
      }
      html += '</div>';
    }
    html += '</div>';
    html += '<div class="matchBenchHint">Pick a card in the list (or drag one here), then click a bench slot to add it - the card moves onto the bench. Click a filled slot (x) to return it. Only these up to 7 players can be subbed in during a match.</div>';
    html += '</div>';
    return html;
  }

  function lePoolHTML() {
    var cfg = LE.cfg;
    var pool = (cfg.pool ? (cfg.pool() || []) : []).filter(Boolean);
    var roleOrder = { goalkeeper: 0, defender: 1, midfielder: 2, attacker: 3 };
    if (LE.search) {
      var q = String(LE.search).toLowerCase().trim();
      pool = pool.filter(function (p) {
        var hay = String(p.name || "") + " " + String(p.tag || "") + " " + String(lePosOf(p) || "") + " " + String(leRoleOf(p) || "");
        return hay.toLowerCase().indexOf(q) !== -1;
      });
    }
    pool = pool.slice().sort(function (a, b) {
      if (LE.sort === "pos") {
        var r = (roleOrder[leRoleOf(a)] || 0) - (roleOrder[leRoleOf(b)] || 0);
        if (r !== 0) return r;
        return leOvrOf(b, leRoleOf(b)) - leOvrOf(a, leRoleOf(a));
      }
      if (LE.sort === "name") {
        var cmp = String(a.name || "").localeCompare(String(b.name || ""));
        return LE.sortDesc ? cmp : -cmp;
      }
      var d = leOvrOf(b, leRoleOf(b)) - leOvrOf(a, leRoleOf(a));
      return LE.sortDesc ? d : -d;
    });
    var color = cfg.clubColor ? cfg.clubColor() : "#168cff";
    var html = '<div class="lineupBench">';
    html += '<div class="lineupBenchHead"><div class="lineupInvTabs">' +
      '<button class="sel">' + leEsc(cfg.poolTitle || "Squad") + ' (' + pool.length + ')</button>' +
      '</div></div>';
    html += '<div class="lineupSearchRow">' +
      '<input id="' + cfg.mount + 'Search" class="lineupSearchInput" type="text" autocomplete="off" placeholder="' + leEsc(cfg.searchPlaceholder || "Search by name, position or role\u2026") + '" value="' + leEsc(LE.search) + '" oninput="leSetSearch(this.value)" />' +
      (LE.search ? '<button class="lineupSearchClear" title="Clear search" onclick="leClearSearch()">&times;</button>' : '') +
      '</div>';
    html += '<div class="lineupSortRow">' +
      '<button onclick="leSortBy(\'pos\')" class="' + (LE.sort === "pos" ? "sel" : "") + '">' + leSortLabel("By Position", "pos") + '</button>' +
      '<button onclick="leSortBy(\'ovr\')" class="' + (LE.sort === "ovr" ? "sel" : "") + '">' + leSortLabel("By Overall", "ovr") + '</button>' +
      '<button onclick="leSortBy(\'name\')" class="' + (LE.sort === "name" ? "sel" : "") + '">' + leSortLabel("By Name", "name") + '</button>' +
      '</div>';
    html += '<div class="lineupBenchList" ondragover="leDragOver(event)" ondragleave="leDragLeave(event)" ondrop="leDropBench(event)">';
    if (!pool.length) {
      html += '<div class="lineupEmpty">' + (LE.search ? "No cards match your search." : "No other players available.") + '</div>';
    }
    for (var i = 0; i < pool.length; i++) {
      var p = pool[i];
      var id = leRegister(p);
      var ovr = leOvrOf(p, leRoleOf(p));
      var sel = LE.selId === id ? " sel" : "";
      html += '<div class="lineupCard lineupBenchCard fcCard' + sel + '" data-cid="' + leEsc(id) + '"' +
        ' onclick="lePickCard(\'' + leEsc(id) + '\')"' +
        ' onmouseenter="leHover(\'card\',\'' + leEsc(id) + '\')" onmouseleave="leHoverClear()"' +
        ' draggable="true" ondragstart="leDragStart(event, \'card\', \'' + leEsc(id) + '\')"' +
        ' style="--club:' + color + '">' +
        leCardInner(p, leRoleOf(p), lePosOf(p)) +
        leBadges(p) +
        '</div>';
    }
    html += '</div>';
    html += '<div class="lineupBenchHint">Drag a card onto a pitch slot (or click a card, then click a slot) to set your XI. Cards can fill any slot, but a card played outside its natural role takes a small stat hit (OUT OF POSITION).</div>';
    html += '</div>';
    return html;
  }

  function leSortLabel(label, mode) {
    if (LE.sort !== mode) return label;
    return label + (LE.sortDesc ? " \u25bc" : " \u25b2");
  }

  function leWrapInner() {
    var cfg = LE.cfg;
    LE.byId = {};
    var html = '<div class="lineupTeamOvr"><span class="ltoKey">Team Overall</span><b>' + (cfg.ovr ? cfg.ovr() : 0) + '</b></div>';
    var formations = cfg.formations ? cfg.formations() : leFormationOrder();
    var cur = cfg.formation ? cfg.formation() : (formations[0] || "4-3-3");
    html += '<div class="formationBar"><span class="formationKey">Formation</span>' +
      formations.map(function (k) {
        return '<button class="' + (cur === k ? "sel" : "") + '" onclick="leSetFormation(\'' + leEsc(k) + '\')">' + leEsc(k) + '</button>';
      }).join("") +
      (cfg.bestXI ? '<button class="lineupBestBtn" onclick="leBestXI()">Best Players</button>' : "") +
      '</div>';
    html += lePreviewPanelHTML();
    html += leBenchHTML();
    html += lePitchHTML();
    html += lePoolHTML();
    return html;
  }

  function LineupEditorHTML(cfg) {
    var sameHost = LE.cfg && LE.cfg.mount === cfg.mount;
    LE.cfg = cfg;
    if (!sameHost) {
      LE.selId = null;
      LE.selSlot = null;
      LE.hover = null;
      LE.sort = null;
      LE.sortDesc = true;
      LE.search = "";
    }
    LE.byId = {};
    return '<div class="lineupMsg" id="' + cfg.mount + 'Msg"></div>' +
      '<div class="lineupWrap mcEditor" id="' + cfg.mount + '">' + leWrapInner() + '</div>';
  }

  function leRender() {
    if (!LE.cfg) return;
    var el = document.getElementById(LE.cfg.mount);
    if (!el) return;
    el.innerHTML = leWrapInner();
    if (typeof uiRefreshFocus === "function") { try { uiRefreshFocus(); } catch (e) {} }
  }

  function leRefresh() {
    if (LE.cfg && LE.cfg.refresh) LE.cfg.refresh();
    else leRender();
  }

  function leMsg(text) {
    var cfg = LE.cfg;
    if (cfg && cfg.msg) { cfg.msg(text); return; }
    var el = cfg ? document.getElementById(cfg.mount + "Msg") : null;
    if (el) el.textContent = text || "";
  }

  /* ---------- handlers ---------- */

  function lePickCard(id) {
    LE.selId = (LE.selId === String(id)) ? null : String(id);
    LE.selSlot = null;
    LE.hover = null;
    leRefresh();
  }

  function leClickSlot(slotKey) {
    if (LE.selId) {
      var id = LE.selId;
      LE.selId = null;
      lePlace(slotKey, id);
      return;
    }
    var target = LE.cfg.slotCard(slotKey);
    LE.hover = null;
    LE.selSlot = (target && LE.selSlot !== slotKey) ? slotKey : null;
    if (target) leRefresh();
  }

  function lePlace(slotKey, id) {
    var err = LE.cfg.place ? LE.cfg.place(slotKey, id) : "Unavailable";
    leMsg(err || "");
    if (err) leRefresh();
    else {
      LE.selSlot = slotKey;
      leRefresh();
      var el = document.querySelector('.lineupSlot[data-slot="' + slotKey + '"] .lineupCard');
      if (el) { el.classList.remove("cardPop"); void el.offsetWidth; el.classList.add("cardPop"); }
    }
  }

  function leRevertSlot(slotKey) {
    if (LE.cfg.revert) LE.cfg.revert(slotKey);
    leMsg("");
    leRefresh();
  }

  function leBestXI() {
    if (LE.cfg.bestXI) LE.cfg.bestXI();
    LE.selId = null; LE.selSlot = null; LE.hover = null;
    leMsg("Starting XI set to your best available players.");
    leRefresh();
  }

  function leBestBench() {
    if (LE.cfg.bestBench) LE.cfg.bestBench();
    LE.selId = null; LE.selSlot = null; LE.hover = null;
    leMsg("Match bench filled with your best available players.");
    leRefresh();
  }

  function leSetFormation(key) {
    if (LE.cfg.setFormation) LE.cfg.setFormation(key);
    leRefresh();
  }

  function leBenchAdd(id) {
    var ok = LE.cfg.benchAdd ? LE.cfg.benchAdd(String(id)) : false;
    if (ok) { LE.selId = null; LE.selSlot = null; LE.hover = null; leMsg("Added to match bench."); }
    else leMsg("That player can't be added to the match bench.");
    leRefresh();
  }

  function leBenchRemove(id) {
    if (LE.cfg.benchRemove) LE.cfg.benchRemove(String(id));
    LE.selId = null; LE.selSlot = null; LE.hover = null;
    leMsg("Removed from the match bench.");
    leRefresh();
  }

  function leBenchClick(i) {
    var bench = LE.cfg.bench ? (LE.cfg.bench() || []).filter(Boolean) : [];
    var bc = bench[i];
    if (bc) { leBenchRemove(leIdOf(bc)); return; }
    if (LE.selId) {
      var id = LE.selId;
      LE.selId = null;
      leBenchAdd(id);
      return;
    }
    leRefresh();
  }

  function leClearSelection() {
    LE.selId = null;
    LE.selSlot = null;
    LE.hover = null;
    leRefresh();
  }

  function leHover(type, id) {
    if (!id) return;
    LE.hover = { type: type, id: String(id) };
    var host = document.getElementById(LE.cfg.mount + "Preview");
    if (host) host.outerHTML = lePreviewPanelHTML();
  }

  function leHoverClear() {
    if (!LE.hover) return;
    LE.hover = null;
    var host = document.getElementById(LE.cfg.mount + "Preview");
    if (host) host.outerHTML = lePreviewPanelHTML();
  }

  function leSetSearch(v) {
    LE.search = String(v == null ? "" : v);
    var el = document.getElementById(LE.cfg.mount + "Search");
    var caret = el ? el.selectionStart : null;
    leRefresh();
    var inp = document.getElementById(LE.cfg.mount + "Search");
    if (inp) {
      inp.focus();
      var pos = (caret == null) ? inp.value.length : Math.min(caret, inp.value.length);
      try { inp.setSelectionRange(pos, pos); } catch (e) {}
    }
  }

  function leClearSearch() {
    LE.search = "";
    leRefresh();
    var inp = document.getElementById(LE.cfg.mount + "Search");
    if (inp) inp.focus();
  }

  function leSortBy(mode) {
    if (LE.sort === mode) LE.sortDesc = !LE.sortDesc;
    else { LE.sort = mode; LE.sortDesc = true; }
    leRefresh();
  }

  function leDetails(id) {
    if (LE.cfg.details) LE.cfg.details(leCardById(id));
  }

  function leDragStart(ev, type, id) {
    if (ev.dataTransfer) {
      ev.dataTransfer.setData("text/plain", type + ":" + id);
      ev.dataTransfer.effectAllowed = "move";
    }
  }

  function leDragOver(ev) {
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
    ev.preventDefault();
    ev.currentTarget.classList.add("dragOver");
  }

  function leDragLeave(ev) {
    ev.currentTarget.classList.remove("dragOver");
  }

  function leDropSlot(ev, slotKey) {
    ev.preventDefault();
    ev.currentTarget.classList.remove("dragOver");
    var raw = (ev.dataTransfer && ev.dataTransfer.getData) ? ev.dataTransfer.getData("text/plain") : "";
    LE.selId = null;
    LE.hover = null;
    if (raw.indexOf("card:") === 0) { lePlace(slotKey, raw.slice(5)); return; }
    leRefresh();
  }

  function leDropBench(ev) {
    ev.preventDefault();
    var raw = (ev.dataTransfer && ev.dataTransfer.getData) ? ev.dataTransfer.getData("text/plain") : "";
    LE.selId = null;
    if (raw.indexOf("slot:") === 0) {
      var slotKey = raw.slice(5);
      var card = LE.cfg.slotCard(slotKey);
      if (card) leBenchAdd(leIdOf(card));
      else leRefresh();
      return;
    }
    if (raw.indexOf("card:") === 0) { leBenchAdd(raw.slice(5)); return; }
    leRefresh();
  }

  window.LineupEditor = {
    html: LineupEditorHTML,
    render: leRender,
    state: LE,
    cardById: leCardById,
    idOf: leIdOf
  };
  window.leCardById = leCardById;
  window.leIdOf = leIdOf;

  window.lePickCard = lePickCard;
  window.leClickSlot = leClickSlot;
  window.leRevertSlot = leRevertSlot;
  window.leBestXI = leBestXI;
  window.leBestBench = leBestBench;
  window.leSetFormation = leSetFormation;
  window.leBenchAdd = leBenchAdd;
  window.leBenchRemove = leBenchRemove;
  window.leBenchClick = leBenchClick;
  window.leClearSelection = leClearSelection;
  window.leHover = leHover;
  window.leHoverClear = leHoverClear;
  window.leSetSearch = leSetSearch;
  window.leClearSearch = leClearSearch;
  window.leSortBy = leSortBy;
  window.leDetails = leDetails;
  window.leDragStart = leDragStart;
  window.leDragOver = leDragOver;
  window.leDragLeave = leDragLeave;
  window.leDropSlot = leDropSlot;
  window.leDropBench = leDropBench;
})();

(function () {
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function leagues() {
    var src = [];
    if (typeof window.CAREER_LEAGUES !== "undefined" && Array.isArray(window.CAREER_LEAGUES)) src = window.CAREER_LEAGUES;
    else if (typeof MYCLUB_LEAGUES !== "undefined" && Array.isArray(MYCLUB_LEAGUES)) src = MYCLUB_LEAGUES;
    return src.filter(function (lg) {
      return lg && lg.name && Array.isArray(lg.clubs) && lg.clubs.length;
    });
  }

  function leagueByName(name) {
    var all = leagues();
    for (var i = 0; i < all.length; i++) if (all[i].name === name) return all[i];
    return null;
  }

  function leagueForClub(club) {
    var all = leagues();
    for (var i = 0; i < all.length; i++) {
      if ((all[i].clubs || []).indexOf(club) >= 0) return all[i];
    }
    return null;
  }

  function clubsFor(name) {
    var lg = leagueByName(name);
    var clubs = (lg && lg.clubs) ? lg.clubs.slice() : [];
    return clubs.filter(function (club) {
      return typeof TEAM_ROSTERS === "undefined" || !!TEAM_ROSTERS[club];
    });
  }

  function initials(name) {
    var words = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!words.length) return "--";
    if (words.length >= 2) return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
    return words[0].slice(0, 2).toUpperCase();
  }

  var rosterSnapshot = null;
  var selectorStates = { home: null, away: null };
  var selectorMounted = { home: false, away: false };

  function cloneRoster(roster) {
    if (!roster) return null;
    return JSON.parse(JSON.stringify(roster));
  }

  function captureRosters(home, away) {
    var snap = {};
    if (typeof TEAM_ROSTERS !== "undefined") {
      if (TEAM_ROSTERS[home]) snap[home] = cloneRoster(TEAM_ROSTERS[home]);
      if (away !== home && TEAM_ROSTERS[away]) snap[away] = cloneRoster(TEAM_ROSTERS[away]);
    }
    rosterSnapshot = snap;
  }

  function restoreRosters() {
    var snap = rosterSnapshot;
    rosterSnapshot = null;
    if (!snap || typeof TEAM_ROSTERS === "undefined") return;
    Object.keys(snap).forEach(function (name) {
      var source = snap[name];
      var target = TEAM_ROSTERS[name];
      if (!source || !target) return;
      ["goalkeeper", "defenders", "midfielders", "attackers", "bench", "reserves"].forEach(function (key) {
        if (source[key] !== undefined) target[key] = source[key];
      });
    });
  }

  function el(id) {
    return document.getElementById(id);
  }

  function sideEl(side, part) {
    return el("qm" + (side === "home" ? "Home" : "Away") + part);
  }

  function otherSide(side) {
    return side === "home" ? "away" : "home";
  }

  function selectedTeamOn(side) {
    var select = sideEl(side, "Team");
    return select ? select.value : "";
  }

  function syncSide(side) {
    var club = selectedTeamOn(side);
    var badge = sideEl(side, "Badge");
    var name = sideEl(side, "Name");
    if (badge) badge.textContent = initials(club);
    if (name) name.textContent = club || "Choose a club";
  }

  function message(text) {
    var box = el("qmMsg");
    if (box) box.textContent = text || "";
  }

  function selectorKey(side) {
    return "quickmatch_" + side;
  }

  function selectorState(side) {
    if (!selectorStates[side]) selectorStates[side] = { league: null, club: null, confirmed: null };
    return selectorStates[side];
  }

  function setSelectorState(side, league, club, confirmed, refresh) {
    var state = selectorState(side);
    state.league = league || null;
    state.club = club || null;
    state.confirmed = confirmed || null;
    if (refresh !== false) refreshSelector(side);
  }

  function refreshSelector(side) {
    if (selectorMounted[side] && typeof F16TeamSelector !== "undefined") {
      F16TeamSelector.refresh(selectorKey(side));
    }
  }

  function fillLeagues() {
    var all = leagues();
    var html = all.map(function (lg) {
      var meta = lg.country || lg.short || "";
      return '<option value="' + esc(lg.name) + '">' + esc(lg.name) + (meta ? " \u00b7 " + esc(meta) : "") + "</option>";
    }).join("");
    var home = sideEl("home", "League");
    var away = sideEl("away", "League");
    if (home) home.innerHTML = html;
    if (away) away.innerHTML = html;
  }

  function fillTeams(side, preferred, avoid) {
    var leagueSelect = sideEl(side, "League");
    var teamSelect = sideEl(side, "Team");
    if (!leagueSelect || !teamSelect) return;
    var clubs = clubsFor(leagueSelect.value);
    var pick = preferred && clubs.indexOf(preferred) >= 0 ? preferred : (clubs[0] || "");
    if (avoid && pick === avoid && clubs.length > 1) {
      pick = clubs[(clubs.indexOf(pick) + 1) % clubs.length];
    }
    teamSelect.innerHTML = clubs.length
      ? clubs.map(function (club) { return '<option value="' + esc(club) + '">' + esc(club) + "</option>"; }).join("")
      : '<option value="">No clubs available</option>';
    if (pick) teamSelect.value = pick;
    syncSide(side);
  }

  function mountSelector(side) {
    if (typeof F16TeamSelector === "undefined") return;
    var host = sideEl(side, "Selector");
    if (!host) return;
    F16TeamSelector.mount(host, {
      key: selectorKey(side),
      mode: "club",
      leagues: leagues(),
      state: selectorState(side),
      statusId: "qm" + (side === "home" ? "Home" : "Away") + "Status",
      confirmLabel: side === "home" ? "CONFIRM YOUR TEAM" : "CONFIRM OPPONENT",
      confirmedLabel: side === "home" ? "YOUR TEAM SELECTED \u2713" : "OPPONENT SELECTED \u2713",
      canConfirm: function (state, club) {
        var other = selectedTeamOn(otherSide(side));
        if (club && other && club === other) {
          message("Pick two different clubs.");
          return false;
        }
        return true;
      },
      onConfirm: function (state, club) {
        var leagueSelect = sideEl(side, "League");
        if (leagueSelect && state.league) leagueSelect.value = state.league;
        fillTeams(side, club, "");
        message("");
      }
    });
    selectorMounted[side] = true;
  }

  function initPickers() {
    var all = leagues();
    if (!all.length) return;
    fillLeagues();

    var homeClub = "";
    if (typeof selectedTeam === "string" && selectedTeam && leagueForClub(selectedTeam)) homeClub = selectedTeam;
    var homeLeague = homeClub ? leagueForClub(homeClub).name : all[0].name;
    if (!homeClub) {
      var homeClubs = clubsFor(homeLeague);
      homeClub = homeClubs[0] || "";
    }

    var awayLeague = homeLeague;
    var awayClubs = clubsFor(awayLeague);
    var awayClub = awayClubs.filter(function (club) { return club !== homeClub; })[0] || "";
    if (!awayClub) {
      for (var i = 1; i < all.length && !awayClub; i++) {
        awayLeague = all[i].name;
        awayClubs = clubsFor(awayLeague);
        awayClub = awayClubs.filter(function (club) { return club !== homeClub; })[0] || "";
      }
    }

    sideEl("home", "League").value = homeLeague;
    sideEl("away", "League").value = awayLeague;
    fillTeams("home", homeClub, awayClub);
    fillTeams("away", awayClub, selectedTeamOn("home"));
    setSelectorState("home", homeLeague, selectedTeamOn("home"), selectedTeamOn("home"), false);
    setSelectorState("away", awayLeague, selectedTeamOn("away"), selectedTeamOn("away"), false);
    message("");
  }

  function leagueChanged(side) {
    var leagueSelect = sideEl(side, "League");
    var league = leagueSelect ? leagueSelect.value : "";
    var clubs = clubsFor(league);
    fillTeams(side, clubs[0] || "", selectedTeamOn(otherSide(side)));
    setSelectorState(side, league, selectedTeamOn(side), selectedTeamOn(side), false);
    refreshSelector(side);
    message("");
  }

  function teamChanged(side) {
    var mine = selectedTeamOn(side);
    var theirs = selectedTeamOn(otherSide(side));
    if (mine && mine === theirs) {
      var leagueSelect = sideEl(side, "League");
      var clubs = clubsFor(leagueSelect ? leagueSelect.value : "");
      var index = clubs.indexOf(mine);
      for (var step = 1; step < clubs.length; step++) {
        var candidate = clubs[(index + step) % clubs.length];
        if (candidate !== theirs) {
          sideEl(side, "Team").value = candidate;
          break;
        }
      }
      message("Pick two different clubs.");
    } else {
      message("");
    }
    syncSide(side);
    var league = sideEl(side, "League");
    setSelectorState(side, league ? league.value : "", selectedTeamOn(side), selectedTeamOn(side), false);
    refreshSelector(side);
  }

  function swapTeams() {
    var homeLeague = sideEl("home", "League").value;
    var homeTeam = sideEl("home", "Team").value;
    var awayLeague = sideEl("away", "League").value;
    var awayTeam = sideEl("away", "Team").value;
    sideEl("home", "League").value = awayLeague;
    fillTeams("home", awayTeam, "");
    sideEl("away", "League").value = homeLeague;
    fillTeams("away", homeTeam, "");
    setSelectorState("home", awayLeague, selectedTeamOn("home"), selectedTeamOn("home"), false);
    setSelectorState("away", homeLeague, selectedTeamOn("away"), selectedTeamOn("away"), false);
    refreshSelector("home");
    refreshSelector("away");
    message("");
  }

  function open() {
    var all = leagues();
    if (!all.length) return;
    if (typeof TeamEdits !== "undefined" && TeamEdits.enterGlobal) TeamEdits.enterGlobal();
    initPickers();
    mountSelector("home");
    mountSelector("away");
    var modal = el("quickMatchModal");
    if (modal) modal.style.display = "flex";
  }

  function close() {
    var modal = el("quickMatchModal");
    if (modal) modal.style.display = "none";
    message("");
  }

  function start() {
    var home = selectedTeamOn("home");
    var away = selectedTeamOn("away");
    if (!home || !away) { message("Choose both teams first."); return; }
    if (home === away) { message("Pick two different clubs."); return; }
    if (selectorMounted.home && selectorState("home").confirmed !== home) {
      message("Confirm your team first.");
      return;
    }
    if (selectorMounted.away && selectorState("away").confirmed !== away) {
      message("Confirm the opponent first.");
      return;
    }
    if (typeof TEAM_ROSTERS !== "undefined" && (!TEAM_ROSTERS[home] || !TEAM_ROSTERS[away])) {
      message("One of those clubs is unavailable. Pick another team.");
      return;
    }

    close();
    restoreRosters();
    currentMode = "quickmatch";
    if (typeof TeamEdits !== "undefined" && TeamEdits.enterGlobal) TeamEdits.enterGlobal();
    selectedTeam = home;
    playerName = "YOU";
    captureRosters(home, away);
    friendlyContext = { opponent: away, winBonus: 0, quickMatch: true };

    document.getElementById("modeSelectScreen").style.display = "none";
    document.getElementById("menu").style.display = "none";
    enterScreen("gameScreen", "block");
    preparePlayerMatch();
    kickoffIntro = KICKOFF_INTRO_WAIT;
    beginMatch();
  }

  window.startModeQuickMatch = open;
  window.qmLeagueChanged = leagueChanged;
  window.qmTeamChanged = teamChanged;
  window.quickMatchSwap = swapTeams;
  window.quickMatchStart = start;
  window.quickMatchClose = close;
  window.quickMatchRestoreRosters = restoreRosters;
})();

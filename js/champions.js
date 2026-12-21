const CL_HUB_STORAGE_KEY = "clTournamentHub_v1";

function clSave() {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CL_HUB_STORAGE_KEY, JSON.stringify({
      v: 1,
      savedAt: Date.now(),
      selectedTeam: selectedTeam,
      playerName: playerName,
      eliminated: eliminated,
      tournament: JSON.parse(JSON.stringify(tournament))
    }));
  } catch (e) {}
}

function clLoad() {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(CL_HUB_STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.tournament || !Array.isArray(s.tournament.groups) || !s.selectedTeam) return null;
    return s;
  } catch (e) { return null; }
}

function clClearSave() {
  if (typeof localStorage === "undefined") return;
  try { localStorage.removeItem(CL_HUB_STORAGE_KEY); } catch (e) {}
}

function clRestoreState(s) {
  if (!s || !s.tournament) return;
  for (const key of Object.keys(tournament)) delete tournament[key];
  Object.assign(tournament, JSON.parse(JSON.stringify(s.tournament)));
  if (!Array.isArray(tournament.groups)) tournament.groups = [];
  if (!Array.isArray(tournament.knockout)) tournament.knockout = [];
  if (!tournament.stage) tournament.stage = "league";
  selectedTeam = s.selectedTeam;
  playerName = s.playerName || "YOU";
  eliminated = !!s.eliminated;
}

function clShowSetup() {
  currentMode = "champions";
  const hub = document.getElementById("championsScreen");
  if (hub) hub.style.display = "none";
  const game = document.getElementById("gameScreen");
  if (game) game.style.display = "none";
  const bracket = document.getElementById("bracketScreen");
  if (bracket) bracket.style.display = "none";
  document.getElementById("modeSelectScreen").style.display = "none";
  const menu = document.getElementById("menu");
  if (menu) enterScreen("menu", "flex");
}

function clHubSyncStage() {
  if (!tournament.groups || !tournament.groups.length) return;
  if (!tournament.knockout.length && groupStageComplete()) {
    const group = getPlayerGroup();
    if (!group) return;
    const standings = computeGroupStandings(group);
    const ordered = standings.map(row => row.team);
    buildKnockoutBracket(ordered);
    const rank = standings.findIndex(row => row.team === selectedTeam) + 1;
    const stage = knockoutStageForRank(rank);
    tournament.stage = stage === "eliminated" ? "eliminated" : stage;
    if (stage === "eliminated") eliminated = true;
    simulateRemainingKnockout();
    clSave();
    return;
  }
  if (tournament.knockout.length && !tournament.champion && !eliminated) {
    simulateRemainingKnockout();
  }
}

function clLeagueRounds() {
  const group = getPlayerGroup();
  if (!group) return 8;
  return (group.matches || []).reduce((max, m) => Math.max(max, m.round || 1), 0) || 8;
}

function clNextInfo() {
  const match = findPlayerMatch();
  if (!match) return null;
  const opponent = match.team1 === selectedTeam ? match.team2 : match.team1;
  if (match.clKnockout) {
    const round = (tournament.knockout || []).find(r => r.key === match.roundKey);
    const leg = match.legIndex === 0 ? "first leg" : "second leg";
    return {
      match: match,
      opponent: opponent,
      label: ((round && round.title) || "Knockout round") + " \u2014 " + leg
    };
  }
  return {
    match: match,
    opponent: opponent,
    round: match.round || 1,
    label: "Matchday " + (match.round || 1)
  };
}

function clPlayNext() {
  if (typeof matchRunning !== "undefined" && (matchRunning || awaitingStart)) return;
  clHubSyncStage();
  if (!clNextInfo()) { clSave(); clShowHub(); return; }
  const hub = document.getElementById("championsScreen");
  if (hub) hub.style.display = "none";
  const menu = document.getElementById("menu");
  if (menu) menu.style.display = "none";
  const bracket = document.getElementById("bracketScreen");
  if (bracket) bracket.style.display = "none";
  const game = document.getElementById("gameScreen");
  if (game) game.style.display = "none";
  enterScreen("gameScreen", "block");
  preparePlayerMatch();
  kickoffIntro = KICKOFF_INTRO_WAIT;
  beginMatch();
}

function clSimTie(match) {
  const tie = findKnockoutTie(match.roundKey, match.tieIndex);
  if (!tie) return;
  ensureKnockoutRefsResolved(tie);
  const leg = simulateKnockoutLeg(tie);
  if (!leg) return;
  if ((tie.legs || []).indexOf(leg) >= tie.legs.length - 1) resolveTie(tie);
  if (!tie.winner) return;
  const rounds = tournament.knockout || [];
  const idx = rounds.findIndex(r => r.key === match.roundKey);
  if (tie.winner !== selectedTeam) {
    eliminated = true;
    simulateRemainingKnockout();
    return;
  }
  if (idx >= 0 && rounds[idx + 1]) tournament.stage = rounds[idx + 1].key;
  else {
    tournament.champion = tie.winner;
    tournament.stage = "final";
  }
  simulateRemainingKnockout();
}

function clSimNext() {
  if (typeof matchRunning !== "undefined" && (matchRunning || awaitingStart)) return;
  clHubSyncStage();
  const info = clNextInfo();
  if (!info) { clSave(); clShowHub(); return; }
  if (info.match.clKnockout) clSimTie(info.match);
  else {
    simulateGroupMatch(info.match);
    simulateLeagueThrough(info.match.round || 1);
  }
  clHubSyncStage();
  clSave();
  clShowHub();
}

function clShowHub() {
  currentMode = "champions";
  if (!matchRunning) awaitingStart = false;
  if (!tournament.groups || !tournament.groups.length || !selectedTeam) { clShowSetup(); return; }
  clHubSyncStage();
  const body = document.getElementById("clBody");
  if (!body) return;
  const title = document.getElementById("clTitle");
  const sub = document.getElementById("clSubtitle");
  const info = clNextInfo();
  const champion = tournament.champion;

  if (champion === selectedTeam) {
    if (title) title.textContent = "Champions League Winners";
    if (sub) sub.textContent = "You lifted the trophy with " + selectedTeam + "!";
  } else if (champion) {
    if (title) title.textContent = "Tournament Over";
    if (sub) sub.textContent = champion + " won the UEFA Champions League.";
  } else if (eliminated) {
    if (title) title.textContent = "Eliminated";
    if (sub) sub.textContent = "Your Champions League campaign is over. The tournament plays on without you.";
  } else if (info) {
    if (title) title.textContent = selectedTeam + " \u2014 Champions League";
    if (sub) sub.textContent = info.label + ". Next: " + selectedTeam + " vs " + info.opponent + ".";
  } else {
    if (title) title.textContent = selectedTeam + " \u2014 Champions League";
    if (sub) sub.textContent = "Awaiting the next round.";
  }

  let actions = "";
  if (champion || eliminated) {
    actions = '<button class="wcPrimaryBtn" onclick="clNewTournament()">New Tournament</button>';
  } else if (info) {
    const simLabel = info.match.clKnockout ? "Simulate Leg" : "Simulate It";
    actions =
      '<button class="wcPrimaryBtn" onclick="clPlayNext()">Play Next Match</button>' +
      '<button class="wcGhostBtn" onclick="clSimNext()">' + simLabel + '</button>';
  }
  actions += '<button class="wcGhostBtn" onclick="baseSquadOpen()">Squad &amp; Formation</button>';
  actions += '<button class="wcGhostBtn" onclick="clQuitToMenu()">Quit to Menu</button>';

  const group = getPlayerGroup();
  const standingsHTML = group ? makeGroupHTML(group) : "";
  const bracketHTML = (tournament.knockout && tournament.knockout.length)
    ? makeKnockoutBracketHTML()
    : '<div class="wcBracketPending">The knockout bracket appears once the league phase is complete.</div>';

  body.innerHTML =
    '<div class="wcHubActions">' + actions + '</div>' +
    (champion ? '<div class="wcChampion">Champions League Winners: <b>' + escapeHtml(champion) + '</b></div>' : "") +
    '<div class="wcHubCols">' +
      '<div class="wcGroupsCol">' + standingsHTML + '</div>' +
      '<div class="wcBracketCol">' + bracketHTML + '</div>' +
    '</div>';

  document.getElementById("modeSelectScreen").style.display = "none";
  document.getElementById("menu").style.display = "none";
  document.getElementById("gameScreen").style.display = "none";
  document.getElementById("bracketScreen").style.display = "none";
  enterScreen("championsScreen", "block");
  clSave();
}

function clNewTournament() {
  clClearSave();
  const hub = document.getElementById("championsScreen");
  if (hub) hub.style.display = "none";
  if (typeof restartTournament === "function") restartTournament();
  const menu = document.getElementById("menu");
  if (menu) enterScreen("menu", "flex");
}

function clQuitToMenu() {
  clSave();
  const hub = document.getElementById("championsScreen");
  if (hub) hub.style.display = "none";
  quitToMenu();
}

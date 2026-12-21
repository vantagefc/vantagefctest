(function () {
  "use strict";

  const registry = Object.create(null);

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function jsArg(value) {
    return String(value == null ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'");
  }

  function initials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
    return (parts[0][0] + parts[1][0] + (parts[2] ? parts[2][0] : "")).toUpperCase();
  }

  function playerOvr(player, role) {
    if (!player) return 60;
    try {
      if (typeof calculateOverall === "function") {
        const value = Number(calculateOverall(player, role));
        if (isFinite(value) && value > 0) return value;
      }
    } catch (e) {}
    return Number(player.ovr) || 60;
  }

  function avgRole(list, role) {
    if (!Array.isArray(list) || !list.length) return 60;
    let total = 0;
    let count = 0;
    for (const player of list) {
      if (!player) continue;
      total += playerOvr(player, role);
      count++;
    }
    return count ? Math.round(total / count) : 60;
  }

  function rating(name) {
    const roster = (typeof TEAM_ROSTERS !== "undefined" && TEAM_ROSTERS) ? TEAM_ROSTERS[name] : null;
    if (!roster) return null;
    const att = avgRole(roster.attackers, "attacker");
    const mid = avgRole(roster.midfielders, "midfielder");
    const gk = avgRole(roster.goalkeeper ? [roster.goalkeeper] : [], "goalkeeper");
    const dfs = avgRole(roster.defenders, "defender");
    const def = Math.round((dfs * 3 + gk) / 4);
    return { att, mid, def, ovr: Math.round((att + mid + def) / 3) };
  }

  function shieldSVG(name, primary, code, sub) {
    const color = primary || "#27406B";
    const nm = String(name || "").slice(0, 12).toUpperCase();
    return '<svg class="f16Shield" viewBox="0 0 150 170" role="img" aria-label="' + esc(name) + ' crest">' +
      '<path d="M15 12 L135 12 L129 103 Q120 139 75 159 Q30 139 21 103 Z" fill="' + esc(color) + '" stroke="#ffffff" stroke-width="3"/>' +
      '<path d="M24 21 L126 21 L121 101 Q112 132 75 150 Q38 132 29 101 Z" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.55"/>' +
      '<path d="M39 32 H111 V90 H39 Z" fill="none" stroke="#ffffff" stroke-width="2" opacity="0.75"/>' +
      '<text x="75" y="63" text-anchor="middle" font-size="14" font-weight="900" fill="#ffffff">' + esc(code || initials(name)) + '</text>' +
      '<text x="75" y="87" text-anchor="middle" font-size="9" font-weight="900" fill="#ffffff">' + esc(nm) + '</text>' +
      '<path d="M49 105 L75 91 L101 105 L75 126 Z" fill="#ffffff" stroke="' + esc(color) + '" stroke-width="1.5"/>' +
      '<circle cx="75" cy="108" r="7" fill="' + esc(color) + '" stroke="#ffffff" stroke-width="1.5"/>' +
      '<text x="75" y="143" text-anchor="middle" font-size="9" font-weight="900" fill="#ffffff">' + esc(sub || "") + '</text>' +
      '</svg>';
  }

  function countryOf(league) {
    if (!league) return "";
    return String(league.country || league.name || "");
  }

  function clubsOf(league) {
    return ((league && league.clubs) || []).slice().sort((a, b) => String(a).localeCompare(String(b)));
  }

  function normalizeLeagues(list) {
    const out = [];
    for (const source of (list || [])) {
      if (!source || !source.name) continue;
      const clubs = (source.clubs || []).filter(Boolean);
      if (!clubs.length) continue;
      out.push({
        name: String(source.name),
        country: String(source.country || source.name),
        short: String(source.short || ""),
        color: source.color || "",
        tier: source.tier,
        clubs
      });
    }
    return out;
  }

  function normalizeNations(list) {
    const out = [];
    const seen = Object.create(null);
    for (const source of (list || [])) {
      const name = typeof source === "string" ? source : source && source.name;
      if (!name || seen[name]) continue;
      seen[name] = true;
      out.push({
        name: String(name),
        code: String((source && source.code) || initials(name)),
        color: (source && source.color) || "",
        rank: source && source.rank
      });
    }
    return out;
  }

  function currentLeague(entry) {
    return entry.leagues.find(lg => lg.name === entry.state.league) || entry.leagues[0] || null;
  }

  function currentClubs(entry) {
    return clubsOf(currentLeague(entry));
  }

  function currentClub(entry) {
    const list = currentClubs(entry);
    if (entry.state.club && list.indexOf(entry.state.club) >= 0) return entry.state.club;
    return list[0] || "";
  }

  function currentNation(entry) {
    const list = entry.nations;
    if (entry.state.nation && list.some(n => n.name === entry.state.nation)) return entry.state.nation;
    return list.length ? list[0].name : "";
  }

  function selectedValue(entry) {
    return entry.mode === "nation" ? currentNation(entry) : currentClub(entry);
  }

  function selectedNation(entry, name) {
    return entry.nations.find(n => n.name === name) || entry.nations[0] || null;
  }

  function ensureEntry(entry) {
    if (entry.mode === "nation") {
      if (!entry.nations.length) return;
      if (entry.state.nation && !entry.nations.some(n => n.name === entry.state.nation)) entry.state.nation = null;
      if (!entry.state.nation) entry.state.nation = entry.nations[0].name;
      if (entry.state.confirmed && entry.state.confirmed !== entry.state.nation) entry.state.confirmed = null;
      return;
    }

    if (!entry.leagues.length) return;
    const owner = entry.state.club
      ? entry.leagues.find(lg => clubsOf(lg).indexOf(entry.state.club) >= 0)
      : null;
    if (owner) entry.state.league = owner.name;
    if (!entry.leagues.some(lg => lg.name === entry.state.league)) {
      entry.state.league = entry.leagues[0].name;
    }
    const clubs = currentClubs(entry);
    if (entry.state.club && clubs.indexOf(entry.state.club) < 0) entry.state.club = null;
    if (!entry.state.club) entry.state.club = clubs[0] || null;
    if (entry.state.confirmed && entry.state.confirmed !== entry.state.club) entry.state.confirmed = null;
  }

  function statusText(entry, selected) {
    if (entry.mode === "nation") {
      const competition = entry.opts.competitionLabel || "World Cup";
      if (entry.state.confirmed === selected) return "Selected: " + selected + " \u2014 " + competition + ".";
      return "International  /  " + selected;
    }
    const league = currentLeague(entry);
    const country = countryOf(league);
    if (entry.state.confirmed === selected) {
      return "Selected: " + selected + " \u2014 " + country + ", " + (league ? league.name : "") + ".";
    }
    return country + "  /  " + (league ? league.name : "") + "  /  " + selected;
  }

  function nationList(entry) {
    const out = [];
    for (const league of entry.leagues) {
      const country = countryOf(league);
      if (out.indexOf(country) < 0) out.push(country);
    }
    return out;
  }

  function move(entry, part, dir) {
    if (!entry) return false;

    if (entry.mode === "nation") {
      if (part !== "nation") return false;
      if (entry.nations.length <= 1) return false;
      let index = entry.nations.findIndex(n => n.name === currentNation(entry));
      if (index < 0) index = 0;
      index = (index + (dir >= 0 ? 1 : -1) + entry.nations.length) % entry.nations.length;
      entry.state.nation = entry.nations[index].name;
      entry.state.confirmed = null;
      return true;
    }

    if (part === "nation") {
      const countries = nationList(entry);
      if (countries.length <= 1) return false;
      const league = currentLeague(entry);
      let index = countries.indexOf(countryOf(league));
      if (index < 0) index = 0;
      index = (index + (dir >= 0 ? 1 : -1) + countries.length) % countries.length;
      const first = entry.leagues.find(lg => countryOf(lg) === countries[index]);
      if (first) entry.state.league = first.name;
      entry.state.club = null;
      entry.state.confirmed = null;
      return true;
    }

    if (part === "league") {
      const league = currentLeague(entry);
      const country = countryOf(league);
      const leagues = entry.leagues.filter(lg => countryOf(lg) === country);
      if (leagues.length <= 1) return false;
      let index = leagues.findIndex(lg => lg.name === entry.state.league);
      if (index < 0) index = 0;
      index = (index + (dir >= 0 ? 1 : -1) + leagues.length) % leagues.length;
      entry.state.league = leagues[index].name;
      entry.state.club = null;
      entry.state.confirmed = null;
      return true;
    }

    if (part === "club") {
      const clubs = currentClubs(entry);
      if (!clubs.length) return false;
      let index = entry.state.club ? clubs.indexOf(entry.state.club) : 0;
      if (index < 0) index = 0;
      index = (index + (dir >= 0 ? 1 : -1) + clubs.length) % clubs.length;
      entry.state.club = clubs[index];
      entry.state.confirmed = null;
      return true;
    }

    return false;
  }

  function statusId(entry) {
    return entry.opts.statusId || ("f16Status_" + entry.key.replace(/[^a-z0-9_-]/gi, "_"));
  }

  function ratingHTML(team) {
    const rt = rating(team);
    const stars = rt ? Math.max(1, Math.min(5, Math.round(Number(rt.ovr) / 20))) : 0;
    return '<div class="f16RateGrid">' +
      '<div class="f16Rate"><div class="f16RateVal">' + (rt ? rt.att : "-") + '</div><div class="f16RateLabel">ATTACK</div></div>' +
      '<div class="f16Rate"><div class="f16RateVal">' + (rt ? rt.mid : "-") + '</div><div class="f16RateLabel">MIDFIELD</div></div>' +
      '<div class="f16Rate"><div class="f16RateVal">' + (rt ? rt.def : "-") + '</div><div class="f16RateLabel">DEFENCE</div></div>' +
      '</div>' +
      '<div class="f16Stars">' + "\u2605".repeat(stars) + "\u2606".repeat(5 - stars) + '</div>';
  }

  function clubHTML(entry) {
    const league = currentLeague(entry);
    const country = countryOf(league);
    const clubs = currentClubs(entry);
    const club = currentClub(entry);
    const confirmed = !!(club && entry.state.confirmed === club);
    const leaguesInCountry = entry.leagues.filter(lg => countryOf(lg) === country).length;
    const index = club ? clubs.indexOf(club) + 1 : 0;
    const primary = (typeof teamColors !== "undefined" && teamColors && teamColors[club])
      ? String(teamColors[club])
      : ((league && league.color) ? String(league.color) : "#27406B");
    const leagueDisabled = leaguesInCountry <= 1 ? " disabled" : "";
    const status = statusText(entry, club);
    const confirmLabel = confirmed
      ? (entry.opts.confirmedLabel || "CLUB SELECTED \u2713")
      : (entry.opts.confirmLabel || "CONFIRM CLUB");
    const key = jsArg(entry.key);

    return '<div class="f16Layout">' +
      '<div class="f16Col">' +
      '<section class="f16PBox"><div class="f16PHead"><h2>Nation</h2><span class="f16PStep">01 / 03</span></div>' +
      '<div class="f16ArrowRow">' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'nation\',-1)" title="Previous nation">&lsaquo;</button>' +
      '<div class="f16ArrowCtr"><div class="f16NationCode">' + esc((typeof WC_NATION_BY_NAME !== "undefined" && WC_NATION_BY_NAME[country] && WC_NATION_BY_NAME[country].code) || (league && league.short) || "") + '</div>' +
      '<div class="f16SelName">' + esc(country) + '</div>' +
      '<div class="f16SelDesc">Select nation</div></div>' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'nation\',1)" title="Next nation">&rsaquo;</button>' +
      '</div></section>' +
      '<section class="f16PBox"><div class="f16PHead"><h2>League</h2><span class="f16PStep">02 / 03</span></div>' +
      '<div class="f16ArrowRow">' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'league\',-1)" title="Previous league"' + leagueDisabled + '>&lsaquo;</button>' +
      '<div class="f16ArrowCtr"><div class="f16LeagueCircle">' + esc(league && league.short ? league.short : "") + '</div>' +
      '<div class="f16SelName">' + esc(league ? league.name : "") + '</div>' +
      '<div class="f16SelDesc">' + (leaguesInCountry > 1 ? "Tier " + esc(Math.round(Number(league && league.tier) || 1)) + " of " + leaguesInCountry : "Select league") + '</div></div>' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'league\',1)" title="Next league"' + leagueDisabled + '>&rsaquo;</button>' +
      '</div></section>' +
      '</div>' +
      '<section class="f16PBox f16TeamPanel"><div class="f16PHead"><h2>' + esc(entry.opts.teamPanelTitle || "Club Selection") + '</h2><span class="f16PStep">03 / 03</span></div>' +
      '<div class="f16TeamDisplay">' +
      '<div class="f16ShieldWrap">' + (club ? shieldSVG(club, primary, initials(club), league && league.short) : "") + '</div>' +
      '<div class="f16TeamName">' + esc(club) + '</div>' +
      '<div class="f16TeamMeta">' + esc(country + " \u00b7 " + (league ? league.name : "")) + '</div>' +
      '<div class="f16ArrowRow f16TeamNav">' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'club\',-1)" title="Previous club">&lsaquo;</button>' +
      '<div class="f16ArrowCtr"><div class="f16SelName">Choose Club</div><div class="f16TeamCount">TEAM ' + index + ' / ' + clubs.length + '</div></div>' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'club\',1)" title="Next club">&rsaquo;</button>' +
      '</div>' +
      ratingHTML(club) +
      '<button type="button" class="f16Confirm" onclick="F16TeamSelector.confirm(\'' + key + '\')">' + confirmLabel + '</button>' +
      '</div></section>' +
      '</div>' +
      '<div class="f16Status" id="' + esc(statusId(entry)) + '">' + esc(status) + '</div>';
  }

  function nationHTML(entry) {
    const nationName = currentNation(entry);
    const nation = selectedNation(entry, nationName);
    const confirmed = !!(nationName && entry.state.confirmed === nationName);
    const index = nationName ? entry.nations.findIndex(n => n.name === nationName) + 1 : 0;
    const status = statusText(entry, nationName);
    const confirmLabel = confirmed
      ? (entry.opts.confirmedLabel || "NATION SELECTED \u2713")
      : (entry.opts.confirmLabel || "CONFIRM NATION");
    const key = jsArg(entry.key);
    const competition = entry.opts.competitionLabel || "World Cup";

    return '<div class="f16Layout f16NationLayout">' +
      '<div class="f16Col">' +
      '<section class="f16PBox"><div class="f16PHead"><h2>Nation</h2><span class="f16PStep">01 / 01</span></div>' +
      '<div class="f16ArrowRow">' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'nation\',-1)" title="Previous nation">&lsaquo;</button>' +
      '<div class="f16ArrowCtr"><div class="f16NationCode">' + esc(nation ? nation.code : "") + '</div>' +
      '<div class="f16SelName">' + esc(nationName) + '</div>' +
      '<div class="f16SelDesc">Select nation</div></div>' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'nation\',1)" title="Next nation">&rsaquo;</button>' +
      '</div></section>' +
      '</div>' +
      '<section class="f16PBox f16TeamPanel"><div class="f16PHead"><h2>' + esc(entry.opts.teamPanelTitle || "Nation Selection") + '</h2><span class="f16PStep">01 / 01</span></div>' +
      '<div class="f16TeamDisplay">' +
      '<div class="f16ShieldWrap">' + (nationName ? shieldSVG(nationName, nation && nation.color, nation && nation.code, "WC") : "") + '</div>' +
      '<div class="f16TeamName">' + esc(nationName) + '</div>' +
      '<div class="f16TeamMeta">' + esc("International \u00b7 " + competition) + '</div>' +
      '<div class="f16ArrowRow f16TeamNav">' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'nation\',-1)" title="Previous nation">&lsaquo;</button>' +
      '<div class="f16ArrowCtr"><div class="f16SelName">Choose Nation</div><div class="f16TeamCount">NATION ' + index + ' / ' + entry.nations.length + '</div></div>' +
      '<button type="button" class="f16ArrowBtn" onclick="F16TeamSelector.step(\'' + key + '\',\'nation\',1)" title="Next nation">&rsaquo;</button>' +
      '</div>' +
      ratingHTML(nationName) +
      '<button type="button" class="f16Confirm" onclick="F16TeamSelector.confirm(\'' + key + '\')">' + confirmLabel + '</button>' +
      '</div></section>' +
      '</div>' +
      '<div class="f16Status" id="' + esc(statusId(entry)) + '">' + esc(status) + '</div>';
  }

  function render(key) {
    const entry = registry[key];
    if (!entry || !entry.el) return;
    ensureEntry(entry);
    entry.el.innerHTML = entry.mode === "nation" ? nationHTML(entry) : clubHTML(entry);
  }

  function mount(el, options) {
    if (!el || !options) return null;
    const key = String(options.key || ("f16_" + (Object.keys(registry).length + 1)));
    const mode = options.mode === "nation" ? "nation" : "club";
    const entry = {
      key,
      mode,
      el,
      opts: options,
      state: options.state || {},
      leagues: mode === "club" ? normalizeLeagues(options.leagues) : [],
      nations: mode === "nation" ? normalizeNations(options.nations) : []
    };
    if ((mode === "club" && !entry.leagues.length) || (mode === "nation" && !entry.nations.length)) {
      el.innerHTML = '<div class="f16Status">No teams available.</div>';
      return null;
    }
    registry[key] = entry;
    render(key);
    return key;
  }

  function step(key, part, dir) {
    const entry = registry[key];
    if (!entry) return;
    if (!move(entry, part, dir)) return;
    render(key);
    if (typeof entry.opts.onChange === "function") {
      entry.opts.onChange(entry.state, selectedValue(entry), false);
    }
  }

  function confirm(key) {
    const entry = registry[key];
    if (!entry) return;
    const value = selectedValue(entry);
    if (!value) return;
    if (typeof entry.opts.canConfirm === "function" && !entry.opts.canConfirm(entry.state, value)) {
      if (typeof entry.opts.onBlocked === "function") entry.opts.onBlocked(entry.state, value);
      return;
    }
    entry.state[entry.mode === "nation" ? "nation" : "club"] = value;
    entry.state.confirmed = value;
    render(key);
    if (typeof entry.opts.onConfirm === "function") entry.opts.onConfirm(entry.state, value);
    if (typeof entry.opts.onChange === "function") entry.opts.onChange(entry.state, value, true);
  }

  function refresh(key) {
    if (registry[key]) render(key);
  }

  window.F16TeamSelector = {
    mount,
    step,
    confirm,
    refresh,
    rating
  };
})();

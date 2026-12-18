/* eslint-env node */
// Checks the rules behind the baseball postseason page: how a series reads,
// byes, conference tournaments, double elimination, the All-Star score, the
// WBC pools and which season a section opens on.
// Run with: node --test scripts/testBaseballPostseason.cjs

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

function loadTypeScript(path, stubs = {}) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const exports = {};
  const load = (name) => (name in stubs ? stubs[name] : require(name));
  new Function("require", "exports", compiled)(load, exports);
  return exports;
}

const post = loadTypeScript("src/_utility/baseballPostseason.ts", {
  "../models/baseball/baseballEventModels": {},
});

let nextId = 1;
const team = (id, seed = 0) => ({ id, abbrev: `T${id}`, seed });
const series = (a, b, winsA, winsB, length, status, extra = {}) => ({
  series_id: nextId++,
  conference: null,
  team_a: typeof a === "number" ? team(a) : a,
  team_b: typeof b === "number" ? team(b) : b,
  wins_a: winsA,
  wins_b: winsB,
  series_length: length,
  status,
  winner:
    status === "complete"
      ? { id: winsA > winsB ? (a.id ?? a) : (b.id ?? b), abbrev: `T${winsA > winsB ? (a.id ?? a) : (b.id ?? b)}` }
      : null,
  ...extra,
});

test("a series needs most of its games and says how long it is", () => {
  assert.deepEqual([1, 3, 5, 7].map(post.winsNeeded), [1, 2, 3, 4]);
  assert.equal(post.seriesLengthText(1), "One game");
  assert.equal(post.seriesLengthText(7), "Best of 7");
});

test("a series reads as a sentence at every stage", () => {
  assert.equal(post.seriesResultText(series(1, 2, 0, 0, 7, "pending")), "T1 against T2");
  assert.equal(post.seriesResultText(series(1, 2, 1, 2, 7, "active")), "T2 lead T1 2-1");
  assert.equal(post.seriesResultText(series(1, 2, 2, 2, 7, "active")), "T1 and T2 are tied 2-2");
  assert.equal(post.seriesResultText(series(1, 2, 4, 1, 7, "complete")), "T1 beat T2 4-1");
  assert.equal(post.seriesResultText(series(1, 2, 0, 1, 1, "complete")), "T2 beat T1");
  assert.equal(post.seriesStatusText(series(1, 2, 1, 2, 7, "active")), "Game 4");
  assert.equal(post.seriesStatusText(series(1, 2, 4, 1, 7, "complete")), "Final");
  assert.equal(post.seriesStatusText(series(1, 2, 0, 0, 7, "pending")), "Not started");
});

test("a bye is a team in the next round that did not play this one", () => {
  const wildCard = [series(team(3, 3), team(6, 6), 2, 0, 3, "complete"), series(team(4, 4), team(5, 5), 2, 1, 3, "complete")];
  const division = [series(team(1, 1), team(4, 4), 0, 0, 5, "pending"), series(team(2, 2), team(3, 3), 0, 0, 5, "pending")];
  assert.deepEqual(post.byeTeams(wildCard, division).map((entry) => entry.id), [1, 2]);
  assert.deepEqual(post.byeTeams([], division), []);
});

test("conference tournament rounds are named from the final back", () => {
  assert.deepEqual(post.sortTournamentRounds(["CT_R10", "CT_R2", "CT_R1"]), ["CT_R1", "CT_R2", "CT_R10"]);
  assert.deepEqual([1, 2, 3, 4].map((round) => post.tournamentRoundLabel(round, 4)),
    ["Round 1", "Quarterfinals", "Semifinals", "Final"]);
});

test("a conference tournament is not started, in progress or won", () => {
  assert.equal(post.conferenceTournamentSummary("Big", { rounds: {}, total_rounds: 3 }).status, "not_started");
  const early = post.conferenceTournamentSummary("Big", {
    rounds: { CT_R1: [series(1, 2, 1, 0, 1, "complete")] },
    total_rounds: 3,
  });
  assert.deepEqual([early.status, early.currentRound, early.totalRounds], ["in_progress", 1, 3]);
  assert.equal(post.conferenceTournamentStatusText(early), "Quarterfinals");
  // The latest round being complete is not a title unless it is the final.
  assert.equal(early.champion, null);
  const done = post.conferenceTournamentSummary("Big", {
    rounds: { CT_R1: [series(1, 2, 1, 0, 1, "complete")], CT_R2: [series(1, 3, 0, 1, 1, "complete")] },
    total_rounds: 2,
  });
  assert.deepEqual([done.status, done.champion], ["complete", "T3"]);
  assert.equal(post.conferenceTournamentStatusText(done), "Won by T3");
  // Without the depth, the rounds seen so far are all that is known.
  const guess = post.conferenceTournamentSummary("Big", { rounds: { CT_R1: [series(1, 2, 1, 0, 1, "complete")] } });
  assert.equal(guess.status, "complete");
});

test("a double elimination group lists its games in the order played", () => {
  const rounds = {
    REG_RF: [series(1, 3, 1, 0, 1, "complete")],
    REG_G1: [series(1, 4, 1, 0, 1, "complete"), series(2, 3, 0, 1, 1, "complete")],
    REG_L2: [series(4, 3, 0, 1, 1, "complete")],
    REG_WF: [series(1, 3, 1, 0, 1, "complete")],
    REG_LB: [series(4, 2, 1, 0, 1, "complete")],
  };
  assert.deepEqual(post.doubleEliminationGames(rounds).map((game) => game.label), [
    "Opening game", "Opening game", "Winners' game", "Elimination game",
    "Second elimination game", "Final",
  ]);
  assert.deepEqual(post.doubleEliminationGames({}), []);
});

test("an All-Star roster lists starters first, around the diamond", () => {
  const player = (name, position, starter) => ({ player_id: name.length, name, team: "X", position, is_starter: starter, source: "auto" });
  const sorted = post.sortAllStarRoster([
    player("Reserve", "C", false), player("Short", "ss", true), player("Catcher", "C", true), player("Arm", "SP", true),
  ]);
  assert.deepEqual(sorted.map((entry) => entry.name), ["Catcher", "Short", "Arm", "Reserve"]);
});

test("the All-Star score follows the league labels, not home and away", () => {
  assert.deepEqual(post.allStarScore({ home_label: "AL", away_label: "NL", home_score: 1, away_score: 3 }),
    { al: 1, nl: 3, winner: "NL" });
  assert.deepEqual(post.allStarScore({ home_label: "NL", away_label: "AL", home_score: 1, away_score: 3 }),
    { al: 3, nl: 1, winner: "AL" });
  // Results without labels: the American League was away.
  assert.deepEqual(post.allStarScore({ home_score: 2, away_score: 2 }), { al: 2, nl: 2, winner: null });
});

test("a WBC pool table orders by wins, then losses, then seed", () => {
  const country = (code, pool, wins, losses, seed) => ({ country_code: code, country_name: code, pool_group: pool, pool_wins: wins, pool_losses: losses, eliminated: false, seed });
  const teams = [country("A", "B", 1, 2, 1), country("B", "A", 2, 1, 4), country("C", "A", 2, 1, 2), country("D", "A", 3, 0, 9)];
  assert.deepEqual(post.wbcPools(teams), ["A", "B"]);
  assert.deepEqual(post.wbcPoolTable(teams, "A").map((entry) => entry.country_code), ["D", "C", "B"]);
});

test("a section opens on the newest season that has its event", () => {
  const seasons = [{ id: 4, year: 2027 }, { id: 1, year: 2026 }];
  const events = {
    4: [{ id: 9, league_year_id: 4, event_type: "wbc", status: "setup" }],
    1: [{ id: 7, league_year_id: 1, event_type: "allstar", status: "completed" },
      { id: null, league_year_id: 1, event_type: "playoff", league_level: 9, status: "complete" }],
  };
  assert.equal(post.seasonWithEvent(seasons, events, "wbc", 1), 4);
  assert.equal(post.seasonWithEvent(seasons, events, "allstar", 1), 1);
  assert.equal(post.seasonWithEvent(seasons, events, "playoff", 1, 9), 1);
  assert.equal(post.seasonWithEvent(seasons, events, "playoff", 4, 3), 4);
  assert.equal(post.seasonWithEvent(seasons, {}, "wbc", 1), 1);
  assert.equal(post.eventOf(events[1], "allstar").id, 7);
  assert.equal(post.eventOf(events[1], "playoff"), undefined);
  assert.equal(post.eventOf(undefined, "wbc"), undefined);
});

test("a series game reads as its winner's score, or when it is due", () => {
  const series = {
    team_a: { id: 1, abbrev: "NYM", seed: 1 },
    team_b: { id: 2, abbrev: "PHI", seed: 4 },
  };
  const game = (extra) => ({
    game_id: 9, game_number: 1, season_week: 50, season_subweek: "c",
    home_team_id: 1, away_team_id: 2, played: true,
    home_score: 3, away_score: 5, winning_team_id: 2, game_outcome: "AWAY_WIN", ...extra,
  });
  assert.equal(post.seriesGameText(series, game({})), "PHI 5-3");
  assert.equal(post.seriesGameText(series, game({ home_score: 7 })), "NYM 7-5");
  assert.equal(
    post.seriesGameText(series, game({ played: false, home_score: null, away_score: null, game_outcome: null })),
    "Week 50, Day C",
  );
  assert.equal(post.seriesGameText(series, game({ game_outcome: "CANCELLED" })), "Cancelled");
});

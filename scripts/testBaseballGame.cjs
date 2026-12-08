/* eslint-env node */
// Checks what the baseball game page works out from a box score and
// play-by-play: decisions, notes, standouts, pitch mixes, and the lines that
// place a game in its season.
// Run with: node --test scripts/testBaseballGame.cjs

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

function loadTypeScript(path) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const exports = {};
  new Function("require", "exports", compiled)(require, exports);
  return exports;
}

const game = loadTypeScript("src/_utility/baseballGame.ts");

const bat = (name, over) => ({
  player_id: name.length,
  name,
  batting_order: 1,
  ab: 4,
  r: 0,
  h: 0,
  "2b": 0,
  "3b": 0,
  hr: 0,
  rbi: 0,
  bb: 0,
  hbp: 0,
  so: 0,
  sb: 0,
  cs: 0,
  ...over,
});
const pit = (name, over) => ({
  player_id: name.length + 100,
  name,
  gs: 0,
  ip: "1.0",
  h: 0,
  r: 0,
  er: 0,
  bb: 0,
  so: 0,
  hr: 0,
  dec: "",
  ...over,
});

test("innings and outs convert both ways", () => {
  assert.equal(game.outsFromInnings("6.2"), 20);
  assert.equal(game.outsFromInnings("0.1"), 1);
  assert.equal(game.inningsFromOuts(20), "6.2");
  assert.equal(game.inningsFromOuts(27), "9.0");
});

test("ordinals", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(game.ordinal), [
    "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd",
  ]);
});

test("batting notes name who did what, with counts over one", () => {
  const lines = [
    bat("Bobbie Cohen", { "2b": 2, sb: 1 }),
    bat("Miguel De La Cruz", { hr: 1, "2b": 1 }),
    bat("Ron Herrera", {}),
  ];
  assert.deepEqual(game.battingNotes(lines), [
    ["2B", "Cohen 2, De La Cruz"],
    ["HR", "De La Cruz"],
    ["SB", "Cohen"],
  ]);
  assert.deepEqual(game.battingNotes([bat("Ron Herrera", {})]), []);
});

test("totals add the lineup", () => {
  const totals = game.battingTotals([bat("A B", { h: 2, r: 1, rbi: 3 }), bat("C D", { h: 1, so: 2 })]);
  assert.deepEqual(totals, { ab: 8, r: 1, h: 3, rbi: 3, bb: 0, so: 2 });
});

test("decisions are read from both staffs", () => {
  const staff = [pit("Win Ner", { dec: "W" }), pit("Lo Ser", { dec: "L" }), pit("Clo Ser", { dec: "S" })];
  const decided = game.gameDecisions(staff);
  assert.equal(decided.win.name, "Win Ner");
  assert.equal(decided.loss.name, "Lo Ser");
  assert.equal(decided.save.name, "Clo Ser");
  assert.equal(game.gameDecisions([pit("No One", {})]).save, null);
});

test("a hitter's line reads as a box score would say it", () => {
  assert.equal(
    game.battingSummary(bat("X Y", { h: 3, hr: 1, "2b": 2, rbi: 4, r: 2, bb: 1 })),
    "3-4, HR, 2 2B, 4 RBI, 2 R, BB",
  );
  assert.equal(game.battingSummary(bat("X Y", {})), "0-4");
});

test("the standouts are the men who did most, not the ones who did nothing", () => {
  const batting = [
    bat("Big Day", { h: 3, hr: 2, rbi: 5, r: 2 }),
    bat("Quiet Night", { so: 3 }),
    bat("Pinch Runner", { ab: 0 }),
    bat("Solid Game", { h: 2, "2b": 1, rbi: 1 }),
  ];
  const pitching = [
    pit("Ace Starter", { gs: 1, ip: "8.0", h: 3, so: 10, dec: "W" }),
    pit("Rough Outing", { ip: "0.2", h: 4, r: 5, er: 5, bb: 2 }),
  ];
  const top = game.topPerformers(batting, pitching, 3);
  assert.deepEqual(top.map((p) => p.name), ["Big Day", "Ace Starter", "Solid Game"]);
  assert.equal(top[1].kind, "pitcher");
  assert.equal(top[1].line, "8.0 IP, 3 H, 0 ER, 0 BB, 10 K");
  const all = game.topPerformers(batting, pitching, 10).map((p) => p.name);
  assert.equal(all.includes("Quiet Night"), false);
  assert.equal(all.includes("Pinch Runner"), false);
  assert.equal(all.includes("Rough Outing"), false);
});

const atBat = (seq, inning, half, runs, home, away) => ({
  seq,
  inning,
  half,
  rbi: runs,
  runs_scored: Array.from({ length: runs }, (_, i) => ({ id: i })),
  score_after: { home, away },
});

test("scoring plays and the inning strip", () => {
  const atBats = [
    atBat(1, 1, "top", 0, 0, 0),
    atBat(2, 1, "top", 2, 0, 2),
    atBat(3, 1, "bottom", 0, 0, 2),
    atBat(4, 2, "top", 1, 0, 3),
  ];
  assert.deepEqual(game.scoringPlays(atBats).map((a) => a.seq), [2, 4]);
  assert.deepEqual(
    game.halfInnings(atBats).map((h) => [h.inning, h.half, h.runs, h.atBats]),
    [
      [1, "top", 2, 2],
      [1, "bottom", 0, 1],
      [2, "top", 1, 1],
    ],
  );
});

const pitch = (type, result, swing) => ({ kind: "pitch", pitch: type, result, swing });

test("pitch mix counts types, strikes, whiffs and the strikeout pitch", () => {
  const atBats = [
    {
      pitcher: { id: 9, name: "Ace Starter" },
      result: "strikeout",
      events: [
        pitch("Slider", "Ball", "Looking"),
        pitch("Four-Seam Fastball", "Strike", "Foul"),
        pitch("Four-Seam Fastball", "Strike", "Swinging"),
        { kind: "steal", result: "stolen_base" },
        pitch("Slider", "Strike", "Swinging"),
      ],
    },
    {
      pitcher: { id: 9, name: "Ace Starter" },
      result: "single",
      events: [pitch("Slider", "burner", "left")],
    },
    { pitcher: { id: 12, name: "Late Man" }, result: "walk", events: [pitch("Cutter", "Ball", "Looking")] },
    { pitcher: { id: 13 }, result: "out", events: [] },
  ];
  const mixes = game.pitchMixes(atBats);
  assert.deepEqual(mixes.map((m) => m.name), ["Ace Starter", "Late Man"]);
  const ace = mixes[0];
  assert.equal(ace.pitches, 5);
  assert.equal(ace.strikes, 4); // the ball in play counts as a strike
  assert.equal(ace.whiffs, 2);
  assert.deepEqual(ace.types, [
    { pitch: "Slider", count: 3, strikeouts: 1 },
    { pitch: "Four-Seam Fastball", count: 2, strikeouts: 0 },
  ]);
  assert.equal(mixes[1].strikes, 0);
});

test("pitch detail nested by the live API is still read", () => {
  const mixes = game.pitchMixes([
    {
      pitcher: { id: 1, name: "A B" },
      result: "out",
      events: [{ kind: "pitch", result: { pitch: "Curveball", result: "Ball", swing: "Looking" } }],
    },
  ]);
  assert.deepEqual(mixes[0].types, [{ pitch: "Curveball", count: 1, strikeouts: 0 }]);
  assert.equal(mixes[0].strikes, 0);
});

const standing = (rank, back, over) => ({
  conference: "NL",
  division: "East",
  rank,
  teams: 5,
  games_back: back,
  leader_abbrev: "ATL",
  ...over,
});

test("a club's place reads plainly", () => {
  assert.equal(game.standingText(standing(1, 0)), "1st in NL East");
  assert.equal(game.standingText(standing(2, 1.5)), "2nd in NL East, 1.5 back");
  assert.equal(game.standingText(standing(3, 4)), "3rd in NL East, 4 back");
  assert.equal(game.standingText(standing(2, 0)), "2nd in NL East, level with the leader");
  assert.equal(
    game.standingText(standing(4, 2, { division: null, conference: "SEC" })),
    "4th in SEC, 2 back",
  );
  assert.equal(game.standingText(null), "");
  assert.equal(game.recordText({ wins: 62, losses: 40 }), "62-40");
});

test("the series line says where it stands after this game", () => {
  const series = (n, of, home, away) => ({ game_number: n, games: of, home_wins: home, away_wins: away });
  assert.equal(game.seriesText(series(2, 3, 2, 0), "NYM", "ATL"), "Game 2 of 3 · NYM lead 2-0");
  assert.equal(game.seriesText(series(2, 3, 1, 1), "NYM", "ATL"), "Game 2 of 3 · series tied 1-1");
  assert.equal(game.seriesText(series(3, 3, 1, 2), "NYM", "ATL"), "Game 3 of 3 · ATL won the series 2-1");
  assert.equal(game.seriesText(series(1, 1, 1, 0), "NYM", "ATL"), "");
});

test("stakes are named only when the standings give some", () => {
  const club = (abbrev, rank, back) => ({ abbrev, standing: standing(rank, back) });
  assert.equal(
    game.stakesText(club("NYM", 1, 0), club("ATL", 2, 1.5), true),
    "First against second in NL East, 1.5 games apart.",
  );
  assert.equal(
    game.stakesText(club("NYM", 1, 0), club("ATL", 1, 0), true),
    "The top two in NL East, level on games.",
  );
  assert.equal(
    game.stakesText(club("NYM", 3, 6), club("ATL", 4, 7), true),
    "NL East rivals 1 game apart.",
  );
  assert.equal(game.stakesText(club("NYM", 1, 0), club("ATL", 5, 20), true), "Both clubs play in NL East.");
  assert.equal(game.stakesText(club("NYM", 1, 0), club("BOS", 1, 0), false), "");
  assert.equal(game.stakesText({ abbrev: "A", standing: null }, club("B", 1, 0), true), "");
});

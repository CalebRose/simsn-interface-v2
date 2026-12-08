/* eslint-env node */
// Checks the rules behind the baseball player window and player page: the
// page's address, what the header shows, injuries, and which season leads.
// Run with: node --test scripts/testBaseballPlayer.cjs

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

const player = loadTypeScript("src/_utility/baseballPlayer.ts", {
  "../_constants/constants": { SimMLB: "SimMLB" },
});

const bio = (changes = {}) => ({
  id: 75526, firstname: "Lazaro", lastname: "Acosta", age: 22, ptype: "Pitcher",
  listed_position: "RP", area: "Cuba", city: "La Habana Vieja", intorusa: "international",
  height: 73, weight: 178, bat_hand: "R", pitch_hand: "L", arm_angle: "3/4",
  durability: "Normal", injury_risk: "Normal", org_id: 1, ...changes,
});
const fact = (info, label) => (info.facts.find(([name]) => name === label) ?? [])[1];

test("a player's page is addressed by his id, per league", () => {
  assert.equal(player.baseballPlayerPath("SimMLB", 75526), "/mlb/player/75526");
  assert.equal(player.baseballPlayerPath("SimCollegeBaseball", 12), "/collegebaseball/player/12");
});

test("only a whole positive number is a player id", () => {
  assert.equal(player.playerIdFromParam("75526"), 75526);
  for (const bad of [undefined, "", "0", "-4", "12abc", "1.5", "99999999999999999999"]) {
    assert.equal(player.playerIdFromParam(bad), null, String(bad));
  }
});

test("heights and hands read in words", () => {
  assert.equal(player.heightText(73), "6'1\"");
  assert.equal(player.heightText(0), "–");
  assert.equal(player.handsText("S", "R"), "Switch / Right");
  assert.equal(player.handsText(null, "L"), "– / Left");
});

test("the header carries the id, the position, the scouts' overall and the facts", () => {
  const info = player.headerFromScouting(75526, { bio: bio(), displayovr: "60" });
  assert.deepEqual([info.playerId, info.name, info.position, info.overall, info.orgId],
    [75526, "Lazaro Acosta", "RP", "60", 1]);
  assert.equal(fact(info, "Bats / throws"), "Right / Left");
  assert.equal(fact(info, "From"), "La Habana Vieja, Cuba");
  assert.equal(fact(info, "Arm angle"), "3/4");
  assert.equal(player.roleText(info.ptype, info.position), "RP");
  assert.equal(player.roleText("Position", null), "Position player");
  // The server names his position beside the bio, whose own copy is often empty.
  const listed = player.headerFromScouting(1, { bio: bio({ listed_position: null }), listed_position: "2B", displayovr: 55 });
  assert.deepEqual([listed.position, listed.overall], ["2B", 55]);
});

test("stamina is a fact only when the league has a fatigue record", () => {
  assert.equal(fact(player.headerFromScouting(1, { bio: bio({ stamina: 100 }) }), "Stamina"), undefined);
  const real = player.headerFromScouting(1, { bio: bio({ stamina: 62.4, has_fatigue_data: true }) });
  assert.equal(fact(real, "Stamina"), "62%");
});

test("a hitter has no arm angle and a free agent no club", () => {
  const hitter = player.headerFromScouting(1, { bio: bio({ ptype: "Position", listed_position: "SS" }) });
  assert.equal(fact(hitter, "Arm angle"), undefined);
  const free = player.headerFromScouting(1, { bio: bio() }, "Free agent");
  assert.deepEqual([free.orgId, free.status], [null, "Free agent"]);
  const record = player.headerFromFreeAgent(9, { ...bio(), durability: 3, displayovr: 55 }, 2.4);
  assert.deepEqual([record.status, record.overall, fact(record, "Durability"), fact(record, "WAR last season")],
    ["Free agent", 55, "3", "2.4"]);
});

test("an international prospect's header comes from his auction", () => {
  const info = player.headerFromProspect({ player_id: 8, player_name: "Jo Ruiz", age: 16, ptype: "Position", area: "Venezuela", star_rating: 4 });
  assert.deepEqual([info.playerId, info.name, info.status], [8, "Jo Ruiz", "International prospect"]);
  assert.equal(fact(info, "Stars"), "4 of 5");
});

test("current injuries come first, longest first, and read plainly", () => {
  const events = [
    { event_id: 1, status: "healed", injury_name: "Bruise", weeks_remaining: 0, weeks_assigned: 1 },
    { event_id: 2, status: "active", injury_name: "Sore elbow", weeks_remaining: 1, weeks_assigned: 2 },
    { event_id: 3, status: "active", injury_name: "Torn hamstring", weeks_remaining: 6, weeks_assigned: 8 },
  ];
  const hurt = player.currentInjuries(events);
  assert.deepEqual(hurt.map((event) => event.event_id), [3, 2]);
  assert.equal(player.injuryLine(hurt[0]), "Torn hamstring, back in about 6 weeks");
  assert.equal(player.injuryLine(hurt[1]), "Sore elbow, back in about 1 week");
  assert.equal(player.injuryLengthText(hurt[0]), "6 of 8 weeks left");
  assert.equal(player.injuryLengthText(events[0]), "1 week");
});

test("league years are looked up, never worked out", () => {
  const seasons = [{ id: 4, year: 2027 }, { id: 1, year: 2026 }];
  assert.equal(player.seasonLabel(1, seasons), "2026");
  assert.equal(player.seasonLabel(9, seasons), "Season 9");
  // Ids are not in step with years: 4 is newer than 1, but 2 and 3 are not known at all.
  assert.equal(player.latestSeasonId([{ league_year_id: 1 }, { league_year_id: 1 }], seasons), 1);
  assert.equal(player.latestSeasonId([{ league_year_id: 1 }, { league_year_id: 4 }], seasons), 4);
  assert.equal(player.latestSeasonId([{ league_year_id: 2 }, { league_year_id: 3 }], seasons), 3);
  assert.equal(player.latestSeasonId([], seasons), null);
  assert.deepEqual(player.rowsOfSeason([{ league_year_id: 1, g: 5 }, { league_year_id: 4, g: 2 }], 4), [{ league_year_id: 4, g: 2 }]);
  assert.deepEqual(player.rowsOfSeason(undefined, 4), []);
});

test("a career names its levels and lists its seasons newest first", () => {
  assert.equal(player.levelName(9), "MLB");
  assert.equal(player.levelName(3), "College");
  assert.equal(player.levelName(null), "");
  assert.deepEqual(player.careerSeasons([{ season: 2026 }, { season: "Career" }, { season: 2027 }, { season: 2026 }]), [2027, 2026]);
});

test("a game log is newest first and can be cut short", () => {
  const rows = [
    { game_id: 1, week: 1, subweek: "a" }, { game_id: 2, week: 1, subweek: "b" },
    { game_id: 3, week: 2, subweek: "a" },
  ];
  assert.deepEqual(player.latestGames(rows).map((row) => row.game_id), [3, 2, 1]);
  assert.deepEqual(player.latestGames(rows, 2).map((row) => row.game_id), [3, 2]);
});

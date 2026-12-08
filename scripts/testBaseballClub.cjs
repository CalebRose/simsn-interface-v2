/* eslint-env node */
// Checks the rules behind a baseball organization's page: its address, how
// its seasons, staff history and moves read, and which club a team is.
// Run with: node --test scripts/testBaseballClub.cjs

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

function loadTypeScript(path, stubs = {}) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  const load = (name) => (name in stubs ? stubs[name] : require(name));
  new Function("require", "exports", compiled)(load, exports);
  return exports;
}

const club = loadTypeScript("src/_utility/baseballClub.ts", {
  "../models/baseball/baseballTeamPageModels": {},
});

test("a club page lives at one address per organization", () => {
  assert.equal(club.baseballClubPath("SimMLB", 7), "/mlb/club/7");
  assert.equal(club.baseballClubPath("SimCollegeBaseball", 41), "/collegebaseball/club/41");
  assert.equal(club.orgIdFromParam("7"), 7);
  for (const bad of [undefined, "", "0", "-3", "7a", "1.5"]) {
    assert.equal(club.orgIdFromParam(bad), null, String(bad));
  }
});

test("any of an organization's teams leads to its page", () => {
  const teams = [
    { team_id: 1, org_id: 1, team_level: 9 }, { team_id: 31, org_id: 1, team_level: 7 },
    { team_id: 2, team_level: 9 }, { team_id: 90, org_id: 1, team_level: 99 },
  ];
  assert.equal(club.orgIdOfTeam(teams, 31), 1);
  // A national team filed under an organization is not its club.
  assert.equal(club.orgIdOfTeam(teams, 90), null);
  assert.equal(club.orgIdOfTeam(teams, 2), null);
  assert.equal(club.orgIdOfTeam(teams, 99), null);
  assert.equal(club.orgIdOfTeam(null, 1), null);
  assert.equal(club.orgIdOfTeam(teams, null), null);
});

test("a season reads as its record, finish and postseason", () => {
  assert.deepEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "30th"],
    [1, 2, 3, 4, 11, 12, 13, 21, 22, 30].map(club.ordinal));
  assert.equal(club.recordText({ wins: 91, losses: 71 }), "91–71");
  assert.equal(club.runDiffText(70), "+70");
  assert.equal(club.runDiffText(-12), "−12");
  assert.equal(club.runDiffText(0), "0");

  const finish = (place, of, gamesBack, group = "NL East") =>
    ({ finish: { place, of, games_back: gamesBack }, group });
  assert.equal(club.finishText(finish(1, 5, 0)), "1st of 5 in NL East");
  assert.equal(club.finishText(finish(2, 5, 4)), "2nd of 5 in NL East, 4 back");
  assert.equal(club.finishText(finish(3, 5, 6.5)), "3rd of 5 in NL East, 6.5 back");
  assert.equal(club.finishText(finish(2, 30, 0, null)), "2nd of 30");
  assert.equal(club.finishText({ finish: null, group: "NL East" }), "–");

  const run = { rounds: [], result: "Lost in Division Series", champion: false };
  assert.equal(club.postseasonText({ postseason: run }, false), "Lost in Division Series");
  assert.equal(club.postseasonText({ postseason: null }, true), "Missed the postseason");
  assert.equal(club.postseasonText({ postseason: null }, false), "–");
});

test("the all-time record adds every season", () => {
  const total = club.allTimeRecord([{ wins: 91, losses: 71 }, { wins: 70, losses: 92 }]);
  assert.deepEqual([total.wins, total.losses], [161, 163]);
  assert.equal(club.pctText(total.pct), ".497");
  assert.equal(club.allTimeRecord([]).pct, null);
  assert.equal(club.pctText(null), "–");
  assert.equal(club.pctText(1), "1.000");
});

const term = (id, year, role, username, first = null, last = null) => ({
  id, org_id: 1, league_year_id: year === 2027 ? 4 : 1, league_year: year, role,
  role_label: role, username, first_week: first, last_week: last, source: "recorded", note: null,
});

test("staff terms read by season, seat and week", () => {
  assert.equal(club.termWeeksText({ first_week: null, last_week: null }), "the whole season");
  assert.equal(club.termWeeksText({ first_week: 4, last_week: 4 }), "week 4");
  assert.equal(club.termWeeksText({ first_week: 4, last_week: 17 }), "weeks 4–17");
  assert.equal(club.termWeeksText({ first_week: 9, last_week: null }), "from week 9");
  assert.equal(club.termWeeksText({ first_week: null, last_week: 6 }), "until week 6");

  const history = [
    term(1, 2026, "gm", "sam"), term(2, 2027, "scout", "lee", 1, 9),
    term(3, 2027, "gm", "pat", 6, 9), term(4, 2027, "gm", "sam", 1, 5),
    term(5, 2027, "owner", "alex", 1, 9),
  ];
  const labels = { owner: "Owner", gm: "General manager", scout: "Scouting director" };
  const seasons = club.staffBySeason(history, club.clubRoles("mlb"), labels);
  assert.deepEqual(seasons.map((season) => season.year), [2027, 2026]);
  assert.deepEqual(seasons[0].seats.map((seat) => seat.role), ["owner", "gm", "scout"]);
  assert.deepEqual(seasons[0].seats[1].terms.map((t) => t.username), ["sam", "pat"]);
  assert.equal(seasons[0].seats[1].label, "General manager");
  assert.deepEqual(club.clubRoles("college"), ["coach"]);
});

test("a move says where the player went", () => {
  const move = (kind, changes = {}) => ({
    id: 1, kind, player_id: 5, name: "A", ptype: "Position",
    from_level: null, to_level: null, level: null, executed_at: null, executed_by: null, ...changes,
  });
  assert.equal(club.moveText(move("promote", { from_level: 8, to_level: 9 })),
    "Promoted from AAA to MLB");
  assert.equal(club.moveText(move("demote", { from_level: 9, to_level: 4 })),
    "Sent down from MLB to Unassigned");
  assert.equal(club.moveText(move("ir_place", { level: 7 })), "Placed on the injured list (AA)");
  assert.equal(club.moveText(move("ir_activate")), "Back from the injured list");
  assert.equal(club.clubLevelLabel(3), "College");
  assert.equal(club.clubLevelLabel(null), "–");
  assert.equal(club.shortDate("2027-05-08 14:02:11"), "May 8");
  assert.equal(club.shortDate("not a date"), "");
  assert.equal(club.shortDate(null), "");
});

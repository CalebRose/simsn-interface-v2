/* eslint-env node */
// Checks the rules behind the baseball schedule page: months, moving through
// a season, records, series and the league-wide summaries.
// Run with: node --test scripts/testBaseballSchedule.cjs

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

const schedule = loadTypeScript("src/_utility/baseballSchedule.ts", {
  "../models/baseball/baseballModels": {},
});

let nextId = 1;
const game = (week, day, away, home, awayScore = null, homeScore = null, extra = {}) => ({
  id: nextId++,
  season_week: week,
  season_subweek: day,
  league_level: 9,
  level_name: "MLB",
  home_team_id: home,
  home_team_name: `Home ${home}`,
  home_team_abbrev: `T${home}`,
  away_team_id: away,
  away_team_name: `Away ${away}`,
  away_team_abbrev: `T${away}`,
  home_score: homeScore,
  away_score: awayScore,
  game_outcome:
    homeScore === null ? null : homeScore > awayScore ? "HOME_WIN" : homeScore < awayScore ? "AWAY_WIN" : "TIE",
  winning_team_id: null,
  completed_at: null,
  ...extra,
});

test("a season is twelve months of 4, 4 and 5 weeks, then the postseason", () => {
  assert.equal(schedule.REGULAR_WEEKS, 52);
  assert.deepEqual([1, 4, 5, 8, 9, 13, 14, 52].map(schedule.monthOfWeek), [1, 1, 2, 2, 3, 3, 4, 12]);
  assert.equal(schedule.monthOfWeek(53), schedule.POSTSEASON_MONTH);
  assert.equal(schedule.monthLabel(3), "Month 3");
  assert.equal(schedule.monthLabel(schedule.POSTSEASON_MONTH), "Postseason");
});

test("only months and weeks with games are listed", () => {
  const weeks = [1, 2, 3, 4, 5, 26, 40, 41];
  assert.deepEqual(schedule.seasonMonths(weeks), [1, 2, 6, 10]);
  assert.deepEqual(schedule.weeksOfMonth(10, weeks), [40, 41]);
  assert.equal(schedule.nearestWeek(weeks, 30), 26);
  assert.equal(schedule.nearestWeek([], 7), 7);
});

test("stepping by day crosses weeks and skips weeks without games", () => {
  const weeks = [1, 2, 5];
  assert.deepEqual(schedule.stepSchedule("day", { week: 1, day: "a" }, 1, weeks), { week: 1, day: "b" });
  assert.deepEqual(schedule.stepSchedule("day", { week: 2, day: "d" }, 1, weeks), { week: 5, day: "a" });
  assert.deepEqual(schedule.stepSchedule("day", { week: 5, day: "a" }, -1, weeks), { week: 2, day: "d" });
  assert.equal(schedule.stepSchedule("day", { week: 1, day: "a" }, -1, weeks), null);
  assert.equal(schedule.stepSchedule("day", { week: 5, day: "d" }, 1, weeks), null);
});

test("stepping by week and by month stops at the season's edges", () => {
  const weeks = [1, 2, 3, 4, 5, 6, 53];
  assert.deepEqual(schedule.stepSchedule("week", { week: 6, day: "c" }, 1, weeks), { week: 53, day: "a" });
  assert.equal(schedule.stepSchedule("week", { week: 53, day: "a" }, 1, weeks), null);
  assert.deepEqual(schedule.stepSchedule("month", { week: 2, day: "a" }, 1, weeks), { week: 5, day: "a" });
  assert.deepEqual(schedule.stepSchedule("month", { week: 6, day: "a" }, 1, weeks), { week: 53, day: "a" });
  assert.equal(schedule.stepSchedule("month", { week: 3, day: "a" }, -1, weeks), null);
  assert.equal(schedule.stepSchedule("season", { week: 3, day: "a" }, 1, weeks), null);
});

test("a span covers a week, the weeks of a month, or the whole season", () => {
  const weeks = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const point = { week: 6, day: "b" };
  assert.deepEqual(schedule.spanWeekRange("day", point, weeks), [6, 6]);
  assert.deepEqual(schedule.spanWeekRange("week", point, weeks), [6, 6]);
  assert.deepEqual(schedule.spanWeekRange("month", point, weeks), [5, 8]);
  assert.equal(schedule.spanWeekRange("season", point, weeks), null);
  assert.equal(schedule.spanTitle("day", point, 2026), "Week 6, Day B");
  assert.equal(schedule.spanTitle("month", point, 2026), "Month 2");
  assert.equal(schedule.spanTitle("season", point, 2026), "2026 season");
});

test("a game is final, cancelled or still to play", () => {
  assert.equal(schedule.gameState(game(1, "a", 1, 2)), "scheduled");
  assert.equal(schedule.gameState(game(1, "a", 1, 2, 3, 1)), "final");
  assert.equal(schedule.gameState(game(1, "a", 1, 2, 0, 0, { game_outcome: "CANCELLED" })), "cancelled");
  assert.equal(schedule.teamResult(game(1, "a", 1, 2, 3, 1), 1), "W");
  assert.equal(schedule.teamResult(game(1, "a", 1, 2, 3, 1), 2), "L");
  assert.equal(schedule.teamResult(game(1, "a", 1, 2, 3, 1), 9), null);
  assert.equal(schedule.teamResult(game(1, "a", 1, 2, 0, 0, { game_outcome: "CANCELLED" }), 1), null);
});

test("a record counts wins, the home part, runs, and ignores unplayed games", () => {
  const games = [
    game(1, "a", 2, 1, 3, 5), // home win
    game(1, "b", 2, 1, 4, 0), // home loss
    game(1, "c", 1, 3, 7, 2), // away win
    game(1, "d", 1, 3, 2, 2), // tie
    game(2, "a", 1, 3), // to play
    game(2, "b", 4, 5, 1, 0), // someone else's
  ];
  const record = schedule.recordOf(games, 1);
  assert.equal(record.games, 5);
  assert.deepEqual([record.wins, record.losses, record.ties], [2, 1, 1]);
  assert.deepEqual([record.homeWins, record.homeLosses], [1, 1]);
  assert.deepEqual([record.runsFor, record.runsAgainst], [14, 11]);
  assert.equal(schedule.recordText(record), "2-1-1");
  assert.equal(schedule.homeText(record), "1-1");
  assert.equal(schedule.awayText(record), "1-0");
  assert.equal(schedule.runDiffText(record), "+3");
  assert.equal(schedule.pctText(schedule.winPct(record)), ".667");
  assert.equal(schedule.recordText(schedule.emptyRecord()), "–");
  assert.equal(schedule.pctText(null), "–");
  assert.equal(schedule.pctText(1), "1.000");
});

test("a streak and the last ten read the newest games", () => {
  const games = [];
  for (let week = 1; week <= 4; week++) {
    for (const day of ["a", "b", "c"]) games.push(game(week, day, 2, 1, 1, week === 1 ? 0 : 5));
  }
  // Week 1: three losses for team 1 (home, 0-1); weeks 2-4: nine wins.
  assert.equal(schedule.streakOf(games, 1), "W9");
  assert.equal(schedule.streakOf(games, 2), "L9");
  assert.equal(schedule.recordText(schedule.lastGames(games, 1)), "9-1");
  assert.equal(schedule.streakOf([game(1, "a", 1, 2)], 1), "");
});

test("a week's games group into series, and a series says where it stands", () => {
  const games = [
    game(3, "b", 2, 1, 1, 4),
    game(3, "a", 2, 1, 6, 2),
    game(3, "c", 2, 1),
    game(3, "a", 4, 3, 0, 1),
    game(3, "b", 4, 3, 0, 1),
  ];
  const series = schedule.groupSeries(games);
  assert.equal(series.length, 2);
  const first = series.find((group) => group.homeId === 1);
  assert.deepEqual(first.games.map((entry) => entry.season_subweek), ["a", "b", "c"]);
  assert.equal(schedule.seriesStanding(first), "Tied 1-1");
  assert.equal(schedule.seriesStanding(series.find((group) => group.homeId === 3)), "T3 won 2-0");
  assert.equal(schedule.seriesStanding(schedule.groupSeries([game(1, "a", 1, 2)])[0]), "");
  const ahead = schedule.groupSeries([game(1, "a", 1, 2, 5, 0), game(1, "b", 1, 2)])[0];
  assert.equal(schedule.seriesStanding(ahead), "T1 lead 1-0");
  const split = schedule.groupSeries([game(1, "a", 1, 2, 5, 0), game(1, "b", 1, 2, 0, 5)])[0];
  assert.equal(schedule.seriesStanding(split), "Split 1-1");
});

test("weekly rows roll up by week or month, with the postseason apart", () => {
  const row = (team, week, type, wins, losses) => ({
    team_id: team, week, game_type: type, games: wins + losses, wins, losses, ties: 0,
    home_wins: wins, home_losses: 0, runs_for: wins * 5, runs_against: losses * 4,
  });
  const rows = [row(1, 1, "regular", 2, 1), row(1, 2, "regular", 3, 0), row(1, 5, "regular", 0, 4),
    row(1, 53, "playoff", 3, 1), row(2, 1, "regular", 1, 2)];
  const byMonth = schedule.summarise(rows, false, "month");
  const one = byMonth.find((team) => team.teamId === 1);
  assert.deepEqual([one.total.wins, one.total.losses], [5, 5]);
  assert.equal(schedule.recordText(one.parts[1]), "5-1");
  assert.equal(schedule.recordText(one.parts[2]), "0-4");
  assert.deepEqual(schedule.summaryParts(byMonth), [1, 2]);
  const byWeek = schedule.summarise(rows, false, "week");
  assert.deepEqual(schedule.summaryParts(byWeek), [1, 2, 5]);
  const post = schedule.summarise(rows, true, "month");
  assert.equal(post.length, 1);
  assert.deepEqual(schedule.summaryParts(post), [schedule.POSTSEASON_MONTH]);
});

test("a played game's lineups are its starters, in order, at their positions", () => {
  const box = {
    batting: {
      away: [
        { player_id: 1, name: "Ann", batting_order: 2, pos: "ss" },
        { player_id: 2, name: "Bea", batting_order: 1 },
        // Bea's pinch hitter bats in her slot, after her.
        { player_id: 3, name: "Cal", batting_order: 1, pos: "ph" },
        { player_id: 4, name: "Dee", batting_order: 3 },
      ],
      home: [],
    },
    pitching: {
      away: [
        { player_id: 9, name: "Relief", gs: 0 },
        { player_id: 8, name: "Ace", gs: 1 },
      ],
      home: [],
    },
    defense: { away: { cf: 2, ss: 1 }, home: {} },
  };
  const { away, home } = schedule.playedLineups(box);
  assert.deepEqual(away.starter, { playerId: 8, name: "Ace", throws: null });
  assert.deepEqual(
    away.batters.map((b) => [b.order, b.name, b.position]),
    [[1, "Bea", "CF"], [2, "Ann", "SS"], [3, "Dee", "DH"]],
  );
  assert.deepEqual(home, { starter: null, batters: [] });
});

test("a preview's lineups keep the probable starter's hand and read positions", () => {
  const lineups = schedule.probableLineups({
    away: {
      starting_pitcher: { player_id: 5, name: "Lefty", throws: "L" },
      lineup: [
        { player_id: 7, name: "Two", order: 2, position: null },
        { player_id: 6, name: "One", order: 1, position: "1B" },
      ],
    },
    home: null,
  });
  assert.equal(lineups.away.starter.throws, "L");
  assert.deepEqual(lineups.away.batters.map((b) => [b.order, b.position]), [[1, "1B"], [2, "DH"]]);
  assert.deepEqual(lineups.home, { starter: null, batters: [] });
  // Without a DH the starter bats for himself.
  const noDh = schedule.probableLineups({
    away: {
      starting_pitcher: { player_id: 5, name: "Lefty", throws: "L" },
      lineup: [{ player_id: 5, name: "Lefty", order: 9, position: null }],
    },
    home: null,
  });
  assert.equal(noDh.away.batters[0].position, "P");
  assert.equal(schedule.fieldLabel("fb"), "1B");
  assert.equal(schedule.fieldLabel("2B"), "2B");
  assert.equal(schedule.fieldLabel(null), null);
});

/* eslint-env node */
// Checks the rules behind the baseball Statistics page: the column sets,
// sorting, who qualifies, ranks and how a number against the league reads.
// Run with: node --test scripts/testBaseballStats.cjs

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

const stats = loadTypeScript("src/_utility/baseballStats.ts");

// What the league server will sort each leaderboard by (stats/__init__.py).
const SERVER_SORTS = {
  batting: new Set(("avg obp slg ops iso babip bb_pct k_pct bb_k ab_hr xbh_pct sb_pct g ab pa r h 2b 3b hr rbi bb so sb cs tb hbp itphr woba rc sec_a sf gidp gb_pct fb_pct hr_fb barrel_pct hard_hit_pct soft_pct med_pct ld_pct contact_pct pss bwar wrc_plus ops_plus").split(" ")),
  pitching: new Set(("era wins so saves whip k9 bb9 hr9 h9 k_bb w_pct k_pct bb_pct babip ip_gs g gs w l sv ip h r er bb hr holds blown_saves quality_starts hbp wp pitches str_pct p_ip fip gb_pct itphr bf ir irs ir_pct gidp_induced fb_pct hr_fb barrel_pct hard_hit_pct soft_pct ld_pct k_bb_pct wp9 lob_pct pwar xfip era_minus fip_minus").split(" ")),
  fielding: new Set(("fpct putouts assists tc tc_g rf_g po_inn a_inn e_inn g inn po a e dp rf dp_g fwar err_runs range_runs dp_runs").split(" ")),
};

test("every column sorts by a name the server knows", () => {
  for (const kind of ["batting", "pitching", "fielding"]) {
    for (const column of stats.STAT_TABLES[kind].columns) {
      assert.ok(SERVER_SORTS[kind].has(stats.sortNameOf(column)), `${kind} ${column.key}`);
    }
    assert.ok(stats.columnForSort(kind, stats.STAT_TABLES[kind].sort), `${kind} first sort`);
  }
});

test("every column belongs to a set its table has, and each set has columns", () => {
  for (const kind of ["batting", "pitching", "fielding"]) {
    const table = stats.STAT_TABLES[kind];
    const names = table.sets.map(([key]) => key);
    for (const column of table.columns) assert.ok(names.includes(column.set), `${kind} ${column.key}`);
    for (const name of names) assert.ok(stats.columnsIn(kind, name).length > 3, `${kind} ${name}`);
  }
  // An unknown set falls back to the first.
  assert.deepEqual(stats.columnsIn("batting", "nope"), stats.columnsIn("batting", "standard"));
});

test("a download has every column once", () => {
  const keys = stats.allColumns("batting").map((column) => column.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.includes("bwar") && keys.includes("barrel_pct") && keys.includes("pss"));
  assert.equal(keys.filter((key) => key === "pa").length, 1);
});

test("tables open with the best at the top", () => {
  assert.deepEqual(stats.firstSort("batting"), { sort: "ops", order: "desc" });
  assert.deepEqual(stats.firstSort("pitching"), { sort: "era", order: "asc" });
  assert.deepEqual(stats.firstSort("fielding"), { sort: "fpct", order: "desc" });
  assert.equal(stats.firstDirection(stats.columnForSort("pitching", "saves")), "desc");
  assert.equal(stats.firstDirection(stats.columnForSort("batting", "k_pct")), "asc");
  assert.equal(stats.firstDirection(undefined), "desc");
});

test("cells read as text and as numbers", () => {
  assert.equal(stats.statText(".305"), ".305");
  assert.equal(stats.statText("0.305"), ".305");
  assert.equal(stats.statText("1.043"), "1.043");
  assert.equal(stats.statText("0.82"), "0.82");
  assert.equal(stats.statText("0.147", { percent: true }), "14.7%");
  assert.equal(stats.statText("0.000", { percent: true }), "0.0%");
  assert.ok(stats.columnForSort("batting", "bb_pct").percent);
  assert.ok(stats.columnForSort("pitching", "lob_pct").percent);
  assert.ok(!stats.columnForSort("pitching", "w_pct").percent);
  assert.equal(stats.statText(3.14159, { decimals: 1 }), "3.1");
  assert.equal(stats.statText(12), "12");
  assert.equal(stats.statText(null), "–");
  assert.equal(stats.statText(0), "0");
  assert.equal(stats.statNumber(".305"), 0.305);
  assert.equal(stats.statNumber("12.5"), 12.5);
  assert.equal(stats.statNumber(""), null);
  assert.equal(stats.statNumber("n/a"), null);
});

test("qualifying follows the games a team has played", () => {
  const minimums = stats.minimumsFromGames(100);
  assert.deepEqual(minimums, { min_pa: 310, min_ip: 100, min_inn: 450 });
  assert.equal(stats.minimumFor("pitching", minimums), 100);
  assert.equal(stats.minimumText("batting", minimums), "310 plate appearances");
  assert.deepEqual(stats.minimumsFromGames(0), { min_pa: 0, min_ip: 0, min_inn: 0 });
});

test("a split list has a minimum for the league and none for a club", () => {
  assert.equal(stats.splitMinimum("batting", "month", true), 30);
  assert.equal(stats.splitMinimum("batting", "opponent", true), 8);
  assert.equal(stats.splitMinimum("pitching", "month", true), 8);
  assert.equal(stats.splitMinimum("pitching", "opponent", false), 0);
});

test("ordinals and standings read naturally", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 103, 111].map(stats.ordinal),
    ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "103rd", "111th"]);
  assert.equal(stats.standingText(3, 251, 98.8), "3rd of 251, at least as good as 99%");
  assert.deepEqual([95, 90, 75, 45, 10].map(stats.standingBand), ["top", "top", "upper", "middle", "lower"]);
});

test("ranks share ties, skip missing values and respect lower is better", () => {
  const rows = [{ id: 1, v: 5 }, { id: 2, v: 9 }, { id: 3, v: 5 }, { id: 4, v: null }];
  const high = stats.rankBy(rows, (row) => row.v, (row) => row.id);
  assert.deepEqual([high.get(1), high.get(2), high.get(3), high.get(4)], [2, 1, 2, undefined]);
  const low = stats.rankBy(rows, (row) => row.v, (row) => row.id, true);
  assert.deepEqual([low.get(1), low.get(2), low.get(3)], [1, 3, 1]);
});

test("the club's team facts name columns their tables have", () => {
  for (const fact of stats.CLUB_TEAM_FACTS) {
    const column = stats.TEAM_COLUMNS[fact.view].find((entry) => entry.key === fact.key);
    assert.ok(column, `${fact.view} ${fact.key}`);
    assert.equal(Boolean(column.lower), Boolean(fact.lower), `${fact.view} ${fact.key} direction`);
  }
});

test("a table downloads with its identity columns first", () => {
  const table = stats.csvTable(
    [["Player", (row) => row.name], ["Team", (row) => row.team]],
    [{ key: "hr", label: "HR", title: "", set: "s" }, { key: "bwar", label: "bWAR", title: "", set: "s", decimals: 1 }],
    [{ name: "Al Able", team: "AAA", hr: 30, bwar: 5.25 }, { name: "Bo", team: "BBB", hr: 0, bwar: null }],
  );
  assert.deepEqual(table.headers, ["Player", "Team", "HR", "bWAR"]);
  assert.deepEqual(table.rows, [["Al Able", "AAA", "30", "5.3"], ["Bo", "BBB", "0", ""]]);
  const shares = stats.csvTable([], [stats.columnForSort("batting", "k_pct")], [{ k_pct: "0.215" }]);
  assert.deepEqual(shares.rows, [["21.5%"]]);
});

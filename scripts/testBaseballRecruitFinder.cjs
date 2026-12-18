/* eslint-env node */
// Checks the rules behind the college recruit finder: how a search is kept
// in the address, what it asks the league server for, and how it reads.
// Run with: node --test scripts/testBaseballRecruitFinder.cjs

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

const finder = loadTypeScript("src/_utility/baseballRecruitFinder.ts", {
  "../models/baseball/baseballRecruitFinderModels": {},
});
const base = finder.DEFAULT_FINDER_FILTERS;
const params = (text) => new URLSearchParams(text);

test("a plain address is the default search, and the default search a plain address", () => {
  assert.deepEqual(finder.filtersFromSearch(params("")), base);
  assert.equal(finder.filtersToSearch(base).toString(), "");
  assert.equal(finder.filtersToSearch(base, params("tab=board&junk=1")).toString(), "tab=board");
});

test("a search survives the trip through the address", () => {
  const search = {
    ...base, position: "SS", positionMode: "played", minStars: 4, bats: "L", throws: "R",
    area: "Texas", search: " smith ", openOnly: false, maxCompetitors: 0, board: "off",
    scoutedOnly: true, sort: "familiarity", dir: "desc", page: 3, columns: "stats",
  };
  const back = finder.filtersFromSearch(finder.filtersToSearch(search));
  assert.deepEqual(back, { ...search, search: "smith" });
});

test("nonsense in the address falls back to the default", () => {
  const read = finder.filtersFromSearch(
    params("type=Kicker&pos=QB&stars=9&bats=X&comp=-1&board=maybe&dir=sideways&page=0"),
  );
  assert.deepEqual(read, base);
  // A pitcher has no fielding position to ask for.
  assert.equal(finder.filtersFromSearch(params("type=Pitcher&pos=SS")).position, null);
});

test("the server is asked for what the search says", () => {
  const plain = params(finder.finderQuery(base));
  assert.equal(plain.get("ptype"), "Position");
  assert.equal(plain.get("hide_committed"), "1");
  assert.equal(plain.get("passed"), "hide");
  assert.equal(plain.get("sort"), "star_rating");
  assert.equal(plain.get("per_page"), "50");
  assert.equal(plain.has("fam_pos"), false);

  const asked = params(finder.finderQuery({
    ...base, position: "CF", positionMode: "played", minStars: 3, maxCompetitors: 1,
    board: "on", scoutedOnly: true, area: "Ohio", search: "lee", bats: "S", page: 2,
  }));
  assert.deepEqual(
    ["fam_pos", "fam_played", "filter_star_rating_min", "competitors_max", "board", "scouted",
      "area", "search", "bats", "page"].map((key) => asked.get(key)),
    ["CF", "1", "3", "1", "on", "1", "Ohio", "lee", "S", "2"],
  );
  // Those passed on are listed whether they have signed or not.
  const passed = params(finder.finderQuery({ ...base, passed: "only" }));
  assert.equal(passed.has("hide_committed"), false);
  assert.equal(passed.get("passed"), "only");
});

test("a new filter starts at the first page; a new page or column set does not", () => {
  const deep = { ...base, page: 4, position: "SS" };
  assert.equal(finder.withFilters(deep, { minStars: 3 }).page, 1);
  assert.equal(finder.withFilters(deep, { page: 5 }).page, 5);
  assert.equal(finder.withFilters(deep, { columns: "stats" }).page, 4);
  assert.equal(finder.withFilters(deep, { type: "Pitcher" }).position, null);
});

test("a heading sorts its column the useful way first, then the other", () => {
  const byEra = finder.sortBy(base, "pitching_era");
  assert.deepEqual([byEra.sort, byEra.dir], ["pitching_era", "asc"]);
  assert.equal(finder.sortBy(byEra, "pitching_era").dir, "desc");
  assert.equal(finder.sortBy(base, "batting_hr").dir, "desc");
  assert.equal(finder.sortBy(base, "power_pot").dir, "asc");      // best grade first
  assert.equal(finder.sortBy(base, "familiarity").dir, "desc");
  assert.equal(finder.sortBy(base, "star_rating").dir, "asc");    // already descending
  assert.equal(finder.sortBy({ ...base, page: 3 }, "lastname").page, 1);
});

test("the filters in force are listed, each with what removing it undoes", () => {
  assert.deepEqual(finder.filterChips(base), []);
  const chips = finder.filterChips({
    ...base, position: "SS", minStars: 4, bats: "L", maxCompetitors: 0, board: "off",
    openOnly: false, passed: "only", scoutedOnly: true, area: "Texas", search: "lee",
  });
  assert.deepEqual(chips.map((chip) => chip.label), [
    "Can play SS", "4+ stars", "Bats L", "From Texas", "Name “lee”", "No school leading on him",
    "Not on your board", "Scouted by you", "Including signed recruits", "Recruits you passed on",
  ]);
  const cleared = chips.reduce((filters, chip) => finder.withFilters(filters, chip.clear),
    { ...base, position: "SS", minStars: 4, bats: "L", maxCompetitors: 0, board: "off",
      openOnly: false, passed: "only", scoutedOnly: true, area: "Texas", search: "lee" });
  assert.deepEqual(cleared, base);
  assert.equal(finder.filterChips({ ...base, position: "C", positionMode: "played" })[0].label,
    "Has played C");
  assert.equal(finder.filterChips({ ...base, maxCompetitors: 2 })[0].label,
    "At most 2 schools on him");
});

test("columns follow the player type and the set chosen", () => {
  assert.equal(finder.finderColumns("Position", "potentials").length, 10);
  assert.deepEqual(finder.finderColumns("Pitcher", "potentials").map((column) => column.key),
    ["pendurance_pot", "pgencontrol_pot", "pthrowpower_pot", "psequencing_pot"]);
  assert.ok(finder.finderColumns("Pitcher", "stats").every((column) => column.stat[0] === "pitching"));
  assert.equal(finder.statCellText(0.3125, 3), ".313");
  assert.equal(finder.statCellText(2.4, 2), "2.40");
  assert.equal(finder.statCellText(17, 0), "17");
  assert.equal(finder.statCellText(null, 3), "–");
});

test("a recruit's status and positions read plainly", () => {
  assert.deepEqual(
    ["Signed to ABC", "May Sign this Week", "Narrowing to Top 3", "Locking Down Top 5",
      "Listening to Offers", "Open"].map(finder.statusTone),
    ["signed", "soon", "narrowing", "narrowing", "listening", "open"],
  );
  const rows = [
    { position: "SS", tier: "Proficient", played: true },
    { position: "2B", tier: "Capable", played: false },
    { position: "CF", tier: "Learning", played: true },
    { position: "3B", tier: "Learning", played: false },
    { position: "1B", tier: "Capable", played: false },
  ];
  assert.deepEqual(finder.shownPositions(rows).map((row) => row.position), ["SS", "2B", "CF"]);
  assert.equal(finder.shownPositions(rows, 9).length, 4);          // 3B is only a trace
  assert.match(finder.familiarityTitle(rows[1]), /capable for college, by carry-over/);
});

test("a thin spot on the roster becomes a search", () => {
  const start = { ...base, minStars: 3, page: 4 };
  const pitchers = finder.filtersForNeed(start, "P");
  assert.deepEqual([pitchers.type, pitchers.position, pitchers.page, pitchers.minStars],
    ["Pitcher", null, 1, 3]);
  const catchers = finder.filtersForNeed({ ...start, type: "Pitcher" }, "C");
  assert.deepEqual([catchers.type, catchers.position], ["Position", "C"]);
  assert.deepEqual(finder.filtersForNeed(start, "Other"), start);
});

test("up to four recruits are compared", () => {
  assert.deepEqual(finder.toggleCompare([1, 2], 3), [1, 2, 3]);
  assert.deepEqual(finder.toggleCompare([1, 2, 3], 2), [1, 3]);
  assert.deepEqual(finder.toggleCompare([1, 2, 3, 4], 5), [1, 2, 3, 4]);
});

test("searches are saved by name, newest first, without their page", () => {
  assert.equal(finder.savedSearchKey(31), "baseball-recruit-searches:31");
  assert.deepEqual(finder.readSavedSearches(null), []);
  assert.deepEqual(finder.readSavedSearches("{not json"), []);
  assert.deepEqual(finder.readSavedSearches('[{"name":"a","query":"x=1"},{"name":2},"junk"]'),
    [{ name: "a", query: "x=1" }]);
  const shortstops = { ...base, position: "SS", minStars: 4, page: 6 };
  const first = finder.withSavedSearch([], "  Shortstops ", shortstops);
  assert.deepEqual(first, [{ name: "Shortstops", query: "pos=SS&stars=4" }]);
  const second = finder.withSavedSearch(first, "Lefties", { ...base, throws: "L" });
  assert.deepEqual(second.map((search) => search.name), ["Lefties", "Shortstops"]);
  // The same name again replaces it.
  const again = finder.withSavedSearch(second, "shortstops", { ...base, position: "SS" });
  assert.deepEqual(again.map((search) => search.query), ["pos=SS", "throws=L"]);
  assert.deepEqual(finder.withSavedSearch(second, "   ", base), second);
  assert.deepEqual(finder.withoutSavedSearch(second, "Lefties").map((s) => s.name), ["Shortstops"]);
  // A saved search opens as the search it was.
  assert.equal(finder.filtersFromSearch(params(first[0].query)).position, "SS");
});

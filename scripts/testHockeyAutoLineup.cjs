/* eslint-env node */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ts = require("typescript");

function loadTypeScript(path, modules = {}) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const exports = {};
  new Function("require", "exports", compiled)((name) =>
    name in modules ? modules[name] : require(name), exports);
  return exports;
}

const { autoSortHockeyLineups, useCHLLineupUtils, usePHLLineupUtils } =
  loadTypeScript("src/components/Gameplan/HockeyLineups/useLineupUtils.tsx", {
    "../../../_constants/constants": {},
    "./lineupHelper": {},
  });

const gameplan = {
  OffensiveSystem: 5,
  DefensiveSystem: 4,
  OffensiveIntensity: 10,
  DefensiveIntensity: 10,
  CenterSortPreference1: 1,
  ForwardSortPreference1: 1,
  DefenderSortPreference1: 1,
  GoalieSortPreference: 2,
};
const player = (ID, Position, Archetype, Overall = 70) => ({
  ID, Position, Archetype, Overall, Goalkeeping: Overall, GoalieVision: Overall,
});

test("system and intensity change skater ranking, while goalie preference controls goalies", () => {
  const players = [
    player(1, "C", "Power"),
    player(2, "C", "Sniper"),
    { ...player(3, "G", "Hybrid", 90), Goalkeeping: 50 },
    { ...player(4, "G", "Hybrid", 60), Goalkeeping: 80 },
  ];
  const lines = [{ LineType: 1 }, { LineType: 3 }];
  const fast = autoSortHockeyLineups(lines, players, gameplan);
  assert.equal(fast.lineups[0].CenterID, 2);
  assert.equal(fast.lineups[1].GoalieID, 4);
  const physical = autoSortHockeyLineups(lines, players, {
    ...gameplan, OffensiveSystem: 8, DefensiveSystem: 6,
  });
  assert.equal(physical.lineups[0].CenterID, 1);
  const noIntensity = autoSortHockeyLineups(lines, players, {
    ...gameplan, OffensiveIntensity: 0, DefensiveIntensity: 0,
  });
  assert.equal(noIntensity.lineups[0].CenterID, 1);
});

test("defensive system changes the ranking independently", () => {
  const players = [player(1, "D", "Offensive"), player(2, "D", "Defensive")];
  const lines = [{ LineType: 2 }];
  const transition = { ...gameplan, OffensiveSystem: 5, OffensiveIntensity: 0 };
  const trap = autoSortHockeyLineups(lines, players, {
    ...transition, DefensiveSystem: 4,
  });
  const balanced = autoSortHockeyLineups(lines, players, {
    ...transition, DefensiveSystem: 2, DefensiveIntensity: 0,
  });
  assert.equal(trap.lineups[0].Defender1ID, 2);
  assert.equal(balanced.lineups[0].Defender1ID, 1);
});

test("a full roster fills nine lines without assigning anyone twice", () => {
  const players = [
    ...Array.from({ length: 4 }, (_, i) => player(i + 1, "C", "Two-Way")),
    ...Array.from({ length: 8 }, (_, i) => player(i + 5, "F", "Sniper")),
    ...Array.from({ length: 6 }, (_, i) => player(i + 13, "D", "Defensive")),
    ...Array.from({ length: 2 }, (_, i) => player(i + 19, "G", "Hybrid")),
  ];
  const lines = [
    ...Array.from({ length: 4 }, () => ({ LineType: 1 })),
    ...Array.from({ length: 3 }, () => ({ LineType: 2 })),
    ...Array.from({ length: 2 }, () => ({ LineType: 3 })),
  ];
  const result = autoSortHockeyLineups(lines, players, gameplan);
  const assigned = result.lineups.flatMap((line) =>
    [line.CenterID, line.Forward1ID, line.Forward2ID, line.Defender1ID, line.Defender2ID, line.GoalieID]
      .filter(Boolean),
  );
  assert.equal(result.emptySlots, 0);
  assert.equal(assigned.length, 20);
  assert.equal(new Set(assigned).size, 20);
});

test("sort preferences, unique players, empty slots, and existing allocations are respected", () => {
  const lines = [
    { ID: 1, LineType: 1, CenterID: 99, Forward1ID: 98, Forward2ID: 97, AZPass: 17 },
    { ID: 2, LineType: 1, CenterID: 96, Forward1ID: 95, Forward2ID: 94 },
    { ID: 3, LineType: 2, Defender1ID: 93, Defender2ID: 92 },
    { ID: 4, LineType: 3, GoalieID: 91, GoalieCounterPreference: 42 },
  ];
  const players = [
    { ...player(1, "C", "Sniper", 99), Faceoffs: 10, Passing: 10 },
    { ...player(2, "C", "Sniper", 50), Faceoffs: 80, Passing: 70 },
    player(3, "F", "Sniper"), player(4, "D", "Defensive"), player(5, "G", "Hybrid"),
  ];
  const result = autoSortHockeyLineups(lines, players, {
    ...gameplan, CenterSortPreference1: 9, CenterSortPreference2: 10, CenterSortPreference3: 9,
  });
  assert.equal(result.lineups[0].CenterID, 2);
  assert.equal(result.lineups[1].CenterID, 1);
  assert.equal(result.lineups[0].Forward1ID, 3);
  assert.equal(result.lineups[0].Forward2ID, 0);
  assert.equal(result.lineups[1].Forward1ID, 0);
  assert.equal(result.lineups[2].Defender1ID, 4);
  assert.equal(result.lineups[3].GoalieID, 5);
  assert.equal(result.emptySlots, 4);
  assert.equal(result.lineups[0].AZPass, 17);
  assert.equal(result.lineups[3].GoalieCounterPreference, 42);
  assert.equal(lines[0].CenterID, 99);
  assert.deepEqual(players.map((p) => p.ID), [1, 2, 3, 4, 5]);
});

test("league hooks exclude unavailable players from the selected team's roster", () => {
  const roster = [
    player(1, "C", "Sniper"),
    { ...player(2, "C", "Sniper"), IsInjured: true },
    { ...player(3, "C", "Sniper"), IsRedshirting: true },
    { ...player(4, "C", "Sniper"), IsAffiliatePlayer: true },
  ];
  let college;
  let pro;
  function Probe() {
    college = useCHLLineupUtils({ ID: 1 }, { 1: [], 2: roster }, undefined, undefined, 2).eligiblePlayers;
    pro = usePHLLineupUtils({ ID: 1 }, { 1: [], 2: roster }, undefined, undefined, 2).eligiblePlayers;
    return null;
  }
  renderToStaticMarkup(React.createElement(Probe));
  assert.deepEqual(college.map((p) => p.ID), [1, 4]);
  assert.deepEqual(pro.map((p) => p.ID), [1, 3]);
});

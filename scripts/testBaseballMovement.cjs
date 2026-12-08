/* eslint-env node */
// Checks the rules behind the organization movement page: where a player
// may go, who a roster limit would cost a club, and what a club is told.
// Run with: node --test scripts/testBaseballMovement.cjs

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

const movement = loadTypeScript("src/_utility/baseballMovement.ts", {
  "../models/baseball/baseballMovementModels": {},
});

const player = (id, changes = {}) => ({
  player_id: id, name: `Player ${id}`, age: 25, ptype: "Position", position: "SS",
  overall: 50, level_id: 9, contract_id: id * 10, on_ir: false, injury: null, stamina: null,
  il_term: null, on_block: false, block_note: null, forced: false, ...changes,
});
const level = (id, count, changes = {}) => ({
  level_id: id, level_name: "", count, injured_list: 0, min_roster: id === 4 ? 0 : 20,
  max_roster: id === 4 ? 40 : 26, over_limit: false, under_limit: false, warning: false, ...changes,
});
const rules = (changes = {}) => ({
  enforce_limits: true, il_min_weeks: 2, il_requires_injury: true,
  limits_enforced_now: true, unassigned_level: 4, ...changes,
});
const view = (changes = {}) => ({
  installed: true, offseason: false, week: 10, rules: rules(),
  levels: [level(9, 26), level(8, 20), level(4, 5)], players: [], forced_moves: [],
  needs: { positions: [], note: null }, ...changes,
});

test("levels and position groups are named", () => {
  assert.equal(movement.movementLevelLabel(9), "MLB");
  assert.equal(movement.movementLevelLabel(4), "Unassigned");
  assert.equal(movement.movementGroup({ position: "rp", ptype: "Pitcher" }), "Relievers");
  assert.equal(movement.movementGroup({ position: null, ptype: "Pitcher" }), "Starters");
  assert.equal(movement.movementGroup({ position: "CF", ptype: "Position" }), "Outfield");
  assert.equal(movement.movementGroup({ position: "DH", ptype: "Position" }), "Other");
});

test("a level lists its players by group, then the best first", () => {
  const players = [
    player(1, { position: "SS", overall: 55 }), player(2, { position: "SP", ptype: "Pitcher", overall: 40 }),
    player(3, { position: "2B", overall: "70" }), player(4, { on_ir: true }), player(5, { level_id: 8 }),
  ];
  assert.deepEqual(movement.playersAt(players, 9, false).map((p) => p.player_id), [2, 3, 1]);
  assert.deepEqual(movement.playersAt(players, 9, true).map((p) => p.player_id), [4]);
  assert.deepEqual(movement.groupCounts(players, 9), [["Starters", 1], ["Infield", 2]]);
});

test("the surplus is the lowest by the scouts' overall, as the server picks it", () => {
  const players = [
    player(1, { overall: 60 }), player(2, { overall: 45 }), player(3, { overall: 45, age: 33 }),
    player(4, { overall: null }), player(5, { overall: 80, on_ir: true }),
  ];
  const picked = movement.surplusOf(players, { level_id: 9, max_roster: 2 });
  assert.deepEqual(picked.map((p) => p.player_id), [4, 3]);
  assert.deepEqual(movement.surplusOf(players, { level_id: 9, max_roster: 4 }), []);
  // The unassigned level has no limit to enforce.
  assert.deepEqual(movement.surplusOf(players.map((p) => ({ ...p, level_id: 4 })), { level_id: 4, max_roster: 1 }), []);
  assert.equal(movement.levelCountText(level(9, 26)), "26 of 26");
  assert.equal(movement.levelCountText(level(4, 12)), "12");
});

test("a move up or down is named for where it goes, and cautions when that level is full", () => {
  const v = view();
  const up = movement.levelMove(player(1, { level_id: 8 }), 9, v);
  assert.deepEqual([up.kind, up.targetLevel, up.label], ["promote", 9, "MLB"]);
  assert.match(up.caution, /full/);
  const down = movement.levelMove(player(1), 8, v);
  assert.deepEqual([down.kind, down.caution], ["demote", undefined]);
  // A player on the injured list takes no active place.
  assert.equal(movement.levelMove(player(1, { level_id: 8, on_ir: true }), 9, v).caution, undefined);
  assert.equal(movement.levelMove(player(1), 4, v).caution, undefined);
});

test("a player under 18 cannot go above the unassigned level", () => {
  const young = player(1, { level_id: 4, age: 17 });
  assert.match(movement.levelMove(young, 5, view({ levels: [level(5, 10), level(4, 5)] })).blocked, /under 18/);
  assert.equal(movement.levelMove(player(2, { level_id: 4, age: 18 }), 8, view()).blocked, undefined);
});

test("only a hurt player goes on the injured list in season, and a term holds him there", () => {
  const actions = (p, v = view()) => movement.movementActions(p, v);
  const healthy = actions(player(1)).find((a) => a.kind === "il_place");
  assert.match(healthy.blocked, /hurt/);
  const hurt = actions(player(1, { injury: { name: "Sore elbow", weeks_remaining: 3 } })).find((a) => a.kind === "il_place");
  assert.equal(hurt.blocked, undefined);
  assert.match(hurt.caution, /at least 2 weeks/);
  // In the offseason, and before the rules are turned on, anyone may be placed.
  assert.equal(actions(player(1), view({ offseason: true })).find((a) => a.kind === "il_place").blocked, undefined);
  assert.equal(actions(player(1), view({ installed: false })).find((a) => a.kind === "il_place").blocked, undefined);
  const locked = actions(player(1, { on_ir: true, il_term: { locked: true, reason: "Until week 12.", eligible_week: 12 } }));
  assert.equal(locked.find((a) => a.kind === "il_activate").blocked, "Until week 12.");
  assert.equal(locked.some((a) => a.kind === "il_place"), false);
  assert.equal(actions(player(1, { on_ir: true })).find((a) => a.kind === "il_activate").blocked, undefined);
  // Every other level is offered, top first.
  assert.deepEqual(actions(player(1)).filter((a) => a.targetLevel).map((a) => a.targetLevel), [8, 4]);
});

test("a club is told about forced moves, levels over a limit, and injuries", () => {
  const players = [
    player(1, { overall: 60 }), player(2, { overall: 30 }), player(3, { overall: 70 }),
    player(4, { injury: { name: "Torn ACL", weeks_remaining: 20 } }),
    player(5, { on_ir: true }),
    player(6, { on_ir: true, il_term: { locked: true } }),
    player(7, { level_id: 4, forced: true }),
  ];
  const prompts = movement.movementPrompts(view({
    players,
    levels: [level(9, 4, { max_roster: 3, over_limit: true }), level(8, 18, { under_limit: true }), level(4, 45, { warning: true })],
    forced_moves: [{ id: 3, player_id: 7, from_level: 9, to_level: 4, season_week: 9 }],
  }));
  const byKey = Object.fromEntries(prompts.map((p) => [p.key, p]));
  assert.equal(prompts[0].key, "forced-3");
  assert.deepEqual([byKey["forced-3"].forcedMoveId, byKey["forced-3"].playerIds], [3, [7]]);
  assert.match(byKey["forced-3"].text, /Player 7 was moved from MLB to Unassigned in week 9/);
  assert.match(byKey["over-9"].text, /has 4 active players; the limit is 3.*lowest-rated one goes to unassigned: Player 2/);
  assert.deepEqual(byKey["over-9"].playerIds, [2]);
  assert.equal(byKey["under-8"].tone, "note");
  assert.match(byKey["warn-4"].text, /no limit/);
  assert.deepEqual(byKey["hurt-active"].playerIds, [4]);
  // Healthy and free to come off: not the one whose term still holds him.
  assert.deepEqual(byKey["healed"].playerIds, [5]);
});

test("over the limit in the offseason is said, not threatened", () => {
  const prompts = movement.movementPrompts(view({
    offseason: true, rules: rules({ limits_enforced_now: false }),
    players: [player(1), player(2)], levels: [level(9, 2, { max_roster: 1, over_limit: true })],
  }));
  assert.match(prompts[0].text, /not enforced in the offseason/);
  assert.deepEqual(movement.movementPrompts(view()), []);
});

test("a season line is the fuller of a traded player's, by his role", () => {
  const lines = movement.seasonLines(
    [{ player_id: 1, pa: 40, avg: "0.250", hr: 1, ops: "0.700" }, { player_id: 1, pa: 300, avg: "0.305", hr: 12, ops: "0.880" },
     { player_id: 2, pa: 4, avg: "0.000", hr: 0, ops: "0.000" }, { player_id: 3, pa: 0, avg: "0.000", hr: 0, ops: "0.000" }],
    [{ player_id: 2, ip: "180.1", era: "3.10", so: 190 }],
  );
  assert.equal(movement.seasonLineFor({ player_id: 1, ptype: "Position" }, lines), ".305, 12 HR, .880 OPS in 300 PA");
  assert.equal(movement.seasonLineFor({ player_id: 2, ptype: "Pitcher" }, lines), "3.10 ERA, 190 SO in 180.1 IP");
  assert.equal(movement.seasonLineFor({ player_id: 3, ptype: "Position" }, lines), null);
  assert.equal(movement.seasonLineFor({ player_id: 9, ptype: "Position" }, lines), null);
});

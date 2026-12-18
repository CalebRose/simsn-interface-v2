/* eslint-env node */
// Checks the lineup board's edits to a defense plan: depth order, platoons,
// what gets flagged before a save, and when a plan counts as changed.
// Run with: node --test scripts/testBaseballLineupPlan.cjs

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

const plan = loadTypeScript("src/_utility/baseballLineupPlan.ts");

const names = (rows) => rows.map((row) => `${row.player_id}:${row.priority}`);

test("adding puts a player last in the depth chart with the API's defaults", () => {
  let rows = plan.addToDepth([], "ss", 10);
  rows = plan.addToDepth(rows, "ss", 11);
  rows = plan.addToDepth(rows, "cf", 12);
  assert.deepEqual(names(plan.depthAt(rows, "ss")), ["10:1", "11:2"]);
  assert.deepEqual(names(plan.depthAt(rows, "cf")), ["12:1"]);
  const added = plan.depthAt(rows, "ss")[1];
  assert.deepEqual(
    [added.vs_hand, added.target_weight, added.locked, added.lineup_role, added.min_order, added.max_order],
    ["both", 1, false, "balanced", null, null],
  );
});

test("moving and removing renumber only that position", () => {
  let rows = [10, 11, 12].reduce((acc, id) => plan.addToDepth(acc, "ss", id), []);
  rows = plan.addToDepth(rows, "cf", 20);
  rows = plan.moveInDepth(rows, "ss", 2, -1);
  assert.deepEqual(names(plan.depthAt(rows, "ss")), ["10:1", "12:2", "11:3"]);
  // Off either end does nothing.
  assert.equal(plan.moveInDepth(rows, "ss", 0, -1), rows);
  assert.equal(plan.moveInDepth(rows, "ss", 2, 1), rows);
  rows = plan.removeFromDepth(rows, "ss", 0);
  assert.deepEqual(names(plan.depthAt(rows, "ss")), ["12:1", "11:2"]);
  assert.deepEqual(names(plan.depthAt(rows, "cf")), ["20:1"]);
});

test("depth order follows priority whatever order the API sent the rows in", () => {
  const rows = [
    { ...plan.newAssignment("ss", 11), priority: 2 },
    { ...plan.newAssignment("ss", 10), priority: 1 },
  ];
  assert.deepEqual(names(plan.depthAt(rows, "ss")), ["10:1", "11:2"]);
});

test("a platoon is two first choices, one per pitcher hand", () => {
  let rows = plan.addToDepth([], "lf", 30);
  rows = plan.updateInDepth(rows, "lf", 0, { vs_hand: "R" });
  rows = plan.addToDepth(rows, "lf", 31);
  rows = plan.updateInDepth(rows, "lf", 1, { vs_hand: "L" });
  assert.equal(plan.firstChoice(rows, "lf", "R").player_id, 30);
  assert.equal(plan.firstChoice(rows, "lf", "L").player_id, 31);
  assert.equal(plan.isPlatooned(rows, "lf"), true);
  // One everyday player is not a platoon; an empty position is left to the engine.
  assert.equal(plan.isPlatooned(plan.addToDepth([], "rf", 40), "rf"), false);
  assert.equal(plan.firstChoice([], "c", "R"), null);
  // Covering only one hand leaves the other to the engine, which is a platoon of sorts.
  assert.equal(plan.firstChoice(rows.slice(0, 1), "lf", "L"), null);
});

test("bookings list every position a player appears at, once each", () => {
  let rows = plan.addToDepth([], "ss", 10);
  rows = plan.addToDepth(rows, "sb", 10);
  rows = plan.addToDepth(rows, "sb", 10);
  rows = plan.addToDepth(rows, "cf", 0);
  assert.deepEqual(plan.bookings(rows).get(10), ["ss", "sb"]);
  assert.equal(plan.bookings(rows).has(0), false);
});

test("problems the API would reject are found before the save", () => {
  let rows = plan.addToDepth([], "ss", 10);
  assert.deepEqual(plan.planIssues(rows), []);
  rows = plan.updateInDepth(rows, "ss", 0, { target_weight: 0, min_order: 5, max_order: 3 });
  rows = plan.addToDepth(rows, "cf", 0);
  rows = plan.addToDepth(rows, "sb", 11);
  rows = plan.addToDepth(rows, "sb", 11);
  const messages = plan.planIssues(rows).map((issue) => `${issue.position}${issue.index}: ${issue.message}`);
  assert.deepEqual(messages, [
    "cf0: No player chosen",
    "ss0: Playing-time weight must be above 0",
    "ss0: Batting order range runs backwards",
    "sb1: Listed twice here for the same pitcher hand",
  ]);
  // The same player against each hand is a legitimate pair of rows.
  let pair = plan.addToDepth([], "sb", 11);
  pair = plan.addToDepth(pair, "sb", 11);
  pair = plan.updateInDepth(pair, "sb", 0, { vs_hand: "L" });
  assert.deepEqual(plan.planIssues(pair), []);
});

test("a plan counts as changed only when what is saved would differ", () => {
  let rows = plan.addToDepth([], "ss", 10);
  rows = plan.addToDepth(rows, "cf", 12);
  const reordered = [...rows].reverse().map((row) => ({ ...row, id: 99 }));
  assert.equal(plan.planSignature(rows), plan.planSignature(reordered));
  assert.notEqual(
    plan.planSignature(rows),
    plan.planSignature(plan.updateInDepth(rows, "ss", 0, { locked: true })),
  );
});

test("a row's summary names only what differs from the defaults", () => {
  const labels = { slugger: "Slugger" };
  assert.deepEqual(plan.assignmentExtras(plan.newAssignment("ss", 1), labels), []);
  const tuned = { ...plan.newAssignment("ss", 1), locked: true, lineup_role: "slugger", min_order: 3, max_order: 5, target_weight: 2 };
  assert.deepEqual(plan.assignmentExtras(tuned, labels), ["Force start", "Slugger", "Bats 3 to 5", "Weight 2"]);
  assert.deepEqual(plan.assignmentExtras({ ...plan.newAssignment("ss", 1), min_order: 9 }, labels), ["Bats 9"]);
});

test("a penalty shows as a whole percentage, never as 0%", () => {
  assert.equal(plan.penaltyPercent(0.07), 7);
  assert.equal(plan.penaltyPercent(0.004), 1);
  assert.equal(plan.penaltyPercent(0), null);
  assert.equal(plan.penaltyPercent(undefined), null);
});

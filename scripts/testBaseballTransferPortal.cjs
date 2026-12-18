/* eslint-env node */
// Checks the rules behind baseball's Transfer Portal page: where the window
// stands, who a program may spend points on, and what a save sends.
// Run with: node --test scripts/testBaseballTransferPortal.cjs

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

const portal = loadTypeScript("src/_utility/baseballTransferPortal.ts");

const state = (over) => ({
  installed: true,
  enabled: true,
  status: "active",
  current_week: 2,
  total_weeks: 5,
  ...over,
});
const player = (id, points, over) => ({
  player_id: id,
  status: "available",
  cut_by_me: false,
  my_points_this_week: points,
  ...over,
});

test("the window says where it stands", () => {
  assert.match(portal.portalWindowNote(state({ installed: false })), /not turned on/);
  assert.match(portal.portalWindowNote(state({ enabled: false })), /switched off/);
  assert.match(portal.portalWindowNote(state({ status: "pending" })), /once the draft is complete/);
  assert.match(portal.portalWindowNote(state({})), /^Week 2 of 5\. 3 weeks after this one/);
  assert.match(portal.portalWindowNote(state({ current_week: 5 })), /last week/);
  assert.match(portal.portalWindowNote(state({ status: "complete" })), /has closed/);
  assert.equal(portal.portalWindowNote(null), "");
});

test("points go only on available players, in an open window", () => {
  assert.equal(portal.portalPointsBlock(state({}), player(1, 0)), null);
  assert.match(portal.portalPointsBlock(state({ status: "pending" }), player(1, 0)), /opens/);
  assert.match(portal.portalPointsBlock(state({ status: "complete" }), player(1, 0)), /closed/);
  assert.match(
    portal.portalPointsBlock(state({}), player(1, 0, { status: "committed" })),
    /already signed/,
  );
});

test("a program cannot recruit back a player it cut", () => {
  assert.match(
    portal.portalPointsBlock(state({}), player(1, 0, { cut_by_me: true })),
    /You cut him/,
  );
});

test("the week's budget counts unsaved changes in place of saved points", () => {
  const players = [player(1, 20), player(2, 10), player(3, 0)];
  assert.deepEqual(portal.portalWeek(100, players, {}), { spent: 30, remaining: 70 });
  assert.deepEqual(portal.portalWeek(100, players, { 1: 5, 3: 20 }), {
    spent: 35,
    remaining: 65,
  });
  assert.equal(portal.portalWeek(30, players, { 3: 20 }).remaining, -20);
});

test("points are whole and held between nothing and the cap", () => {
  assert.equal(portal.clampPortalPoints(25, 20), 20);
  assert.equal(portal.clampPortalPoints(-3, 20), 0);
  assert.equal(portal.clampPortalPoints(7.6, 20), 8);
  assert.equal(portal.clampPortalPoints(NaN, 20), 0);
});

test("a save sends only changed players, a zero included", () => {
  const players = [player(1, 20), player(2, 10), player(3, 0)];
  assert.deepEqual(portal.portalChanges(players, { 1: 20, 2: 0, 3: 15 }), [
    { player_id: 2, points: 0 },
    { player_id: 3, points: 15 },
  ]);
  assert.deepEqual(portal.portalChanges(players, {}), []);
});

test("eligibility reads as class and seasons left", () => {
  assert.equal(portal.eligibilityText("Sophomore", 3), "Sophomore · 3 years left");
  assert.equal(portal.eligibilityText("Redshirt senior", 1), "Redshirt senior · 1 year left");
});

/* eslint-env node */
// Checks the rules behind baseball's Pro Scouting page: how figures read,
// which way a column first sorts, and how players are picked to compare.
// Run with: node --test scripts/testBaseballScoutingBoard.cjs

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

const board = loadTypeScript("src/_utility/baseballScoutingBoard.ts");

test("a batting rate drops its leading zero; other stats keep theirs", () => {
  assert.equal(board.statText(0.3, 3), ".300");
  assert.equal(board.statText(1, 3), "1.000");
  assert.equal(board.statText(3.456, 2), "3.46");
  assert.equal(board.statText(180.2, 1), "180.2");
  assert.equal(board.statText(25, 0), "25");
  assert.equal(board.statText(null, 3), "–");
});

test("sort keys are the ones the API takes", () => {
  assert.equal(board.ratingSort("contact"), "contact_display");
  assert.equal(board.potentialSort("power"), "power_pot");
  assert.equal(board.statSort("Position", "avg"), "bat:avg");
  assert.equal(board.statSort("Pitcher", "era"), "pit:era");
});

test("a column first sorts best first", () => {
  assert.equal(board.firstDirection("ovr"), "desc");
  assert.equal(board.firstDirection("bat:hr"), "desc");
  assert.equal(board.firstDirection("pit:k9"), "desc");
  assert.equal(board.firstDirection("pit:era"), "asc");
  assert.equal(board.firstDirection("name"), "asc");
  assert.equal(board.firstDirection("age"), "asc");
});

test("compare adds, removes, and stops at its limit", () => {
  assert.deepEqual(board.toggleCompare([], 5), [5]);
  assert.deepEqual(board.toggleCompare([5, 6], 5), [6]);
  assert.deepEqual(board.toggleCompare([1, 2, 3, 4], 9), [1, 2, 3, 4]);
  assert.deepEqual(board.toggleCompare([1, 2, 3, 4], 2), [1, 3, 4]);
});

test("the best of a row is marked only when there is one", () => {
  assert.equal(board.bestOf([60, 45, null]), 60);
  assert.equal(board.bestOf([3.2, 4.5], true), 3.2);
  assert.equal(board.bestOf([50, 50]), null);
  assert.equal(board.bestOf([50, null]), null);
});

test("a letter grade and a number compare on one scale", () => {
  assert.equal(board.shownNumber(60), 60);
  assert.equal(board.shownNumber("A+"), 80);
  assert.equal(board.shownNumber("F"), 20);
  assert.equal(board.shownNumber("55"), 55);
  assert.equal(board.shownNumber("?"), null);
  assert.equal(board.shownNumber(null), null);
});

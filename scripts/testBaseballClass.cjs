/* eslint-env node */
// Checks college classes under five seasons of eligibility.
// Run with: node --test scripts/testBaseballClass.cjs

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

function loadTypeScript(path) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const exports = {};
  new Function("require", "exports", compiled)(require, exports);
  return exports;
}

const cls = loadTypeScript("src/_utility/baseballClass.ts");

test("five seasons run freshman to graduate", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((year) => cls.collegeClass(5, year)),
    ["FR", "SO", "JR", "SR", "GR"]);
  assert.deepEqual(cls.COLLEGE_CLASSES, ["FR", "SO", "JR", "SR", "GR"]);
  assert.equal(cls.COLLEGE_CLASS_NAMES.GR, "Graduate");
  assert.equal(cls.COLLEGE_CLASS_PLURALS.FR, "Freshmen");
});

test("a transfer's shorter contract still reads by seasons left", () => {
  assert.equal(cls.collegeClass(2, 1), "SR");
  assert.equal(cls.collegeClass(2, 2), "GR");
  assert.equal(cls.collegeClass(1, 1), "GR");
  assert.equal(cls.seasonsLeft(5, 4), 2);
});

test("odd contracts stay inside the five classes", () => {
  assert.equal(cls.collegeClass(5, 9), "GR");   // past its end
  assert.equal(cls.collegeClass(7, 1), "FR");   // longer than five
  assert.equal(cls.seasonsLeft(4, 9), 0);
});

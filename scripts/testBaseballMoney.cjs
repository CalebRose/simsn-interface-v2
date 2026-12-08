/* eslint-env node */
// Checks baseball's one money formatter: exact dollars for bids and asks,
// and a compact form that never hides a small raise on a large bid.
// Run with: node --test scripts/testBaseballMoney.cjs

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

const { formatMoney, signedMoney, formatMoneyCompact } = loadTypeScript(
  "src/_utility/baseballMoney.ts",
);

test("exact dollars, with no cents", () => {
  assert.equal(formatMoney(1250000), "$1,250,000");
  assert.equal(formatMoney(40000), "$40,000");
  assert.equal(formatMoney(1234567.89), "$1,234,568");
  assert.equal(formatMoney(0), "$0");
  assert.equal(formatMoney(-500000), "-$500,000");
});

test("a change in money is always signed", () => {
  assert.equal(signedMoney(40000), "+$40,000");
  assert.equal(signedMoney(0), "+$0");
  assert.equal(signedMoney(-1250000), "-$1,250,000");
});

test("compact form keeps a small raise on a large bid visible", () => {
  assert.equal(formatMoneyCompact(1250000), "$1.25M");
  assert.equal(formatMoneyCompact(1260000), "$1.26M");
  assert.equal(formatMoneyCompact(5000000), "$5M");
  assert.equal(formatMoneyCompact(1600000), "$1.6M");
  assert.equal(formatMoneyCompact(1368330000), "$1.37B");
  assert.equal(formatMoneyCompact(999990000), "$999.99M");
});

test("compact form below a million never rounds to $0.0M", () => {
  assert.equal(formatMoneyCompact(800000), "$800K");
  assert.equal(formatMoneyCompact(40000), "$40K");
  assert.equal(formatMoneyCompact(12500), "$12.5K");
  assert.equal(formatMoneyCompact(950), "$950");
  assert.equal(formatMoneyCompact(-40000), "-$40K");
});

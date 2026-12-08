/* eslint-env node */
// Checks the Finances page's own sums: a season's money by kind, what
// planned spending does to projected cash, and which contract decisions
// come due.
// Run with: node --test scripts/testBaseballFinances.cjs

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

const fin = loadTypeScript("src/_utility/baseballFinances.ts");

// NYM 2026 as the API sent it on 2026-12-07, weeks collapsed to two.
const nym2026 = {
  starting_balance: 125000000,
  year_start_events: { media: 191880000, bonus: -73118000 },
  interest_events: { interest_income: 6482008.26 },
  weeks: [
    { by_type: { salary: -122158481.9, performance: 46378061.51 } },
    { by_type: { salary: -122158481.9, performance: 46378061.51 } },
  ],
};
// The ledger also held playoff and scouting entries the summary left out.
const playoffs = { playoff_gate: 18075369.61, playoff_media: 22363636.36, scouting_purchase: -3000000 };

test("a season's money is totalled by kind, largest first", () => {
  const money = fin.seasonMoney({ ...nym2026, other_year_events: playoffs });
  assert.deepEqual(money.moneyIn.map((line) => line.entryType),
    ["media", "performance", "playoff_media", "playoff_gate", "interest_income"]);
  assert.deepEqual(money.moneyOut.map((line) => line.entryType), ["salary", "bonus", "scouting_purchase"]);
  assert.equal(money.moneyOut[0].label, "Salaries");
  // The club's real cash after 2026, as next season's starting balance has it.
  assert.ok(Math.abs(money.endingCash - 136122173.45) < 1);
  assert.ok(Math.abs(money.net - 11122173.45) < 1);
});

test("without the year-level entries the total falls short by exactly their sum", () => {
  const short = fin.seasonMoney(nym2026);
  const full = fin.seasonMoney({ ...nym2026, other_year_events: playoffs });
  assert.ok(Math.abs(full.endingCash - short.endingCash - 37439005.97) < 1);
});

test("an unknown entry type still gets a readable label", () => {
  assert.equal(fin.ledgerLabel("luxury_tax"), "Luxury tax");
  assert.equal(fin.ledgerLabel("scouting_purchase"), "Scouting department");
});

const seasons = [
  { league_year: 2027, starting_cash: 100, operating_result: 50, interest: 7.5, projected_year_end_cash: 157.5 },
  { league_year: 2028, starting_cash: 157.5, operating_result: -20, interest: 6.875, projected_year_end_cash: 144.375 },
];

test("with nothing planned the projection is unchanged", () => {
  const plan = fin.withPlannedSpending(seasons, {}, 0.05, false);
  assert.deepEqual(plan.map((p) => p.yearEndCash), [157.5, 144.375]);
  assert.deepEqual(plan.map((p) => p.change), [0, 0]);
});

test("planned spending costs its interest too, and carries into later seasons", () => {
  const plan = fin.withPlannedSpending(seasons, { 2027: 40 }, 0.05, false);
  // (100 + 50 - 40) * 1.05 = 115.5; then (115.5 - 20) * 1.05 = 100.275
  assert.ok(Math.abs(plan[0].yearEndCash - 115.5) < 1e-9);
  assert.ok(Math.abs(plan[1].yearEndCash - 100.275) < 1e-9);
  assert.ok(Math.abs(plan[0].change + 42) < 1e-9);
  assert.ok(Math.abs(plan[1].change + 44.1) < 1e-9);
  // A negative entry is not a way to add money.
  assert.equal(fin.withPlannedSpending(seasons, { 2027: -40 }, 0.05, false)[0].planned, 0);
});

test("interest already posted this season is not charged again", () => {
  const posted = [{ ...seasons[0], interest: 0, projected_year_end_cash: 150 }, seasons[1]];
  const plan = fin.withPlannedSpending(posted, { 2027: 10 }, 0.05, true);
  assert.equal(plan[0].interest, 0);
  assert.equal(plan[0].yearEndCash, 140);
});

const payrollSeasons = [
  { ...seasons[0], payroll: { total: 80 } },
  // Players leave after 2027, so 2028 has only 30 committed.
  { ...seasons[1], payroll: { total: 30 } },
];

test("holding payroll replaces whoever leaves at this season's cost", () => {
  const held = fin.withPayrollHeld(payrollSeasons, 0.05, false);
  // This season is as projected.
  assert.equal(held[0].replacement, 0);
  assert.ok(Math.abs(held[0].yearEndCash - 157.5) < 1e-9);
  // 2028 pays 80, not 30: (157.5 - 20 - 50) * 1.05 = 91.875
  assert.equal(held[1].replacement, 50);
  assert.equal(held[1].payroll, 80);
  assert.ok(Math.abs(held[1].yearEndCash - 91.875) < 1e-9);
  assert.ok(Math.abs(held[1].change + 52.5) < 1e-9);
});

test("a season already committed above this season's payroll keeps its own figure", () => {
  const raised = [payrollSeasons[0], { ...payrollSeasons[1], payroll: { total: 95 } }];
  const held = fin.withPayrollHeld(raised, 0.05, false);
  assert.equal(held[1].replacement, 0);
  assert.equal(held[1].payroll, 95);
  assert.ok(Math.abs(held[1].change) < 1e-9);
});

test("holding payroll does not charge this season's posted interest again", () => {
  const posted = [{ ...payrollSeasons[0], interest: 0, projected_year_end_cash: 150 }, payrollSeasons[1]];
  const held = fin.withPayrollHeld(posted, 0.05, true);
  assert.equal(held[0].interest, 0);
  assert.equal(held[0].yearEndCash, 150);
});

const contract = (patch) => ({
  current_level: 9, contract_phase: "fa_eligible", is_expiring: true,
  has_extension: false, extension_eligible: false, ...patch,
});

test("each contract falls under what End Season does to it", () => {
  assert.equal(fin.contractDecision(contract({ has_extension: true, extension_eligible: true })), "extended");
  assert.equal(fin.contractDecision(contract({ extension_eligible: true })), "extend");
  assert.equal(fin.contractDecision(contract({ is_expiring: false })), "under_contract");
  assert.equal(fin.contractDecision(contract({})), "free_agent");
  assert.equal(fin.contractDecision(contract({ contract_phase: "arb_eligible" })), "arbitration");
  assert.equal(fin.contractDecision(contract({ contract_phase: "pre_arb" })), "pre_arb");
  // A veteran in the minors renews there; he does not reach free agency.
  assert.equal(fin.contractDecision(contract({ current_level: 8, contract_phase: "minor" })), "minor_renewal");
  assert.equal(fin.CONTRACT_DECISIONS.length, 7);
});

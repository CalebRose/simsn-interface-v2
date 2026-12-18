/* eslint-env node */
// Checks the rules behind baseball's Trades page: how a proposal reads from
// each club's side, what it does to payroll and rosters, and what is sent.
// Run with: node --test scripts/testBaseballTrades.cjs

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

const trades = loadTypeScript("src/_utility/baseballTrades.ts");

// Club 1 proposes to club 2: sends player 10 (keeping half his salary) and
// $250,000, for player 20.
const proposal = (status = "proposed") => ({
  proposing_org_id: 1,
  receiving_org_id: 2,
  status,
  proposal: {
    players_to_b: [10],
    players_to_a: [20],
    salary_retention: { 10: { retaining_org_id: 1, retention_pct: 0.5 } },
    cash_a_to_b: 250000,
  },
});

test("the proposing club sees what it sends and pays", () => {
  const view = trades.tradeView(proposal(), 1);
  assert.equal(view.iProposed, true);
  assert.equal(view.partnerOrgId, 2);
  assert.deepEqual(view.sending, [10]);
  assert.deepEqual(view.receiving, [20]);
  assert.equal(view.cashToMe, -250000);
  assert.deepEqual(view.retained, { 10: 0.5 });
});

test("the other club sees the same trade from its side", () => {
  const view = trades.tradeView(proposal(), 2);
  assert.equal(view.iProposed, false);
  assert.equal(view.partnerOrgId, 1);
  assert.deepEqual(view.sending, [20]);
  assert.deepEqual(view.receiving, [10]);
  assert.equal(view.cashToMe, 250000);
});

test("a trade with no cash has none, not minus zero", () => {
  const plain = proposal();
  delete plain.proposal.cash_a_to_b;
  assert.equal(Object.is(trades.tradeView(plain, 1).cashToMe, 0), true);
});

test("a proposal is the receiving club's to answer", () => {
  assert.equal(trades.tradeStanding(proposal(), 2), "answer");
  assert.equal(trades.tradeStanding(proposal(), 1), "waiting");
  assert.equal(trades.tradeStanding(proposal("counterparty_accepted"), 1), "commissioner");
  assert.equal(trades.tradeStanding(proposal("executed"), 2), "done");
  for (const status of ["counterparty_rejected", "admin_rejected", "cancelled", "expired"]) {
    assert.equal(trades.tradeStanding(proposal(status), 1), "dead");
  }
});

test("a status reads in the viewing club's words", () => {
  assert.equal(trades.tradeStatusText(proposal(), 1, "BOS"), "Waiting for BOS to answer");
  assert.equal(trades.tradeStatusText(proposal(), 2, "NYM"), "Needs your answer");
  assert.equal(
    trades.tradeStatusText(proposal("counterparty_rejected"), 1, "BOS"),
    "Turned down by BOS",
  );
  assert.equal(
    trades.tradeStatusText(proposal("counterparty_rejected"), 2, "NYM"),
    "You turned it down",
  );
  assert.match(trades.tradeStatusText(proposal("counterparty_accepted"), 1, "BOS"), /commissioner/);
});

const piece = (salary, retained = 0, level = 9) => ({ salary, retained, level });

test("payroll changes by what is taken on less what is shed", () => {
  // Send a $10M player, get a $4M one.
  assert.equal(trades.payrollChange([piece(10e6)], [piece(4e6)]), -6e6);
});

test("retained salary stays with the club that traded the player", () => {
  // Send a $10M player keeping half: only $5M comes off.
  assert.equal(trades.payrollChange([piece(10e6, 0.5)], []), -5e6);
  // Receive a $10M player whose old club keeps 25%: take on $7.5M.
  assert.equal(trades.payrollChange([], [piece(10e6, 0.25)]), 7.5e6);
  // Keeping all of it sheds nothing.
  assert.equal(trades.payrollChange([piece(10e6, 1)], []), 0);
});

const levels = [
  { level_id: 9, count: 26, min_roster: 20, max_roster: 26 },
  { level_id: 8, count: 20, min_roster: 20, max_roster: 26 },
  { level_id: 7, count: 24, min_roster: 20, max_roster: 26 },
];

test("a traded player arrives at the level he left", () => {
  const after = trades.rosterAfterTrade(levels, [piece(1, 0, 8)], [piece(1, 0, 9), piece(1, 0, 9)]);
  assert.deepEqual(
    after.map((level) => [level.levelId, level.before, level.after, level.over, level.under]),
    [
      [9, 26, 28, true, false],
      [8, 20, 19, false, true],
    ],
  );
});

test("an even swap at one level changes no count and breaks no limit", () => {
  const after = trades.rosterAfterTrade(levels, [piece(1, 0, 9)], [piece(1, 0, 9)]);
  assert.deepEqual(after.map((level) => [level.after, level.over, level.under]), [[26, false, false]]);
});

const draft = (over) => ({
  myOrgId: 1,
  partnerOrgId: 2,
  leagueYearId: 4,
  sending: [10],
  receiving: [20],
  retainedPercent: {},
  cashToMe: 0,
  message: "",
  ...over,
});

test("a draft needs a player", () => {
  assert.deepEqual(trades.tradeDraftProblems(draft()), []);
  assert.deepEqual(trades.tradeDraftProblems(draft({ receiving: [] })), []);
  assert.match(trades.tradeDraftProblems(draft({ sending: [], receiving: [] }))[0], /at least one player/);
  assert.match(trades.tradeDraftProblems(draft({ message: "x".repeat(501) }))[0], /500/);
});

test("the request names each player's own club as the one retaining", () => {
  const request = trades.tradeRequest(
    draft({ retainedPercent: { 10: 50, 20: 25 }, cashToMe: -250000, message: "  Deal?  " }),
  );
  assert.deepEqual(request.proposal.players_to_b, [10]);
  assert.deepEqual(request.proposal.players_to_a, [20]);
  assert.deepEqual(request.proposal.salary_retention, {
    10: { retaining_org_id: 1, retention_pct: 0.5 },
    20: { retaining_org_id: 2, retention_pct: 0.25 },
  });
  // The proposing club pays $250,000: positive from A to B.
  assert.equal(request.proposal.cash_a_to_b, 250000);
  assert.equal(request.proposal.message, "Deal?");
});

test("the request leaves out what the trade does not have", () => {
  const request = trades.tradeRequest(draft({ retainedPercent: { 10: 0 } }));
  assert.equal("salary_retention" in request.proposal, false);
  assert.equal("cash_a_to_b" in request.proposal, false);
  assert.equal("message" in request.proposal, false);
});

test("a club in debt can pay cash to move a bigger contract", () => {
  // Sends a $10M player with $5M: still $5M better off this season.
  assert.equal(trades.tradeCashProblem(5e6, 10e6, -30e6, "You"), null);
  assert.equal(trades.tradeCashProblem(10e6, 10e6, -1, "You"), null);
});

test("a club in debt cannot pay more than the trade saves it", () => {
  assert.match(trades.tradeCashProblem(10e6 + 1, 10e6, -1, "You"), /^You cannot pay that much cash/);
  assert.match(trades.tradeCashProblem(1e6, -4e6, 0, "BOS"), /\$0 in salary the trade takes off its books/);
});

test("a club with the money may pay it, whatever the trade does to payroll", () => {
  assert.equal(trades.tradeCashProblem(3e6, -4e6, 3e6, "You"), null);
  assert.notEqual(trades.tradeCashProblem(3e6 + 1, -4e6, 3e6, "You"), null);
});

test("with cash on hand unknown only the payroll test is made", () => {
  assert.equal(trades.tradeCashProblem(3e6, -4e6, null, "BOS"), null);
  assert.equal(trades.tradeCashProblem(0, -4e6, -5, "BOS"), null);
});

test("a cash problem stops a draft", () => {
  assert.deepEqual(trades.tradeDraftProblems(draft(), "Too much cash."), ["Too much cash."]);
});

test("a draft round-trips through the proposal it creates", () => {
  const request = trades.tradeRequest(draft({ cashToMe: 100000, retainedPercent: { 10: 50 } }));
  const view = trades.tradeView({ ...request, status: "proposed" }, 1);
  assert.equal(view.cashToMe, 100000);
  assert.deepEqual(view.retained, { 10: 0.5 });
  assert.equal(trades.tradeView({ ...request, status: "proposed" }, 2).cashToMe, -100000);
});

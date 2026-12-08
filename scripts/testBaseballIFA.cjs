/* eslint-env node */
// Checks the rules behind baseball's international signing page: where the
// window and an auction stand, who may offer, and what an offer must meet.
// Run with: node --test scripts/testBaseballIFA.cjs

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

function loadTypeScript(path, stubs = {}) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const exports = {};
  const load = (name) => (name in stubs ? stubs[name] : require(name));
  new Function("require", "exports", compiled)(load, exports);
  return exports;
}

const money = loadTypeScript("src/_utility/baseballMoney.ts");
const ifa = loadTypeScript("src/_utility/baseballIFA.ts", {
  "./baseballMoney": money,
});

test("the window says what a club can do in each state", () => {
  assert.match(
    ifa.ifaWindowNote({ status: "pending", current_week: 0, total_weeks: 20 }),
    /has not opened/,
  );
  assert.match(
    ifa.ifaWindowNote({ status: "active", current_week: 8, total_weeks: 20 }),
    /^Week 8 of 20\. 12 weeks left/,
  );
  assert.match(
    ifa.ifaWindowNote({ status: "active", current_week: 20, total_weeks: 20 }),
    /last week/,
  );
  assert.match(
    ifa.ifaWindowNote({ status: "complete", current_week: 21, total_weeks: 20 }),
    /has closed/,
  );
  assert.equal(ifa.ifaWindowNote(null), "");
});

test("a phase runs for its length from the week it started", () => {
  assert.equal(ifa.ifaPhaseWeeksLeft(5, 5, 3), 3);
  assert.equal(ifa.ifaPhaseWeeksLeft(5, 7, 3), 1);
  assert.equal(ifa.ifaPhaseWeeksLeft(5, 9, 3), 0);
});

test("an open auction with no offers does not run down", () => {
  assert.match(ifa.ifaPhaseNote("open", 3, 0), /stays open until someone offers/);
  assert.match(ifa.ifaPhaseNote("open", 2, 1), /2 weeks more/);
  assert.match(ifa.ifaPhaseNote("finalize", 1, 3), /in 1 week\./);
});

test("nobody offers outside an active window", () => {
  assert.match(ifa.ifaOfferBlock("pending", null, null), /window opens/);
  assert.match(ifa.ifaOfferBlock("complete", "open", "active"), /has closed/);
});

test("any club may offer while there is no auction or it is open", () => {
  assert.equal(ifa.ifaOfferBlock("active", null, null), null);
  assert.equal(ifa.ifaOfferBlock("active", "open", null), null);
  assert.equal(ifa.ifaOfferBlock("active", "open", "withdrawn"), null);
});

test("after the open stage only clubs still in may offer", () => {
  assert.equal(ifa.ifaOfferBlock("active", "listening", "active"), null);
  assert.match(ifa.ifaOfferBlock("active", "listening", null), /closed to new clubs/);
  assert.match(ifa.ifaOfferBlock("active", "finalize", "outbid"), /top three/);
  assert.match(ifa.ifaOfferBlock("active", "completed", "active"), /over/);
});

const offer = (over) =>
  ifa.ifaOfferProblems({
    bonus: 1_000_000,
    slotValue: 1_000_000,
    poolRemaining: 3_000_000,
    existingBonus: null,
    phase: null,
    ...over,
  });

test("an offer at slot value inside the pool is good", () => {
  assert.deepEqual(offer({}), []);
});

test("an offer below slot value is refused", () => {
  assert.match(offer({ bonus: 999_999 })[0], /slot value, \$1,000,000/);
});

test("an offer cannot exceed the pool, but a raise frees the old offer", () => {
  assert.match(offer({ bonus: 3_000_001 })[0], /\$3,000,000 left in your bonus pool/);
  assert.deepEqual(
    offer({ bonus: 4_000_000, existingBonus: 1_500_000, phase: "open" }),
    [],
  );
  assert.equal(ifa.ifaPoolForOffer(3_000_000, 1_500_000), 4_500_000);
});

test("an offer can be lowered only while the auction is open", () => {
  assert.deepEqual(
    offer({ bonus: 1_200_000, existingBonus: 1_500_000, phase: "open" }),
    [],
  );
  assert.match(
    offer({ bonus: 1_200_000, existingBonus: 1_500_000, phase: "listening" })[0],
    /cannot be lowered/,
  );
});

test("a pool splits into signed, on offer and free", () => {
  assert.deepEqual(
    ifa.ifaPoolShares({ total_pool: 4_000_000, spent: 1_000_000, committed: 2_000_000 }),
    { spent: 0.25, committed: 0.5, free: 0.25 },
  );
  assert.deepEqual(ifa.ifaPoolShares({ total_pool: 0, spent: 0, committed: 0 }), {
    spent: 0,
    committed: 0,
    free: 0,
  });
});

test("height reads in feet and inches", () => {
  assert.equal(ifa.heightText(74), "6'2\"");
  assert.equal(ifa.heightText(null), "–");
});

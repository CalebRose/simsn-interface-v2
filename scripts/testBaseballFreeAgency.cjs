/* eslint-env node */
// Checks the free agency page's rules against the baseball API's
// (services/fa_auction.py): what the next advance does, what a club may do
// at each stage, and how its offers are grouped.
// Run with: node --test scripts/testBaseballFreeAgency.cjs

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

const fa = loadTypeScript("src/_utility/baseballFreeAgency.ts");

const offseason = (round) => ({
  IsOffSeason: true,
  FreeAgencyRound: round,
  Week: 0,
});

test("the clock is the round in the offseason and the week in season", () => {
  const before = fa.faClock(offseason(0));
  assert.equal(before.started, false);
  assert.equal(before.label, "Free agency has not opened yet");
  const round3 = fa.faClock(offseason(3));
  assert.deepEqual([round3.now, round3.unit, round3.started], [3, "round", true]);
  const inSeason = fa.faClock({ IsOffSeason: false, FreeAgencyRound: 0, Week: 12 });
  assert.deepEqual([inSeason.now, inSeason.unit], [12, "week"]);
  assert.equal(fa.faClock(null).started, false);
});

test("an auction moves only when the new round is past its stage's start", () => {
  const clock = fa.faClock(offseason(2));
  assert.equal(fa.canMoveAtNextAdvance(2, clock), true);
  assert.equal(fa.canMoveAtNextAdvance(0, clock), true);
  // A stage stamped with an in-season week waits for that week.
  assert.equal(fa.canMoveAtNextAdvance(40, clock), false);
  assert.equal(fa.canMoveAtNextAdvance(undefined, clock), true);
});

test("the next advance is described per stage", () => {
  const clock = fa.faClock(offseason(2));
  const note = (phase, offerCount) =>
    fa.nextAdvanceNote({ phase, offerCount, phaseStartedWeek: 1 }, clock);
  assert.equal(note("open", 0), "Stays open until a club bids.");
  assert.equal(note("open", 2), "Closes to new clubs at the next round.");
  assert.equal(note("listening", 4), "Cut to the top three offers at the next round.");
  assert.equal(note("finalize", 3), "Signs with the best offer at the next round.");
  const week = fa.faClock({ IsOffSeason: false, FreeAgencyRound: 0, Week: 9 });
  assert.equal(
    fa.nextAdvanceNote({ phase: "finalize", offerCount: 3, phaseStartedWeek: 8 }, week),
    "Signs with the best offer at the next week.",
  );
});

test("a club's action follows the stage and its own offer", () => {
  assert.equal(fa.marketAction("open", null, 0).kind, "offer");
  assert.equal(fa.marketAction("open", null, 0).note, undefined);
  assert.match(fa.marketAction("open", null, 2).note, /last round a new club can join/);
  assert.equal(fa.marketAction("open", "withdrawn", 1).label, "Offer again");
  assert.equal(fa.marketAction("open", "active", 1).kind, "edit");
  assert.equal(fa.marketAction("listening", "active", 4).kind, "raise");
  assert.match(fa.marketAction("finalize", "active", 3).note, /last chance/);
});

test("after the Open stage a club without an active offer cannot act", () => {
  for (const phase of ["listening", "finalize"]) {
    assert.equal(fa.marketAction(phase, null, 3).kind, "none");
    assert.equal(fa.marketAction(phase, null, 3).label, "Bidding closed");
    // The API accepts a POST from a withdrawn offer here but leaves it
    // withdrawn, so the page does not offer it.
    assert.equal(fa.marketAction(phase, "withdrawn", 3).kind, "none");
  }
  assert.equal(fa.marketAction("finalize", "outbid", 3).label, "Outbid");
  assert.equal(fa.marketAction("completed", "active", 0).kind, "none");
});

test("offers are grouped by what the club must do", () => {
  assert.equal(fa.offerGroup("active", "finalize"), "final");
  assert.equal(fa.offerGroup("active", "listening"), "listening");
  assert.equal(fa.offerGroup("active", "open"), "open");
  assert.equal(fa.offerGroup("won", "completed"), "signed");
  for (const status of ["outbid", "lost", "failed", "withdrawn"]) {
    assert.equal(fa.offerGroup(status, "finalize"), "out");
  }
  // An offer still marked active on a closed auction is out, not actionable.
  assert.equal(fa.offerGroup("active", "expired"), "out");
});

test("outcomes name the club he signed with and the failure reason", () => {
  assert.equal(fa.offerOutcomeNote("lost", "BOS", null), "He signed with BOS.");
  assert.equal(fa.offerOutcomeNote("lost", null, null), "He signed with another club.");
  assert.match(fa.offerOutcomeNote("failed", null, "bonus exceeds budget"), /bonus exceeds budget/);
});

test("an updated offer may reuse the cash its current version holds", () => {
  assert.equal(fa.cashForOffer(5_000_000, 0), 5_000_000);
  assert.equal(fa.cashForOffer(5_000_000, 12_000_000), 17_000_000);
  assert.equal(fa.offerHold(2_000_000, 10_000_000, true), 12_000_000);
  assert.equal(fa.offerHold(2_000_000, 10_000_000, false), 2_000_000);
});

test("age weighting matches the API's bands", () => {
  assert.deepEqual(
    [28, 29, 31, 32, 33, 34].map((age) => fa.ageWeighting(age).perYear),
    [30, 50, 50, 70, 70, 85],
  );
});

test("a signing's real date reads in full, and nothing when unknown", () => {
  // Noon UTC is the same calendar day in every US time zone.
  assert.equal(fa.signingDate("2026-12-07T12:00:00Z").date, "Dec 7, 2026");
  assert.equal(fa.signingDate("2026-12-07 12:00:00").date, "Dec 7, 2026");
  assert.match(fa.signingDate("2026-12-07T12:00:00Z").full, /Dec 7, 2026/);
  assert.deepEqual(fa.signingDate(null), { date: "", full: "" });
  assert.deepEqual(fa.signingDate("not a date"), { date: "", full: "" });
});

/* eslint-env node */
// Checks the rules behind the baseball draft page: the clock and the draft
// days, when a club picks next, its board and plan, and signing offers.
// Run with: node --test scripts/testBaseballDraft.cjs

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

const models = loadTypeScript("src/models/baseball/baseballDraftModels.ts");
const draft = loadTypeScript("src/_utility/baseballDraft.ts", {
  "../models/baseball/baseballDraftModels": models,
});

const state = (changes = {}) => ({
  phase: "IN_PROGRESS",
  current_round: 1,
  current_pick: 1,
  seconds_per_pick: 60,
  clock: { by_round: { 1: 300, 2: 180, 3: 180 }, default: 90 },
  days: [
    [1, 2],
    [3, 5],
    [6, 20],
  ],
  day: 1,
  automate_all: false,
  autopilot_org_ids: [],
  ...changes,
});

const pick = (overall, org, changes = {}) => ({
  pick_id: overall,
  round: Math.ceil(overall / 3),
  pick_in_round: ((overall - 1) % 3) + 1,
  overall_pick: overall,
  original_org_id: org,
  current_org_id: org,
  player_id: null,
  slot_value: 100000,
  sign_status: null,
  ...changes,
});

test("the clock reads as minutes and seconds and never goes below zero", () => {
  assert.equal(draft.clockText(245), "4:05");
  assert.equal(draft.clockText(-3), "0:00");
  assert.equal(draft.clockLength(300), "5 minutes");
  assert.equal(draft.clockLength(90), "90 seconds");
});

test("each round has its own clock, with one length when the server has none", () => {
  assert.deepEqual([1, 2, 3, 4, 20].map((round) => draft.roundClock(state(), round)), [300, 180, 180, 90, 90]);
  assert.equal(draft.roundClock({ seconds_per_pick: 60 }, 7), 60);
});

test("rounds fall on three draft days", () => {
  const days = draft.draftDays(state());
  assert.deepEqual([1, 2, 3, 5, 6, 20].map((round) => draft.dayOfRound(days, round)), [1, 1, 2, 2, 3, 3]);
  assert.equal(draft.dayLabel(days, 2), "Day 2 · rounds 3-5");
  assert.equal(draft.dayLabel([[1, 1]], 1), "Day 1 · round 1");
});

test("the standing line follows the phase", () => {
  assert.match(draft.draftStanding(null), /not been set up/);
  assert.match(draft.draftStanding(state({ phase: "SETUP" })), /has not started/);
  assert.match(
    draft.draftStanding(state({ phase: "PAUSED", day_break: true, current_round: 3, day: 2 })),
    /^Day 1 is over\. Day 2 · rounds 3-5 has not started/,
  );
  assert.equal(draft.draftStanding(state({ phase: "PAUSED" })), "The draft is paused.");
  assert.match(draft.draftStanding(state({ current_round: 4, current_pick: 7, day: 2 })), /Round 4, pick 7/);
});

test("a club is on autopilot by its own switch or the league's", () => {
  assert.equal(draft.onAutopilot(state(), 5), false);
  assert.equal(draft.onAutopilot(state({ autopilot_org_ids: [5] }), 5), true);
  assert.equal(draft.onAutopilot(state({ automate_all: true }), 5), true);
  assert.equal(draft.onAutopilot(null, 5), false);
});

test("a club's next pick skips picks already made and counts the ones ahead", () => {
  const picks = [pick(1, 1, { player_id: 9 }), pick(2, 2), pick(3, 3), pick(4, 1), pick(5, 2)];
  assert.deepEqual(draft.nextPickFor(picks, 2, 1), { pick: picks[3], picksAway: 2 });
  assert.equal(draft.nextPickFor(picks, 2, 2).picksAway, 0);
  assert.equal(draft.nextPickFor(picks, 2, 7), null);
});

test("the longest wait counts only clubs that use their clock, within the day", () => {
  const picks = [pick(1, 1), pick(2, 2), pick(3, 3), pick(4, 4)];
  const live = state({ autopilot_org_ids: [2] });
  // Picks 1 and 3 are in round 1 (300 s each); pick 2 is on autopilot.
  assert.deepEqual(draft.longestWait(picks, 1, picks[3], live), { seconds: 600, sameDay: true });
  const later = pick(30, 4, { round: 6 });
  assert.equal(draft.longestWait(picks, 1, later, live).sameDay, false);
  assert.equal(draft.waitText(40), "under a minute");
  assert.equal(draft.waitText(600), "about 10 minutes");
});

test("the board adds once, removes, and moves within its ends", () => {
  assert.deepEqual(draft.addToBoard([1, 2], 2), [1, 2]);
  assert.deepEqual(draft.addToBoard([1, 2], 3), [1, 2, 3]);
  assert.deepEqual(draft.removeFromBoard([1, 2, 3], 2), [1, 3]);
  assert.deepEqual(draft.moveOnBoard([1, 2, 3], 3, -1), [1, 3, 2]);
  assert.deepEqual(draft.moveOnBoard([1, 2, 3], 1, -1), [1, 2, 3]);
  assert.deepEqual(draft.placeOnBoard([1, 2, 3], 3, 1), [3, 1, 2]);
  assert.equal(draft.sameBoard([1, 2], [2, 1]), false);
});

test("a plan reads back in words and warns when it asks for too much", () => {
  const plan = {
    ...draft.EMPTY_DRAFT_PLAN,
    targets: [
      { group: "MI", count: 2, ready: false },
      { group: "COF", count: 1, ready: true },
    ],
  };
  assert.equal(draft.planSummary(plan), "2 middle infield, 1 corner outfield (ready now)");
  assert.match(draft.planSummary(draft.EMPTY_DRAFT_PLAN), /best player available/);
  assert.equal(draft.planProblem(plan, 20), null);
  assert.match(draft.planProblem(plan, 2), /asks for 3 players and the club has 2 picks left/);
  const twice = { ...plan, targets: [plan.targets[0], plan.targets[0]] };
  assert.match(draft.planProblem(twice, 20), /listed twice/);
  assert.equal(draft.samePlan(plan, { ...plan, avoid: [] }), true);
  assert.equal(draft.samePlan(plan, { ...plan, lean: 1 }), false);
});

test("an automatic pick says why", () => {
  assert.equal(draft.autoReasonText("board", null), "Top of your board");
  assert.equal(draft.autoReasonText("plan", "Middle infield"), "Plan: middle infield");
  assert.equal(draft.autoReasonText("best", null), "Best available");
});

test("a prospect's spot is where the club's scouts rate him best", () => {
  const hitter = { bio: { ptype: "Position" }, needs: { SS: 60, "2B": 62, MI: 62, BAT: 62 } };
  const arm = { bio: { ptype: "Pitcher" }, needs: { SP: 50, RP: 58, P: 58 } };
  assert.equal(draft.prospectSpot(hitter), "2B");
  assert.equal(draft.prospectSpot(arm), "RP");
  assert.equal(draft.prospectSpot({ bio: { ptype: "Pitcher" }, needs: {} }), "P");
  assert.equal(draft.prospectOrigin({ source: "college", class_year: "junior", school: "LSU" }), "LSU · JR");
  assert.equal(draft.prospectOrigin({ source: "hs", class_year: "hs_senior", school: null }), "High school");
});

test("a slot-value offer always signs; less is a gamble, worse for underclassmen", () => {
  assert.equal(draft.signingOdds(1000000, 1000000, 1000000, "freshman"), 1);
  // An ask under the slot is enough on its own.
  assert.equal(draft.signingOdds(900000, 1000000, 900000, "senior"), 1);
  const senior = draft.signingOdds(800000, 1000000, 1000000, "senior");
  const freshman = draft.signingOdds(800000, 1000000, 1000000, "freshman");
  assert.ok(senior > freshman && senior < 1 && freshman > 0);
  assert.equal(draft.signingOdds(500000, 1000000, 1000000, "senior"), 0);
});

test("signing totals count what is signed, owed and lost", () => {
  const totals = draft.signingTotals([
    pick(1, 1, { player_id: 1, sign_status: "signed", bonus_agreed: 90000 }),
    pick(2, 1, { player_id: 2, sign_status: "pending" }),
    pick(3, 1, { player_id: 3, sign_status: "refused" }),
    pick(4, 1),
  ]);
  assert.deepEqual(totals, { picks: 3, signed: 1, pending: 1, lost: 1, slotOwed: 100000, spent: 90000 });
});

test("picks group by round in pick order", () => {
  const rounds = draft.picksByRound([pick(4, 1), pick(1, 2), pick(2, 3)]);
  assert.deepEqual([...rounds.keys()], [1, 2]);
  assert.deepEqual(rounds.get(1).map((entry) => entry.overall_pick), [1, 2]);
});

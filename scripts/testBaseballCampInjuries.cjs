/* eslint-env node */
// Checks the rules behind baseball's Training Camp and Injuries pages: what
// a camp does to a potential grade, what a save must send, what an injury
// lowers, and one page of injury history from a current or an older API.
// Run with: node --test scripts/testBaseballCampInjuries.cjs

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

const camp = loadTypeScript("src/_utility/baseballCamp.ts");
const injuries = loadTypeScript("src/_utility/baseballInjuries.ts");

const LADDER = ["N", "F", "D-", "D", "D+", "C-", "C", "C+", "B-", "B", "B+", "A-", "A", "A+"];
const REGULAR = { steps_up: 1, steps_down: 0, backfire_pct: 0 };
const MAX = { steps_up: 4, steps_down: 4, backfire_pct: 50 };
const INTENSE = { steps_up: 2, steps_down: 2, backfire_pct: 25 };

test("a camp moves the potential along the ladder", () => {
  assert.deepEqual(camp.campOutcome(LADDER, "C", REGULAR), { up: "C+", down: null });
  assert.deepEqual(camp.campOutcome(LADDER, "C", MAX), { up: "B+", down: "D-" });
});

test("a camp cannot leave either end of the ladder", () => {
  assert.deepEqual(camp.campOutcome(LADDER, "A", MAX), { up: "A+", down: "B-" });
  assert.deepEqual(camp.campOutcome(LADDER, "F", MAX), { up: "C-", down: "N" });
});

test("a hidden or unknown potential has no outcome to show", () => {
  assert.equal(camp.campOutcome(LADDER, null, MAX), null);
  assert.equal(camp.campOutcome(LADDER, "?", MAX), null);
});

test("risk is stated in plain words", () => {
  assert.equal(camp.campRiskText(REGULAR), "No risk");
  assert.equal(camp.campRiskText(MAX), "50% chance of 4 grades worse instead");
});

test("a player is offered only the pitches he throws, by name", () => {
  const skills = [
    { attr: "contact", label: "Contact", kind: "ability" },
    { attr: "pitch1", label: "Pitch 1", kind: "pitch" },
    { attr: "pitch2", label: "Pitch 2", kind: "pitch" },
  ];
  const choices = camp.skillChoices(skills, ["Slider", null]);
  assert.deepEqual(choices.abilities, [{ attr: "contact", label: "Contact" }]);
  assert.deepEqual(choices.pitches, [{ attr: "pitch1", label: "Slider (pitch 1)" }]);
  assert.deepEqual(camp.skillChoices(skills, undefined).pitches, []);
});

test("with no skill chosen the intensity does not matter", () => {
  assert.equal(
    camp.sameFocus({ attr: null, intensity: "max" }, { attr: null, intensity: "regular" }),
    true,
  );
  assert.equal(
    camp.sameFocus({ attr: "eye", intensity: "max" }, { attr: "eye", intensity: "regular" }),
    false,
  );
});

test("a save sends only the picks that changed, including a cleared one", () => {
  const saved = { position_code: "cf", attr: "eye" };
  assert.deepEqual(camp.changedPicks(saved, { position_code: "cf", attr: "power" }), {
    attr: "power",
  });
  assert.deepEqual(camp.changedPicks(saved, { position_code: null }), {
    position_code: null,
  });
  assert.deepEqual(camp.changedPicks(saved, {}), {});
});

test("practice weeks bank a share of a grade step", () => {
  assert.equal(camp.practiceStepShare(14, 20, 1), 0.7);
  assert.equal(camp.practiceStepShare(30, 20, 1), 1);
  assert.equal(camp.practiceStepShare(5, 0, 1), 0);
});

test("an injury lists the ratings it lowers, worst first", () => {
  assert.deepEqual(injuries.injuryEffects({ contact: 0.9, speed: 0.5, power: 1 }), [
    { label: "Speed", percent: 50 },
    { label: "Contact", percent: 10 },
  ]);
  assert.equal(
    injuries.injuryEffectsText({ contact: 0.7, mystery: 0.8 }),
    "Contact −30%, mystery −20%",
  );
  assert.equal(injuries.injuryEffectsText(undefined), "");
});

test("recovery runs from none to all of the weeks assigned", () => {
  assert.equal(injuries.recoveryShare(8, 8), 0);
  assert.equal(injuries.recoveryShare(8, 2), 0.75);
  assert.equal(injuries.recoveryShare(8, 0), 1);
  assert.equal(injuries.recoveryShare(0, 3), 0);
  assert.equal(injuries.weeksText(1), "1 week");
  assert.equal(injuries.weeksText(5), "5 weeks");
});

const event = (team_abbrev, current_level, weeks_remaining) => ({
  team_abbrev,
  current_level,
  weeks_remaining,
});

test("a paged answer from the API is shown as it came", () => {
  const response = { events: [event("NYM", 9, 0)], total: 240, page_size: 50 };
  const page = injuries.injuryHistoryPage(response, { teamAbbrev: "BOS" }, 50, 50);
  assert.equal(page.total, 240);
  assert.equal(page.rows.length, 1);
});

test("an unpaged answer is filtered and paged here", () => {
  const events = [
    event("NYM", 9, 0),
    event("NYM", 9, 3),
    event("BOS", 9, 0),
    event("ALA", 3, 0),
    event(null, null, 0),
  ];
  const response = { events, total: events.length };
  const pros = injuries.injuryHistoryPage(response, { levelMin: 4, levelMax: 9 }, 0, 2);
  assert.equal(pros.total, 3);
  assert.equal(pros.rows.length, 2);
  const healedMets = injuries.injuryHistoryPage(
    response,
    { teamAbbrev: "NYM", status: "healed" },
    0,
    50,
  );
  assert.deepEqual(healedMets.rows, [events[0]]);
  assert.equal(injuries.injuryHistoryPage(response, { status: "active" }, 0, 50).total, 1);
});

test("an intensity's colour and odds come from its real backfire chance", () => {
  assert.equal(camp.campRisk(REGULAR), "none");
  assert.equal(camp.campRisk(INTENSE), "some");
  assert.equal(camp.campRisk(MAX), "high");
  // A league that makes max camp safer moves it out of the red.
  assert.equal(camp.campRisk({ ...MAX, backfire_pct: 30 }), "some");
  assert.equal(camp.campOddsText(REGULAR), "Always 1 grade better");
  assert.equal(camp.campOddsText(INTENSE), "75%: 2 grades better · 25%: 2 grades worse");
  assert.equal(camp.campAverageSteps(REGULAR), 1);
  assert.equal(camp.campAverageSteps(INTENSE), 1);
  assert.equal(camp.campAverageSteps(MAX), 0);
});

const SKILLS = [
  { attr: "contact", label: "Contact", kind: "ability" },
  { attr: "pitch2", label: "Pitch 2", kind: "pitch" },
];
const player = (id, extra = {}) => ({
  player_id: id, focus_attr: null, intensity: null, locked: false, pitches: [null, null], ...extra,
});

test("a bulk focus drafts every player it can and counts the rest", () => {
  const players = [
    player(1),
    player(2, { focus_attr: "contact", intensity: "max" }),
    player(3, { locked: true }),
    player(4, { focus_attr: "contact", intensity: "regular" }),
  ];
  const result = camp.bulkFocusDrafts(players, {}, { attr: "contact", intensity: "regular", onlyWithout: false }, SKILLS);
  // 4 already has exactly this; 3 is locked.
  assert.deepEqual(result.drafts, {
    1: { attr: "contact", intensity: "regular" },
    2: { attr: "contact", intensity: "regular" },
  });
  assert.equal(result.changed, 2);
  assert.equal(result.skipped, 1);
});

test("a bulk change can leave players who already have a focus, and keep their own choices", () => {
  const players = [player(1), player(2, { focus_attr: "contact", intensity: "intense" })];
  const onlyNew = camp.bulkFocusDrafts(players, {}, { attr: "contact", intensity: "max", onlyWithout: true }, SKILLS);
  assert.deepEqual(Object.keys(onlyNew.drafts), ["1"]);
  // Intensity only: a player with no focus has nothing to make intense.
  const harder = camp.bulkFocusDrafts(players, {}, { attr: "keep", intensity: "max", onlyWithout: false }, SKILLS);
  assert.deepEqual(harder.drafts, { 2: { attr: "contact", intensity: "max" } });
  // Setting a player back to what is saved drops his draft.
  const back = camp.bulkFocusDrafts(players, harder.drafts, { attr: "keep", intensity: "intense", onlyWithout: false }, SKILLS);
  assert.deepEqual(back.drafts, {});
});

test("a pitch goes only to players who throw one in that slot", () => {
  const players = [player(1, { pitches: [null, "Slider"] }), player(2)];
  const result = camp.bulkFocusDrafts(players, {}, { attr: "pitch2", intensity: "regular", onlyWithout: false }, SKILLS);
  assert.deepEqual(Object.keys(result.drafts), ["1"]);
  assert.equal(result.skipped, 1);
});

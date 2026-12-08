/* eslint-env node */
// Checks the gameplan's pitching staff edits and its per-player tactics
// rules: one job per pitcher, what each save sends, and who a change to
// several players applies to.
// Run with: node --test scripts/testBaseballGameplanStaff.cjs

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

const staff = loadTypeScript("src/_utility/baseballPitchingStaff.ts");
const tactics = loadTypeScript("src/_utility/baseballPlayerTactics.ts");

const noRotation = { rotation_size: null, current_slot: 0, next_slot: null, last_game_id: null, slots: [] };

test("a team with no rotation shows five empty slots", () => {
  const plan = staff.staffFromApi(noRotation, { pitchers: [] }, undefined);
  assert.deepEqual(plan, { rotation: [0, 0, 0, 0, 0], bullpen: [], emergencyId: null });
});

test("the staff is read in slot order, and unfilled bullpen rows are dropped", () => {
  const plan = staff.staffFromApi(
    { ...noRotation, rotation_size: 3, slots: [{ slot: 2, player_id: 12 }, { slot: 1, player_id: 11 }] },
    { pitchers: [{ slot: 2, player_id: 0, role: "middle" }, { slot: 3, player_id: 22, role: "closer" }, { slot: 1, player_id: 21, role: "long" }] },
    30,
  );
  assert.deepEqual(plan.rotation, [11, 12, 0]);
  assert.deepEqual(plan.bullpen, [{ player_id: 21, role: "long" }, { player_id: 22, role: "closer" }]);
  assert.equal(plan.emergencyId, 30);
});

test("a pitcher holds one job: starting moves him out of the bullpen and any other slot", () => {
  let plan = { rotation: [11, 12, 0], bullpen: [{ player_id: 21, role: "closer" }], emergencyId: null };
  plan = staff.assignStarter(plan, 2, 21);
  assert.deepEqual(plan.rotation, [11, 12, 21]);
  assert.deepEqual(plan.bullpen, []);
  plan = staff.assignStarter(plan, 0, 12);
  assert.deepEqual(plan.rotation, [12, 0, 21]);
  plan = staff.addReliever(plan, 21, "setup");
  assert.deepEqual(plan.rotation, [12, 0, 0]);
  assert.deepEqual(plan.bullpen, [{ player_id: 21, role: "setup" }]);
  // Adding a reliever twice does nothing.
  assert.equal(staff.addReliever(plan, 21), plan);
});

test("resizing keeps the front of the rotation and stays within 1 to 7", () => {
  const plan = { rotation: [1, 2, 3, 4, 5], bullpen: [], emergencyId: null };
  assert.deepEqual(staff.resizeRotation(plan, 3).rotation, [1, 2, 3]);
  assert.deepEqual(staff.resizeRotation(plan, 7).rotation, [1, 2, 3, 4, 5, 0, 0]);
  assert.equal(staff.resizeRotation(plan, 12).rotation.length, 7);
  assert.equal(staff.resizeRotation(plan, 0).rotation.length, 1);
});

test("moving swaps neighbours and stops at the ends", () => {
  const plan = { rotation: [1, 2, 3], bullpen: [{ player_id: 8, role: "long" }, { player_id: 9, role: "closer" }], emergencyId: null };
  assert.deepEqual(staff.moveStarter(plan, 0, 1).rotation, [2, 1, 3]);
  assert.equal(staff.moveStarter(plan, 0, -1), plan);
  assert.deepEqual(staff.moveReliever(plan, 1, -1).bullpen.map((r) => r.player_id), [9, 8]);
  assert.equal(staff.moveReliever(plan, 1, 1), plan);
});

test("each part saves in the shape the API takes", () => {
  const plan = { rotation: [11, 0, 13], bullpen: [{ player_id: 21, role: "closer" }, { player_id: 22, role: "middle" }], emergencyId: 5 };
  const request = staff.rotationRequest(plan, { ...noRotation, next_slot: 2 });
  assert.equal(request.rotation_size, 3);
  assert.deepEqual(request.slots, [{ slot: 1, player_id: 11 }, { slot: 2, player_id: 0 }, { slot: 3, player_id: 13 }]);
  assert.deepEqual(staff.bullpenRequest(plan), [
    { slot: 1, player_id: 21, role: "closer" },
    { slot: 2, player_id: 22, role: "middle" },
  ]);
  // No two bullpen rows can share a player, which the API rejects.
  assert.equal(new Set(staff.bullpenRequest(plan).map((row) => row.player_id)).size, 2);
});

test("jobs name what each pitcher does, including a second job as emergency pitcher", () => {
  const plan = { rotation: [11, 0], bullpen: [{ player_id: 21, role: "closer" }], emergencyId: 21 };
  const jobs = staff.staffJobs(plan, { closer: "Closer" });
  assert.deepEqual(jobs.get(11), ["SP1"]);
  assert.deepEqual(jobs.get(21), ["Closer", "Emergency"]);
  assert.equal(jobs.has(0), false);
});

test("a change in order or role marks only that part as changed", () => {
  const plan = { rotation: [1, 2], bullpen: [{ player_id: 8, role: "long" }], emergencyId: null };
  assert.notEqual(staff.rotationSignature(plan), staff.rotationSignature(staff.moveStarter(plan, 0, 1)));
  assert.equal(staff.bullpenSignature(plan), staff.bullpenSignature(staff.moveStarter(plan, 0, 1)));
  assert.notEqual(staff.bullpenSignature(plan), staff.bullpenSignature(staff.setRelieverRole(plan, 0, "closer")));
});

// ── player tactics ────────────────────────────────────────────────

const row = (playerId, patch = {}) => ({ ...tactics.DEFAULT_TACTICS, org_id: 1, player_id: playerId, ...patch });

test("a player shows his unsaved edit, else what is saved, else the defaults", () => {
  const saved = new Map([[2, row(2, { plate_approach: "power" })]]);
  const pending = new Map([[2, row(2, { plate_approach: "contact" })]]);
  assert.equal(tactics.shownTactics(2, 1, pending, saved).plate_approach, "contact");
  assert.equal(tactics.shownTactics(2, 1, new Map(), saved).plate_approach, "power");
  const fresh = tactics.shownTactics(3, 1, new Map(), saved);
  assert.deepEqual([fresh.player_id, fresh.org_id, fresh.usage_preference, fresh.stealfreq], [3, 1, "normal", 1.87]);
  // A fresh row's pitch weights are its own, not the shared defaults.
  fresh.pitchchoices[0] = 9;
  assert.equal(tactics.DEFAULT_TACTICS.pitchchoices[0], 3);
});

test("a change to several players can leave the ones already tuned", () => {
  const rows = new Map([[1, row(1)], [2, row(2, { usage_preference: "play_tired" })], [3, row(3, { pitchpull: 80 })]]);
  const get = (id) => rows.get(id);
  assert.deepEqual(tactics.bulkTargets([1, 2, 3], "usage_preference", false, get), [1, 2, 3]);
  assert.deepEqual(tactics.bulkTargets([1, 2, 3], "usage_preference", true, get), [1, 3]);
  // null is the default for the pitch count, so only an explicit one is "tuned".
  assert.deepEqual(tactics.bulkTargets([1, 2, 3], "pitchpull", true, get), [1, 2]);
});

test("a row is sent without the fields the server owns", () => {
  const payload = tactics.tacticsPayload({ ...row(7), id: 55, user_id: 3 });
  assert.equal("id" in payload || "org_id" in payload || "user_id" in payload, false);
  assert.equal(payload.player_id, 7);
  assert.equal(payload.pitchchoices.length, 5);
});

test("an edit back to the saved values is not a change", () => {
  assert.equal(tactics.sameTactics(row(1), { ...row(1), id: 9 }), true);
  assert.equal(tactics.sameTactics(row(1), row(1, { stealfreq: 6 })), false);
});

test("the API's errors are grouped by player", () => {
  const grouped = tactics.errorsByPlayer([
    { player_id: 4, field: "stealfreq", message: "0-100" },
    { player_id: 4, field: "pitchpull", message: "positive" },
    { player_id: 9, field: "player_id", message: "player is not owned by this org" },
  ]);
  assert.equal(grouped.get(4).length, 2);
  assert.equal(grouped.get(9)[0].field, "player_id");
});

test("a player's row calls out a non-default usage and his own pitch count", () => {
  assert.deepEqual(tactics.tacticsHighlights(row(1), {}), []);
  assert.deepEqual(
    tactics.tacticsHighlights(row(1, { usage_preference: "play_tired", pitchpull: 85 }), { play_tired: "Play Tired" }),
    ["Play Tired", "Pull at 85"],
  );
});

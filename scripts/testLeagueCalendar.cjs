/* eslint-env node */
// Checks the league calendar's adapters and its time formatting, above all
// that recruiting, game and free agency times never show their exact minute.
// Run with: node --test scripts/testLeagueCalendar.cjs

// Every expectation below is in New York time, across a DST change.
process.env.TZ = "America/New_York";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

function loadTypeScript(path, modules = {}) {
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const exports = {};
  new Function("require", "exports", compiled)((name) =>
    name in modules ? modules[name] : require(name), exports);
  return exports;
}

const calendar = loadTypeScript("src/_utility/leagueCalendar.ts");
const service = loadTypeScript("src/_services/leagueCalendarService.ts", {
  "./baseballService": { BaseballService: {} },
  "./volleyballService": { VolleyballService: {} },
});

// Shapes as the two APIs sent them on 2026-12-06.
const baseballResponse = {
  categories: {
    draft: { label: "Draft", public: true },
    free_agency: { label: "Free agency", public: true },
    games: { label: "Games", public: true },
    recruiting: { label: "Recruiting", public: true },
    season: { label: "Season milestones", public: true },
    finance: { label: "Finance", public: false },
  },
  events: [
    {
      category: "free_agency",
      detail: { action: "start_free_agency" },
      end: "2026-12-09T06:30:00Z",
      id: "j4-1796796000-0",
      job_id: 4,
      job_type: "phase_action",
      note: null,
      public: true,
      start: "2026-12-09T06:00:00Z",
      status: "planned",
      tentative: false,
      title: "Free agency opens",
    },
    {
      category: "draft",
      detail: {},
      end: "2026-12-19T01:00:00Z",
      id: "j3-1797638400-0",
      job_id: 3,
      job_type: "draft_start",
      note: "Be there!",
      public: true,
      start: "2026-12-19T00:00:00Z",
      status: "planned",
      tentative: false,
      title: "Draft begins",
    },
    {
      category: "games",
      detail: { week: 14 },
      end: null,
      id: "j9-1",
      job_id: 9,
      job_type: "run_subweek",
      note: null,
      public: true,
      start: "2026-12-10T16:00:00Z",
      status: "scheduled",
      tentative: true,
      title: "Week 14 games (subweek c)",
    },
  ],
  generated_at: "2026-12-07T00:11:49Z",
  league_timezone: "America/New_York",
  window: { start: "2026-11-30T00:11:49Z", end: "2027-02-05T00:11:49Z" },
};

const volleyballEvent = (overrides) => ({
  EventID: "college:2026:regular_season:14:2:college",
  LeagueID: 1,
  Title: "Week 14 · College match day 2",
  Category: "college_matches",
  StartsAt: "2026-12-06T21:00:00.000Z",
  EndsAt: "2026-12-07T02:45:00.000Z",
  Status: "next",
  Projected: false,
  Season: 2026,
  Phase: "regular_season",
  Week: 14,
  Day: 2,
  Windows: ["2026-12-06T21:00:00.000Z", "2026-12-07T02:00:00.000Z"],
  Round: null,
  ...overrides,
});

const volleyballResponse = {
  LeagueID: 1,
  CollegeLeagueID: 1,
  ProLeagueID: 8,
  GeneratedAt: "2026-12-07T00:11:54.872Z",
  TimeZone: "America/New_York",
  Categories: [
    { Key: "college_matches", Label: "College match days" },
    { Key: "pro_offseason", Label: "Pro offseason" },
    { Key: "season", Label: "Season milestones" },
  ],
  Events: [
    volleyballEvent({}),
    volleyballEvent({
      EventID: "pro:2026:offseason:0:1:draft",
      LeagueID: 8,
      Title: "Pro draft",
      Category: "pro_offseason",
      StartsAt: "2027-01-13T00:00:00.000Z",
      EndsAt: null,
      Status: "scheduled",
      Week: 0,
      Windows: [],
    }),
    volleyballEvent({
      EventID: "pro:2026:offseason:0:1:free_agency",
      LeagueID: 8,
      Title: "Pro free agency",
      Category: "pro_offseason",
      StartsAt: "2027-01-13T00:00:00.000Z",
      EndsAt: null,
      Status: "scheduled",
      Week: 0,
      Windows: [],
    }),
    volleyballEvent({
      EventID: "college:2026:regular_season:15:1:college",
      StartsAt: null,
      EndsAt: null,
      Status: "on_hold",
      Windows: [],
    }),
  ],
};

const event = (overrides) => ({
  id: "e",
  title: "Event",
  category: "games",
  categoryLabel: "Games",
  kind: null,
  start: new Date("2026-12-08T00:30:00Z"), // Mon Dec 7, 7:30 PM in New York
  end: null,
  status: "scheduled",
  projected: false,
  timePrecision: "dayPart",
  note: null,
  windows: [],
  leagueId: null,
  week: null,
  ...overrides,
});

// "7:00 PM" or "7:00 PM" with a narrow no-break space, depending on ICU.
const clockTime = /\d{1,2}:\d{2}/;

test("baseball adapter: categories, precision and filters", () => {
  const mapped = service.mapBaseballCalendar(baseballResponse);
  assert.deepEqual(
    mapped.categories.map((category) => category.key),
    ["draft", "free_agency", "games", "recruiting", "season"],
    "non-public categories are left out",
  );
  const [freeAgency, draft, games] = mapped.events;
  assert.equal(freeAgency.timePrecision, "dayPart");
  assert.equal(freeAgency.status, "planned");
  assert.equal(freeAgency.kind, "phase_action");
  assert.equal(draft.timePrecision, "exact");
  assert.equal(draft.note, "Be there!");
  assert.equal(games.projected, true);
  assert.equal(games.week, 14);
  assert.equal(games.start.toISOString(), "2026-12-10T16:00:00.000Z");

  const college = service.mapBaseballCalendar(
    baseballResponse,
    service.BASEBALL_COLLEGE_CATEGORIES,
  );
  assert.deepEqual(
    college.events.map((item) => item.category),
    ["games"],
    "a college page sees only college categories",
  );
  assert.ok(!college.categories.some((item) => item.key === "draft"));
});

test("volleyball adapter: ids, kinds, windows and precision", () => {
  const mapped = service.mapVolleyballCalendar(volleyballResponse);
  const [matchDay, draft, freeAgency, onHold] = mapped.events;
  assert.equal(mapped.leagueTimeZone, "America/New_York");
  assert.equal(matchDay.id, "1:college:2026:regular_season:14:2:college");
  assert.equal(matchDay.status, "next");
  assert.equal(matchDay.windows.length, 2);
  assert.ok(matchDay.windows[0] instanceof Date);
  assert.equal(matchDay.timePrecision, "dayPart");
  assert.equal(draft.kind, "draft");
  assert.equal(draft.timePrecision, "exact", "the draft is shown to the minute");
  assert.equal(freeAgency.kind, "free_agency");
  assert.equal(freeAgency.timePrecision, "dayPart");
  assert.equal(onHold.start, null);
  assert.equal(onHold.status, "on_hold");

  const pro = service.mapVolleyballCalendar(
    volleyballResponse,
    service.VOLLEYBALL_PRO_CATEGORIES,
  );
  assert.ok(pro.events.every((item) => item.category !== "college_matches"));
});

test("an unknown status is shown as scheduled, with a warning", () => {
  const warn = console.warn;
  const warnings = [];
  console.warn = (message) => warnings.push(message);
  try {
    const mapped = service.mapVolleyballCalendar({
      ...volleyballResponse,
      Events: [volleyballEvent({ Status: "rescheduled" })],
    });
    assert.equal(mapped.events[0].status, "scheduled");
    assert.equal(warnings.length, 1);
  } finally {
    console.warn = warn;
  }
});

test("parts of the day", () => {
  const at = (hour) => new Date(2026, 11, 7, hour, 30);
  assert.equal(calendar.dayPartOf(at(4)).key, "earlyMorning");
  assert.equal(calendar.dayPartOf(at(5)).key, "morning");
  assert.equal(calendar.dayPartOf(at(11)).key, "morning");
  assert.equal(calendar.dayPartOf(at(12)).key, "afternoon");
  assert.equal(calendar.dayPartOf(at(17)).key, "evening");
  assert.equal(calendar.dayPartOf(at(20)).key, "evening");
  assert.equal(calendar.dayPartOf(at(21)).key, "night");
  assert.equal(calendar.dayPartOf(at(23)).key, "night");
});

test("fuzzed times never show a clock time or a countdown", () => {
  const start = new Date(2026, 11, 7, 19, 30); // Mon 7:30 PM
  const fuzzed = event({ start });
  const cases = [
    [new Date(2026, 11, 7, 19, 29), "This evening"],
    [new Date(2026, 11, 7, 9, 0), "This evening"],
    [new Date(2026, 11, 6, 9, 0), "Tomorrow evening"],
    [new Date(2026, 11, 3, 9, 0), "Mon evening"],
    // Past its time but still in its part of the day: nothing changes.
    [new Date(2026, 11, 7, 20, 59), "This evening"],
    // Its part of the day is over: no time is given away.
    [new Date(2026, 11, 7, 21, 0), "Due soon"],
  ];
  cases.forEach(([now, expected]) => {
    assert.equal(calendar.formatEventWhen(fuzzed, now), expected);
  });
  const farAway = calendar.formatEventWhen(fuzzed, new Date(2026, 10, 20, 9, 0));
  assert.match(farAway, /^Mon, Dec 7, evening$/);
  assert.equal(calendar.formatEventTime(fuzzed), "Evening");
  assert.equal(calendar.eventDateTimeAttr(fuzzed), "2026-12-07");
  assert.doesNotMatch(calendar.formatEventFullDate(fuzzed), clockTime);
  assert.doesNotMatch(calendar.formatEventFullDate(fuzzed), /30/);
  assert.equal(
    calendar.formatEventWhen(
      event({ start, status: "planned" }),
      new Date(2026, 11, 7, 9),
    ),
    "Announced: This evening",
  );
  assert.equal(
    calendar.formatEventWhen(
      event({ start: new Date(2026, 11, 8, 2, 0) }),
      new Date(2026, 11, 7, 9),
    ),
    "Tomorrow early morning",
  );
  assert.equal(
    calendar.formatEventWhen(
      event({ start: new Date(2026, 11, 7, 22, 0) }),
      new Date(2026, 11, 7, 9),
    ),
    "Tonight",
  );
});

test("exact times count down, and never go negative", () => {
  const start = new Date(2026, 11, 7, 19, 30);
  const exact = event({ start, timePrecision: "exact" });
  assert.equal(
    calendar.formatEventWhen(exact, new Date(2026, 11, 7, 18, 48)),
    "in 42 min",
  );
  assert.equal(
    calendar.formatEventWhen(exact, new Date(2026, 11, 7, 14, 20)),
    "in 5 h 10 min",
  );
  assert.equal(
    calendar.formatEventWhen(exact, new Date(2026, 11, 7, 16, 30)),
    "in 3 h",
  );
  assert.match(
    calendar.formatEventWhen(exact, new Date(2026, 11, 4, 9)),
    /^Mon 7:30\s?PM$/u,
  );
  assert.equal(
    calendar.formatEventWhen(exact, new Date(2026, 11, 7, 19, 31)),
    "Any minute now",
  );
  assert.equal(
    calendar.formatEventWhen(event({ ...exact, status: "delayed" }), new Date()),
    "Running late",
  );
  assert.equal(
    calendar.formatEventWhen(event({ ...exact, status: "running" }), new Date()),
    "In progress",
  );
  assert.equal(
    calendar.formatEventWhen(event({ start: null, status: "on_hold" }), new Date()),
    "Date to be announced",
  );
  assert.equal(calendar.eventDateTimeAttr(exact), start.toISOString());
  assert.match(calendar.formatEventTime(exact), clockTime);
});

test("volleyball match windows follow the event's precision", () => {
  const windows = [new Date(2026, 11, 7, 16, 0), new Date(2026, 11, 7, 21, 0)];
  assert.equal(
    calendar.formatMatchWindows(event({ windows })),
    "Matches from the afternoon into the night",
  );
  assert.deepEqual(calendar.formatWindowList(event({ windows })), []);
  assert.equal(
    calendar.formatMatchWindows(
      event({ windows: [new Date(2026, 11, 7, 17), new Date(2026, 11, 7, 20)] }),
    ),
    "Matches in the evening",
  );
  assert.match(
    calendar.formatMatchWindows(event({ windows, timePrecision: "exact" })),
    /^Matches from 4:00\s?PM$/u,
  );
  assert.equal(calendar.formatMatchWindows(event({})), null);
});

test("grouping by local day keeps fuzzed events from narrowing their time", () => {
  const fuzzedEarlier = event({
    id: "recruiting",
    start: new Date(2026, 11, 7, 19, 0),
  });
  const exactLater = event({
    id: "draft",
    start: new Date(2026, 11, 7, 20, 0),
    timePrecision: "exact",
  });
  const nextDay = event({ id: "next-day", start: new Date(2026, 11, 8, 0, 30) });
  const onHold = event({ id: "held", start: null, status: "on_hold" });
  const { days, onHold: held } = calendar.groupEventsByDay([
    nextDay,
    fuzzedEarlier,
    onHold,
    exactLater,
  ]);
  assert.deepEqual(
    days.map((group) => group.key),
    ["2026-12-07", "2026-12-08"],
  );
  // Same part of the day: the exact event first, whatever the real order.
  assert.deepEqual(
    days[0].events.map((item) => item.id),
    ["draft", "recruiting"],
  );
  assert.deepEqual(held.map((item) => item.id), ["held"]);
});

test("local days are right across the end of daylight saving time", () => {
  // DST ended on Sun Nov 1, 2026 in New York.
  const saturday = new Date(2026, 9, 31, 22, 0);
  const sunday = new Date(2026, 10, 1, 23, 0);
  assert.equal(calendar.formatDayHeading(sunday, saturday), "Tomorrow");
  assert.equal(
    calendar.formatEventWhen(event({ start: sunday }), saturday),
    "Tomorrow night",
  );
  assert.equal(calendar.localDayKey(sunday), "2026-11-01");
});

test("next events skip finished ones and keep one per category", () => {
  const events = [
    event({ id: "done", category: "games", status: "done", start: new Date(2026, 11, 5) }),
    event({ id: "games", category: "games", start: new Date(2026, 11, 8) }),
    event({ id: "games-later", category: "games", start: new Date(2026, 11, 9) }),
    event({ id: "draft", category: "draft", start: new Date(2026, 11, 7), timePrecision: "exact" }),
  ];
  assert.deepEqual(
    calendar.nextEventPerCategory(events).map((item) => item.id),
    ["draft", "games"],
  );
  assert.equal(
    calendar.firstUpcomingEvent(events, (item) => item.category === "games").id,
    "games",
  );
});

test("a league zone has a short name", () => {
  assert.equal(
    calendar.timeZoneShortName("America/New_York", new Date(2026, 11, 7)),
    "EST",
  );
  assert.equal(calendar.timeZoneShortName("Not/AZone"), "Not/AZone");
});

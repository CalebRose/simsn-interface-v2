import { BaseballService } from "./baseballService";
import {
  VbCalendarEvent,
  VbCalendarResponse,
  VbLeagueKind,
  VolleyballService,
} from "./volleyballService";
import {
  BaseballCalendarEvent,
  BaseballCalendarResponse,
} from "../models/baseball/baseballModels";
import {
  CalendarStatus,
  CalendarTimePrecision,
  LeagueCalendar,
  LeagueCalendarEvent,
  LeagueCalendarSource,
} from "../models/leagueCalendar";

// The adapters from each sport's calendar route to the site's one shape, and
// each league's calendar as a source the calendar components can load. These
// are the only place that knows the APIs' field names.

/**
 * Which events show their exact time. Everything else (games, recruiting,
 * free agency, the portal, the coaching market) shows only a part of the day,
 * so nobody times a change to the last minute before the step runs. The
 * draft is exact so everyone can be there when it starts.
 */
const BASEBALL_EXACT_CATEGORIES: ReadonlySet<string> = new Set([
  "draft",
  "season",
]);
const VOLLEYBALL_EXACT_CATEGORIES: ReadonlySet<string> = new Set(["season"]);
/** Volleyball's pro offseason holds the draft and free agency: told apart by kind. */
const VOLLEYBALL_EXACT_KINDS: ReadonlySet<string> = new Set(["draft"]);

/** The categories a college baseball page shows. */
export const BASEBALL_COLLEGE_CATEGORIES = [
  "games",
  "postseason",
  "recruiting",
  "season",
] as const;
export const VOLLEYBALL_COLLEGE_CATEGORIES = [
  "college_matches",
  "college_postseason",
  "recruiting",
  "offseason",
  "season",
] as const;
export const VOLLEYBALL_PRO_CATEGORIES = [
  "pro_matches",
  "pro_postseason",
  "pro_offseason",
  "season",
] as const;

const KNOWN_STATUSES: ReadonlySet<string> = new Set<CalendarStatus>([
  "done",
  "running",
  "next",
  "scheduled",
  "planned",
  "delayed",
  "on_hold",
]);

/** A status this site does not know yet is shown as an ordinary scheduled step. */
const toStatus = (value: string, eventId: string): CalendarStatus => {
  if (KNOWN_STATUSES.has(value)) return value as CalendarStatus;
  console.warn(
    `League calendar: unknown status "${value}" on event ${eventId}; shown as scheduled.`,
  );
  return "scheduled";
};

const toDate = (value: string | null | undefined) =>
  value ? new Date(value) : null;

const keepCategory = (
  category: string,
  allowed: readonly string[] | undefined,
) => !allowed || allowed.includes(category);

export const mapBaseballCalendar = (
  raw: BaseballCalendarResponse,
  allowedCategories?: readonly string[],
): LeagueCalendar => {
  const categories = Object.entries(raw.categories)
    .filter(([key, value]) => value.public && keepCategory(key, allowedCategories))
    .map(([key, value]) => ({ key, label: value.label }));
  const labels = new Map(categories.map((category) => [category.key, category.label]));
  const toEvent = (event: BaseballCalendarEvent): LeagueCalendarEvent => {
    const timePrecision: CalendarTimePrecision = BASEBALL_EXACT_CATEGORIES.has(
      event.category,
    )
      ? "exact"
      : "dayPart";
    return {
      id: event.id,
      title: event.title,
      category: event.category,
      categoryLabel: labels.get(event.category) ?? event.category,
      kind: event.job_type || null,
      start: toDate(event.start),
      end: toDate(event.end),
      status: toStatus(event.status, event.id),
      projected: Boolean(event.tentative),
      timePrecision,
      note: event.note ?? null,
      windows: [],
      leagueId: null,
      week: typeof event.detail?.week === "number" ? event.detail.week : null,
    };
  };
  return {
    generatedAt: new Date(raw.generated_at),
    leagueTimeZone: raw.league_timezone,
    categories,
    events: raw.events
      .filter(
        (event) =>
          event.public !== false &&
          keepCategory(event.category, allowedCategories),
      )
      .map(toEvent),
  };
};

/** "college:2026:offseason:0:2:portal" → "portal". */
const volleyballKind = (eventId: string) => eventId.split(":").pop() || null;

export const mapVolleyballCalendar = (
  raw: VbCalendarResponse,
  allowedCategories?: readonly string[],
): LeagueCalendar => {
  const categories = raw.Categories.filter((category) =>
    keepCategory(category.Key, allowedCategories),
  ).map((category) => ({ key: category.Key, label: category.Label }));
  const labels = new Map(categories.map((category) => [category.key, category.label]));
  const toEvent = (event: VbCalendarEvent): LeagueCalendarEvent => {
    const kind = volleyballKind(event.EventID);
    const exact =
      VOLLEYBALL_EXACT_CATEGORIES.has(event.Category) ||
      (kind !== null && VOLLEYBALL_EXACT_KINDS.has(kind));
    return {
      // The same step id can appear for the college and the pro league.
      id: `${event.LeagueID}:${event.EventID}`,
      title: event.Title,
      category: event.Category,
      categoryLabel: labels.get(event.Category) ?? event.Category,
      kind,
      start: toDate(event.StartsAt),
      end: toDate(event.EndsAt),
      status: toStatus(event.Status, event.EventID),
      projected: Boolean(event.Projected),
      timePrecision: exact ? "exact" : "dayPart",
      note: null,
      windows: (event.Windows ?? []).map((window) => new Date(window)),
      leagueId: event.LeagueID,
      week: event.Week || null,
    };
  };
  return {
    generatedAt: new Date(raw.GeneratedAt),
    leagueTimeZone: raw.TimeZone,
    categories,
    events: raw.Events.filter((event) =>
      keepCategory(event.Category, allowedCategories),
    ).map(toEvent),
  };
};

/**
 * Baseball has one calendar for MLB and college. A college page asks only
 * for the college categories.
 */
export const baseballCalendarSource = (
  college: boolean,
): LeagueCalendarSource => {
  const categories = college ? BASEBALL_COLLEGE_CATEGORIES : undefined;
  return {
    key: college ? "baseball:college" : "baseball:mlb",
    supportsPast: true,
    load: async ({ from, to, includePast }) =>
      mapBaseballCalendar(
        await BaseballService.GetCalendar({ from, to, categories, includePast }),
        categories,
      ),
  };
};

/** A volleyball league's calendar, holding only that level's categories. */
export const volleyballCalendarSource = (
  kind: VbLeagueKind,
  leagueId: number,
): LeagueCalendarSource => {
  const categories =
    kind === "college"
      ? VOLLEYBALL_COLLEGE_CATEGORIES
      : VOLLEYBALL_PRO_CATEGORIES;
  return {
    key: `volleyball:${kind}:${leagueId}`,
    supportsPast: false,
    load: async ({ from, to }) =>
      mapVolleyballCalendar(
        await VolleyballService.getCalendar(leagueId, { from, to, categories }),
        categories,
      ),
  };
};

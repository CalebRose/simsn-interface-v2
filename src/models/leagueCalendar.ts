// The league calendar as the site uses it, the same for every sport. Each
// sport's API sends its own shape; the adapters in leagueCalendarService.ts
// are the only code that reads those shapes.

export type CalendarStatus =
  | "done"
  | "running"
  | "next"
  | "scheduled"
  | "planned"
  | "delayed"
  | "on_hold";

/**
 * How precisely an event's time is shown. Recruiting, game simulation and
 * free agency steps are shown as a part of the day ("Tue evening") so nobody
 * can wait for the last minute before the step runs. The draft and season
 * dates are shown to the minute, because everyone should be there at once.
 */
export type CalendarTimePrecision = "exact" | "dayPart";

export interface LeagueCalendarEvent {
  /** Stable for the same step across calls: use it as a key, never store it. */
  id: string;
  title: string;
  /** The sport's own category key. */
  category: string;
  categoryLabel: string;
  /** The sport's own name for what the step does (volleyball "portal", baseball "draft_start"). */
  kind: string | null;
  /** Null only for a volleyball step while the league is on hold. */
  start: Date | null;
  end: Date | null;
  status: CalendarStatus;
  /** The label or the date may still move (baseball `tentative`, volleyball `Projected`). */
  projected: boolean;
  timePrecision: CalendarTimePrecision;
  /** Commissioner text, as plain text. */
  note: string | null;
  /** A volleyball match day's start windows; empty otherwise. */
  windows: Date[];
  /** Volleyball only: the college or the pro league the event belongs to. */
  leagueId: number | null;
  week: number | null;
}

export interface LeagueCalendarCategory {
  key: string;
  label: string;
}

export interface LeagueCalendar {
  generatedAt: Date;
  /** The league's own zone, for reference only: times are shown in the viewer's zone. */
  leagueTimeZone: string;
  categories: LeagueCalendarCategory[];
  events: LeagueCalendarEvent[];
}

/** The window asked of a sport's calendar route. */
export interface LeagueCalendarQuery {
  from: Date;
  to: Date;
  includePast: boolean;
}

/** One sport's calendar, as the shared calendar components read it. */
export interface LeagueCalendarSource {
  /** Changes whenever the source would answer differently (sport, league, filter). */
  key: string;
  /** Whether the API can return steps that already ran. */
  supportsPast: boolean;
  load: (query: LeagueCalendarQuery) => Promise<LeagueCalendar>;
}

import { LeagueCalendarEvent } from "../models/leagueCalendar";

// Formatting for the league calendar. Every time is shown in the viewer's own
// zone. An event whose timePrecision is "dayPart" never shows its hour or
// minute: only its day and a part of that day. Nothing here may print a
// dayPart event's exact time, or order it in a way that gives the time away.

export interface DayPart {
  key: "earlyMorning" | "morning" | "afternoon" | "evening" | "night";
  label: string;
  /** The words for today: "This evening". */
  today: string;
  /** Local hours [from, to). */
  from: number;
  to: number;
}

export const DAY_PARTS: readonly DayPart[] = [
  { key: "earlyMorning", label: "Early morning", today: "Early this morning", from: 0, to: 5 },
  { key: "morning", label: "Morning", today: "This morning", from: 5, to: 12 },
  { key: "afternoon", label: "Afternoon", today: "This afternoon", from: 12, to: 17 },
  { key: "evening", label: "Evening", today: "This evening", from: 17, to: 21 },
  { key: "night", label: "Night", today: "Tonight", from: 21, to: 24 },
];

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "2-digit",
});
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const shortDayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric",
});
const longDayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});
const longDateTimeFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

export const dayPartOf = (date: Date): DayPart => {
  const hour = date.getHours();
  return (
    DAY_PARTS.find((part) => hour >= part.from && hour < part.to) ??
    DAY_PARTS[DAY_PARTS.length - 1]
  );
};

const startOfLocalDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** The end of the part of the day a time falls in, in local time. */
const dayPartEnd = (date: Date) => {
  const end = startOfLocalDay(date);
  // setHours(24) rolls over to the next midnight.
  end.setHours(dayPartOf(date).to);
  return end;
};

/** Whole local days from one date to another; a DST change does not shift it. */
const localDaysBetween = (from: Date, to: Date) =>
  Math.round(
    (startOfLocalDay(to).getTime() - startOfLocalDay(from).getTime()) /
      (24 * HOUR),
  );

const pad = (value: number) => String(value).padStart(2, "0");

/** "2026-12-15" in local time: the key of the viewer's day. */
export const localDayKey = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "Today", "Tomorrow" or "Tue, Dec 15". */
export const formatDayHeading = (day: Date, now: Date) => {
  const days = localDaysBetween(now, day);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return shortDayFormat.format(day);
};

/** The time column of an agenda row: "7:00 PM", or "Evening" for a fuzzed event. */
export const formatEventTime = (event: LeagueCalendarEvent) => {
  if (!event.start) return "";
  return event.timePrecision === "exact"
    ? timeFormat.format(event.start)
    : dayPartOf(event.start).label;
};

/** A <time dateTime>: the instant when it is public, otherwise the day only. */
export const eventDateTimeAttr = (event: LeagueCalendarEvent) => {
  if (!event.start) return undefined;
  return event.timePrecision === "exact"
    ? event.start.toISOString()
    : localDayKey(event.start);
};

/** The full date in words, for a title or a screen reader. */
export const formatEventFullDate = (event: LeagueCalendarEvent) => {
  if (!event.start) return "Date to be announced";
  if (event.timePrecision === "exact") {
    return longDateTimeFormat.format(event.start);
  }
  return `${longDayFormat.format(event.start)}, ${dayPartOf(event.start).label.toLowerCase()}`;
};

const exactWhen = (start: Date, now: Date) => {
  const remaining = start.getTime() - now.getTime();
  if (remaining <= 0) return "Any minute now";
  if (remaining < HOUR) {
    return `in ${Math.max(1, Math.ceil(remaining / MINUTE))} min`;
  }
  if (remaining < 24 * HOUR) {
    const hours = Math.floor(remaining / HOUR);
    const minutes = Math.floor((remaining % HOUR) / MINUTE);
    return minutes ? `in ${hours} h ${minutes} min` : `in ${hours} h`;
  }
  const time = timeFormat.format(start);
  return localDaysBetween(now, start) < 7
    ? `${weekdayFormat.format(start)} ${time}`
    : `${shortDayFormat.format(start)}, ${time}`;
};

/**
 * A fuzzed time in words: "This evening", "Tomorrow morning", "Tue night".
 * Use it for any time of a recruiting, game or free agency step.
 */
export const formatDayPartWhen = (start: Date, now: Date) => {
  // Once the part of the day is over, say so without saying when it was due.
  if (now.getTime() >= dayPartEnd(start).getTime()) return "Due soon";
  const part = dayPartOf(start);
  const days = localDaysBetween(now, start);
  if (days <= 0) return part.today;
  const name = part.label.toLowerCase();
  if (days === 1) return `Tomorrow ${name}`;
  if (days < 7) return `${weekdayFormat.format(start)} ${name}`;
  return `${shortDayFormat.format(start)}, ${name}`;
};

/**
 * When an event happens, for a countdown or a pinned event: "in 42 min",
 * "Tue 7:00 PM", or for a fuzzed event "Tue evening". Never negative.
 */
export const formatEventWhen = (event: LeagueCalendarEvent, now: Date) => {
  if (event.status === "running") return "In progress";
  if (event.status === "done") return "Done";
  if (event.status === "delayed") return "Running late";
  if (event.status === "on_hold" || !event.start) return "Date to be announced";
  const when =
    event.timePrecision === "exact"
      ? exactWhen(event.start, now)
      : formatDayPartWhen(event.start, now);
  return event.status === "planned" ? `Announced: ${when}` : when;
};

/** A volleyball match day's windows, in words that respect its precision. */
export const formatMatchWindows = (event: LeagueCalendarEvent) => {
  if (!event.windows.length) return null;
  const first = event.windows[0];
  const last = event.windows[event.windows.length - 1];
  if (event.timePrecision === "exact") {
    return `Matches from ${timeFormat.format(first)}`;
  }
  const firstPart = dayPartOf(first);
  const lastPart = dayPartOf(last);
  if (
    firstPart.key === lastPart.key &&
    localDayKey(first) === localDayKey(last)
  ) {
    return `Matches in the ${firstPart.label.toLowerCase()}`;
  }
  return `Matches from the ${firstPart.label.toLowerCase()} into the ${lastPart.label.toLowerCase()}`;
};

/** The exact start windows, only when the event's time is public. */
export const formatWindowList = (event: LeagueCalendarEvent) =>
  event.timePrecision === "exact"
    ? event.windows.map((window) => timeFormat.format(window))
    : [];

export interface CalendarDayGroup {
  key: string;
  day: Date;
  events: LeagueCalendarEvent[];
}

const dayPartIndex = (date: Date) => DAY_PARTS.indexOf(dayPartOf(date));

/**
 * The calendar's one order: by local day, then part of the day. Within a part
 * of the day, exact events come before fuzzed ones, so a fuzzed event's place
 * in a list never narrows its time down past its part of the day. Events with
 * no time go last.
 */
export const compareCalendarEvents = (
  a: LeagueCalendarEvent,
  b: LeagueCalendarEvent,
) => {
  if (!a.start || !b.start) return (a.start ? 0 : 1) - (b.start ? 0 : 1);
  const byDay =
    startOfLocalDay(a.start).getTime() - startOfLocalDay(b.start).getTime();
  if (byDay) return byDay;
  const byPart = dayPartIndex(a.start) - dayPartIndex(b.start);
  if (byPart) return byPart;
  const aExact = a.timePrecision === "exact";
  const bExact = b.timePrecision === "exact";
  if (aExact !== bExact) return aExact ? -1 : 1;
  return a.start.getTime() - b.start.getTime();
};

/**
 * Groups events by the viewer's local day. Events with no time (volleyball
 * on hold) are returned apart, in the API's order.
 */
export const groupEventsByDay = (events: LeagueCalendarEvent[]) => {
  const groups = new Map<string, CalendarDayGroup>();
  const onHold: LeagueCalendarEvent[] = [];
  events.forEach((event) => {
    if (!event.start || event.status === "on_hold") {
      onHold.push(event);
      return;
    }
    const key = localDayKey(event.start);
    const group = groups.get(key);
    if (group) group.events.push(event);
    else groups.set(key, { key, day: startOfLocalDay(event.start), events: [event] });
  });
  const days = [...groups.values()].sort(
    (a, b) => a.day.getTime() - b.day.getTime(),
  );
  days.forEach((group) => group.events.sort(compareCalendarEvents));
  return { days, onHold };
};

/** The first event still to come (or running) that matches. */
export const firstUpcomingEvent = (
  events: LeagueCalendarEvent[],
  matches: (event: LeagueCalendarEvent) => boolean = () => true,
) =>
  events
    .filter((event) => event.status !== "done" && matches(event))
    .sort(compareCalendarEvents)[0] ?? null;

/** The next event of each category, in calendar order. */
export const nextEventPerCategory = (events: LeagueCalendarEvent[]) => {
  const next = new Map<string, LeagueCalendarEvent>();
  events
    .filter((event) => event.status !== "done")
    .sort(compareCalendarEvents)
    .forEach((event) => {
      if (!next.has(event.category)) next.set(event.category, event);
    });
  return [...next.values()];
};

/** "EST" for "America/New_York", or the zone's name if it has no short one. */
export const timeZoneShortName = (timeZone: string, at: Date = new Date()) => {
  try {
    const part = new Intl.DateTimeFormat(undefined, {
      timeZone,
      timeZoneName: "short",
    })
      .formatToParts(at)
      .find((piece) => piece.type === "timeZoneName");
    return part?.value ?? timeZone;
  } catch {
    return timeZone;
  }
};

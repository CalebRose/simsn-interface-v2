import { FC, useState } from "react";
import { Link } from "react-router-dom";
import { MetaText } from "../../_design/MetaText";
import { SkeletonRows } from "../../_design/SkeletonRows";
import {
  CALENDAR_HORIZON_DAYS,
  useCalendarNow,
  useLeagueCalendar,
} from "../../_hooks/useLeagueCalendar";
import {
  LeagueCalendarEvent,
  LeagueCalendarSource,
} from "../../models/leagueCalendar";
import {
  eventDateTimeAttr,
  firstUpcomingEvent,
  formatDayHeading,
  formatEventFullDate,
  formatEventTime,
  formatEventWhen,
  formatMatchWindows,
  formatWindowList,
  groupEventsByDay,
  nextEventPerCategory,
  timeZoneShortName,
} from "../../_utility/leagueCalendar";
import { SportBannerAside, SportBannerChip } from "./SportBanner";
import { SportChip, SportPanel, SportSegmented, sportLabel } from "./SportKit";

// The league calendar for baseball and volleyball: the calendar page's
// agenda, the "Coming up" panel on a team's home and the countdown chip on
// the banner of a page whose work runs on a schedule. Each takes a source
// from useBaseballCalendarSource or useVolleyballCalendarSource.

const linkClass =
  "text-xs font-semibold text-(--accent-primary) hover:underline focus-visible:underline";

const RANGES = [
  [14, "2 weeks"],
  [30, "30 days"],
  [60, "60 days"],
] as const;
type RangeDays = (typeof RANGES)[number][0];

const DAY_MS = 24 * 60 * 60_000;

/** The words beside an event: where it stands, and whether it can move. */
const statusMarks = (event: LeagueCalendarEvent) => {
  const marks: Array<{ text: string; attention: boolean }> = [];
  if (event.status === "next") marks.push({ text: "Up next", attention: false });
  if (event.status === "running") marks.push({ text: "In progress", attention: true });
  if (event.status === "done") marks.push({ text: "Done", attention: false });
  if (event.status === "planned") marks.push({ text: "Announced date", attention: false });
  if (event.status === "delayed") marks.push({ text: "Running late", attention: true });
  if (event.projected) marks.push({ text: "Projected", attention: false });
  return marks;
};

const EventTime: FC<{ event: LeagueCalendarEvent; children: string }> = ({
  event,
  children,
}) => (
  <time dateTime={eventDateTimeAttr(event)} title={formatEventFullDate(event)}>
    {children}
  </time>
);

const AgendaRow: FC<{ event: LeagueCalendarEvent }> = ({ event }) => {
  const windows = formatMatchWindows(event);
  const windowList = formatWindowList(event);
  const marks = statusMarks(event);
  return (
    <li
      className={`grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 gap-y-1 px-3 py-2 text-left sm:grid-cols-[7rem_minmax(0,1fr)_auto] ${
        event.status === "done" ? "opacity-60" : ""
      } ${event.status === "next" ? "bg-(--accent-primary)/10" : ""}`}
    >
      <div className="text-sm tabular-nums text-(--text-muted)">
        {event.start ? (
          <EventTime event={event}>{formatEventTime(event)}</EventTime>
        ) : (
          <span className="sr-only">Date to be announced</span>
        )}
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium text-(--text-primary)">
          {event.title}
        </div>
        {windows && (
          <div className="text-xs text-(--text-muted)">
            {windows}
            {windowList.length > 1 && (
              <span title={windowList.join(", ")}>
                {` · starts at ${windowList.join(", ")}`}
              </span>
            )}
          </div>
        )}
        {event.note && (
          <div className="text-xs text-(--text-muted)">{event.note}</div>
        )}
      </div>
      <div className="col-start-2 flex flex-wrap items-start gap-1 sm:col-start-3 sm:justify-end">
        <SportChip>{event.categoryLabel}</SportChip>
        {marks.map((mark) => (
          <SportChip
            key={mark.text}
            tone={mark.attention ? "attention" : "neutral"}
          >
            {mark.text}
          </SportChip>
        ))}
      </div>
    </li>
  );
};

const rowListClass = "divide-y divide-(--sport-divider)";

/** One event in a short list: its title, its category and when it is. */
const UpcomingRow: FC<{ event: LeagueCalendarEvent; now: Date }> = ({
  event,
  now,
}) => (
  <li className="flex items-baseline justify-between gap-3 px-3 py-2 text-left">
    <div className="min-w-0">
      <div className="truncate text-sm font-medium text-(--text-primary)">
        {event.title}
      </div>
      <div className="text-xs text-(--text-muted)">{event.categoryLabel}</div>
    </div>
    <div className="shrink-0 text-right text-sm font-semibold text-(--text-primary)">
      <EventTime event={event}>{formatEventWhen(event, now)}</EventTime>
    </div>
  </li>
);

const CalendarMessage: FC<{ tone?: "muted" | "error"; children: string }> = ({
  tone = "muted",
  children,
}) => (
  <p
    className={`px-3 py-4 text-center text-sm ${
      tone === "error" ? "text-(--accent-error)" : "text-(--text-muted)"
    }`}
  >
    {children}
  </p>
);

/** The calendar page: what is next, then every event by day. */
export const LeagueCalendarAgenda: FC<{
  source: LeagueCalendarSource | null;
}> = ({ source }) => {
  const [rangeDays, setRangeDays] = useState<RangeDays>(14);
  const [showPast, setShowPast] = useState(false);
  const [category, setCategory] = useState("all");
  const includePast = showPast && Boolean(source?.supportsPast);
  const { calendar, error, loading } = useLeagueCalendar(source, {
    days: CALENDAR_HORIZON_DAYS,
    includePast,
  });
  const now = useCalendarNow();

  const events = calendar?.events ?? [];
  const categories = calendar?.categories ?? [];
  // A category the league no longer sends falls back to every category.
  const activeCategory = categories.some((item) => item.key === category)
    ? category
    : "all";
  const rangeEnd = now.getTime() + rangeDays * DAY_MS;
  const shown = events.filter(
    (event) =>
      (activeCategory === "all" || event.category === activeCategory) &&
      (!event.start || event.start.getTime() <= rangeEnd),
  );
  const { days, onHold } = groupEventsByDay(shown);
  const pinned = nextEventPerCategory(events)
    .filter((event) => event.start)
    .slice(0, 3);
  const leagueZone = calendar
    ? timeZoneShortName(calendar.leagueTimeZone, now)
    : null;

  return (
    <div className="flex w-full flex-col gap-3">
      <SportPanel title="Up next">
        {loading ? (
          <SkeletonRows count={3} heightClass="h-10" classes="p-3" />
        ) : pinned.length ? (
          <ul className={rowListClass}>
            {pinned.map((event) => (
              <UpcomingRow key={event.id} event={event} now={now} />
            ))}
          </ul>
        ) : (
          <CalendarMessage tone={error ? "error" : "muted"}>
            {error ?? "Nothing is scheduled yet."}
          </CalendarMessage>
        )}
      </SportPanel>

      <SportPanel
        title="Calendar"
        actions={
          <>
            {source?.supportsPast && (
              <SportSegmented
                label="Past events"
                options={[
                  ["upcoming", "Upcoming"],
                  ["past", "Include past week"],
                ]}
                value={showPast ? "past" : "upcoming"}
                onChange={(value) => setShowPast(value === "past")}
              />
            )}
            <SportSegmented
              label="How far ahead"
              options={RANGES}
              value={rangeDays}
              onChange={setRangeDays}
            />
          </>
        }
      >
        {categories.length > 1 && (
          <div className="px-3 pb-2 text-left">
            <SportSegmented
              label="Category"
              options={[
                ["all", "All"],
                ...categories.map(
                  (item) => [item.key, item.label] as const,
                ),
              ]}
              value={activeCategory}
              onChange={setCategory}
            />
          </div>
        )}

        {loading ? (
          <SkeletonRows count={6} heightClass="h-10" classes="p-3" />
        ) : error && !calendar ? (
          <CalendarMessage tone="error">{error}</CalendarMessage>
        ) : !days.length && !onHold.length ? (
          <CalendarMessage>Nothing is scheduled in this window.</CalendarMessage>
        ) : (
          <div className="pb-2">
            {days.map((group) => (
              <section key={group.key} aria-label={formatDayHeading(group.day, now)}>
                <h3 className={`${sportLabel} px-3 pb-1 pt-3 text-left`}>
                  <time dateTime={group.key}>
                    {formatDayHeading(group.day, now)}
                  </time>
                </h3>
                <ol className={rowListClass}>
                  {group.events.map((event) => (
                    <AgendaRow key={event.id} event={event} />
                  ))}
                </ol>
              </section>
            ))}
            {onHold.length > 0 && (
              <section aria-label="League paused">
                <h3 className={`${sportLabel} px-3 pb-1 pt-3 text-left`}>
                  League paused · dates to be announced
                </h3>
                <MetaText classes="px-3 pb-1 text-left">
                  The league is paused. These steps run in this order once it
                  resumes.
                </MetaText>
                <ol className={rowListClass}>
                  {onHold.map((event) => (
                    <AgendaRow key={event.id} event={event} />
                  ))}
                </ol>
              </section>
            )}
          </div>
        )}

        <MetaText classes="border-t border-(--sport-divider) px-3 py-2 text-left">
          Games, recruiting, free agency and other processing steps show only
          the part of the day they run in: early morning (before 5 AM), morning
          (5 AM to noon), afternoon (noon to 5 PM), evening (5 to 9 PM) or
          night (after 9 PM). The draft and season dates are exact. Times are
          in your time zone{leagueZone ? ` (league time: ${leagueZone})` : ""}.
        </MetaText>
      </SportPanel>
    </div>
  );
};

/**
 * A team home's panel: the next game day and the next two other events,
 * with a link to the whole calendar.
 */
export const LeagueCalendarComingUp: FC<{
  source: LeagueCalendarSource | null;
  /** The categories that count as the team's games. */
  gameCategories: readonly string[];
  calendarPath: string;
  accent?: string;
}> = ({ source, gameCategories, calendarPath, accent }) => {
  const { calendar, error, loading } = useLeagueCalendar(source, {
    days: CALENDAR_HORIZON_DAYS,
  });
  const now = useCalendarNow();
  const next = nextEventPerCategory(calendar?.events ?? []).filter(
    (event) => event.start,
  );
  const games = next.find((event) => gameCategories.includes(event.category));
  const rows = [
    ...(games ? [games] : []),
    ...next.filter((event) => event !== games).slice(0, 2),
  ];
  return (
    <SportPanel
      title="Coming up"
      accent={accent}
      actions={
        <Link to={calendarPath} className={linkClass}>
          Full calendar
        </Link>
      }
    >
      {loading ? (
        <SkeletonRows count={3} heightClass="h-10" classes="p-3" />
      ) : rows.length ? (
        <ul className={rowListClass}>
          {rows.map((event) => (
            <UpcomingRow key={event.id} event={event} now={now} />
          ))}
        </ul>
      ) : (
        <CalendarMessage tone={error ? "error" : "muted"}>
          {error ?? "Nothing is scheduled yet."}
        </CalendarMessage>
      )}
    </SportPanel>
  );
};

/**
 * The next event of a kind as a chip on the page's banner: "Week 15 ·
 * Recruiting round · Wed evening". Shows nothing until there is one.
 */
export const LeagueCalendarCountdown: FC<{
  source: LeagueCalendarSource | null;
  categories: readonly string[];
  /** Narrows a category to some kinds of step (volleyball "portal", "draft"). */
  kinds?: readonly string[];
  calendarPath: string;
}> = ({ source, categories, kinds, calendarPath }) => {
  const { calendar } = useLeagueCalendar(source, {
    days: CALENDAR_HORIZON_DAYS,
  });
  const now = useCalendarNow();
  const event = firstUpcomingEvent(
    calendar?.events ?? [],
    (item) =>
      Boolean(item.start) &&
      categories.includes(item.category) &&
      (!kinds || (item.kind !== null && kinds.includes(item.kind))),
  );
  if (!event) return null;
  const when = formatEventWhen(event, now);
  return (
    <SportBannerAside>
      <Link
        to={calendarPath}
        className="text-inherit hover:text-inherit hover:underline focus-visible:underline"
        aria-label={`${event.title}: ${formatEventFullDate(event)}. Open the calendar.`}
      >
        <SportBannerChip>
          {/* One flex item, so the space before the time is kept. */}
          <span>
            {`${event.title} · `}
            <EventTime event={event}>{when}</EventTime>
          </span>
        </SportBannerChip>
      </Link>
    </SportBannerAside>
  );
};

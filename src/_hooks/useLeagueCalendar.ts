import { useEffect, useMemo, useState } from "react";
import { SimCollegeBaseball } from "../_constants/constants";
import { useSimVBStore } from "../context/SimVBContext";
import {
  baseballCalendarSource,
  volleyballCalendarSource,
} from "../_services/leagueCalendarService";
import { VbLeagueKind } from "../_services/volleyballService";
import {
  LeagueCalendar,
  LeagueCalendarSource,
} from "../models/leagueCalendar";

// Both APIs answer with Cache-Control: max-age=60, so polling faster gains nothing.
const POLL_MS = 3 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const PAST_DAYS = 7;

/**
 * How far ahead every calendar view asks. One window for the page, the home
 * panel and the countdowns, so they share the APIs' caches; a page narrows
 * it on the client. Far enough to reach the next draft from mid-season.
 */
export const CALENDAR_HORIZON_DAYS = 180;

interface CalendarState {
  key: string;
  calendar: LeagueCalendar | null;
  error: string | null;
}

/**
 * The window to ask for. It starts on the hour, so every viewer in the same
 * hour asks for the same window and the APIs' short caches are shared.
 */
const calendarWindow = (days: number, includePast: boolean) => {
  const from = new Date();
  from.setMinutes(0, 0, 0);
  if (includePast) from.setTime(from.getTime() - PAST_DAYS * DAY_MS);
  const to = new Date(from.getTime() + (days + (includePast ? PAST_DAYS : 0)) * DAY_MS);
  return { from, to };
};

/**
 * A league's calendar, kept fresh while the calling component is mounted:
 * loaded in the background, again every few minutes and whenever the page
 * is shown again. A failure stays local to the caller and never blocks it.
 */
export const useLeagueCalendar = (
  source: LeagueCalendarSource | null,
  options: { days: number; includePast?: boolean },
) => {
  const { days } = options;
  const includePast = Boolean(options.includePast && source?.supportsPast);
  const key = source ? `${source.key}|${days}|${includePast}` : "";
  const [state, setState] = useState<CalendarState>({
    key: "",
    calendar: null,
    error: null,
  });

  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    const load = () => {
      source
        .load({ ...calendarWindow(days, includePast), includePast })
        .then((calendar) => {
          if (!cancelled) setState({ key, calendar, error: null });
        })
        .catch((error: unknown) => {
          console.error(`League calendar (${source.key}) failed to load:`, error);
          if (cancelled) return;
          // Keep the last calendar for this window; the next poll tries again.
          setState((previous) => ({
            key,
            calendar: previous.key === key ? previous.calendar : null,
            error: "The schedule is unavailable right now.",
          }));
        });
    };
    const loadWhenShown = () => {
      if (document.visibilityState === "visible") load();
    };
    load();
    const timer = window.setInterval(load, POLL_MS);
    document.addEventListener("visibilitychange", loadWhenShown);
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", loadWhenShown);
      window.removeEventListener("focus", load);
    };
  }, [source, key, days, includePast]);

  const current = state.key === key ? state : null;
  return {
    calendar: current?.calendar ?? null,
    error: current?.error ?? null,
    loading: Boolean(source) && !current,
  };
};

/** The current time, updated on an interval, for countdowns. */
export const useCalendarNow = (intervalMs = 30_000) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
};

/** Baseball's calendar for a league's pages; college pages see college categories. */
export const useBaseballCalendarSource = (league: string) =>
  // Memoized so the polling effect does not restart on every render.
  useMemo(() => baseballCalendarSource(league === SimCollegeBaseball), [league]);

/** A volleyball league's calendar, once the league is known. */
export const useVolleyballCalendarSource = (kind: VbLeagueKind) => {
  const { vbLeagues } = useSimVBStore();
  const leagueId = vbLeagues[kind]?.LeagueID ?? null;
  return useMemo(
    () => (leagueId ? volleyballCalendarSource(kind, leagueId) : null),
    [kind, leagueId],
  );
};

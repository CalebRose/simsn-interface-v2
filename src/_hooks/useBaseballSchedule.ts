import { useEffect, useState } from "react";
import { ApiError } from "../_helper/fetchHelper";
import { BaseballService } from "../_services/baseballService";
import {
  ScheduleGame,
  ScheduleSummaryResponse,
} from "../models/baseball/baseballModels";
import { GamePreviewSide } from "../models/baseball/baseballTeamPageModels";
import {
  GameLineups,
  gameState,
  playedLineups,
  probableLineups,
} from "../_utility/baseballSchedule";

const NOT_LIVE =
  "League-wide months and seasons need the latest league server update, which is not live yet. Pick a team, or look at a day or a week.";

/** The most games the schedule endpoint serves in one answer. */
const PAGE_SIZE = 500;

export interface BaseballScheduleSeason {
  /** The weeks of the season that have games, in order. Null until loaded. */
  weeks: number[] | null;
  /** The years with games at the level, when the server names them. */
  seasons: number[] | null;
  loading: boolean;
  error: string | null;
}

/**
 * The shape of a season at one level, for one team or the league: which
 * weeks have games. One light request (a single game row).
 */
export const useBaseballScheduleSeason = (
  seasonYear: number,
  leagueLevel: number,
  teamId: number | null,
): BaseballScheduleSeason => {
  const [state, setState] = useState<BaseballScheduleSeason>({
    weeks: null,
    seasons: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!seasonYear) return;
    let current = true;
    setState((before) => ({ ...before, loading: true }));
    BaseballService.GetSchedule({
      season_year: seasonYear,
      league_level: leagueLevel,
      team_id: teamId ?? undefined,
      page_size: 1,
    })
      .then((answer) => {
        if (!current) return;
        setState({
          weeks: Object.keys(answer.weeks_summary ?? {})
            .map(Number)
            .sort((a, b) => a - b),
          seasons: answer.seasons ?? null,
          loading: false,
          error: null,
        });
      })
      .catch((cause: unknown) => {
        console.error(
          `Baseball schedule: weeks of ${seasonYear}, level ${leagueLevel}, team ${teamId ?? "all"} failed`,
          cause,
        );
        if (!current) return;
        setState({
          weeks: null,
          seasons: null,
          loading: false,
          error:
            cause instanceof ApiError && cause.status === 400
              ? `There is no ${seasonYear} season on the schedule.`
              : "The schedule could not be loaded. Try again shortly.",
        });
      });
    return () => {
      current = false;
    };
  }, [seasonYear, leagueLevel, teamId]);

  return state;
};

export interface BaseballScheduleQuery {
  seasonYear: number;
  leagueLevel: number;
  teamId: number | null;
  /** First and last week, or null for the whole season. */
  weeks: [number, number] | null;
  /** One day of the week, for a league-wide day. */
  day?: string;
}

export interface BaseballScheduleGames {
  games: ScheduleGame[];
  /** True when the answer was cut off at the server's limit. */
  partial: boolean;
  loading: boolean;
  error: string | null;
}

/** The games of a span of the season. Pass null to wait. */
export const useBaseballScheduleGames = (
  query: BaseballScheduleQuery | null,
): BaseballScheduleGames => {
  const [state, setState] = useState<BaseballScheduleGames>({
    games: [],
    partial: false,
    loading: true,
    error: null,
  });
  const seasonYear = query?.seasonYear ?? 0;
  const leagueLevel = query?.leagueLevel ?? 0;
  const teamId = query?.teamId ?? null;
  const weekStart = query?.weeks?.[0] ?? null;
  const weekEnd = query?.weeks?.[1] ?? null;
  const day = query?.day;
  const waiting = query === null;

  useEffect(() => {
    if (waiting || !seasonYear) return;
    let current = true;
    setState((before) => ({ ...before, loading: true }));
    BaseballService.GetSchedule({
      season_year: seasonYear,
      league_level: leagueLevel,
      team_id: teamId ?? undefined,
      week_start: weekStart ?? undefined,
      week_end: weekEnd ?? undefined,
      subweek: day,
      page_size: PAGE_SIZE,
    })
      .then((answer) => {
        if (!current) return;
        // An older server ignores the day, so the day is checked here too.
        const games = day
          ? answer.games.filter((game) => game.season_subweek === day)
          : answer.games;
        setState({
          games,
          partial: answer.total > answer.games.length,
          loading: false,
          error: null,
        });
      })
      .catch((cause: unknown) => {
        console.error(
          `Baseball schedule: games of ${seasonYear}, level ${leagueLevel}, team ${teamId ?? "all"}, weeks ${weekStart ?? "all"}-${weekEnd ?? "all"} failed`,
          cause,
        );
        if (!current) return;
        setState({
          games: [],
          partial: false,
          loading: false,
          error: "The games could not be loaded. Try again shortly.",
        });
      });
    return () => {
      current = false;
    };
  }, [waiting, seasonYear, leagueLevel, teamId, weekStart, weekEnd, day]);

  return state;
};

export interface BaseballScheduleSummary {
  summary: ScheduleSummaryResponse | null;
  loading: boolean;
  error: string | null;
}

/**
 * Every team's results by week over a span, for the league-wide month and
 * season views. Pass null to wait.
 */
export const useBaseballScheduleSummary = (
  query: Omit<BaseballScheduleQuery, "teamId" | "day"> | null,
  conference: string | null,
): BaseballScheduleSummary => {
  const [state, setState] = useState<BaseballScheduleSummary>({
    summary: null,
    loading: true,
    error: null,
  });
  const seasonYear = query?.seasonYear ?? 0;
  const leagueLevel = query?.leagueLevel ?? 0;
  const weekStart = query?.weeks?.[0] ?? null;
  const weekEnd = query?.weeks?.[1] ?? null;
  const waiting = query === null;

  useEffect(() => {
    if (waiting || !seasonYear) return;
    let current = true;
    setState((before) => ({ ...before, loading: true }));
    BaseballService.GetScheduleSummary({
      season_year: seasonYear,
      league_level: leagueLevel,
      week_start: weekStart ?? undefined,
      week_end: weekEnd ?? undefined,
      conference: conference ?? undefined,
    })
      .then((answer) => {
        if (current) setState({ summary: answer, loading: false, error: null });
      })
      .catch((cause: unknown) => {
        console.error(
          `Baseball schedule: summary of ${seasonYear}, level ${leagueLevel}, weeks ${weekStart ?? "all"}-${weekEnd ?? "all"} failed`,
          cause,
        );
        if (!current) return;
        setState({
          summary: null,
          loading: false,
          error:
            cause instanceof ApiError && cause.status === 404
              ? NOT_LIVE
              : "The league's results could not be loaded. Try again shortly.",
        });
      });
    return () => {
      current = false;
    };
  }, [waiting, seasonYear, leagueLevel, weekStart, weekEnd, conference]);

  return state;
};

export interface GameLineupState {
  /** "played": who started, from the box score. "probable": from each club's gameplan as it stands. */
  source: "played" | "probable";
  lineups: GameLineups | null;
  /** How each side's probable starter was found; probable lineups only. */
  sides: { away: GamePreviewSide | null; home: GamePreviewSide | null } | null;
  loading: boolean;
  error: string | null;
}

/**
 * The lineups of a few games (a team's day or week): who started each game
 * already played, and who should start each one still to come. Loads again
 * when a game is played. A cancelled game has none.
 */
export const useBaseballGameLineups = (
  games: ScheduleGame[],
): Record<number, GameLineupState> => {
  const [states, setStates] = useState<Record<number, GameLineupState>>({});
  const wanted = games.filter((game) => gameState(game) !== "cancelled");
  // A game's id and whether it has been played: a change to either reloads.
  const key = wanted.map((game) => `${game.id}:${gameState(game)}`).join(",");

  useEffect(() => {
    let current = true;
    const list = key
      ? key.split(",").map((entry) => {
          const [id, state] = entry.split(":");
          return { id: Number(id), played: state === "final" };
        })
      : [];
    setStates(
      Object.fromEntries(
        list.map(({ id, played }) => [
          id,
          {
            source: played ? "played" : "probable",
            lineups: null,
            sides: null,
            loading: true,
            error: null,
          } as GameLineupState,
        ]),
      ),
    );
    const settle = (id: number, patch: Partial<GameLineupState>) => {
      if (!current) return;
      setStates((before) =>
        before[id] ? { ...before, [id]: { ...before[id], ...patch, loading: false } } : before,
      );
    };
    list.forEach(({ id, played }) => {
      if (played) {
        BaseballService.GetBoxScore(id, false)
          .then((box) => settle(id, { lineups: playedLineups(box) }))
          .catch((cause: unknown) => {
            console.error(`Baseball schedule: box score of game ${id} failed`, cause);
            settle(id, { error: "The lineups could not be loaded." });
          });
        return;
      }
      BaseballService.GetGamePreview(id)
        .then((preview) =>
          settle(id, {
            // Played since the schedule was loaded: the box score has it now.
            error: preview.played ? "This game has been played. Reload to see who started." : null,
            lineups: preview.played ? null : probableLineups(preview),
            sides: preview.played ? null : { away: preview.away, home: preview.home },
          }),
        )
        .catch((cause: unknown) => {
          console.error(`Baseball schedule: preview of game ${id} failed`, cause);
          settle(id, {
            error:
              cause instanceof ApiError && cause.status === 404
                ? "Probable lineups are not on the league server yet."
                : "The probable lineups could not be loaded.",
          });
        });
    });
    return () => {
      current = false;
    };
  }, [key]);

  return states;
};

// The rules behind the baseball postseason page: how a series reads, who had
// a bye, the college tournament's rounds, and the All-Star score. Pure, so
// scripts/testBaseballPostseason.cjs can check them.

import {
  AllStarGameResult,
  AllStarPlayer,
  BracketTeam,
  ConferenceTournamentData,
  PlayoffSeries,
  PlayoffSeriesGame,
  SpecialEvent,
  SpecialEventType,
  WBCTeam,
} from "../models/baseball/baseballEventModels";

// ─── A series ───────────────────────────────────────────────────────────────

/** The wins a series of a length takes: 4 of 7, 2 of 3, 1 of 1. */
export const winsNeeded = (length: number): number => Math.floor(length / 2) + 1;

export const seriesLengthText = (length: number): string =>
  length <= 1 ? "One game" : `Best of ${length}`;

/** "Final", "Game 3", or "Not started". */
export const seriesStatusText = (series: PlayoffSeries): string => {
  if (series.status === "complete") return "Final";
  if (series.status === "active") return `Game ${series.wins_a + series.wins_b + 1}`;
  return "Not started";
};

/**
 * A series in a sentence: "MIN beat TEX 4-1", "MIN lead TEX 2-1", "MIN and
 * TEX are tied 1-1", "TEX against MIN".
 */
/**
 * One game of a series in a few words: "NYM 5-3" once played (the winner's
 * runs first, as the schedule writes them), "Cancelled", or when it is due.
 */
export const seriesGameText = (series: PlayoffSeries, game: PlayoffSeriesGame): string => {
  const abbrev = (teamId: number): string =>
    teamId === series.team_a.id
      ? series.team_a.abbrev
      : teamId === series.team_b.id
        ? series.team_b.abbrev
        : "?";
  if (game.game_outcome === "CANCELLED") return "Cancelled";
  if (!game.played) {
    return `Week ${game.season_week}, Day ${game.season_subweek.toUpperCase()}`;
  }
  const away = game.away_score ?? 0;
  const home = game.home_score ?? 0;
  if (away === home) return `Tied ${away}-${home}`;
  return away > home
    ? `${abbrev(game.away_team_id)} ${away}-${home}`
    : `${abbrev(game.home_team_id)} ${home}-${away}`;
};

export const seriesResultText = (series: PlayoffSeries): string => {
  const { team_a: a, team_b: b, wins_a: winsA, wins_b: winsB } = series;
  const single = series.series_length <= 1;
  if (series.status === "complete" && series.winner) {
    const aWon = series.winner.id === a.id;
    const [winner, loser] = aWon ? [a, b] : [b, a];
    const score = single ? "" : ` ${Math.max(winsA, winsB)}-${Math.min(winsA, winsB)}`;
    return `${winner.abbrev} beat ${loser.abbrev}${score}`;
  }
  if (winsA + winsB === 0) return `${a.abbrev} against ${b.abbrev}`;
  if (winsA === winsB) return `${a.abbrev} and ${b.abbrev} are tied ${winsA}-${winsB}`;
  const [leader, trailer] = winsA > winsB ? [a, b] : [b, a];
  return `${leader.abbrev} lead ${trailer.abbrev} ${Math.max(winsA, winsB)}-${Math.min(winsA, winsB)}`;
};

/** The teams that sat a round out: in the next round but not in this one. */
export const byeTeams = (
  round: PlayoffSeries[],
  nextRound: PlayoffSeries[],
): BracketTeam[] => {
  if (round.length === 0) return [];
  const played = new Set(round.flatMap((series) => [series.team_a.id, series.team_b.id]));
  const byes = new Map<number, BracketTeam>();
  for (const series of nextRound) {
    for (const team of [series.team_a, series.team_b]) {
      if (!played.has(team.id)) byes.set(team.id, team);
    }
  }
  return [...byes.values()].sort((a, b) => (a.seed || 99) - (b.seed || 99));
};

// ─── Conference tournaments (single elimination, rounds CT_R1, CT_R2...) ────

const tournamentRoundNumber = (key: string): number =>
  parseInt(key.replace("CT_R", ""), 10) || 0;

export const sortTournamentRounds = (keys: string[]): string[] =>
  [...keys].sort((a, b) => tournamentRoundNumber(a) - tournamentRoundNumber(b));

/** A round's name from how far it is from the final. */
export const tournamentRoundLabel = (round: number, totalRounds: number): string => {
  const fromEnd = totalRounds - round;
  if (fromEnd <= 0) return "Final";
  if (fromEnd === 1) return "Semifinals";
  if (fromEnd === 2) return "Quarterfinals";
  return `Round ${round}`;
};

export interface ConferenceTournamentSummary {
  name: string;
  status: "not_started" | "in_progress" | "complete";
  /** The latest round with a series, counted from 1. */
  currentRound: number;
  totalRounds: number;
  champion: string | null;
}

export const conferenceTournamentSummary = (
  name: string,
  data: ConferenceTournamentData,
): ConferenceTournamentSummary => {
  const keys = sortTournamentRounds(Object.keys(data.rounds));
  const reached = keys.length ? tournamentRoundNumber(keys[keys.length - 1]) : 0;
  const totalRounds = Math.max(data.total_rounds ?? 0, reached);
  if (reached === 0) {
    return { name, status: "not_started", currentRound: 0, totalRounds, champion: null };
  }
  const last = data.rounds[keys[keys.length - 1]] ?? [];
  const decider = reached === totalRounds ? last[0] : undefined;
  if (decider?.status === "complete" && decider.winner) {
    return {
      name,
      status: "complete",
      currentRound: totalRounds,
      totalRounds,
      champion: decider.winner.abbrev,
    };
  }
  return { name, status: "in_progress", currentRound: reached, totalRounds, champion: null };
};

export const conferenceTournamentStatusText = (
  summary: ConferenceTournamentSummary,
): string => {
  if (summary.status === "complete") return `Won by ${summary.champion}`;
  if (summary.status === "not_started") return "Not started";
  return tournamentRoundLabel(summary.currentRound, summary.totalRounds);
};

// ─── Double elimination (a college regional, half of the World Series) ──────

const DOUBLE_ELIMINATION_GAMES: ReadonlyArray<readonly [string, string]> = [
  ["G1", "Opening game"],
  ["WF", "Winners' game"],
  ["LB", "Elimination game"],
  ["L2", "Second elimination game"],
  ["RF", "Final"],
  ["RF2", "Final, if necessary"],
];

/** A four-team group's games in the order they are played, each with its name. */
export const doubleEliminationGames = (
  rounds: Record<string, PlayoffSeries[]>,
): { label: string; series: PlayoffSeries }[] =>
  DOUBLE_ELIMINATION_GAMES.flatMap(([suffix, label]) => {
    const key = Object.keys(rounds).find((name) => name.endsWith(`_${suffix}`));
    return key ? rounds[key].map((series) => ({ label, series })) : [];
  });

// ─── All-Star Game ──────────────────────────────────────────────────────────

const ALL_STAR_ORDER = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH", "SP", "RP", "P"];

/** Starters first, then by position around the diamond. */
export const sortAllStarRoster = (players: AllStarPlayer[]): AllStarPlayer[] => {
  const place = (position: string) => {
    const index = ALL_STAR_ORDER.indexOf(position.toUpperCase());
    return index === -1 ? ALL_STAR_ORDER.length : index;
  };
  return [...players].sort(
    (a, b) =>
      Number(b.is_starter) - Number(a.is_starter) ||
      place(a.position) - place(b.position) ||
      a.name.localeCompare(b.name),
  );
};

export interface AllStarScore {
  al: number;
  nl: number;
  winner: "AL" | "NL" | null;
}

/** The score by league. Older results carry no labels: the AL was away. */
export const allStarScore = (result: AllStarGameResult): AllStarScore => {
  const alHome = result.home_label ? result.home_label === "AL" : false;
  const al = alHome ? result.home_score : result.away_score;
  const nl = alHome ? result.away_score : result.home_score;
  return { al, nl, winner: al > nl ? "AL" : nl > al ? "NL" : null };
};

// ─── World Baseball Classic ─────────────────────────────────────────────────

export const wbcPools = (teams: WBCTeam[]): string[] =>
  [...new Set(teams.map((team) => team.pool_group))].sort();

/** A pool's table: most wins, then fewest losses, then seed. */
export const wbcPoolTable = (teams: WBCTeam[], pool: string): WBCTeam[] =>
  teams
    .filter((team) => team.pool_group === pool)
    .sort(
      (a, b) =>
        b.pool_wins - a.pool_wins ||
        a.pool_losses - b.pool_losses ||
        (a.seed || 99) - (b.seed || 99),
    );

// ─── Which season to show ───────────────────────────────────────────────────

export interface PostseasonSeason {
  id: number;
  year: number;
}

/**
 * The newest season that has an event of a kind (at a level, for playoffs),
 * or the fallback when none has. `seasons` are newest first.
 */
export const seasonWithEvent = (
  seasons: PostseasonSeason[],
  events: Record<number, SpecialEvent[] | undefined>,
  type: SpecialEventType,
  fallback: number,
  level?: number,
): number =>
  seasons.find((season) =>
    (events[season.id] ?? []).some(
      (event) =>
        event.event_type === type &&
        (level === undefined || event.league_level === level),
    ),
  )?.id ?? fallback;

export const eventOf = (
  events: SpecialEvent[] | undefined,
  type: SpecialEventType,
): SpecialEvent | undefined =>
  (events ?? []).find((event) => event.event_type === type && event.id !== null);

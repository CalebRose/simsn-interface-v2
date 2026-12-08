// The rules behind the baseball schedule page: how a season divides into
// days, weeks and months, moving between them, and counting results. Pure, so
// scripts/testBaseballSchedule.cjs can check them.

import {
  BaseballGameType,
  ScheduleGame,
  ScheduleSummaryRow,
} from "../models/baseball/baseballModels";

// ─── Days, weeks, months ────────────────────────────────────────────────────

/** A week has up to four game days. */
export const SCHEDULE_DAYS = ["a", "b", "c", "d"] as const;
export type ScheduleDay = (typeof SCHEDULE_DAYS)[number];

export const isScheduleDay = (value: string | null): value is ScheduleDay =>
  SCHEDULE_DAYS.includes(value as ScheduleDay);

export const scheduleDayLabel = (day: string): string =>
  `Day ${day.toUpperCase()}`;

export type ScheduleSpan = "day" | "week" | "month" | "season";

/** A season is twelve months of four, four and five weeks. */
const MONTH_LENGTHS = [4, 4, 5, 4, 4, 5, 4, 4, 5, 4, 4, 5];
export const REGULAR_WEEKS = MONTH_LENGTHS.reduce((sum, weeks) => sum + weeks, 0);
/** Weeks past the twelfth month (the MLB postseason) are shown as one. */
export const POSTSEASON_MONTH = MONTH_LENGTHS.length + 1;

/** The month (1-12, or POSTSEASON_MONTH) a week belongs to. */
export const monthOfWeek = (week: number): number => {
  let last = 0;
  for (let month = 0; month < MONTH_LENGTHS.length; month++) {
    last += MONTH_LENGTHS[month];
    if (week <= last) return month + 1;
  }
  return POSTSEASON_MONTH;
};

export const monthLabel = (month: number): string =>
  month >= POSTSEASON_MONTH ? "Postseason" : `Month ${month}`;

/** The months that have games, in order. `weeks` are the weeks with games. */
export const seasonMonths = (weeks: number[]): number[] =>
  [...new Set(weeks.map(monthOfWeek))].sort((a, b) => a - b);

/** The weeks with games in a month, in order. */
export const weeksOfMonth = (month: number, weeks: number[]): number[] =>
  weeks.filter((week) => monthOfWeek(week) === month).sort((a, b) => a - b);

/** The week with games nearest to the one asked for. */
export const nearestWeek = (weeks: number[], week: number): number => {
  if (weeks.length === 0) return Math.max(1, week);
  return weeks.reduce((best, candidate) =>
    Math.abs(candidate - week) < Math.abs(best - week) ? candidate : best,
  );
};

/** A place in the season: a week and a day of it. */
export interface SchedulePoint {
  week: number;
  day: ScheduleDay;
}

/**
 * The next (or previous) day, week or month from a point, or null at the
 * season's edge. Only weeks with games are stops.
 */
export const stepSchedule = (
  span: ScheduleSpan,
  point: SchedulePoint,
  direction: 1 | -1,
  weeks: number[],
): SchedulePoint | null => {
  const sorted = [...weeks].sort((a, b) => a - b);
  const neighbour = (week: number) =>
    direction === 1
      ? sorted.find((candidate) => candidate > week)
      : [...sorted].reverse().find((candidate) => candidate < week);

  if (span === "day") {
    const index = SCHEDULE_DAYS.indexOf(point.day) + direction;
    if (index >= 0 && index < SCHEDULE_DAYS.length) {
      return { week: point.week, day: SCHEDULE_DAYS[index] };
    }
    const week = neighbour(point.week);
    if (week === undefined) return null;
    return { week, day: direction === 1 ? "a" : "d" };
  }
  if (span === "week") {
    const week = neighbour(point.week);
    return week === undefined ? null : { week, day: "a" };
  }
  if (span === "month") {
    const months = seasonMonths(sorted);
    const index = months.indexOf(monthOfWeek(point.week)) + direction;
    if (index < 0 || index >= months.length) return null;
    return { week: weeksOfMonth(months[index], sorted)[0], day: "a" };
  }
  return null;
};

/** The first and last week a span covers, or null for the whole season. */
export const spanWeekRange = (
  span: ScheduleSpan,
  point: SchedulePoint,
  weeks: number[],
): [number, number] | null => {
  if (span === "season") return null;
  if (span === "month") {
    const inMonth = weeksOfMonth(monthOfWeek(point.week), weeks);
    return inMonth.length
      ? [inMonth[0], inMonth[inMonth.length - 1]]
      : [point.week, point.week];
  }
  return [point.week, point.week];
};

/** What a span is called: "Week 12, Day B", "Month 3", "2026 season". */
export const spanTitle = (
  span: ScheduleSpan,
  point: SchedulePoint,
  seasonYear: number,
): string => {
  if (span === "day") return `Week ${point.week}, ${scheduleDayLabel(point.day)}`;
  if (span === "week") return `Week ${point.week}`;
  if (span === "month") return monthLabel(monthOfWeek(point.week));
  return `${seasonYear} season`;
};

// ─── Games ──────────────────────────────────────────────────────────────────

export type ScheduleGameState = "final" | "cancelled" | "scheduled";

export const gameState = (game: ScheduleGame): ScheduleGameState => {
  if (game.game_outcome === "CANCELLED") return "cancelled";
  return game.home_score !== null && game.away_score !== null
    ? "final"
    : "scheduled";
};

export const gameTypeOf = (game: ScheduleGame): BaseballGameType =>
  game.game_type ?? "regular";

export const GAME_TYPE_LABELS: Record<BaseballGameType, string> = {
  regular: "Regular season",
  playoff: "Postseason",
  allstar: "All-Star Game",
  wbc: "World Baseball Classic",
};

export type ScheduleResult = "W" | "L" | "T";

/** How a finished game went for one of its teams; null otherwise. */
export const teamResult = (
  game: ScheduleGame,
  teamId: number,
): ScheduleResult | null => {
  if (gameState(game) !== "final") return null;
  const home = game.home_team_id === teamId;
  if (!home && game.away_team_id !== teamId) return null;
  const mine = (home ? game.home_score : game.away_score) ?? 0;
  const theirs = (home ? game.away_score : game.home_score) ?? 0;
  return mine > theirs ? "W" : mine < theirs ? "L" : "T";
};

export const byDay = (a: ScheduleGame, b: ScheduleGame): number =>
  a.season_week - b.season_week ||
  a.season_subweek.localeCompare(b.season_subweek) ||
  a.id - b.id;

// ─── Records ────────────────────────────────────────────────────────────────

export interface ScheduleRecord {
  /** Scheduled, played or not. */
  games: number;
  wins: number;
  losses: number;
  ties: number;
  homeWins: number;
  homeLosses: number;
  runsFor: number;
  runsAgainst: number;
}

export const emptyRecord = (): ScheduleRecord => ({
  games: 0,
  wins: 0,
  losses: 0,
  ties: 0,
  homeWins: 0,
  homeLosses: 0,
  runsFor: 0,
  runsAgainst: 0,
});

export const addRecords = (
  a: ScheduleRecord,
  b: ScheduleRecord,
): ScheduleRecord => ({
  games: a.games + b.games,
  wins: a.wins + b.wins,
  losses: a.losses + b.losses,
  ties: a.ties + b.ties,
  homeWins: a.homeWins + b.homeWins,
  homeLosses: a.homeLosses + b.homeLosses,
  runsFor: a.runsFor + b.runsFor,
  runsAgainst: a.runsAgainst + b.runsAgainst,
});

/** A team's record over a list of its games. */
export const recordOf = (games: ScheduleGame[], teamId: number): ScheduleRecord => {
  const record = emptyRecord();
  for (const game of games) {
    const home = game.home_team_id === teamId;
    if (!home && game.away_team_id !== teamId) continue;
    record.games += 1;
    const result = teamResult(game, teamId);
    if (!result) continue;
    record.runsFor += (home ? game.home_score : game.away_score) ?? 0;
    record.runsAgainst += (home ? game.away_score : game.home_score) ?? 0;
    if (result === "W") {
      record.wins += 1;
      if (home) record.homeWins += 1;
    } else if (result === "L") {
      record.losses += 1;
      if (home) record.homeLosses += 1;
    } else {
      record.ties += 1;
    }
  }
  return record;
};

export const played = (record: ScheduleRecord): number =>
  record.wins + record.losses + record.ties;

/** "10-5", with ties only when there are any; a dash before a game is played. */
export const recordText = (record: ScheduleRecord): string => {
  if (played(record) === 0) return "–";
  const ties = record.ties ? `-${record.ties}` : "";
  return `${record.wins}-${record.losses}${ties}`;
};

export const awayText = (record: ScheduleRecord): string => {
  const wins = record.wins - record.homeWins;
  const losses = record.losses - record.homeLosses;
  return wins + losses === 0 ? "–" : `${wins}-${losses}`;
};

export const homeText = (record: ScheduleRecord): string =>
  record.homeWins + record.homeLosses === 0
    ? "–"
    : `${record.homeWins}-${record.homeLosses}`;

/** Wins over decided games, or null before one is decided. */
export const winPct = (record: ScheduleRecord): number | null => {
  const decided = record.wins + record.losses;
  return decided === 0 ? null : record.wins / decided;
};

/** ".615", the way baseball writes it. */
export const pctText = (value: number | null): string =>
  value === null ? "–" : value.toFixed(3).replace(/^0/, "");

export const runDiffText = (record: ScheduleRecord): string => {
  if (played(record) === 0) return "–";
  const diff = record.runsFor - record.runsAgainst;
  return diff > 0 ? `+${diff}` : String(diff);
};

/** The current run of results, newest last in: "W3", "L1", or "". */
export const streakOf = (games: ScheduleGame[], teamId: number): string => {
  const results = [...games]
    .sort(byDay)
    .map((game) => teamResult(game, teamId))
    .filter((result): result is ScheduleResult => result !== null);
  if (results.length === 0) return "";
  const latest = results[results.length - 1];
  let run = 0;
  for (let index = results.length - 1; index >= 0 && results[index] === latest; index--) {
    run += 1;
  }
  return `${latest}${run}`;
};

/** The record over a team's last `count` finished games. */
export const lastGames = (
  games: ScheduleGame[],
  teamId: number,
  count = 10,
): ScheduleRecord => {
  const finished = [...games]
    .sort(byDay)
    .filter((game) => teamResult(game, teamId) !== null);
  return recordOf(finished.slice(-count), teamId);
};

// ─── Series ─────────────────────────────────────────────────────────────────

export interface ScheduleSeriesGroup {
  key: string;
  week: number;
  homeId: number;
  homeAbbrev: string;
  homeName: string;
  awayId: number;
  awayAbbrev: string;
  awayName: string;
  games: ScheduleGame[];
}

/** A week's games between the same two teams at the same park, in day order. */
export const groupSeries = (games: ScheduleGame[]): ScheduleSeriesGroup[] => {
  const groups = new Map<string, ScheduleSeriesGroup>();
  for (const game of [...games].sort(byDay)) {
    const key = `${game.season_week}-${game.home_team_id}-${game.away_team_id}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        week: game.season_week,
        homeId: game.home_team_id,
        homeAbbrev: game.home_team_abbrev,
        homeName: game.home_team_name,
        awayId: game.away_team_id,
        awayAbbrev: game.away_team_abbrev,
        awayName: game.away_team_name,
        games: [],
      };
      groups.set(key, group);
    }
    group.games.push(game);
  }
  return [...groups.values()];
};

/**
 * Where a series stands: "NYM lead 2-1", "CIN won 3-0", "Tied 1-1", or ""
 * before a game of it is played.
 */
export const seriesStanding = (series: ScheduleSeriesGroup): string => {
  const home = recordOf(series.games, series.homeId);
  if (played(home) === 0) return "";
  const over = series.games.every((game) => gameState(game) !== "scheduled");
  if (home.wins === home.losses) {
    return `${over ? "Split" : "Tied"} ${home.wins}-${home.losses}`;
  }
  const homeAhead = home.wins > home.losses;
  const leader = homeAhead ? series.homeAbbrev : series.awayAbbrev;
  const high = Math.max(home.wins, home.losses);
  const low = Math.min(home.wins, home.losses);
  return `${leader} ${over ? "won" : "lead"} ${high}-${low}`;
};

// ─── League-wide summaries ──────────────────────────────────────────────────

const recordOfRow = (row: ScheduleSummaryRow): ScheduleRecord => ({
  games: row.games,
  wins: row.wins,
  losses: row.losses,
  ties: row.ties,
  homeWins: row.home_wins,
  homeLosses: row.home_losses,
  runsFor: row.runs_for,
  runsAgainst: row.runs_against,
});

export const isPostseasonType = (type: BaseballGameType): boolean =>
  type !== "regular";

export interface TeamSummary {
  teamId: number;
  total: ScheduleRecord;
  /** The same record cut into columns: by week, or by month. */
  parts: Record<number, ScheduleRecord>;
}

/**
 * Every team's record from the weekly rows, for the regular season or the
 * postseason, with a column for each week (`by: "week"`) or month.
 */
export const summarise = (
  rows: ScheduleSummaryRow[],
  postseason: boolean,
  by: "week" | "month",
): TeamSummary[] => {
  const teams = new Map<number, TeamSummary>();
  for (const row of rows) {
    if (isPostseasonType(row.game_type) !== postseason) continue;
    let team = teams.get(row.team_id);
    if (!team) {
      team = { teamId: row.team_id, total: emptyRecord(), parts: {} };
      teams.set(row.team_id, team);
    }
    const record = recordOfRow(row);
    const part = by === "week" ? row.week : monthOfWeek(row.week);
    team.total = addRecords(team.total, record);
    team.parts[part] = addRecords(team.parts[part] ?? emptyRecord(), record);
  }
  return [...teams.values()];
};

/** The columns a summary has: the weeks or months any team played in. */
export const summaryParts = (teams: TeamSummary[]): number[] =>
  [...new Set(teams.flatMap((team) => Object.keys(team.parts).map(Number)))].sort(
    (a, b) => a - b,
  );

// ─── Lineups: who started a game, or who should ─────────────────────────────

/** A batter in a lineup, in the order he hits. */
export interface LineupBatter {
  playerId: number;
  name: string;
  order: number;
  /** "C", "1B" … "DH"; null when not known. */
  position: string | null;
}

export interface LineupStarter {
  playerId: number;
  name: string;
  throws: "L" | "R" | null;
}

/** One side of a game: its starting pitcher and its batting order. */
export interface SideLineup {
  starter: LineupStarter | null;
  batters: LineupBatter[];
}

export interface GameLineups {
  away: SideLineup;
  home: SideLineup;
}

const FIELD_LABELS: Record<string, string> = {
  c: "C",
  fb: "1B",
  sb: "2B",
  tb: "3B",
  ss: "SS",
  lf: "LF",
  cf: "CF",
  rf: "RF",
  dh: "DH",
  p: "P",
};

/** "fb" or "1b" or "1B" → "1B". */
export const fieldLabel = (code: string | null | undefined): string | null => {
  if (!code) return null;
  return FIELD_LABELS[code.toLowerCase()] ?? code.toUpperCase();
};

interface BoxBattingLike {
  player_id: number;
  name: string;
  pos?: string;
  batting_order?: number;
}

interface BoxPitchingLike {
  player_id: number;
  name: string;
  gs: number;
}

interface BoxScoreLike {
  batting: { home: BoxBattingLike[]; away: BoxBattingLike[] };
  pitching: { home: BoxPitchingLike[]; away: BoxPitchingLike[] };
  defense?: { home: Record<string, number>; away: Record<string, number> };
}

/**
 * Who started for one side of a played game. A substitute bats in the slot
 * of the man he replaced, after him, so the first line in each slot is the
 * starter. Positions come from the starting defence; a starter who is not
 * in it was the DH, unless he is the starting pitcher batting for himself.
 */
const playedSide = (
  batting: BoxBattingLike[],
  pitching: BoxPitchingLike[],
  defense: Record<string, number> | undefined,
): SideLineup => {
  const fieldedAt = new Map<number, string>();
  Object.entries(defense ?? {}).forEach(([code, playerId]) =>
    fieldedAt.set(Number(playerId), code),
  );
  const starter = pitching.find((line) => line.gs === 1);
  const seen = new Set<number>();
  const batters: LineupBatter[] = [];
  batting.forEach((line) => {
    const order = line.batting_order ?? 0;
    if (order < 1 || order > 9 || seen.has(order)) return;
    seen.add(order);
    const code = fieldedAt.get(line.player_id) ?? line.pos ?? null;
    batters.push({
      playerId: line.player_id,
      name: line.name,
      order,
      position:
        fieldLabel(code) ??
        (line.player_id === starter?.player_id ? "P" : fieldedAt.size > 0 ? "DH" : null),
    });
  });
  batters.sort((a, b) => a.order - b.order);
  return {
    starter: starter
      ? { playerId: starter.player_id, name: starter.name, throws: null }
      : null,
    batters,
  };
};

/** The lineups both sides started a played game with, from its box score. */
export const playedLineups = (box: BoxScoreLike): GameLineups => ({
  away: playedSide(box.batting.away, box.pitching.away, box.defense?.away),
  home: playedSide(box.batting.home, box.pitching.home, box.defense?.home),
});

interface PreviewSideLike {
  starting_pitcher: {
    player_id: number;
    name: string;
    throws: "L" | "R" | null;
  } | null;
  lineup: { player_id: number; name: string; order: number; position: string | null }[];
}

const previewSide = (side: PreviewSideLike | null): SideLineup => ({
  starter: side?.starting_pitcher
    ? {
        playerId: side.starting_pitcher.player_id,
        name: side.starting_pitcher.name,
        throws: side.starting_pitcher.throws,
      }
    : null,
  batters: (side?.lineup ?? [])
    .map((batter) => ({
      playerId: batter.player_id,
      name: batter.name,
      order: batter.order,
      // Not in the field: the DH, or a pitcher batting for himself.
      position:
        fieldLabel(batter.position) ??
        (batter.player_id === side?.starting_pitcher?.player_id ? "P" : "DH"),
    }))
    .sort((a, b) => a.order - b.order),
});

/** The probable lineups of a game not yet played, from its preview. */
export const probableLineups = (preview: {
  away: PreviewSideLike | null;
  home: PreviewSideLike | null;
}): GameLineups => ({
  away: previewSide(preview.away),
  home: previewSide(preview.home),
});

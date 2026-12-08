import { BaseballService } from "../_services/baseballService";
import {
  BaseballStatType,
  BattingLeaderRow,
  BattingSortField,
  FieldingLeaderRow,
  FieldingSortField,
  PitchingLeaderRow,
  PitchingSortField,
  StatClubResponse,
  StatHighsResponse,
  StatLeadersResponse,
  StatQualifying,
  StatRankingsResponse,
  StatSplitParams,
  StatSplitResponse,
  StatViewParams,
  TeamStatsResponse,
} from "../models/baseball/baseballStatsModels";
import { StatKind } from "../_utility/baseballStats";
import { KeyedLoad, useKeyedLoad } from "./useKeyedLoad";

const NOT_LIVE =
  "This view needs the latest league server update, which is not live yet.";

/** The season, level and part of it (regular or postseason) the page shows. */
export interface BaseballStatScope {
  leagueYearId: number;
  leagueLevel: number;
  statType: BaseballStatType;
}

const viewParams = (scope: BaseballStatScope): StatViewParams => ({
  league_year_id: scope.leagueYearId,
  league_level: scope.leagueLevel,
  stat_type: scope.statType,
});

const scopeKey = (scope: BaseballStatScope | null): string | null =>
  scope && scope.leagueYearId
    ? `${scope.leagueYearId}:${scope.leagueLevel}:${scope.statType}`
    : null;

/** A row of any of the three player leaderboards. */
export type StatLeaderRow = BattingLeaderRow | PitchingLeaderRow | FieldingLeaderRow;

export interface BaseballLeaderQuery {
  kind: StatKind;
  /** The server's sort name and direction. */
  sort: string;
  order: "asc" | "desc";
  teamId?: number | null;
  /** A position code (batting and fielding). */
  position?: string | null;
  role?: "starter" | "reliever" | null;
  /** Plate appearances, innings pitched or innings fielded. */
  minimum?: number;
  page: number;
  /** 0 asks for every row (a download). */
  pageSize: number;
}

export interface BaseballLeaderPage {
  rows: StatLeaderRow[];
  total: number;
  pages: number;
}

/** One request to a player leaderboard. Used by the tables and by downloads. */
export const fetchBaseballLeaders = async (
  scope: BaseballStatScope,
  query: BaseballLeaderQuery,
): Promise<BaseballLeaderPage> => {
  const shared = {
    league_year_id: scope.leagueYearId,
    league_level: scope.leagueLevel,
    stat_type: scope.statType,
    team_id: query.teamId ?? undefined,
    order: query.order,
    page: query.page,
    page_size: query.pageSize,
  };
  if (query.kind === "batting") {
    const answer = await BaseballService.GetBattingLeaders({
      ...shared,
      sort: query.sort as BattingSortField,
      position: query.position ?? undefined,
      min_pa: query.minimum || undefined,
    });
    return { rows: answer.leaders, total: answer.total, pages: answer.pages };
  }
  if (query.kind === "pitching") {
    const answer = await BaseballService.GetPitchingLeaders({
      ...shared,
      sort: query.sort as PitchingSortField,
      role: query.role ?? undefined,
      min_ip: query.minimum || undefined,
    });
    return { rows: answer.leaders, total: answer.total, pages: answer.pages };
  }
  const answer = await BaseballService.GetFieldingLeaders({
    ...shared,
    sort: query.sort as FieldingSortField,
    position_code: query.position ?? undefined,
    min_inn: query.minimum || undefined,
  });
  return { rows: answer.leaders, total: answer.total, pages: answer.pages };
};

/** A page of a player leaderboard. Pass a null query to wait. */
export const useBaseballLeaders = (
  scope: BaseballStatScope,
  query: BaseballLeaderQuery | null,
): KeyedLoad<BaseballLeaderPage> => {
  const key = scopeKey(scope);
  return useKeyedLoad(
    key && query ? `${key}:${JSON.stringify(query)}` : null,
    () => fetchBaseballLeaders(scope, query as BaseballLeaderQuery),
    {
      what: `Baseball stats: ${query?.kind ?? ""} leaderboard`,
      failed: "The statistics could not be loaded. Try again shortly.",
    },
  );
};

/** Every team's batting, pitching and fielding totals at the level. */
export const useBaseballTeamStats = (
  scope: BaseballStatScope | null,
): KeyedLoad<TeamStatsResponse> =>
  useKeyedLoad(
    scopeKey(scope),
    () =>
      BaseballService.GetTeamStats({
        league_year_id: (scope as BaseballStatScope).leagueYearId,
        league_level: (scope as BaseballStatScope).leagueLevel,
        stat_type: (scope as BaseballStatScope).statType,
      }),
    {
      what: "Baseball stats: team totals",
      failed: "The team statistics could not be loaded. Try again shortly.",
    },
  );

/** The top few players in each headline stat. */
export const useBaseballStatLeaders = (
  scope: BaseballStatScope | null,
): KeyedLoad<StatLeadersResponse> =>
  useKeyedLoad(
    scopeKey(scope),
    () => BaseballService.GetStatLeaders(viewParams(scope as BaseballStatScope)),
    {
      what: "Baseball stats: league leaders",
      failed: "The league leaders could not be loaded. Try again shortly.",
      notLive: NOT_LIVE,
    },
  );

/** What qualifies a player for a rate title at the level. */
export const useBaseballQualifying = (
  scope: BaseballStatScope | null,
): KeyedLoad<StatQualifying> =>
  useKeyedLoad(
    scopeKey(scope),
    () => BaseballService.GetStatQualifying(viewParams(scope as BaseballStatScope)),
    {
      what: "Baseball stats: qualifying minimums",
      failed: "The qualifying minimums could not be loaded.",
    },
  );

/** A club's players against the league. Pass a null team to wait. */
export const useBaseballClubStats = (
  scope: BaseballStatScope,
  teamId: number | null,
  category: "batting" | "pitching",
): KeyedLoad<StatClubResponse> => {
  const key = scopeKey(scope);
  return useKeyedLoad(
    key && teamId ? `${key}:${teamId}:${category}` : null,
    () => BaseballService.GetStatClub(viewParams(scope), teamId as number, category),
    {
      what: `Baseball stats: club ${category}`,
      failed: "The club's numbers could not be loaded. Try again shortly.",
      notLive: NOT_LIVE,
    },
  );
};

/** Batting or pitching by month or opponent. Pass null to wait. */
export const useBaseballSplits = (
  scope: BaseballStatScope,
  query: Omit<StatSplitParams, keyof StatViewParams> | null,
): KeyedLoad<StatSplitResponse> => {
  const key = scopeKey(scope);
  return useKeyedLoad(
    key && query ? `${key}:${JSON.stringify(query)}` : null,
    () =>
      BaseballService.GetStatSplits({
        ...viewParams(scope),
        ...(query as Omit<StatSplitParams, keyof StatViewParams>),
      }),
    {
      what: "Baseball stats: splits",
      failed: "The splits could not be loaded. Try again shortly.",
      notLive: NOT_LIVE,
    },
  );
};

/** The best single games of the season, for the league or one team. */
export const useBaseballGameHighs = (
  scope: BaseballStatScope | null,
  teamId: number | null,
): KeyedLoad<StatHighsResponse> => {
  const key = scopeKey(scope);
  return useKeyedLoad(
    key ? `${key}:${teamId ?? "all"}` : null,
    () => BaseballService.GetStatHighs(viewParams(scope as BaseballStatScope), teamId),
    {
      what: "Baseball stats: single-game highs",
      failed: "The season's best games could not be loaded. Try again shortly.",
      notLive: NOT_LIVE,
    },
  );
};

/** Elo, RPI, expected record and power for every team at the level. */
export const useBaseballRankings = (
  scope: BaseballStatScope | null,
): KeyedLoad<StatRankingsResponse> =>
  useKeyedLoad(
    scope && scope.leagueYearId ? `${scope.leagueYearId}:${scope.leagueLevel}` : null,
    () => BaseballService.GetStatRankings(viewParams(scope as BaseballStatScope)),
    {
      what: "Baseball stats: team rankings",
      failed: "The rankings could not be loaded. Try again shortly.",
      notLive: NOT_LIVE,
    },
  );

import { BaseballService } from "../_services/baseballService";
import {
  PlayerAwardsResponse,
  PlayerCareerResponse,
  PlayerGamelogResponse,
  PlayerInjuryHistoryEvent,
  PlayerSplitsResponse,
  PlayerStatsResponse,
} from "../models/baseball/baseballStatsModels";
import { KeyedLoad, useKeyedLoad } from "./useKeyedLoad";

// What the baseball player window and player page load about one player,
// beyond his scouting view. Each takes a null id to wait, so a tab or a
// section can ask only once it is opened.

/** His injuries, newest first: the ones he has now and the ones healed. */
export const useBaseballPlayerInjuries = (
  playerId: number | null,
): KeyedLoad<PlayerInjuryHistoryEvent[]> =>
  useKeyedLoad(
    playerId ? String(playerId) : null,
    async () =>
      (await BaseballService.GetPlayerInjuryHistory({ player_id: playerId as number })).events ?? [],
    {
      what: "Baseball player: injury history",
      failed: "His injuries could not be loaded. Try again shortly.",
    },
  );

export const useBaseballPlayerAwards = (
  playerId: number | null,
): KeyedLoad<PlayerAwardsResponse> =>
  useKeyedLoad(
    playerId ? String(playerId) : null,
    () => BaseballService.GetPlayerAwards(playerId as number),
    {
      what: "Baseball player: awards",
      failed: "His awards could not be loaded. Try again shortly.",
    },
  );

/** Every season's totals by team: batting, pitching, fielding, and the postseason's. */
export const useBaseballPlayerStats = (
  playerId: number | null,
): KeyedLoad<PlayerStatsResponse> =>
  useKeyedLoad(
    playerId ? String(playerId) : null,
    () => BaseballService.GetPlayerStats(playerId as number, {}),
    {
      what: "Baseball player: season statistics",
      failed: "His statistics could not be loaded. Try again shortly.",
    },
  );

/** His career by season, with a totals row. */
export const useBaseballPlayerCareer = (
  playerId: number | null,
): KeyedLoad<PlayerCareerResponse> =>
  useKeyedLoad(
    playerId ? String(playerId) : null,
    () => BaseballService.GetPlayerCareer(playerId as number),
    {
      what: "Baseball player: career",
      failed: "His career could not be loaded. Try again shortly.",
    },
  );

/** Every game of one season. */
export const useBaseballPlayerGamelog = (
  playerId: number | null,
  leagueYearId: number | null,
): KeyedLoad<PlayerGamelogResponse> =>
  useKeyedLoad(
    playerId && leagueYearId ? `${playerId}:${leagueYearId}` : null,
    () => BaseballService.GetPlayerGamelog(playerId as number, leagueYearId as number),
    {
      what: "Baseball player: game log",
      failed: "His game log could not be loaded. Try again shortly.",
    },
  );

/** One season cut by month, opponent, and home or away. */
export const useBaseballPlayerSplits = (
  playerId: number | null,
  leagueYearId: number | null,
): KeyedLoad<PlayerSplitsResponse> =>
  useKeyedLoad(
    playerId && leagueYearId ? `${playerId}:${leagueYearId}` : null,
    () => BaseballService.GetPlayerSplits(playerId as number, leagueYearId as number),
    {
      what: "Baseball player: splits",
      failed: "His splits could not be loaded. Try again shortly.",
    },
  );

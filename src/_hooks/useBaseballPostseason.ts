import { useKeyedLoad } from "./useKeyedLoad";
import { BaseballService } from "../_services/baseballService";
import {
  AllStarResultsResponse,
  PendingGame,
  PlayoffBracketResponse,
  SpecialEvent,
  WBCRostersResponse,
  WBCTeam,
} from "../models/baseball/baseballEventModels";

export interface PostseasonLoad<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

/**
 * Loads one thing and reloads it when `key` changes. A null key waits.
 * `what` names it in the log; `failed` is what the user is told.
 */
const useLoad = <T,>(
  key: string | null,
  load: () => Promise<T>,
  what: string,
  failed: string,
): PostseasonLoad<T> =>
  useKeyedLoad(key, load, { what: `Baseball postseason: ${what}`, failed });

/** Each season's events (All-Star, WBC, playoffs by level), keyed by league year id. */
export const useBaseballSpecialEvents = (
  leagueYearIds: number[],
): PostseasonLoad<Record<number, SpecialEvent[]>> =>
  useLoad(
    leagueYearIds.length ? leagueYearIds.join(",") : null,
    async () => {
      const answers = await Promise.all(
        leagueYearIds.map((id) => BaseballService.GetSpecialEvents(id)),
      );
      return Object.fromEntries(
        leagueYearIds.map((id, index) => [id, answers[index].events ?? []]),
      );
    },
    "special events",
    "The season's events could not be loaded. Try again shortly.",
  );

/** A level's bracket for a season. A null season waits. */
export const useBaseballBracket = (
  leagueYearId: number | null,
  leagueLevel: number,
): PostseasonLoad<PlayoffBracketResponse> =>
  useLoad(
    leagueYearId ? `${leagueYearId}:${leagueLevel}` : null,
    () => BaseballService.GetPlayoffBracket(leagueYearId as number, leagueLevel),
    "bracket",
    "The bracket could not be loaded. Try again shortly.",
  );

/** The postseason games still to be played at a level. */
export const useBaseballPendingPlayoffGames = (
  leagueYearId: number | null,
  leagueLevel: number,
): PostseasonLoad<PendingGame[]> =>
  useLoad(
    leagueYearId ? `${leagueYearId}:${leagueLevel}` : null,
    async () =>
      (await BaseballService.GetPendingPlayoffGames(leagueYearId as number, leagueLevel))
        .games ?? [],
    "pending games",
    "The games still to play could not be loaded.",
  );

/** An All-Star Game's rosters and result. A null event waits. */
export const useBaseballAllStar = (
  eventId: number | null,
): PostseasonLoad<AllStarResultsResponse> =>
  useLoad(
    eventId ? String(eventId) : null,
    () => BaseballService.GetAllStarResults(eventId as number),
    "All-Star Game",
    "The All-Star Game could not be loaded. Try again shortly.",
  );

/** A World Baseball Classic's teams and pool records. */
export const useBaseballWbcTeams = (
  eventId: number | null,
): PostseasonLoad<WBCTeam[]> =>
  useLoad(
    eventId ? String(eventId) : null,
    async () => (await BaseballService.GetWBCTeams(eventId as number)).teams ?? [],
    "WBC teams",
    "The World Baseball Classic could not be loaded. Try again shortly.",
  );

/** A World Baseball Classic's rosters by country. Pass null until wanted. */
export const useBaseballWbcRosters = (
  eventId: number | null,
): PostseasonLoad<WBCRostersResponse> =>
  useLoad(
    eventId ? String(eventId) : null,
    () => BaseballService.GetWBCRosters(eventId as number),
    "WBC rosters",
    "The rosters could not be loaded. Try again shortly.",
  );

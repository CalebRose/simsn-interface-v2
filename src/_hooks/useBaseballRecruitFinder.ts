import { useCallback, useEffect, useState } from "react";
import { BaseballService } from "../_services/baseballService";
import {
  FinderFilters,
  SavedSearch,
  readSavedSearches,
  savedSearchKey,
  withSavedSearch,
  withoutSavedSearch,
} from "../_utility/baseballRecruitFinder";
import type {
  RecruitFinderResponse,
  RosterNeeds,
} from "../models/baseball/baseballRecruitFinderModels";
import { KeyedLoad, useKeyedLoad } from "./useKeyedLoad";

const NOT_LIVE = "The recruit finder needs the latest league server update, which is not live yet.";

/**
 * A page of the recruit pool for a search. `query` is the finder's query
 * string; `version` reads it again after the program changes something
 * (its board, a pass, a scouting action). The last page stays up while the
 * next one loads.
 */
export const useRecruitFinder = (
  orgId: number | null,
  leagueYearId: number,
  query: string,
  version: number,
): KeyedLoad<RecruitFinderResponse> =>
  useKeyedLoad(
    orgId && leagueYearId ? `${orgId}:${leagueYearId}:${query}:${version}` : null,
    () => BaseballService.GetRecruitFinder(orgId as number, leagueYearId, query),
    {
      what: "Baseball recruit finder",
      failed: "The recruits could not be loaded. Try again shortly.",
      notLive: NOT_LIVE,
    },
  );

/** The program's roster by position and class. */
export const useRosterNeeds = (
  orgId: number | null,
  leagueYearId: number,
): KeyedLoad<RosterNeeds> =>
  useKeyedLoad(
    orgId && leagueYearId ? `needs:${orgId}:${leagueYearId}` : null,
    () => BaseballService.GetRosterNeeds(orgId as number, leagueYearId),
    {
      what: "Baseball recruit finder: roster needs",
      failed: "Your roster could not be loaded.",
      notLive: NOT_LIVE,
    },
  );

/**
 * A program's saved searches, kept in this browser. A browser that refuses
 * storage (private mode) simply keeps none; the failure is logged.
 */
export const useSavedRecruitSearches = (orgId: number | null) => {
  const [searches, setSearches] = useState<SavedSearch[]>([]);

  useEffect(() => {
    if (!orgId) return;
    try {
      setSearches(readSavedSearches(window.localStorage.getItem(savedSearchKey(orgId))));
    } catch (cause: unknown) {
      console.error("Baseball recruit finder: reading saved searches failed", cause);
      setSearches([]);
    }
  }, [orgId]);

  const store = useCallback(
    (next: SavedSearch[]): boolean => {
      setSearches(next);
      if (!orgId) return false;
      try {
        window.localStorage.setItem(savedSearchKey(orgId), JSON.stringify(next));
        return true;
      } catch (cause: unknown) {
        console.error("Baseball recruit finder: saving searches failed", cause);
        return false;
      }
    },
    [orgId],
  );

  return {
    searches,
    /** Saves the search under a name; false when the browser would not keep it. */
    save: (name: string, filters: FinderFilters) =>
      store(withSavedSearch(searches, name, filters)),
    remove: (name: string) => store(withoutSavedSearch(searches, name)),
  };
};

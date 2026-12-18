import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../_helper/fetchHelper";
import { BaseballService } from "../_services/baseballService";
import {
  LeagueContextResponse,
  ProBoardPlayer,
  ProBoardQuery,
  ProBoardResponse,
} from "../models/baseball/baseballScoutingBoardModels";

const NOT_LIVE =
  "This needs the latest league server update, which is not live yet.";

const message = (cause: unknown, fallback: string): string =>
  cause instanceof ApiError && cause.status === 404 ? NOT_LIVE : fallback;

export interface BaseballProBoard {
  response: ProBoardResponse | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * One page of the pro scouting board for a query, fetched again whenever the
 * query changes. Pass null to wait. `queryKey` must name everything in the
 * query. The page shown stays up while the next one loads.
 */
export const useBaseballProBoard = (
  query: ProBoardQuery | null,
  queryKey: string,
): BaseballProBoard => {
  const [response, setResponse] = useState<ProBoardResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!query) return;
    let current = true;
    setLoading(true);
    BaseballService.GetProBoard(query)
      .then((answer) => {
        if (!current) return;
        setResponse(answer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball pro scouting: board (${queryKey}) failed`, cause);
        if (!current) return;
        setResponse(null);
        setError(message(cause, "Players could not be loaded. Try again shortly."));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
    // The key stands for the query, which is a new object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { response, loading, error, reload };
};

/** The named players as the board shows them, in the order given. */
export const useBaseballProBoardPlayers = (
  orgId: number | null,
  playerIds: number[],
  statsLeagueYearId: number,
) => {
  const [players, setPlayers] = useState<ProBoardPlayer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const idsKey = playerIds.join(",");

  useEffect(() => {
    if (!orgId || idsKey === "") {
      setPlayers([]);
      return;
    }
    let current = true;
    setLoading(true);
    BaseballService.GetProBoardPlayers(
      orgId,
      idsKey.split(",").map(Number),
      statsLeagueYearId || undefined,
    )
      .then((answer) => {
        if (!current) return;
        setPlayers(answer.players);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball pro scouting: players ${idsKey} failed`, cause);
        if (current) setError(message(cause, "Those players could not be loaded."));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, idsKey, statsLeagueYearId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { players, loading, error, reload };
};

/** What a typical player at each position of a level looks like. */
export const useBaseballLeagueContext = (
  orgId: number | null,
  level: number,
  statsLeagueYearId: number,
  enabled: boolean,
) => {
  const [context, setContext] = useState<LeagueContextResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orgId || !enabled) return;
    let current = true;
    setLoading(true);
    BaseballService.GetLeagueContext(orgId, level, statsLeagueYearId || undefined)
      .then((answer) => {
        if (!current) return;
        setContext(answer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball pro scouting: league context for level ${level} failed`, cause);
        if (!current) return;
        setContext(null);
        setError(message(cause, "League context could not be loaded."));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, level, statsLeagueYearId, enabled]);

  return { context, loading, error };
};

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../_helper/fetchHelper";
import { BaseballService } from "../_services/baseballService";
import {
  IFABoardResponse,
  IFAHistoryEntry,
  IFAOrgOffer,
  IFAPoolRow,
  IFAProspectQuery,
  IFAProspectsResponse,
} from "../models/baseball/baseballIFAModels";

const BOARD_FAILED = "International signing could not be loaded. Try again shortly.";

export interface BaseballIFABoard {
  /** The window, the club's pool, the rules and every live auction. */
  board: IFABoardResponse | null;
  /** Every offer the club has made this window, whatever became of it. */
  offers: IFAOrgOffer[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** A club's view of the signing window. Pass a null org to wait. */
export const useBaseballIFABoard = (
  orgId: number | null,
  leagueYearId: number,
): BaseballIFABoard => {
  const [board, setBoard] = useState<IFABoardResponse | null>(null);
  const [offers, setOffers] = useState<IFAOrgOffer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    setLoading(true);
    Promise.all([
      BaseballService.GetIFABoard(leagueYearId, orgId),
      BaseballService.GetIFAOrgOffers(orgId, leagueYearId),
    ])
      .then(([boardAnswer, offersAnswer]) => {
        if (!current) return;
        setBoard(boardAnswer);
        setOffers(offersAnswer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(
          `Baseball IFA: board for org ${orgId}, league year ${leagueYearId} failed`,
          cause,
        );
        if (current) setError(BOARD_FAILED);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { board, offers, loading, error, reload };
};

export interface BaseballIFAProspects {
  response: IFAProspectsResponse | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * One page of prospects for a query, fetched again whenever the query
 * changes. Pass null to wait. `queryKey` must name everything in the query.
 */
export const useBaseballIFAProspects = (
  query: IFAProspectQuery | null,
  queryKey: string,
): BaseballIFAProspects => {
  const [response, setResponse] = useState<IFAProspectsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!query) return;
    let current = true;
    setLoading(true);
    BaseballService.GetIFAProspects(query)
      .then((answer) => {
        if (!current) return;
        setResponse(answer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball IFA: prospects (${queryKey}) failed`, cause);
        if (!current) return;
        setResponse(null);
        setError(
          cause instanceof ApiError && cause.status === 404
            ? "The prospects list needs the latest league server update, which is not live yet."
            : "Prospects could not be loaded. Try again shortly.",
        );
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

export interface BaseballIFALeague {
  pools: IFAPoolRow[];
  history: IFAHistoryEntry[];
  loading: boolean;
  error: string | null;
}

/** Every club's pool and the window's finished auctions. */
export const useBaseballIFALeague = (
  leagueYearId: number,
  enabled: boolean,
): BaseballIFALeague => {
  const [pools, setPools] = useState<IFAPoolRow[]>([]);
  const [history, setHistory] = useState<IFAHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !leagueYearId) return;
    let current = true;
    setLoading(true);
    Promise.all([
      BaseballService.GetIFAPools(leagueYearId),
      BaseballService.GetIFAHistory(leagueYearId),
    ])
      .then(([poolsAnswer, historyAnswer]) => {
        if (!current) return;
        setPools(poolsAnswer);
        setHistory(historyAnswer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball IFA: league pools and signings for league year ${leagueYearId} failed`, cause);
        if (current) setError("Pools and signings could not be loaded. Try again shortly.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [leagueYearId, enabled]);

  return { pools, history, loading, error };
};

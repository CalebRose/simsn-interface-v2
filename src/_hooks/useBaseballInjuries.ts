import { useCallback, useEffect, useState } from "react";
import { BaseballService } from "../_services/baseballService";
import {
  InjuryHistoryParams,
  InjuryHistoryResponse,
  InjuryReportItem,
} from "../models/baseball/baseballStatsModels";

const LOAD_FAILED = "The injury report could not be loaded. Try again shortly.";

export interface BaseballInjuryReport {
  injuries: InjuryReportItem[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Everyone hurt today, for one organisation or (with no org) every club.
 * Not filtered by season: an injury carries over into the next one.
 * Pass `enabled: false` to wait.
 */
export const useBaseballInjuryReport = (
  orgId: number | null,
  enabled = true,
): BaseballInjuryReport => {
  const [injuries, setInjuries] = useState<InjuryReportItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    setLoading(true);
    setError(null);
    BaseballService.GetInjuries(orgId ? { org_id: orgId } : {})
      .then((response) => {
        if (current) setInjuries(response.injuries);
      })
      .catch((cause: unknown) => {
        console.error(
          `Baseball injuries: report for ${orgId ? `org ${orgId}` : "the league"} failed`,
          cause,
        );
        if (current) setError(LOAD_FAILED);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, enabled, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { injuries, loading, error, reload };
};

export interface BaseballInjuryHistory {
  /** The API's answer for the current query; null until it arrives. */
  response: InjuryHistoryResponse | null;
  loading: boolean;
  error: string | null;
}

/**
 * Injury history for a query, fetched again whenever the query changes.
 * Pass null to wait. `queryKey` must name everything in the query.
 */
export const useBaseballInjuryHistory = (
  query: InjuryHistoryParams | null,
  queryKey: string,
): BaseballInjuryHistory => {
  const [response, setResponse] = useState<InjuryHistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!query) return;
    let current = true;
    setLoading(true);
    setError(null);
    BaseballService.GetInjuryHistory(query)
      .then((answer) => {
        if (current) setResponse(answer);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball injuries: history (${queryKey}) failed`, cause);
        if (current) {
          setResponse(null);
          setError("Injury history could not be loaded. Try again shortly.");
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
    // The key stands for the query, which is a new object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  return { response, loading, error };
};

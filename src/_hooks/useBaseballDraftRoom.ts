import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../_helper/fetchHelper";
import { BaseballService } from "../_services/baseballService";
import {
  BaseballDraftPick,
  DraftPlanPreview,
  DraftPlanResponse,
  DraftProspect,
  DraftProspectQuery,
  DraftProspectsResponse,
  DraftTradeProposal,
  SetDraftPlanRequest,
} from "../models/baseball/baseballDraftModels";

const NOT_LIVE =
  "This needs the latest league server update, which is not live yet.";

const failure = (cause: unknown, fallback: string): string => {
  if (cause instanceof ApiError && cause.status === 404) return NOT_LIVE;
  if (cause instanceof ApiError && cause.status === 400 && cause.message) return cause.message;
  return fallback;
};

export interface BaseballDraftPlan {
  /** The club's autopilot switch, plan and board. Null until loaded. */
  response: DraftPlanResponse | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  /**
   * Change the plan, the board or the autopilot switch. Resolves to an
   * error message, or null when it saved.
   */
  save: (changes: Omit<SetDraftPlanRequest, "league_year_id" | "org_id">) => Promise<string | null>;
  /** Counts every successful save, for views that depend on the plan. */
  version: number;
}

/** A club's draft plan. Pass a null org to wait. */
export const useBaseballDraftPlan = (
  orgId: number | null,
  leagueYearId: number,
): BaseballDraftPlan => {
  const [response, setResponse] = useState<DraftPlanResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    setLoading(true);
    BaseballService.GetDraftPlan(orgId, leagueYearId)
      .then((answer) => {
        if (!current) return;
        setResponse(answer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball draft: plan for org ${orgId}, year ${leagueYearId} failed`, cause);
        if (current) setError(failure(cause, "Your draft plan could not be loaded. Try again shortly."));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const save = useCallback(
    async (changes: Omit<SetDraftPlanRequest, "league_year_id" | "org_id">) => {
      if (!orgId || !leagueYearId) return "You do not run a club in this draft.";
      try {
        const answer = await BaseballService.SetDraftPlan({
          league_year_id: leagueYearId,
          org_id: orgId,
          ...changes,
        });
        // The needs a plan can name come only with the first read.
        setResponse((before) => ({ ...answer, needs: answer.needs ?? before?.needs }));
        setVersion((count) => count + 1);
        return null;
      } catch (cause: unknown) {
        console.error(`Baseball draft: saving the plan for org ${orgId} failed`, cause);
        return failure(cause, "That could not be saved. Try again shortly.");
      }
    },
    [orgId, leagueYearId],
  );

  return { response, loading, error, reload, save, version };
};

export interface Loaded<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Runs a read again whenever `key` changes, keeping the last answer while
 * the next one loads. Pass a null key to wait.
 */
const useLoaded = <T>(
  key: string | null,
  read: () => Promise<T>,
  what: string,
  fallback: string,
): Loaded<T> => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let current = true;
    setLoading(true);
    read()
      .then((answer) => {
        if (!current) return;
        setData(answer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball draft: ${what} (${key}) failed`, cause);
        if (current) setError(failure(cause, fallback));
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
    // The key stands for everything the read depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reloadKey]);

  const reload = useCallback(() => setReloadKey((count) => count + 1), []);
  return { data, loading, error, reload };
};

/** One page of the pool as the club's scouts see it. Null query to wait. */
export const useBaseballDraftProspects = (
  query: DraftProspectQuery | null,
  refreshKey: string | number = "",
): Loaded<DraftProspectsResponse> =>
  useLoaded(
    query ? `${JSON.stringify(query)}|${refreshKey}` : null,
    () => BaseballService.GetDraftProspects(query as DraftProspectQuery),
    "prospects",
    "Prospects could not be loaded. Try again shortly.",
  );

/** The players on a board, as the club sees them, in board order. */
export const useBaseballDraftBoardPlayers = (
  orgId: number | null,
  leagueYearId: number,
  playerIds: number[],
  refreshKey: string | number = "",
): Loaded<DraftProspect[]> =>
  useLoaded(
    orgId && leagueYearId ? `${orgId}|${leagueYearId}|${playerIds.join(",")}|${refreshKey}` : null,
    () => BaseballService.GetDraftProspectsById(leagueYearId, orgId as number, playerIds),
    "board players",
    "Your board could not be loaded. Try again shortly.",
  );

/** What the club's next automatic picks would be as things stand. */
export const useBaseballDraftPreview = (
  orgId: number | null,
  leagueYearId: number,
  count: number,
  refreshKey: string | number = "",
): Loaded<DraftPlanPreview> =>
  useLoaded(
    orgId && leagueYearId ? `${orgId}|${leagueYearId}|${count}|${refreshKey}` : null,
    () => BaseballService.GetDraftPlanPreview(orgId as number, leagueYearId, count),
    "plan preview",
    "The preview could not be loaded. Try again shortly.",
  );

/** A club's own picks, with what each player asks to sign. */
export const useBaseballDraftOrgPicks = (
  orgId: number | null,
  leagueYearId: number,
  refreshKey: string | number = "",
): Loaded<BaseballDraftPick[]> =>
  useLoaded(
    orgId && leagueYearId ? `${orgId}|${leagueYearId}|${refreshKey}` : null,
    () => BaseballService.GetOrgPicks(orgId as number, leagueYearId),
    "club picks",
    "Your picks could not be loaded. Try again shortly.",
  );

/** Pick-for-pick trade proposals the club has made or received. */
export const useBaseballDraftTradeProposals = (
  orgId: number | null,
  leagueYearId: number,
  refreshKey: string | number = "",
): Loaded<DraftTradeProposal[]> =>
  useLoaded(
    orgId && leagueYearId ? `${orgId}|${leagueYearId}|${refreshKey}` : null,
    () => BaseballService.GetDraftTradeProposals(orgId as number, leagueYearId),
    "pick trades",
    "Pick trades could not be loaded. Try again shortly.",
  );

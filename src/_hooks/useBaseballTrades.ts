import { useCallback, useEffect, useState } from "react";
import { BaseballService } from "../_services/baseballService";
import { normalizePlayer } from "../_utility/baseballHelpers";
import { Player } from "../models/baseball/baseballModels";
import { TradeProposal } from "../models/baseball/baseballTradeModels";
import { RosterLevelStatus } from "../models/baseball/baseballTransactionModels";

const PROPOSAL_LIMIT = 200;
const LEAGUE_LIMIT = 100;

export interface BaseballTradeProposals {
  /** Every proposal the club made or received, newest first. */
  proposals: TradeProposal[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/** A club's trade proposals. Pass a null org to wait. */
export const useBaseballTradeProposals = (
  orgId: number | null,
): BaseballTradeProposals => {
  const [proposals, setProposals] = useState<TradeProposal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orgId) return;
    let current = true;
    setLoading(true);
    BaseballService.GetTradeProposals(orgId, undefined, PROPOSAL_LIMIT)
      .then((answer) => {
        if (!current) return;
        setProposals(answer.proposals ?? []);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball trades: proposals for org ${orgId} failed`, cause);
        if (current) setError("Your trade proposals could not be loaded. Try again shortly.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { proposals, loading, error, reload };
};

/** The league's completed trades, newest first. Asked for only when enabled. */
export const useBaseballLeagueTrades = (enabled: boolean) => {
  const [trades, setTrades] = useState<TradeProposal[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    setLoading(true);
    BaseballService.GetAllTradeProposals("executed", LEAGUE_LIMIT)
      .then((answer) => {
        if (!current) return;
        setTrades(answer.proposals ?? []);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error("Baseball trades: the league's completed trades failed to load", cause);
        if (current) setError("Completed trades could not be loaded. Try again shortly.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [enabled]);

  return { trades, loading, error };
};

export interface BaseballTradeRoster {
  /** Everyone in the organisation, as the viewing club's scouts see them. */
  players: Player[];
  /** The organisation's player count and limits at each level. */
  levels: RosterLevelStatus[];
  loading: boolean;
  error: string | null;
  /** Fetches the roster again, keeping the one shown until it arrives. */
  reload: () => void;
}

/**
 * One organisation's players and roster counts, for building a trade with
 * it. Ratings are those the viewing club is allowed to see, so call
 * `reload` after the club scouts someone. Pass a null org to wait.
 */
export const useBaseballTradeRoster = (
  orgId: number | null,
  viewingOrgId: number | null,
): BaseballTradeRoster => {
  const [state, setState] = useState<{
    orgId: number;
    players: Player[];
    levels: RosterLevelStatus[];
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orgId || !viewingOrgId) return;
    let current = true;
    setLoading(true);
    setError(null);
    Promise.all([
      BaseballService.GetBootstrapLandingData(orgId, viewingOrgId),
      BaseballService.GetRosterStatus(orgId),
    ])
      .then(([bootstrap, levels]) => {
        if (!current) return;
        const players = Object.values(bootstrap.RosterMap ?? {})
          .flat()
          .map(normalizePlayer);
        setState({ orgId, players, levels });
      })
      .catch((cause: unknown) => {
        console.error(`Baseball trades: roster for org ${orgId} failed`, cause);
        if (current) setError("That club's roster could not be loaded. Try again shortly.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, viewingOrgId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  // A roster still held from the club picked before is not this club's.
  // A reload of the same club keeps showing it, so the table does not blink.
  const ready = state !== null && state.orgId === orgId;
  return {
    players: ready ? state.players : [],
    levels: ready ? state.levels : [],
    loading: !ready && (loading || (Boolean(orgId) && !error)),
    error,
    reload,
  };
};

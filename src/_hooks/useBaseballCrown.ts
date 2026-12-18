import { useEffect, useSyncExternalStore } from "react";
import { ApiError } from "../_helper/fetchHelper";
import { BaseballService } from "../_services/baseballService";
import {
  ChampionCrown,
  ChampionCrownResponse,
} from "../models/baseball/baseballStatsModels";

// The reigning World Series champions' crown. The league server says whose
// it is, whether the club shows it, and which players wear it (they earned
// the ring and are still on the club's MLB roster), so a face only has to
// look its player up. It is read once and kept for the visit: it changes
// when the club flips its switch here, or with a roster move or new artwork,
// which the next visit picks up.

export interface BaseballCrownState {
  /** "idle" before the first read; "failed" when the read did not work. */
  status: "idle" | "loading" | "ready" | "failed";
  /** False until the league server has the crown set up. */
  installed: boolean;
  crown: ChampionCrown | null;
}

let state: BaseballCrownState = { status: "idle", installed: false, crown: null };
const listeners = new Set<() => void>();

const setState = (next: BaseballCrownState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getState = () => state;

const accept = (response: ChampionCrownResponse) =>
  setState({
    status: "ready",
    installed: response.installed,
    crown: response.crown,
  });

const load = () => {
  if (state.status === "loading" || state.status === "ready") return;
  setState({ ...state, status: "loading" });
  BaseballService.GetChampionCrown()
    .then(accept)
    .catch((error: unknown) => {
      // A league server from before the crown has no such address: that is
      // "no crown", not a failure.
      if (error instanceof ApiError && error.status === 404) {
        setState({ status: "ready", installed: false, crown: null });
        return;
      }
      // The crown is decoration, so a face goes without it and nothing is
      // shown; the next view to need it asks again.
      console.error("Baseball crown: could not load the champions' crown", error);
      setState({ status: "failed", installed: false, crown: null });
    });
};

/** The reigning champions' crown, read on first use. */
export const useBaseballCrown = (): BaseballCrownState => {
  useEffect(load, []);
  return useSyncExternalStore(subscribe, getState);
};

/**
 * The crown artwork to draw over a player's face, or null: the champion club
 * has it switched on and he is one of the players who wear it.
 */
export const useBaseballCrownFor = (
  playerId: number | null | undefined,
): string | null => {
  const { crown } = useBaseballCrown();
  if (!playerId || !crown?.enabled || !crown.image) return null;
  if (!crown.player_ids.includes(playerId)) return null;
  return BaseballService.ChampionCrownImageUrl(crown.image.path);
};

/**
 * The champion club switches its crown on or off. Rejects when the league
 * server refuses, so the caller can say why.
 */
export const setBaseballCrownDisplay = async (
  orgId: number,
  enabled: boolean,
): Promise<void> => {
  accept(await BaseballService.SetChampionCrownDisplay(orgId, enabled));
};

import { useCallback, useEffect, useMemo, useState } from "react";
import { BaseballService } from "../_services/baseballService";
import {
  FamiliarityPosition,
  PracticePlayer,
  PracticeResponse,
} from "../models/baseball/baseballPracticeModels";

export interface BaseballPractice {
  /** The organisation's players with their picks and familiarity; null until loaded. */
  practice: PracticeResponse | null;
  /** One player's row, or undefined when the organisation does not hold him. */
  playerFor: (playerId: number) => PracticePlayer | undefined;
  /**
   * A player's familiarity at one position. Undefined when familiarity is
   * not known (not loaded, not installed, or not this organisation's player);
   * null when he has none there at all.
   */
  familiarityAt: (
    playerId: number,
    positionCode: string,
  ) => FamiliarityPosition | null | undefined;
  loading: boolean;
  /** A failed load's message; familiarity is then simply not shown. */
  error: string | null;
  reload: () => void;
}

/**
 * An organisation's practice picks and positional familiarity, for the
 * pages that show or edit them (gameplan, practice, roster).
 */
export const useBaseballPractice = (
  orgId: number | null | undefined,
  leagueYearId?: number | null,
): BaseballPractice => {
  const [practice, setPractice] = useState<PracticeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orgId) return;
    let current = true;
    setLoading(true);
    setError(null);
    BaseballService.GetPractice(orgId, leagueYearId ?? undefined)
      .then((response) => {
        if (current) setPractice(response);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball practice: org ${orgId} failed to load`, cause);
        if (current) {
          setError("Positional familiarity could not be loaded.");
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, reloadKey]);

  const byPlayer = useMemo(() => {
    const map = new Map<number, PracticePlayer>();
    if (practice?.installed) {
      for (const player of practice.players) map.set(player.player_id, player);
    }
    return map;
  }, [practice]);

  const playerFor = useCallback(
    (playerId: number) => byPlayer.get(playerId),
    [byPlayer],
  );
  const familiarityAt = useCallback(
    (playerId: number, positionCode: string) => {
      const player = byPlayer.get(playerId);
      if (!player) return undefined;
      return (
        player.positions.find(
          (position) => position.position_code === positionCode,
        ) ?? null
      );
    },
    [byPlayer],
  );
  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { practice, playerFor, familiarityAt, loading, error, reload };
};

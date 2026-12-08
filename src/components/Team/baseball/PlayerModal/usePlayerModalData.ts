import { Dispatch, SetStateAction, useCallback, useEffect, useState } from "react";
import { BaseballService } from "../../../../_services/baseballService";
import type {
  ScoutingPlayerResponse,
  ScoutingBudget,
  ScoutingActionRequest,
  ScoutingActionType,
} from "../../../../models/baseball/baseballScoutingModels";
import type { FAPlayerDetailResponse } from "../../../../models/baseball/baseballFreeAgencyModels";
import type { IFAAuctionDetail } from "../../../../models/baseball/baseballIFAModels";
import { useSnackbar } from "notistack";

export type PlayerModalContext = "scouting" | "freeAgency" | "ifa";

interface UsePlayerModalDataOptions {
  playerId: number;
  orgId: number;
  leagueYearId: number;
  isOpen: boolean;
  context: PlayerModalContext;
  auctionId?: number;
  scoutingBudget?: ScoutingBudget | null;
  onBudgetChanged?: () => void;
  onScouted?: (detail: FAPlayerDetailResponse) => void;
  /** Tab to show each time the modal opens (default: keep the last one). */
  initialTab?: string;
}

export interface PlayerModalData {
  player: ScoutingPlayerResponse | null;
  faDetail: FAPlayerDetailResponse | null;
  ifaDetail: IFAAuctionDetail | null;
  isLoading: boolean;
  /** Set when the player could not be loaded at all. */
  loadError: string | null;
  isUnlocking: boolean;
  scoutingAction: string | null;
  selectedTab: string;
  setSelectedTab: Dispatch<SetStateAction<string>>;
  handleUnlock: (actionType: string) => Promise<void>;
  handleScoutFA: (
    actionType: "pro_attrs_precise" | "pro_potential_precise",
  ) => Promise<void>;
}

export function usePlayerModalData({
  playerId,
  orgId,
  leagueYearId,
  isOpen,
  context,
  auctionId,
  scoutingBudget,
  onBudgetChanged,
  onScouted,
  initialTab,
}: UsePlayerModalDataOptions): PlayerModalData {
  const { enqueueSnackbar } = useSnackbar();

  const [player, setPlayer] = useState<ScoutingPlayerResponse | null>(null);
  const [faDetail, setFaDetail] = useState<FAPlayerDetailResponse | null>(null);
  const [ifaDetail, setIfaDetail] = useState<IFAAuctionDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [scoutingAction, setScoutingAction] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState("Attributes");

  // Fetch player data on open
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    setSelectedTab(context === "ifa" ? "Auction" : "Attributes");

    if (context === "ifa") {
      if (!auctionId) return;
      BaseballService.GetIFAAuctionDetail(auctionId, orgId)
        .then((data) => {
          if (!cancelled) setIfaDetail(data);
        })
        .catch((err: unknown) => {
          console.error(`Player window: auction ${auctionId} failed`, err);
          if (!cancelled) {
            setLoadError("The auction could not be loaded. Try again shortly.");
            enqueueSnackbar("Failed to load auction detail", {
              variant: "error",
            });
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    } else if (context === "freeAgency") {
      if (!playerId) return;
      // Fetch FA detail and scouting data independently so the modal can
      // render the FA-only view as soon as faDetail arrives, then upgrade
      // to the full tabbed view once scouting data loads.
      BaseballService.GetFAPlayerDetail(playerId, orgId, leagueYearId)
        .then((faData) => {
          if (!cancelled) {
            setFaDetail(faData);
            setIsLoading(false);
          }
        })
        .catch((err: unknown) => {
          console.error(`Player window: free agent ${playerId} failed`, err);
          if (!cancelled) {
            setLoadError("This player could not be loaded. Try again shortly.");
            setIsLoading(false);
            enqueueSnackbar("Failed to load player", { variant: "error" });
          }
        });
      BaseballService.GetScoutedPlayer(playerId, orgId, leagueYearId)
        .then((playerData) => {
          if (!cancelled) {
            setPlayer(playerData);
            setIsLoading(false);
          }
        })
        .catch((err: unknown) => {
          // The free agency record alone still makes a window.
          console.error(`Player window: scouting view of free agent ${playerId} failed`, err);
        });
    } else {
      if (!playerId) return;
      BaseballService.GetScoutedPlayer(playerId, orgId, leagueYearId)
        .then((data) => {
          if (!cancelled) setPlayer(data);
        })
        .catch((err: unknown) => {
          console.error(`Player window: player ${playerId} for org ${orgId} failed`, err);
          if (!cancelled) {
            setLoadError("This player could not be loaded. Try again shortly.");
            enqueueSnackbar("Failed to load player", { variant: "error" });
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, playerId, orgId, leagueYearId, context, auctionId, enqueueSnackbar]);

  // Reset on close
  useEffect(() => {
    if (!isOpen) {
      setPlayer(null);
      setFaDetail(null);
      setIfaDetail(null);
    }
  }, [isOpen]);

  // Open on the caller's tab (e.g. Awards from the awards history page).
  useEffect(() => {
    if (isOpen && initialTab) setSelectedTab(initialTab);
  }, [isOpen, initialTab, playerId]);

  // Scouting unlock handler (for scouting context)
  const handleUnlock = useCallback(
    async (actionType: string) => {
      setIsUnlocking(true);
      try {
        const dto: ScoutingActionRequest = {
          org_id: orgId,
          league_year_id: leagueYearId,
          player_id: playerId,
          action_type: actionType as ScoutingActionType,
        };
        const res = await BaseballService.PerformScoutingAction(dto);
        if (res.status === "unlocked") {
          enqueueSnackbar(
            `Unlocked! (${res.points_spent} pts spent, ${res.points_remaining} remaining)`,
            { variant: "success", autoHideDuration: 3000 },
          );
        } else {
          enqueueSnackbar("Already unlocked", {
            variant: "info",
            autoHideDuration: 2000,
          });
        }
        onBudgetChanged?.();
        const updated = await BaseballService.GetScoutedPlayer(
          playerId,
          orgId,
          leagueYearId,
        );
        setPlayer(updated);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Scouting action failed";
        enqueueSnackbar(message, {
          variant: "error",
          autoHideDuration: 4000,
        });
      }
      setIsUnlocking(false);
    },
    [orgId, leagueYearId, playerId, onBudgetChanged, enqueueSnackbar],
  );

  // FA scouting handler
  const handleScoutFA = useCallback(
    async (
      actionType: "pro_attrs_precise" | "pro_potential_precise",
    ) => {
      setScoutingAction(actionType);
      try {
        const res = await BaseballService.ScoutFAPlayer({
          org_id: orgId,
          league_year_id: leagueYearId,
          player_id: playerId,
          action_type: actionType,
        });
        setFaDetail(res.player);
        onScouted?.(res.player);
        onBudgetChanged?.();
        // The window's ratings come from the scouting view, so fetch it
        // again to show what the action revealed.
        try {
          setPlayer(
            await BaseballService.GetScoutedPlayer(playerId, orgId, leagueYearId),
          );
        } catch (refreshError) {
          console.error(
            `Player window: refresh after scouting player ${playerId} failed`,
            refreshError,
          );
        }
        const cost = res.scouting_result.cost;
        enqueueSnackbar(
          cost > 0
            ? `Scouted! ${res.scouting_result.budget.remaining_points} pts remaining`
            : "Already scouted",
          { variant: cost > 0 ? "success" : "info", autoHideDuration: 3000 },
        );
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Scouting failed";
        enqueueSnackbar(message, { variant: "error" });
      }
      setScoutingAction(null);
    },
    [orgId, leagueYearId, playerId, onScouted, onBudgetChanged, enqueueSnackbar],
  );

  return {
    player,
    faDetail,
    ifaDetail,
    isLoading,
    loadError,
    isUnlocking,
    scoutingAction,
    selectedTab,
    setSelectedTab,
    handleUnlock,
    handleScoutFA,
  };
}

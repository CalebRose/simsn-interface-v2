import { useState, useEffect, useRef, useCallback } from "react";
import { baseball_ws } from "../../../_constants/urls";
import { BaseballService } from "../../../_services/baseballService";
import { ApiError } from "../../../_helper/fetchHelper";
import {
  BaseballDraftState,
  DraftStateWithAutomation,
  BaseballDraftPick,
  BaseballDraftWSMessage,
  DraftPhase,
  RoundMode,
} from "../../../models/baseball/baseballDraftModels";

/** How often the page checks the draft itself, in case a socket event is missed. */
const LIVE_POLL_MS = 15000;
const IDLE_POLL_MS = 60000;

export interface UseBaseballDraftStateReturn {
  draftState: DraftStateWithAutomation | null;
  /** True when the league has not set this year's draft up yet. */
  notSetUp: boolean;
  boardPicks: BaseballDraftPick[];
  currentPick: BaseballDraftPick | null;
  phase: DraftPhase;
  isPaused: boolean;
  secondsRemaining: number;
  currentRound: number;
  currentPickNumber: number;
  currentOverall: number;
  currentRoundMode: RoundMode;
  autoRoundsLocked: boolean;
  totalRounds: number;
  picksPerRound: number;
  draftedPlayerIds: Set<number>;
  isAutoRoundsRunning: boolean;
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
  refetchState: () => Promise<void>;
  refetchBoard: () => Promise<void>;
  /** Bumped on draft_trade_proposed / _rejected / _completed, to refresh proposals. */
  tradeVersion: number;
}

export const useBaseballDraftState = (
  leagueYearId: number | null,
): UseBaseballDraftStateReturn => {
  const [draftState, setDraftState] = useState<DraftStateWithAutomation | null>(null);
  const [notSetUp, setNotSetUp] = useState(false);
  const [boardPicks, setBoardPicks] = useState<BaseballDraftPick[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [isAutoRoundsRunning, setIsAutoRoundsRunning] = useState(false);
  const [tradeVersion, setTradeVersion] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Latest refetch/handler, so long-lived callbacks (countdown, socket) never
  // call a stale closure from the first render.
  const refetchStateRef = useRef<() => Promise<void>>(async () => {});
  const refetchBoardRef = useRef<() => Promise<void>>(async () => {});
  const handleWSMessageRef = useRef<(msg: BaseballDraftWSMessage) => void>(() => {});

  // Compute derived state
  const phase: DraftPhase = draftState?.phase ?? "SETUP";
  const isPaused = phase === "PAUSED";
  const currentRound = draftState?.current_round ?? 1;
  const currentPickNumber = draftState?.current_pick ?? 1;
  const currentOverall = ((currentRound - 1) * (draftState?.picks_per_round ?? 30)) + currentPickNumber;
  const currentRoundMode: RoundMode = draftState?.current_round_mode ?? "live";
  const autoRoundsLocked = draftState?.auto_rounds_locked ?? false;
  const totalRounds = draftState?.total_rounds ?? 20;
  const picksPerRound = draftState?.picks_per_round ?? 30;

  const currentPick =
    boardPicks.find(
      (p) => p.round === currentRound && p.pick_in_round === currentPickNumber,
    ) ?? null;

  const draftedPlayerIds = new Set(
    boardPicks
      .filter((p) => p.player_id != null)
      .map((p) => p.player_id!),
  );

  // Client-side countdown timer using pick_deadline_at
  const startCountdown = useCallback((deadlineIso: string) => {
    if (timerRef.current) clearInterval(timerRef.current);
    const deadline = new Date(deadlineIso);

    const tick = () => {
      const now = new Date();
      const diff = Math.max(0, Math.floor((deadline.getTime() - now.getTime()) / 1000));
      setSecondsRemaining(diff);
      if (diff <= 0) {
        clearInterval(timerRef.current!);
        timerRef.current = null;
        // Server handles auto-pick on timer expiry; refetch state after short delay
        setTimeout(() => refetchStateRef.current(), 2000);
      }
    };

    tick();
    timerRef.current = setInterval(tick, 1000);
  }, []);

  const stopCountdown = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Manage timer based on state
  const syncTimer = useCallback(
    (state: BaseballDraftState) => {
      if (
        state.phase === "IN_PROGRESS" &&
        state.current_round_mode === "live" &&
        state.pick_deadline_at
      ) {
        startCountdown(state.pick_deadline_at);
      } else {
        stopCountdown();
        setSecondsRemaining(state.seconds_remaining ?? 0);
      }
    },
    [startCountdown, stopCountdown],
  );

  // Fetch state from API
  const refetchState = useCallback(async () => {
    if (!leagueYearId) return;
    try {
      const state = await BaseballService.GetDraftState(leagueYearId);
      setDraftState(state);
      setNotSetUp(false);
      syncTimer(state);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        setNotSetUp(true);
        return;
      }
      setError("Failed to load draft state");
      console.error("Draft state fetch error:", err);
    }
  }, [leagueYearId, syncTimer]);

  // Fetch board (picks) from API
  const refetchBoard = useCallback(async () => {
    if (!leagueYearId) return;
    try {
      const res = await BaseballService.GetDraftBoard(leagueYearId);
      setBoardPicks(res.picks);
    } catch (err) {
      console.error("Draft board fetch error:", err);
    }
  }, [leagueYearId]);

  // Handle WebSocket messages
  const handleWSMessage = useCallback(
    (msg: BaseballDraftWSMessage) => {
      switch (msg.type) {
        case "draft_state_change": {
          // Refetch full state since phase/round changed
          refetchState();
          break;
        }

        case "draft_pick_made": {
          // Update the specific pick in the board
          setBoardPicks((prev) => {
            const idx = prev.findIndex((p) => p.pick_id === msg.pick_id);
            if (idx === -1) return prev;
            const updated = [...prev];
            updated[idx] = {
              ...updated[idx],
              player_id: msg.player_id,
              player_name: msg.player_name,
              is_auto_pick: msg.is_auto_pick,
              picked_at: new Date().toISOString(),
            };
            return updated;
          });

          // If draft is complete or auto round is next, refetch state
          if (msg.draft_complete || msg.auto_round_next) {
            refetchState();
          } else {
            // Advance state to next pick — refetch for accurate timer
            refetchState();
          }
          break;
        }

        case "draft_trade_completed": {
          // Pick ownership changed — refetch full board
          refetchBoard();
          setTradeVersion((v) => v + 1);
          break;
        }

        case "draft_autopilot_changed": {
          // A club (or the admin) changed who is on autopilot.
          refetchState();
          break;
        }

        case "draft_trade_proposed":
        case "draft_trade_rejected": {
          setTradeVersion((v) => v + 1);
          break;
        }

        case "auto_rounds_started": {
          setIsAutoRoundsRunning(true);
          stopCountdown();
          break;
        }

        case "auto_rounds_completed": {
          setIsAutoRoundsRunning(false);
          refetchBoard();
          refetchState();
          break;
        }
      }
    },
    [refetchState, refetchBoard, stopCountdown],
  );

  refetchStateRef.current = refetchState;
  refetchBoardRef.current = refetchBoard;
  handleWSMessageRef.current = handleWSMessage;

  // Initial load + WebSocket connection
  useEffect(() => {
    if (!leagueYearId) return;

    const init = async () => {
      setIsLoading(true);
      try {
        const [state, board] = await Promise.all([
          BaseballService.GetDraftState(leagueYearId),
          BaseballService.GetDraftBoard(leagueYearId),
        ]);
        setDraftState(state);
        setBoardPicks(board.picks);
        setNotSetUp(false);
        syncTimer(state);
        setError(null);
      } catch (err) {
        if (err instanceof ApiError && err.status === 400) {
          // No draft for this league year yet: not an error to show.
          setNotSetUp(true);
          setError(null);
        } else {
          setError("Failed to load draft state");
          console.error("Draft init error:", err);
        }
      } finally {
        setIsLoading(false);
      }
    };

    init();

    // WebSocket with reconnect. Events missed while disconnected are recovered
    // by refetching state and board when the socket comes back.
    let closedByEffect = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryDelay = 1000;
    let hasConnectedBefore = false;

    const connect = () => {
      const ws = new WebSocket(baseball_ws);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
        retryDelay = 1000;
        if (hasConnectedBefore) {
          refetchStateRef.current();
          refetchBoardRef.current();
          setTradeVersion((v) => v + 1);
        }
        hasConnectedBefore = true;
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          const type = typeof data?.type === "string" ? data.type : "";
          if (type.startsWith("draft_") || type === "auto_rounds_started" || type === "auto_rounds_completed") {
            handleWSMessageRef.current(data as BaseballDraftWSMessage);
          }
        } catch {
          // Ignore non-JSON messages
        }
      };

      ws.onerror = () => {
        setIsConnected(false);
      };

      ws.onclose = () => {
        setIsConnected(false);
        if (wsRef.current === ws) wsRef.current = null;
        if (closedByEffect || retryTimer !== null) return;
        retryTimer = setTimeout(() => {
          retryTimer = null;
          if (!closedByEffect) connect();
        }, retryDelay);
        retryDelay = Math.min(retryDelay * 2, 30000);
      };
    };

    connect();

    return () => {
      closedByEffect = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      wsRef.current?.close();
      wsRef.current = null;
      stopCountdown();
    };
  }, [leagueYearId]);

  // The socket carries every pick, but a missed event would leave the page
  // behind, so the draft is also read on a timer: often while picks are
  // being made, rarely otherwise.
  useEffect(() => {
    if (!leagueYearId) return;
    const every = phase === "IN_PROGRESS" ? LIVE_POLL_MS : IDLE_POLL_MS;
    const timer = setInterval(() => {
      refetchStateRef.current();
      refetchBoardRef.current();
    }, every);
    return () => clearInterval(timer);
  }, [leagueYearId, phase]);

  return {
    draftState,
    notSetUp,
    boardPicks,
    currentPick,
    phase,
    isPaused,
    secondsRemaining,
    currentRound,
    currentPickNumber,
    currentOverall,
    currentRoundMode,
    autoRoundsLocked,
    totalRounds,
    picksPerRound,
    draftedPlayerIds,
    isAutoRoundsRunning,
    isConnected,
    isLoading,
    error,
    refetchState,
    refetchBoard,
    tradeVersion,
  };
};

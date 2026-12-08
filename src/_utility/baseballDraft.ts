/**
 * The rules the baseball draft page shows: the clock and the draft days,
 * whose pick it is and how far off a club's next one is, a club's board and
 * plan, and what a signing offer will do.
 */
import {
  BaseballDraftPick,
  DraftAutoReason,
  DraftClassYear,
  DraftNeedGroup,
  DraftNeedOption,
  DraftPlan,
  DraftProspect,
  DraftStateWithAutomation,
  DRAFT_SIGN_WILLINGNESS,
} from "../models/baseball/baseballDraftModels";

export const EMPTY_DRAFT_PLAN: DraftPlan = {
  targets: [],
  lean: 0,
  age: "any",
  source: "any",
  avoid: [],
};

/** Used until the API sends its own list of needs. */
export const DRAFT_NEEDS: DraftNeedOption[] = [
  { group: "SP", label: "Starting pitcher", pitching: true },
  { group: "RP", label: "Relief pitcher", pitching: true },
  { group: "P", label: "Any pitcher", pitching: true },
  { group: "C", label: "Catcher", pitching: false },
  { group: "1B", label: "First base", pitching: false },
  { group: "2B", label: "Second base", pitching: false },
  { group: "3B", label: "Third base", pitching: false },
  { group: "SS", label: "Shortstop", pitching: false },
  { group: "LF", label: "Left field", pitching: false },
  { group: "CF", label: "Center field", pitching: false },
  { group: "RF", label: "Right field", pitching: false },
  { group: "MI", label: "Middle infield", pitching: false },
  { group: "CI", label: "Corner infield", pitching: false },
  { group: "IF", label: "Any infield", pitching: false },
  { group: "COF", label: "Corner outfield", pitching: false },
  { group: "OF", label: "Any outfield", pitching: false },
  { group: "BAT", label: "Any position player", pitching: false },
];

export const DRAFT_LEANS: [number, string][] = [
  [-2, "Ready now"],
  [-1, "Leans ready"],
  [0, "Balanced"],
  [1, "Leans ceiling"],
  [2, "Ceiling"],
];

/** "4:05" for a clock, "0:00" once it has run out. */
export const clockText = (seconds: number): string => {
  const left = Math.max(0, Math.floor(seconds));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
};

/** "5 minutes", "90 seconds": how long a club has, in words. */
export const clockLength = (seconds: number): string => {
  if (seconds >= 120 && seconds % 60 === 0) return `${seconds / 60} minutes`;
  if (seconds === 60) return "1 minute";
  return `${seconds} seconds`;
};

export const overallPick = (round: number, pick: number, picksPerRound: number): number =>
  (round - 1) * picksPerRound + pick;

const DEFAULT_DAYS: [number, number][] = [
  [1, 2],
  [3, 5],
  [6, 20],
];

export const draftDays = (state: DraftStateWithAutomation | null): [number, number][] =>
  state?.days && state.days.length > 0 ? state.days : DEFAULT_DAYS;

/** The draft day (from 1) a round falls on. */
export const dayOfRound = (days: [number, number][], round: number): number => {
  const index = days.findIndex(([, last]) => round <= last);
  return index === -1 ? days.length : index + 1;
};

/** "Day 2 · rounds 3-5", or "round 1" for a one-round day. */
export const dayLabel = (days: [number, number][], day: number): string => {
  const span = days[day - 1];
  if (!span) return `Day ${day}`;
  const [first, last] = span;
  return `Day ${day} · ${first === last ? `round ${first}` : `rounds ${first}-${last}`}`;
};

/** Seconds a club has for a pick in a round. */
export const roundClock = (state: DraftStateWithAutomation | null, round: number): number => {
  const clock = state?.clock;
  if (!clock) return state?.seconds_per_pick ?? 90;
  return clock.by_round[String(round)] ?? clock.default;
};

/** Whether a club's picks are made for it the moment it is on the clock. */
export const onAutopilot = (
  state: DraftStateWithAutomation | null,
  orgId: number | null,
): boolean =>
  Boolean(
    state &&
      (state.automate_all || (orgId !== null && (state.autopilot_org_ids ?? []).includes(orgId))),
  );

/** One line on where the draft stands, for the top of the page. */
export const draftStanding = (state: DraftStateWithAutomation | null): string => {
  if (!state) return "The draft has not been set up yet.";
  const days = draftDays(state);
  const day = state.day ?? dayOfRound(days, state.current_round);
  switch (state.phase) {
    case "SETUP":
      return `The draft is set up and has not started. ${dayLabel(days, 1)} opens it.`;
    case "PAUSED":
      return state.day_break
        ? `Day ${day - 1} is over. ${dayLabel(days, day)} has not started yet.`
        : "The draft is paused.";
    case "IN_PROGRESS":
      return `${dayLabel(days, day)}. Round ${state.current_round}, pick ${state.current_pick}.`;
    case "SIGNING":
      return "The picks are in. Clubs are signing their draft classes.";
    case "COMPLETE":
      return "The draft is over.";
    default:
      return "";
  }
};

export interface NextPick {
  pick: BaseballDraftPick;
  /** Picks to be made before it: 0 when the club is on the clock. */
  picksAway: number;
}

/** A club's next open pick and how far off it is. */
export const nextPickFor = (
  picks: BaseballDraftPick[],
  currentOverall: number,
  orgId: number,
): NextPick | null => {
  const open = picks
    .filter((pick) => pick.player_id === null && pick.overall_pick >= currentOverall)
    .sort((a, b) => a.overall_pick - b.overall_pick);
  const index = open.findIndex((pick) => pick.current_org_id === orgId);
  return index === -1 ? null : { pick: open[index], picksAway: index };
};

/**
 * The longest a club could wait for a pick: every club ahead of it that is
 * not on autopilot uses its whole clock. Stops at the end of the draft day.
 */
export const longestWait = (
  picks: BaseballDraftPick[],
  currentOverall: number,
  target: BaseballDraftPick,
  state: DraftStateWithAutomation,
): { seconds: number; sameDay: boolean } => {
  const days = draftDays(state);
  const today = dayOfRound(days, state.current_round);
  if (dayOfRound(days, target.round) !== today) return { seconds: 0, sameDay: false };
  const seconds = picks
    .filter(
      (pick) =>
        pick.player_id === null &&
        pick.overall_pick >= currentOverall &&
        pick.overall_pick < target.overall_pick &&
        !onAutopilot(state, pick.current_org_id),
    )
    .reduce((sum, pick) => sum + roundClock(state, pick.round), 0);
  return { seconds, sameDay: true };
};

/** "about 12 minutes", "under a minute": a wait in words. */
export const waitText = (seconds: number): string => {
  if (seconds < 60) return "under a minute";
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return `about ${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.round((minutes / 60) * 10) / 10;
  return `about ${hours} hours`;
};

// ── A club's board ──────────────────────────────────────────────────────

export const addToBoard = (board: number[], playerId: number): number[] =>
  board.includes(playerId) ? board : [...board, playerId];

export const removeFromBoard = (board: number[], playerId: number): number[] =>
  board.filter((id) => id !== playerId);

/** Move a player up (-1) or down (+1) a place; unchanged at either end. */
export const moveOnBoard = (board: number[], playerId: number, delta: number): number[] => {
  const from = board.indexOf(playerId);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= board.length) return board;
  const next = [...board];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
};

/** Move a player straight to a place on the board (from 1). */
export const placeOnBoard = (board: number[], playerId: number, place: number): number[] => {
  if (!board.includes(playerId)) return board;
  const rest = board.filter((id) => id !== playerId);
  const index = Math.max(0, Math.min(rest.length, Math.round(place) - 1));
  return [...rest.slice(0, index), playerId, ...rest.slice(index)];
};

// ── A club's plan ───────────────────────────────────────────────────────

export const needLabel = (group: DraftNeedGroup, needs: DraftNeedOption[] = DRAFT_NEEDS): string =>
  needs.find((need) => need.group === group)?.label ?? group;

/** "2 middle infield, 1 corner outfield (ready now), 4 starting pitcher". */
export const planSummary = (plan: DraftPlan, needs: DraftNeedOption[] = DRAFT_NEEDS): string =>
  plan.targets.length === 0
    ? "No needs set: the best player available."
    : plan.targets
        .map(
          (target) =>
            `${target.count} ${needLabel(target.group, needs).toLowerCase()}${target.ready ? " (ready now)" : ""}`,
        )
        .join(", ");

export const planTotal = (plan: DraftPlan): number =>
  plan.targets.reduce((sum, target) => sum + target.count, 0);

/** What is wrong with a plan before it is saved; null when it is fine. */
export const planProblem = (plan: DraftPlan, picksLeft: number): string | null => {
  const seen = new Set<string>();
  for (const target of plan.targets) {
    const key = `${target.group}:${target.ready}`;
    if (seen.has(key)) {
      return `${needLabel(target.group)} is listed twice. Raise its count instead.`;
    }
    seen.add(key);
  }
  const total = planTotal(plan);
  if (picksLeft > 0 && total > picksLeft) {
    return `The plan asks for ${total} players and the club has ${picksLeft} pick${picksLeft === 1 ? "" : "s"} left. The needs listed first are filled first.`;
  }
  return null;
};

export const samePlan = (a: DraftPlan, b: DraftPlan): boolean =>
  JSON.stringify({ ...a, avoid: [...a.avoid].sort() }) ===
  JSON.stringify({ ...b, avoid: [...b.avoid].sort() });

export const sameBoard = (a: number[], b: number[]): boolean =>
  a.length === b.length && a.every((id, index) => id === b[index]);

/** Why an automatic pick would be this player. */
export const autoReasonText = (reason: DraftAutoReason, groupLabel: string | null): string => {
  if (reason === "board") return "Top of your board";
  if (reason === "plan") return `Plan: ${(groupLabel ?? "a need").toLowerCase()}`;
  return "Best available";
};

// ── Prospects ───────────────────────────────────────────────────────────

const SPOTS: DraftNeedGroup[] = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"];

/** The spot a club's scouts rate a prospect best at: "SS", "SP", "RP". */
export const prospectSpot = (prospect: DraftProspect): string => {
  const options: DraftNeedGroup[] = prospect.bio.ptype === "Pitcher" ? ["SP", "RP"] : SPOTS;
  let best: DraftNeedGroup | null = null;
  for (const group of options) {
    const rating = prospect.needs[group];
    if (rating === undefined) continue;
    if (best === null || rating > (prospect.needs[best] ?? -Infinity)) best = group;
  }
  return best ?? (prospect.bio.ptype === "Pitcher" ? "P" : "–");
};

const CLASS_SHORT: Record<DraftClassYear, string> = {
  hs_senior: "HS",
  freshman: "FR",
  sophomore: "SO",
  junior: "JR",
  senior: "SR",
};

/** "LSU · JR" for a college player, "High school" for a graduate. */
export const prospectOrigin = (prospect: {
  source: string;
  class_year: DraftClassYear | null;
  school: string | null;
}): string => {
  if (prospect.source !== "college") return "High school";
  const year = prospect.class_year ? CLASS_SHORT[prospect.class_year] : "";
  return [prospect.school ?? "College", year].filter(Boolean).join(" · ");
};

// ── Signing ─────────────────────────────────────────────────────────────

/**
 * The chance a bonus offer is accepted. An offer of the slot value (or the
 * player's ask, if lower) always is; below that the odds fall away, faster
 * for underclassmen who can go back to school.
 */
export const signingOdds = (
  offer: number,
  slot: number,
  ask: number | null | undefined,
  classYear: DraftClassYear | null | undefined,
): number => {
  const sure = Math.min(slot, ask && ask > 0 ? ask : slot);
  if (sure <= 0 || offer >= sure) return 1;
  const willingness = classYear ? (DRAFT_SIGN_WILLINGNESS[classYear] ?? 1) : 1;
  const base = Math.min(Math.max((offer / sure - 0.6) / 0.4, 0), 1);
  return base * willingness;
};

export interface SigningTotals {
  picks: number;
  signed: number;
  pending: number;
  lost: number;
  /** Slot value of every pick still to sign. */
  slotOwed: number;
  /** Bonuses already agreed. */
  spent: number;
}

export const signingTotals = (picks: BaseballDraftPick[]): SigningTotals => {
  const made = picks.filter((pick) => pick.player_id !== null);
  const pending = made.filter((pick) => pick.sign_status === "pending");
  return {
    picks: made.length,
    signed: made.filter((pick) => pick.sign_status === "signed").length,
    pending: pending.length,
    lost: made.filter((pick) => pick.sign_status === "passed" || pick.sign_status === "refused")
      .length,
    slotOwed: pending.reduce((sum, pick) => sum + (pick.slot_value ?? 0), 0),
    spent: made.reduce((sum, pick) => sum + (pick.bonus_agreed ?? 0), 0),
  };
};

/** Picks grouped by round, each round in pick order. */
export const picksByRound = (picks: BaseballDraftPick[]): Map<number, BaseballDraftPick[]> => {
  const rounds = new Map<number, BaseballDraftPick[]>();
  [...picks]
    .sort((a, b) => a.overall_pick - b.overall_pick)
    .forEach((pick) => {
      const list = rounds.get(pick.round) ?? [];
      list.push(pick);
      rounds.set(pick.round, list);
    });
  return rounds;
};

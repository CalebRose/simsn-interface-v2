// International free agency rules shared by the baseball IFA page: where the
// signing window and each auction stand, and what an offer has to satisfy.
// The API enforces all of this; these say it before the coach submits.

import { formatMoney } from "./baseballMoney";

export type IFAWindowStatus = "pending" | "active" | "complete";
export type IFAPhase = "open" | "listening" | "finalize" | "completed" | "expired";

interface WindowLike {
  status: IFAWindowStatus;
  current_week: number;
  total_weeks: number;
}

/** Where the signing window stands, in a sentence. */
export const ifaWindowNote = (state: WindowLike | null | undefined): string => {
  if (!state) return "";
  if (state.status === "pending") {
    return "The signing window has not opened. You can scout prospects and build a shortlist now; offers start when the league opens it.";
  }
  if (state.status === "complete") {
    return "The signing window has closed. Unsigned prospects stay in the pool for next year.";
  }
  const left = Math.max(0, state.total_weeks - state.current_week);
  return `Week ${state.current_week} of ${state.total_weeks}. ${left === 0 ? "This is the last week" : `${left} week${left === 1 ? "" : "s"} left`}; an auction still running when the window closes ends unsigned.`;
};

export const IFA_PHASE_LABELS: Record<IFAPhase, string> = {
  open: "Open",
  listening: "Listening",
  finalize: "Final offers",
  completed: "Signed",
  expired: "Expired",
};

/**
 * Window weeks until an auction's present phase ends. An open auction with
 * no offers does not run down; that is the caller's to say.
 */
export const ifaPhaseWeeksLeft = (
  phaseStartedWeek: number,
  currentWeek: number,
  phaseDurationWeeks: number,
): number => Math.max(0, phaseStartedWeek + phaseDurationWeeks - currentWeek);

/** What an auction's phase means for a club, in a sentence. */
export const ifaPhaseNote = (
  phase: IFAPhase,
  weeksLeft: number,
  activeOffers: number,
): string => {
  const weeks = `${weeksLeft} week${weeksLeft === 1 ? "" : "s"}`;
  switch (phase) {
    case "open":
      return activeOffers === 0
        ? "Open to every club. It stays open until someone offers."
        : `Open to every club for ${weeks} more. After that only clubs already in can raise.`;
    case "listening":
      return `Closed to new clubs. Those in can raise, not lower, for ${weeks} more; then only the top three stay.`;
    case "finalize":
      return `Top three only. The best offer signs him in ${weeks}.`;
    case "completed":
      return "Signed.";
    default:
      return "Ended without a signing.";
  }
};

export type IFAOfferStatusLike =
  | "active"
  | "outbid"
  | "withdrawn"
  | "won"
  | "lost"
  | "failed";

/**
 * Why a club cannot offer on a player right now; null when it can.
 * `myStatus` is the club's own offer, if it ever made one.
 */
export const ifaOfferBlock = (
  windowStatus: IFAWindowStatus,
  phase: IFAPhase | null,
  myStatus: IFAOfferStatusLike | null | undefined,
): string | null => {
  if (windowStatus === "pending") return "Offers start when the signing window opens.";
  if (windowStatus === "complete") return "The signing window has closed.";
  if (phase === null || phase === "open") return null;
  if (phase === "completed" || phase === "expired") return "This auction is over.";
  if (myStatus === "active") return null;
  if (myStatus === "outbid") return "Your offer was not in the top three, so you are out of this auction.";
  return "This auction closed to new clubs when it left the Open stage.";
};

interface OfferCheck {
  bonus: number;
  slotValue: number;
  /** The club's pool left after its other commitments. */
  poolRemaining: number;
  /** The club's active offer on this player, which the new one replaces. */
  existingBonus: number | null;
  phase: IFAPhase | null;
}

/** What the club can put on this player: its pool, with its present offer freed. */
export const ifaPoolForOffer = (
  poolRemaining: number,
  existingBonus: number | null,
): number => poolRemaining + (existingBonus ?? 0);

/** Every reason an offer would be refused; empty when it is good. */
export const ifaOfferProblems = ({
  bonus,
  slotValue,
  poolRemaining,
  existingBonus,
  phase,
}: OfferCheck): string[] => {
  const problems: string[] = [];
  const available = ifaPoolForOffer(poolRemaining, existingBonus);
  if (bonus < slotValue) {
    problems.push(`He will not sign for less than his slot value, ${formatMoney(slotValue)}.`);
  }
  if (bonus > available) {
    problems.push(
      `That is more than the ${formatMoney(Math.max(0, available))} left in your bonus pool.`,
    );
  }
  if (
    existingBonus !== null &&
    (phase === "listening" || phase === "finalize") &&
    bonus < existingBonus
  ) {
    problems.push(
      `An offer cannot be lowered after the Open stage. Yours stands at ${formatMoney(existingBonus)}.`,
    );
  }
  return problems;
};

interface PoolLike {
  total_pool: number;
  spent: number;
  committed: number;
}

/** A pool as shares of its total, for a bar: signed, on offer, and free. */
export const ifaPoolShares = (
  pool: PoolLike,
): { spent: number; committed: number; free: number } => {
  if (pool.total_pool <= 0) return { spent: 0, committed: 0, free: 0 };
  const spent = Math.min(1, Math.max(0, pool.spent / pool.total_pool));
  const committed = Math.min(1 - spent, Math.max(0, pool.committed / pool.total_pool));
  return { spent, committed, free: Math.max(0, 1 - spent - committed) };
};

/** Height in inches as feet and inches: 74 is 6'2". */
export const heightText = (inches: number | null | undefined): string =>
  inches ? `${Math.floor(inches / 12)}'${inches % 12}"` : "–";

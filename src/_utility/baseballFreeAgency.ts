// The rules of baseball free agency, as the page explains them. Everything
// here mirrors services/fa_auction.py in the baseball API: an auction moves
// one stage per advance (a round in the offseason, a game week in season),
// only a club already bidding may act after the Open stage, and only the
// top three offers survive into the final stage.

export type FAStage =
  | "open"
  | "listening"
  | "finalize"
  | "completed"
  | "expired"
  | "withdrawn";

export type FAOfferState =
  | "active"
  | "outbid"
  | "withdrawn"
  | "won"
  | "lost"
  | "failed";

const LIVE_STAGES: FAStage[] = ["open", "listening", "finalize"];

export const isLiveStage = (stage: FAStage): boolean =>
  LIVE_STAGES.includes(stage);

/** What drives the auctions right now, and the number they count in. */
export interface FAClock {
  /** The current round (offseason) or game week (in season). */
  now: number;
  unit: "round" | "week";
  /** "Free agency, round 3" and the like, for the page's status line. */
  label: string;
  /** What moves the clock, in a sentence. */
  advances: string;
  /** False in the offseason before the commissioner opens free agency. */
  started: boolean;
}

interface ClockSource {
  IsOffSeason: boolean;
  FreeAgencyRound: number;
  Week: number;
}

export const faClock = (timestamp: ClockSource | null | undefined): FAClock => {
  if (!timestamp) {
    return {
      now: 0,
      unit: "round",
      label: "Free agency",
      advances: "",
      started: false,
    };
  }
  if (!timestamp.IsOffSeason) {
    return {
      now: timestamp.Week,
      unit: "week",
      label: `In-season free agency, week ${timestamp.Week}`,
      advances:
        "Each game week is a round: auctions move when the week advances.",
      started: true,
    };
  }
  const round = timestamp.FreeAgencyRound;
  return {
    now: round,
    unit: "round",
    label:
      round > 0
        ? `Free agency, round ${round}`
        : "Free agency has not opened yet",
    advances:
      round > 0
        ? "Auctions move one stage each time the commissioner advances the round. There is no clock."
        : "You can line up offers now. Nothing moves until the commissioner opens free agency and advances the first round.",
    started: round > 0,
  };
};

/**
 * Whether an auction can change stage at the next advance. The API moves it
 * only when the new round number is greater than the round its stage began.
 */
export const canMoveAtNextAdvance = (
  phaseStartedWeek: number | undefined,
  clock: FAClock,
): boolean => clock.now + 1 > (phaseStartedWeek ?? 0);

interface AuctionNow {
  phase: FAStage;
  offerCount: number;
  phaseStartedWeek?: number;
}

/** What the next advance does to an auction, in a short sentence. */
export const nextAdvanceNote = (auction: AuctionNow, clock: FAClock): string => {
  const next = clock.unit === "round" ? "next round" : "next week";
  const moves = canMoveAtNextAdvance(auction.phaseStartedWeek, clock);
  switch (auction.phase) {
    case "open":
      if (auction.offerCount === 0) return "Stays open until a club bids.";
      return moves
        ? `Closes to new clubs at the ${next}.`
        : "Open to new clubs for now.";
    case "listening":
      return moves
        ? `Cut to the top three offers at the ${next}.`
        : "Bidders may raise their offers.";
    case "finalize":
      return moves
        ? `Signs with the best offer at the ${next}.`
        : "The final three may raise their offers.";
    case "completed":
      return "Signed.";
    case "expired":
      return "Closed without a signing.";
    case "withdrawn":
      return "Withdrawn.";
  }
};

/** How a player weighs value per year against total value, by age. */
export const ageWeighting = (
  age: number,
): { perYear: number; total: number; hint: string } =>
  age <= 28
    ? {
        perYear: 30,
        total: 70,
        hint: "He values total guaranteed money, so more years help.",
      }
    : age <= 31
      ? {
          perYear: 50,
          total: 50,
          hint: "He weighs value per year and total value equally.",
        }
      : age <= 33
        ? {
            perYear: 70,
            total: 30,
            hint: "He leans toward value per year over total value.",
          }
        : {
            perYear: 85,
            total: 15,
            hint: "He is almost entirely after the highest value per year.",
          };

/** The one thing a club can do about an auction right now. */
export type FAMarketAction =
  | { kind: "offer"; label: string; note?: string }
  | { kind: "edit"; label: string; note?: string }
  | { kind: "raise"; label: string; note?: string }
  | { kind: "none"; label: string; note: string };

/**
 * The action a club has on an auction, from its stage and the club's own
 * offer. After the Open stage a club without an active offer can do nothing,
 * and the row says why.
 */
export const marketAction = (
  phase: FAStage,
  myStatus: FAOfferState | null,
  offerCount: number,
): FAMarketAction => {
  if (!isLiveStage(phase)) {
    return { kind: "none", label: "Closed", note: "This auction has closed." };
  }
  const bidding = myStatus === "active";
  if (phase === "open") {
    if (bidding) {
      return {
        kind: "edit",
        label: "Edit offer",
        note: "While the auction is Open you can change or withdraw your offer.",
      };
    }
    const othersIn = offerCount > 0;
    return {
      kind: "offer",
      label: myStatus === "withdrawn" ? "Offer again" : "Make offer",
      note: othersIn
        ? "Other clubs have bid: this is the last round a new club can join."
        : undefined,
    };
  }
  if (bidding) {
    return {
      kind: "raise",
      label: "Raise offer",
      note:
        phase === "finalize"
          ? "Final three: this is your last chance to raise. An offer cannot be lowered or withdrawn."
          : "An offer can be raised but no longer lowered or withdrawn.",
    };
  }
  if (myStatus === "outbid") {
    return {
      kind: "none",
      label: "Outbid",
      note: "Your offer missed the final three.",
    };
  }
  if (myStatus === "failed") {
    return {
      kind: "none",
      label: "Offer failed",
      note: "Your offer won but could not be completed.",
    };
  }
  return {
    kind: "none",
    label: "Bidding closed",
    note: "New clubs could only join while the auction was Open.",
  };
};

/** The groups "My offers" is laid out in, most urgent first. */
export type FAOfferGroup = "final" | "listening" | "open" | "out" | "signed";

export const FA_OFFER_GROUPS: ReadonlyArray<
  readonly [FAOfferGroup, string, string]
> = [
  [
    "final",
    "Final three: last chance to raise",
    "He signs with the best of these offers at the next advance.",
  ],
  [
    "listening",
    "Listening: raise only",
    "No new clubs can join. At the next advance only the top three offers stay in.",
  ],
  [
    "open",
    "Open: you can still change or withdraw",
    "Any club can still join until the round after the first bid.",
  ],
  ["signed", "Signed with you", ""],
  ["out", "No longer in the running", ""],
];

/** Which group one of the club's offers belongs in; null for a withdrawn one on a live auction. */
export const offerGroup = (
  status: FAOfferState,
  phase: FAStage,
): FAOfferGroup => {
  if (status === "won") return "signed";
  if (status === "active" && isLiveStage(phase)) {
    return phase === "finalize"
      ? "final"
      : phase === "listening"
        ? "listening"
        : "open";
  }
  return "out";
};

/** Why an offer is out, in plain words. */
export const offerOutcomeNote = (
  status: FAOfferState,
  signedWith: string | null,
  failReason: string | null,
): string => {
  switch (status) {
    case "outbid":
      return "Missed the cut to the final three.";
    case "lost":
      return signedWith
        ? `He signed with ${signedWith}.`
        : "He signed with another club.";
    case "failed":
      return failReason
        ? `Your offer won but could not be completed: ${failReason}`
        : "Your offer won but could not be completed.";
    case "withdrawn":
      return "You withdrew this offer.";
    case "won":
      return "He signed with your club.";
    case "active":
      return "The auction closed without a signing.";
  }
};

/**
 * What a new or changed offer may commit: the club's free cash, plus what
 * this club's current offer on the same auction already holds (updating an
 * offer releases its own hold first).
 */
export const cashForOffer = (
  free: number,
  ownOfferCommitment: number,
): number => free + ownOfferCommitment;

/** What an offer holds while active: its bonus, plus the first season's salary when the league holds it. */
export const offerHold = (
  bonus: number,
  firstSalary: number,
  holdsFirstSalary: boolean,
): number => bonus + (holdsFirstSalary ? firstSalary : 0);

/** The level names a signing can assign a player to. */
export const FA_LEVEL_LABELS: Record<number, string> = {
  4: "Unassigned",
  5: "A",
  6: "High-A",
  7: "AA",
  8: "AAA",
  9: "MLB",
};

/** How each free agent tier signs, for the Sign now list. */
export const FA_TIER_NOTES: Record<string, string> = {
  arb: "Arbitration-eligible (3 to 5 service years), last at MLB.",
  pre_arb: "Pre-arbitration (under 3 service years), last at MLB.",
  milb_fa: "Minor league free agent.",
};

/** The levels a player's ratings can be measured against, by level id. */
export const RATING_LEVEL_NAMES: Record<number, string> = {
  1: "High school",
  2: "International amateur",
  3: "College",
  4: "Unassigned",
  5: "A",
  6: "High-A",
  7: "AA",
  8: "AAA",
  9: "MLB",
};

/**
 * A rating says how a player compares with others at one level, so a 60
 * against AAA players is not a 60 against MLB players. This names the level
 * a list or a player window is using. A player with no club is measured
 * against MLB players in his window.
 */
export const ratingScaleNote = (
  levelId: number | null | undefined,
): string =>
  levelId && RATING_LEVEL_NAMES[levelId]
    ? `Ratings compare him with ${RATING_LEVEL_NAMES[levelId]} players, the level he plays at.`
    : "He has no club, so these ratings compare him with MLB players.";

/**
 * When a deal was signed, in real time, in the reader's own time zone:
 * "Dec 7, 2026" and, for a tooltip, the time too. Empty when not known.
 */
export const signingDate = (
  stamp: string | null | undefined,
): { date: string; full: string } => {
  if (!stamp) return { date: "", full: "" };
  // A server stamp without a zone is UTC.
  const iso = stamp.includes("T") ? stamp : `${stamp.replace(" ", "T")}Z`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return { date: "", full: "" };
  return {
    date: parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    full: parsed.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
  };
};

// Trade rules shared by the baseball Trades page: how a proposal reads from
// one club's side, what a trade does to payroll and rosters, and the request
// a proposal sends. The API checks the trade itself.

interface ProposalLike {
  proposing_org_id: number;
  receiving_org_id: number;
  status: string;
  proposal: {
    players_to_b: number[];
    players_to_a: number[];
    salary_retention?: Record<string, { retaining_org_id?: number; retention_pct: number }>;
    cash_a_to_b?: number;
  };
}

export interface TradeView {
  iProposed: boolean;
  partnerOrgId: number;
  /** Player ids leaving the viewing club. */
  sending: number[];
  /** Player ids coming to it. */
  receiving: number[];
  /** Cash to the viewing club; negative when it pays. */
  cashToMe: number;
  /** Share of salary the sending club keeps paying, by player id, 0 to 1. */
  retained: Record<number, number>;
}

/** A proposal as one of its two clubs sees it. */
export const tradeView = (proposal: ProposalLike, myOrgId: number): TradeView => {
  const iProposed = proposal.proposing_org_id === myOrgId;
  const body = proposal.proposal;
  const cash = body.cash_a_to_b ?? 0;
  const retained: Record<number, number> = {};
  Object.entries(body.salary_retention ?? {}).forEach(([playerId, info]) => {
    if (info.retention_pct > 0) retained[Number(playerId)] = info.retention_pct;
  });
  return {
    iProposed,
    partnerOrgId: iProposed ? proposal.receiving_org_id : proposal.proposing_org_id,
    sending: iProposed ? body.players_to_b : body.players_to_a,
    receiving: iProposed ? body.players_to_a : body.players_to_b,
    // Positive cash runs from the proposing club to the receiving one.
    cashToMe: (iProposed ? -cash : cash) || 0,
    retained,
  };
};

export type TradeStanding = "answer" | "waiting" | "commissioner" | "done" | "dead";

/** Where a proposal stands for the viewing club. */
export const tradeStanding = (proposal: ProposalLike, myOrgId: number): TradeStanding => {
  switch (proposal.status) {
    case "proposed":
      return proposal.receiving_org_id === myOrgId ? "answer" : "waiting";
    case "counterparty_accepted":
    case "admin_approved":
      return "commissioner";
    case "executed":
      return "done";
    default:
      return "dead";
  }
};

/** What a status means, in the viewing club's words. */
export const tradeStatusText = (
  proposal: ProposalLike,
  myOrgId: number,
  partner: string,
): string => {
  const iProposed = proposal.proposing_org_id === myOrgId;
  switch (proposal.status) {
    case "proposed":
      return iProposed ? `Waiting for ${partner} to answer` : "Needs your answer";
    case "counterparty_accepted":
    case "admin_approved":
      return "Agreed. Waiting for the commissioner to approve it";
    case "executed":
      return "Completed";
    case "counterparty_rejected":
    case "rejected":
      return iProposed ? `Turned down by ${partner}` : "You turned it down";
    case "admin_rejected":
      return "Refused by the commissioner";
    case "cancelled":
      return "Called off";
    case "expired":
      return "Expired";
    default:
      return proposal.status.replace(/_/g, " ");
  }
};

export interface TradePiece {
  /** This season's salary. */
  salary: number;
  /** Share the club trading him away keeps paying, 0 to 1. */
  retained: number;
  level: number | null;
}

/**
 * What a trade does to one club's payroll per season: what it takes on,
 * less what it sheds. A club keeps paying the retained share of a player it
 * sends, and takes on only the rest of one it receives.
 */
export const payrollChange = (sending: TradePiece[], receiving: TradePiece[]): number =>
  receiving.reduce((sum, piece) => sum + piece.salary * (1 - piece.retained), 0) -
  sending.reduce((sum, piece) => sum + piece.salary * (1 - piece.retained), 0);

interface LevelLike {
  level_id: number;
  count: number;
  min_roster: number | null;
  max_roster: number | null;
}

export interface LevelAfter {
  levelId: number;
  before: number;
  after: number;
  min: number | null;
  max: number | null;
  over: boolean;
  under: boolean;
}

/**
 * A club's roster count at each level after a trade. A traded player
 * arrives at the level he left. Only levels the trade touches are returned.
 */
export const rosterAfterTrade = (
  levels: LevelLike[],
  sending: TradePiece[],
  receiving: TradePiece[],
): LevelAfter[] => {
  const change = new Map<number, number>();
  sending.forEach((piece) => {
    if (piece.level !== null) change.set(piece.level, (change.get(piece.level) ?? 0) - 1);
  });
  receiving.forEach((piece) => {
    if (piece.level !== null) change.set(piece.level, (change.get(piece.level) ?? 0) + 1);
  });
  return levels
    .filter((level) => change.has(level.level_id))
    .map((level) => {
      const after = level.count + (change.get(level.level_id) ?? 0);
      return {
        levelId: level.level_id,
        before: level.count,
        after,
        min: level.min_roster,
        max: level.max_roster,
        over: level.max_roster !== null && after > level.max_roster,
        under: level.min_roster !== null && after < level.min_roster,
      };
    })
    .sort((a, b) => b.levelId - a.levelId);
};

export interface TradeDraft {
  myOrgId: number;
  partnerOrgId: number;
  leagueYearId: number;
  sending: number[];
  receiving: number[];
  /** Percent of salary the sending club keeps, 0 to 100, by player id. */
  retainedPercent: Record<number, number>;
  /** Cash to the proposing club; negative when it pays. */
  cashToMe: number;
  message: string;
}

/**
 * Why a club may not pay this much cash in a trade; null when it may. Cash
 * is allowed when the trade still leaves the paying club ahead this season
 * (the salary it sheds covers the cash), or when it has the cash to pay. So
 * a club in debt can send cash with a contract it is unloading, but cannot
 * buy players with money it does not have.
 *
 * `relief` is what the trade takes off the paying club's payroll this
 * season, negative if it takes salary on. `cashOnHand` is null when not
 * known, and then only the first test is made.
 */
export const tradeCashProblem = (
  cashPaid: number,
  relief: number,
  cashOnHand: number | null,
  who: string,
): string | null => {
  if (cashPaid <= 0) return null;
  if (cashPaid <= relief) return null;
  if (cashOnHand === null || cashPaid <= cashOnHand) return null;
  const saved = Math.max(0, Math.round(relief)).toLocaleString("en-US");
  const you = who === "You";
  return `${who} cannot pay that much cash: it is more than the $${saved} in salary the trade takes off ${you ? "your" : "its"} books this season, and more than the cash ${you ? "you have" : "it has"}.`;
};

/** Why a draft cannot be sent yet; empty when it can. */
export const tradeDraftProblems = (
  draft: TradeDraft,
  cashProblem: string | null = null,
): string[] => {
  const problems: string[] = [];
  if (draft.sending.length + draft.receiving.length === 0) {
    problems.push("Add at least one player.");
  }
  if (cashProblem) problems.push(cashProblem);
  if (draft.message.length > 500) problems.push("The message is over 500 characters.");
  return problems;
};

/** The request a draft sends. The proposing club is A; the other is B. */
export const tradeRequest = (draft: TradeDraft) => {
  const retention: Record<number, { retaining_org_id: number; retention_pct: number }> = {};
  const keep = (playerIds: number[], orgId: number) =>
    playerIds.forEach((playerId) => {
      const percent = Math.min(100, Math.max(0, draft.retainedPercent[playerId] ?? 0));
      if (percent > 0) {
        retention[playerId] = { retaining_org_id: orgId, retention_pct: percent / 100 };
      }
    });
  keep(draft.sending, draft.myOrgId);
  keep(draft.receiving, draft.partnerOrgId);
  const message = draft.message.trim();
  return {
    proposing_org_id: draft.myOrgId,
    receiving_org_id: draft.partnerOrgId,
    league_year_id: draft.leagueYearId,
    proposal: {
      players_to_b: draft.sending,
      players_to_a: draft.receiving,
      ...(Object.keys(retention).length > 0 ? { salary_retention: retention } : {}),
      // Positive cash runs from the proposing club to the other.
      ...(draft.cashToMe !== 0 ? { cash_a_to_b: -draft.cashToMe } : {}),
      ...(message ? { message } : {}),
    },
  };
};

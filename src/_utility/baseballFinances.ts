// The sums the baseball Finances page does itself: a season's money in and
// out by kind, what a plan to spend does to projected cash, and which
// contract decisions come due at the end of the season. Projections
// themselves come from the API (financial_outlook); nothing here estimates a
// salary or a budget.

/** What each ledger entry type is called on the page. */
export const LEDGER_LABELS: Record<string, string> = {
  media: "Media money",
  performance: "Performance money",
  playoff_gate: "Playoff gate",
  playoff_media: "Playoff media",
  interest_income: "Interest earned",
  interest_expense: "Interest charged",
  salary: "Salaries",
  bonus: "Signing bonuses",
  buyout: "Buyouts",
  scouting_purchase: "Scouting department",
  trade_cash: "Cash in trades",
};

export const ledgerLabel = (entryType: string): string =>
  LEDGER_LABELS[entryType] ??
  entryType.replace(/_/g, " ").replace(/^./, (first) => first.toUpperCase());

interface SummaryLike {
  starting_balance: number;
  year_start_events: Record<string, number>;
  other_year_events?: Record<string, number>;
  interest_events: Record<string, number>;
  weeks: { by_type?: Record<string, number> }[];
}

export interface MoneyLine {
  entryType: string;
  label: string;
  /** Signed: money in is positive, money out negative. */
  amount: number;
}

export interface SeasonMoney {
  moneyIn: MoneyLine[];
  moneyOut: MoneyLine[];
  totalIn: number;
  totalOut: number;
  net: number;
  /** Cash at the season's start plus everything posted in it. */
  endingCash: number;
}

/**
 * A season's ledger by kind of money, largest first. Built from every part
 * of the summary (weekly, year-level and interest), so the ending cash is
 * right even where the API's own ending balance leaves entries out.
 */
export const seasonMoney = (summary: SummaryLike): SeasonMoney => {
  const totals = new Map<string, number>();
  const add = (entries: Record<string, number> | undefined) => {
    for (const [entryType, amount] of Object.entries(entries ?? {})) {
      totals.set(entryType, (totals.get(entryType) ?? 0) + Number(amount));
    }
  };
  add(summary.year_start_events);
  add(summary.other_year_events);
  add(summary.interest_events);
  summary.weeks.forEach((week) => add(week.by_type));

  const lines: MoneyLine[] = [...totals.entries()]
    .filter(([, amount]) => amount !== 0)
    .map(([entryType, amount]) => ({
      entryType,
      label: ledgerLabel(entryType),
      amount,
    }));
  const moneyIn = lines
    .filter((line) => line.amount > 0)
    .sort((a, b) => b.amount - a.amount);
  const moneyOut = lines
    .filter((line) => line.amount < 0)
    .sort((a, b) => a.amount - b.amount);
  const totalIn = moneyIn.reduce((sum, line) => sum + line.amount, 0);
  const totalOut = moneyOut.reduce((sum, line) => sum + line.amount, 0);
  return {
    moneyIn,
    moneyOut,
    totalIn,
    totalOut,
    net: totalIn + totalOut,
    endingCash: Number(summary.starting_balance) + totalIn + totalOut,
  };
};

interface SeasonLike {
  league_year: number;
  starting_cash: number;
  operating_result: number;
  interest: number;
  projected_year_end_cash: number;
}

export interface PlannedSeason {
  league_year: number;
  planned: number;
  interest: number;
  yearEndCash: number;
  /** Against the projection with nothing planned. */
  change: number;
}

/**
 * The projection again with the coach's own planned spending taken out each
 * season. Planned money leaves before the year's interest is worked out, and
 * each year starts from the last one's end, as the projection does. If this
 * season's interest has already been posted it is not charged again.
 */
export const withPlannedSpending = (
  seasons: SeasonLike[],
  planned: Record<number, number>,
  interestRate: number,
  interestPostedThisSeason: boolean,
): PlannedSeason[] => {
  let cash = seasons[0]?.starting_cash ?? 0;
  return seasons.map((season, index) => {
    const spend = Math.max(0, planned[season.league_year] ?? 0);
    const beforeInterest = cash + season.operating_result - spend;
    const interest =
      index === 0 && interestPostedThisSeason
        ? 0
        : beforeInterest * interestRate;
    cash = beforeInterest + interest;
    return {
      league_year: season.league_year,
      planned: spend,
      interest,
      yearEndCash: cash,
      change: cash - season.projected_year_end_cash,
    };
  });
};

interface PayrollSeasonLike extends SeasonLike {
  payroll: { total: number };
}

export interface HeldPayrollSeason {
  league_year: number;
  /** The payroll this line charges for the season. */
  payroll: number;
  /** Spending above what the club is already committed to that season. */
  replacement: number;
  interest: number;
  yearEndCash: number;
  /** Against the projection with nothing new signed. */
  change: number;
}

/**
 * The projection again as if the club kept spending what it pays this
 * season: every later season pays at least this season's full payroll, so
 * whoever leaves is replaced at the same cost. A season already committed
 * above that keeps its own figure. This season is as projected, and each
 * year starts from the last one's end, as the projection does.
 */
export const withPayrollHeld = (
  seasons: PayrollSeasonLike[],
  interestRate: number,
  interestPostedThisSeason: boolean,
): HeldPayrollSeason[] => {
  const heldPayroll = seasons[0]?.payroll.total ?? 0;
  let cash = seasons[0]?.starting_cash ?? 0;
  return seasons.map((season, index) => {
    const replacement =
      index === 0 ? 0 : Math.max(0, heldPayroll - season.payroll.total);
    const beforeInterest = cash + season.operating_result - replacement;
    const interest =
      index === 0 && interestPostedThisSeason
        ? 0
        : beforeInterest * interestRate;
    cash = beforeInterest + interest;
    return {
      league_year: season.league_year,
      payroll: season.payroll.total + replacement,
      replacement,
      interest,
      yearEndCash: cash,
      change: cash - season.projected_year_end_cash,
    };
  });
};

interface ContractLike {
  current_level: number;
  contract_phase: string;
  is_expiring: boolean;
  has_extension: boolean;
  extension_eligible: boolean;
}

/** What happens to a player's contract when this season ends. */
export type ContractDecision =
  | "extend"
  | "free_agent"
  | "arbitration"
  | "pre_arb"
  | "minor_renewal"
  | "extended"
  | "under_contract";

export const CONTRACT_DECISIONS: ReadonlyArray<
  readonly [ContractDecision, string, string]
> = [
  [
    "extend",
    "Can be extended",
    "In the last year of an MLB deal with six or more service years. Extend before the season ends or he becomes a free agent.",
  ],
  [
    "free_agent",
    "Becoming free agents",
    "Out of contract with six or more service years and not extendable now. They enter free agency when the season ends.",
  ],
  [
    "arbitration",
    "Arbitration renewals",
    "Three to five service years. Each renews for one year at a salary set from his performance.",
  ],
  [
    "pre_arb",
    "Pre-arbitration renewals",
    "Under three service years. Each renews for one year at the league's set salary.",
  ],
  [
    "minor_renewal",
    "Minor league renewals",
    "Not at MLB when the season ends. Each renews for one year at the minor league salary, whatever his service time.",
  ],
  [
    "extended",
    "Already extended",
    "A new deal starts when this one ends.",
  ],
  [
    "under_contract",
    "Under contract past this season",
    "Nothing to decide this year.",
  ],
];

/**
 * Which decision a contract belongs under. The order matters: an extension
 * already signed wins, then anything that does not expire, then the End
 * Season rule for one that does.
 */
export const contractDecision = (row: ContractLike): ContractDecision => {
  if (row.has_extension) return "extended";
  if (row.extension_eligible) return "extend";
  if (!row.is_expiring) return "under_contract";
  if (row.current_level < 9) return "minor_renewal";
  if (row.contract_phase === "pre_arb") return "pre_arb";
  if (row.contract_phase === "arb_eligible") return "arbitration";
  return "free_agent";
};

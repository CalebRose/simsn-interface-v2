// A club's financial outlook (baseball API: services/financial_outlook.py,
// docs/financial_outlook.md).

/** A projected figure: the same three numbers when it is exact. */
export interface OutlookRange {
  low: number;
  expected: number;
  high: number;
}

/** What a player costs the club in one season, and why. */
export type OutlookCostKind =
  | "committed"
  | "minor_renewal"
  | "pre_arb"
  | "arbitration";

export interface OutlookPlayerSeason {
  league_year: number;
  kind: OutlookCostKind;
  /** Null for an arbitration case the league has no estimate for. */
  amount: number | null;
  /** 1 to 3, on an arbitration season. */
  arb_year?: number;
}

export interface OutlookPlayer {
  player_id: number;
  player_name: string;
  ptype: "Pitcher" | "Position";
  age: number;
  /** 4 to 9; 9 is MLB. */
  level: number;
  service_years: number;
  phase: "minor" | "pre_arb" | "arb_eligible" | "fa_eligible";
  seasons: OutlookPlayerSeason[];
  /** The last season he is the club's; null for a minor leaguer, who renews indefinitely. */
  free_agent_after: number | null;
}

export interface OutlookSeason {
  league_year: number;
  is_current: boolean;
  /** False when the league has not set this year's budgets yet, so revenue is a range. */
  budgets_exact: boolean;
  starting_cash: number;
  revenue: {
    media: OutlookRange;
    performance: OutlookRange;
    /** The whole season. */
    expected: number;
    /** Still to be received: less than `expected` once the current season is under way. */
    ahead: number;
  };
  payroll: {
    committed_mlb: number;
    committed_minors: number;
    retained: number;
    minor_renewals: number;
    pre_arb: number;
    arbitration: number;
    committed: number;
    estimated: number;
    /** The whole season. */
    total: number;
    /** Still to be paid this season. */
    ahead: number;
    /** Arbitration cases with no estimate, left out of the totals. */
    unpriced_players: number;
  };
  mlb_players_accounted_for: number;
  open_mlb_spots: number;
  becoming_free_agents: { player_id: number; player_name: string }[];
  operating_result: number;
  interest: number;
  projected_year_end_cash: number;
}

export interface FinancialOutlook {
  org: { id: number; abbrev: string };
  org_id: number;
  current_league_year: number;
  cash: { now: number; held_by_offers: number; free: number };
  season_progress: {
    weeks_total: number;
    weeks_posted: number;
    weeks_remaining: number;
    media_posted: boolean;
    interest_posted: boolean;
  };
  parameters: {
    media_share: number;
    win_share: number;
    win_share_seasons: number[];
    interest_rate: number;
    inflation: { min: number; mean: number; max: number };
    minor_salary: number;
    pre_arb_salary: number;
    arbitration_threshold: number;
    free_agency_threshold: number;
  };
  seasons: OutlookSeason[];
  players: OutlookPlayer[];
  /** The club's ledger totalled by league year and entry type. */
  history: {
    league_year: number;
    entry_type: string;
    total: number;
    entries: number;
  }[];
  assumptions: string[];
}

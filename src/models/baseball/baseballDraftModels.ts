// ═══════════════════════════════════════════════
// Draft Phase
// ═══════════════════════════════════════════════

export type DraftPhase = "SETUP" | "IN_PROGRESS" | "PAUSED" | "SIGNING" | "COMPLETE";

// ═══════════════════════════════════════════════
// Round Modes
// ═══════════════════════════════════════════════

export type RoundMode = "live" | "auto";

export interface RoundModeConfig {
  round: number;
  mode: RoundMode;
}

// ═══════════════════════════════════════════════
// Draft State (from GET /draft/state)
// ═══════════════════════════════════════════════

export interface BaseballDraftState {
  league_year_id: number;
  phase: DraftPhase;
  current_round: number;
  current_pick: number;            // 1-30 within round
  total_rounds: number;
  picks_per_round: number;
  seconds_per_pick: number;
  is_snake: boolean;
  pick_deadline_at: string | null; // ISO timestamp, null when paused/auto
  seconds_remaining: number | null;
  current_round_mode: RoundMode;
  auto_rounds_locked: boolean;
}

// ═══════════════════════════════════════════════
// Draft Pick (from GET /draft/board)
// ═══════════════════════════════════════════════

export type SignStatus = "pending" | "signed" | "passed" | "refused";

/** College class after the season just played; "hs_senior" = HS graduate. */
export type DraftClassYear = "hs_senior" | "freshman" | "sophomore" | "junior" | "senior";

export const DRAFT_CLASS_LABELS: Record<DraftClassYear, { short: string; long: string }> = {
  hs_senior: { short: "HS", long: "High school senior" },
  freshman: { short: "FR", long: "College freshman" },
  sophomore: { short: "SO", long: "College sophomore" },
  junior: { short: "JR", long: "College junior" },
  senior: { short: "SR", long: "College senior" },
};

/**
 * How willing a class is to sign below his ask (draft guide §9): underclassmen
 * would rather go back to school. Used only for the client-side estimate.
 */
export const DRAFT_SIGN_WILLINGNESS: Record<DraftClassYear, number> = {
  hs_senior: 1.0,
  senior: 1.0,
  junior: 0.6,
  sophomore: 0.35,
  freshman: 0.2,
};

/** Offers per pick before the player refuses and returns to school. */
export const DRAFT_MAX_OFFERS = 3;

/** Estimated chance an offer is accepted (the server's answer is final). */
export const estimateDraftAcceptance = (
  offer: number,
  ask: number,
  classYear: DraftClassYear | null | undefined,
): number => {
  if (!ask || offer >= ask) return 1;
  const willingness = classYear ? DRAFT_SIGN_WILLINGNESS[classYear] ?? 1 : 1;
  const base = Math.min(Math.max((offer / ask - 0.6) / 0.4, 0), 1);
  return base * willingness;
};

export interface DraftSignOffer {
  offer_no: number;
  amount: number;
  result: "accepted" | "rejected" | string;
  created_at?: string;
}

export interface BaseballDraftPick {
  pick_id: number;
  round: number;
  pick_in_round: number;
  overall_pick: number;
  original_org_id: number;
  current_org_id: number;
  player_id: number | null;
  player_name: string | null;
  picked_at: string | null;
  is_auto_pick: boolean;
  slot_value: number;
  sign_status: SignStatus | null;
  class_year?: DraftClassYear | null;
  offers_made?: number;
  bonus_agreed?: number | null;
  // Org-private negotiation fields (GET /draft/picks/{org} only)
  ask_bonus?: number | null;
  offers_remaining?: number;
  offers?: DraftSignOffer[];
  contract_id?: number | null;
}

// ═══════════════════════════════════════════════
// Draft Board Response (GET /draft/board)
// ═══════════════════════════════════════════════

export interface DraftBoardResponse {
  picks: BaseballDraftPick[];
}

// ═══════════════════════════════════════════════
// Eligible Players (from GET /draft/eligible)
// ═══════════════════════════════════════════════

export interface BaseballDraftee {
  player_id: number;
  first_name: string;
  last_name: string;
  age: number;
  source: "college" | "hs";
  draft_rank: number | null;
  class_year?: DraftClassYear | null;
  composite_score: number | null;
  star_rating: number | null;
  pitcher_role: string | null;
  position: string;
  height: number;
  weight: number;
  bat_hand: string;
  throw_hand: string;
  overall_grade: string | null;
  is_draft_eligible: boolean;
  college_team?: string;
  college_abbrev?: string;
  bio?: {
    firstname: string;
    lastname: string;
    age: number;
    ptype: "Pitcher" | "Position";
    height: number;
    weight: number;
    bat_hand: string;
    pitch_hand: string;
    arm_angle: string | null;
    durability: number | string;
    injury_risk: number | string;
    pitch1_name: string | null;
    pitch2_name: string | null;
    pitch3_name: string | null;
    pitch4_name: string | null;
    pitch5_name: string | null;
  };
  attributes?: Record<string, any>;
  potentials?: Record<string, any>;
  letter_grades?: Record<string, any>;
  ratings?: Record<string, any>;
  scouting?: {
    unlocked: string[];
    attrs_precise: boolean;
    pots_precise: boolean;
    available_actions: string[];
  };
}

export interface EligiblePlayersParams {
  league_year_id: number;
  available_only?: boolean;
  source?: "college" | "hs";
  search?: string;
  viewing_org_id?: number;
  limit?: number;
  offset?: number;
}

export interface EligiblePlayersResponse {
  players: BaseballDraftee[];
  total: number;
  limit: number;
  offset: number;
}

// ═══════════════════════════════════════════════
// Draft Initialize (POST /draft/admin/initialize)
// ═══════════════════════════════════════════════

export interface DraftInitializeParams {
  league_year_id: number;
  total_rounds?: number;
  seconds_per_pick?: number;
  is_snake?: boolean;
  live_rounds?: number[];
}

export interface DraftInitializeResponse {
  league_year_id: number;
  total_rounds: number;
  picks_per_round: number;
  total_picks: number;
  eligible_players: number;
  draft_order: number[];
  live_rounds: number[];
}

// ═══════════════════════════════════════════════
// Making a Pick (POST /draft/pick)
// ═══════════════════════════════════════════════

export interface MakePickRequest {
  league_year_id: number;
  org_id: number;
  player_id: number;
}

export interface MakePickResponse {
  pick_id: number;
  round: number;
  pick_in_round: number;
  overall_pick: number;
  org_id: number;
  player_id: number;
  player_name: string;
  is_auto_pick: boolean;
  draft_complete: boolean;
  auto_round_next: boolean;
}

// ═══════════════════════════════════════════════
// Auto-Draft Preferences
// ═══════════════════════════════════════════════

export interface AutoDraftQueueEntry {
  player_id: number;
  priority: number;
}

export interface AutoDraftPreferences {
  org_id: number;
  pitcher_quota: number;
  hitter_quota: number;
  locked: boolean;
  queue: AutoDraftQueueEntry[];
}

export interface SetAutoPrefsRequest {
  league_year_id: number;
  org_id: number;
  pitcher_quota?: number;
  hitter_quota?: number;
  queue?: number[];
}

// ═══════════════════════════════════════════════
// Auto Rounds (POST /draft/admin/run-auto-rounds)
// ═══════════════════════════════════════════════

export interface AutoRoundsResponse {
  picks_made: number;
  picks: MakePickResponse[];
}

// ═══════════════════════════════════════════════
// Signing (POST /draft/sign/{pick_id})
// ═══════════════════════════════════════════════

export interface SignPickRequest {
  league_year_id: number;
  /** Defaults to the slot value on the server when omitted. */
  bonus?: number;
}

/**
 * A rejected offer is still a 200: check `accepted`. `status` becomes
 * "refused" on the third rejection (he returns to school).
 */
export interface SignPickResponse {
  accepted: boolean;
  status: SignStatus;
  draft_pick_id: number;
  player_id: number;
  player_name: string;
  org_id: number;
  slot_value: number;
  ask_bonus: number;
  class_year?: DraftClassYear | null;
  offer_no: number;
  offer: number;
  accept_probability: number;
  offers_remaining: number;
  // Present when accepted
  transaction_id?: number;
  contract_id?: number;
  bonus?: number;
  years?: number;
  level?: number;
}

export interface PassPickResponse {
  draft_pick_id: number;
  status: "passed";
}

// ═══════════════════════════════════════════════
// Draft Trade
// ═══════════════════════════════════════════════

export interface DraftTradeRequest {
  league_year_id: number;
  pick_id: number;
  from_org_id: number;
  to_org_id: number;
  trade_proposal_id?: number | null;
}

export interface DraftTradeProposal {
  id: number;
  league_year_id: number;
  proposing_org_id: number;
  proposing_org_abbrev: string;
  receiving_org_id: number;
  receiving_org_abbrev: string;
  picks_offered: number[];
  picks_requested: number[];
  status: "pending" | "accepted" | "rejected";
  created_at: string;
}

// ═══════════════════════════════════════════════
// WebSocket Message Types
// ═══════════════════════════════════════════════

export type BaseballDraftWSMessage =
  | { type: "draft_state_change"; phase: DraftPhase; current_round: number; current_pick: number }
  | { type: "draft_pick_made"; pick_id: number; round: number; pick_in_round: number; overall_pick: number; org_id: number; player_id: number; player_name: string; is_auto_pick: boolean; draft_complete: boolean; auto_round_next: boolean }
  | { type: "draft_trade_completed"; round: number; pick_in_round: number; from_org_id: number; to_org_id: number }
  | { type: "auto_rounds_started"; league_year_id: number; starting_round: number }
  | { type: "auto_rounds_completed"; league_year_id: number; picks_made: number }
  | { type: "draft_autopilot_changed"; league_year_id: number }
  | { type: "draft_trade_proposed" | "draft_trade_rejected"; [key: string]: unknown };

// ═══════════════════════════════════════════════
// Constants & Helpers
// ═══════════════════════════════════════════════

export const ROUNDS = 20;
export const PICKS_PER_ROUND = 30;
export const TOTAL_PICKS = ROUNDS * PICKS_PER_ROUND;

export const BASEBALL_DRAFT_POSITIONS = [
  { value: "C", label: "Catcher" },
  { value: "1B", label: "First Base" },
  { value: "2B", label: "Second Base" },
  { value: "3B", label: "Third Base" },
  { value: "SS", label: "Shortstop" },
  { value: "LF", label: "Left Field" },
  { value: "CF", label: "Center Field" },
  { value: "RF", label: "Right Field" },
  { value: "DH", label: "Designated Hitter" },
  { value: "SP", label: "Starting Pitcher" },
  { value: "RP", label: "Relief Pitcher" },
];

export const formatDraftTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

export const formatSlotValue = (value: number): string => {
  if (value >= 1_000_000) {
    const m = value / 1_000_000;
    return `$${m % 1 === 0 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (value >= 1_000) {
    const k = value / 1_000;
    return `$${k % 1 === 0 ? k.toFixed(0) : k.toFixed(0)}K`;
  }
  return `$${value.toLocaleString()}`;
};

export type BaseballDraftTab =
  | "bigboard"
  | "eligible"
  | "scouting"
  | "warroom"
  | "preferences"
  | "mypicks"
  | "signing"
  | "admin";

// ═══════════════════════════════════════════════
// Automation: the clock by round, draft days, plans and autopilot
// (API: services/draft_auto.py). Every field is optional on the state so an
// API without the feature still reads.
// ═══════════════════════════════════════════════

export interface DraftAutomationState {
  /** False until the API's plan tables exist: plans and autopilot are off. */
  plans_installed?: boolean;
  /** Seconds a club has for a pick in the current round. */
  round_clock_seconds?: number;
  clock?: { by_round: Record<string, number>; default: number };
  /** First and last round of each draft day. */
  days?: [number, number][];
  /** The draft day (from 1) the current round belongs to. */
  day?: number;
  /** Paused at the end of a draft day, waiting for the next to start. */
  day_break?: boolean;
  /** The admin has every club on autopilot. */
  automate_all?: boolean;
  autopilot_org_ids?: number[];
  on_clock_org_id?: number | null;
}

export type DraftStateWithAutomation = BaseballDraftState & DraftAutomationState;

/** What a plan can ask for: a position, a group of positions, or a role. */
export type DraftNeedGroup =
  | "SP" | "RP" | "P"
  | "C" | "1B" | "2B" | "3B" | "SS" | "LF" | "CF" | "RF"
  | "MI" | "CI" | "IF" | "COF" | "OF" | "BAT";

export interface DraftNeedOption {
  group: DraftNeedGroup;
  label: string;
  pitching: boolean;
}

export interface DraftPlanTarget {
  group: DraftNeedGroup;
  count: number;
  /** Only players with the experience to play there at once. */
  ready: boolean;
}

export type DraftAgeLean = "any" | "younger" | "older";
export type DraftSourceLean = "any" | "college" | "hs";

export interface DraftPlan {
  targets: DraftPlanTarget[];
  /** -2 (ready now) to 2 (ceiling). */
  lean: number;
  age: DraftAgeLean;
  source: DraftSourceLean;
  avoid: number[];
}

export interface DraftPlanResponse {
  org_id: number;
  league_year_id: number;
  installed: boolean;
  autopilot: boolean;
  plan: DraftPlan;
  /** The club's ordered board: taken before anything in the plan. */
  board: number[];
  updated_by: string | null;
  updated_at: string | null;
  needs?: DraftNeedOption[];
}

export interface SetDraftPlanRequest {
  league_year_id: number;
  org_id: number;
  plan?: DraftPlan;
  autopilot?: boolean;
  board?: number[];
  updated_by?: string;
}

export type DraftAutoReason = "board" | "plan" | "best";

export interface DraftPreviewPick {
  player_id: number;
  player_name: string | null;
  reason: DraftAutoReason;
  group: DraftNeedGroup | null;
  group_label: string | null;
}

export interface DraftPlanPreview {
  picks: DraftPreviewPick[];
  needs: (DraftPlanTarget & { label: string; filled: number })[];
  drafted: number;
}

/** A prospect as the viewing club's scouts see him. */
export interface DraftProspect {
  player_id: number;
  first_name: string;
  last_name: string;
  age: number | null;
  source: "college" | "hs" | "intam";
  draft_rank: number | null;
  class_year: DraftClassYear | null;
  star_rating: number | null;
  school: string | null;
  bio: {
    ptype: "Pitcher" | "Position";
    height?: number;
    bat_hand?: string;
    pitch_hand?: string;
    [key: string]: unknown;
  };
  ratings: Record<string, number | string | null>;
  potentials: Record<string, string | null>;
  /** The shown rating for each need he could fill. */
  needs: Partial<Record<DraftNeedGroup, number>>;
  /** His best shown rating at any spot. */
  best: number | null;
  /** The mean of his shown potentials, on the 20-80 scale. */
  potential: number | null;
  /** Positions he has the experience to play at once. */
  ready: string[];
  scouted: { ratings: boolean; potentials: boolean };
  board_place?: number | null;
  drafted: { org_id: number; overall_pick: number } | null;
}

export type DraftProspectStatus = "board" | "scouted" | "unscouted";

export interface DraftProspectQuery {
  league_year_id: number;
  viewing_org_id: number;
  page?: number;
  per_page?: number;
  sort?: string;
  dir?: "asc" | "desc";
  search?: string;
  source?: "college" | "hs";
  ptype?: "Pitcher" | "Position";
  need?: DraftNeedGroup;
  ready?: boolean;
  status?: DraftProspectStatus;
  available_only?: boolean;
}

export interface DraftProspectsResponse {
  players: DraftProspect[];
  total: number;
  page: number;
  per_page: number;
  sort: string;
  /** How deep into the consensus ranking the list reaches without a search. */
  pool_limit: number;
  searched: boolean;
}

export interface DraftSettingsRequest {
  league_year_id: number;
  clock?: Record<string, number>;
  clock_default?: number;
  days?: [number, number][];
  announce_rounds?: number;
}

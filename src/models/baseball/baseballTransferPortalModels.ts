// College transfer portal (baseball API: transfer_portal/,
// services/transfer_portal.py; docs/transfer_portal.md).

import type {
  PlayerPotentials,
  PlayerRatings,
  VisibilityContext,
} from "./baseballModels";
import type { ScoutingPlayerBio } from "./baseballScoutingModels";

export type TransferPortalStatus = "pending" | "active" | "complete";

export interface TransferPortalState {
  league_year_id: number;
  /** False until the league has installed the portal tables. */
  installed: boolean;
  /** False when the league has switched the portal off. */
  enabled: boolean;
  current_week: number;
  total_weeks: number;
  status: TransferPortalStatus;
  points_per_week: number;
  max_points_per_player: number;
}

export interface TransferPortalBudget {
  points_per_week: number;
  max_per_player: number;
  spent_this_week: number;
  remaining: number;
}

/** How a player came to be in the portal. */
export type TransferPortalSource = "cut" | "unsigned";

/** How close a player is to committing. Other programs' points are never sent. */
export type TransferPortalInterestStage =
  | "Open"
  | "Listening"
  | "Narrowing"
  | "Ready to commit";

export interface TransferPortalPlayer {
  id: number;
  player_id: number;
  // The standard player display, fuzzed for the viewing program. Empty
  // ratings and potentials mean the API withheld them.
  bio?: ScoutingPlayerBio;
  ratings?: PlayerRatings;
  potentials?: PlayerPotentials;
  visibility_context?: VisibilityContext | null;
  displayovr?: number | string | null;
  listed_position?: string | null;
  source: TransferPortalSource;
  /** The program that cut him, if one did. */
  from_org_abbrev: string | null;
  /** Seasons of eligibility left, the coming one included. */
  eligibility_years: number;
  class_year: string;
  /** From before college moved to five seasons for everyone: always false for new entries. */
  redshirted: boolean;
  star_rating: number;
  entered_week: number;
  status: "available" | "committed" | "walkon" | "retired";
  committed_to: string | null;
  week_committed: number | null;
  programs_interested: number;
  interest_stage: TransferPortalInterestStage | null;
  my_points_total: number;
  my_points_this_week: number;
  i_lead: boolean;
  /** True for a player this program cut; it cannot recruit him back this year. */
  cut_by_me: boolean;
}

export interface TransferPortalPoolResponse {
  state: TransferPortalState;
  /** Null when no viewing program was given. */
  budget: TransferPortalBudget | null;
  players: TransferPortalPlayer[];
}

export interface TransferPortalCommitment {
  player_id: number;
  player_name: string;
  ptype: "Pitcher" | "Position";
  age: number;
  org_id: number;
  org_abbrev: string;
  from_org_abbrev: string | null;
  source: TransferPortalSource;
  week_committed: number;
  star_rating: number;
  class_year: string;
}

export interface TransferPortalInvestment {
  player_id: number;
  points: number;
}

export interface TransferPortalInvestRequest {
  org_id: number;
  league_year_id?: number;
  week: number;
  investments: TransferPortalInvestment[];
}

export interface TransferPortalInvestResponse {
  accepted: TransferPortalInvestment[];
  errors: { player_id: number; error: string }[];
  budget_remaining: number;
}

export interface TransferPortalCutResponse {
  player_id: number;
  org_id: number;
  eligibility_years: number;
  status: "available";
}

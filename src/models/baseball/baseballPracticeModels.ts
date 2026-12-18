// Practice picks and positional familiarity (baseball API: practice/,
// services/familiarity.py; docs/practice_frontend_guide.md).

/** A defensive position as the familiarity system codes it. `p` is fielding as a pitcher. */
export type FamiliarityPositionCode =
  | "c"
  | "fb"
  | "sb"
  | "tb"
  | "ss"
  | "lf"
  | "cf"
  | "rf"
  | "p";

/** How ready a player is at a position. Proficient means no penalty at his level. */
export type FamiliarityTier =
  | "Unfamiliar"
  | "Learning"
  | "Capable"
  | "Proficient";

export interface FamiliarityPosition {
  position_code: FamiliarityPositionCode;
  label: string;
  tier: FamiliarityTier;
  /** False when the score comes entirely from a related position. */
  played: boolean;
  // The rest is sent only to the organisation holding the player's contract.
  /** Effective score, 0 to 100, after transfer from related positions. */
  familiarity?: number;
  /** What he has earned at this exact position. */
  own?: number;
  /** Fielding penalty there, 0 to 1, at his level and the league's intensity. */
  penalty?: number;
  last_active_year?: number | null;
}

export interface PracticeOption {
  position_code: FamiliarityPositionCode;
  label: string;
}

export interface PracticeAttributeOption {
  attr: string;
  label: string;
  kind: "ability" | "pitch";
}

export interface PracticeOptions {
  positions: PracticeOption[];
  attributes: PracticeAttributeOption[];
  tiers: FamiliarityTier[];
  /** How hard the league applies the penalty this season, 0 to 1. At 0 nobody is penalised. */
  intensity: number;
  /** A practice week's gain as a share of a starter's weekly rate. */
  practice_share: number;
  /** Points a camp position drill adds, before the age multiplier. */
  camp_points: number;
  /** Potential-grade steps a full season on one practice attribute is worth. */
  practice_attr_steps: number;
  /** Per level: the score that means ready, and the most play there can earn. */
  levels: Record<string, { ready_line: number | null; cap: number }>;
}

export interface PracticePlayer {
  player_id: number;
  name: string;
  age: number;
  ptype: "Pitcher" | "Position";
  level: number;
  practice_position: FamiliarityPositionCode | null;
  practice_attr: string | null;
  camp_position: FamiliarityPositionCode | null;
  /** "user" once the organisation sets a pick of its own; null or "auto" until then. */
  source: "auto" | "user" | null;
  /** Weeks banked this season per practice attribute. */
  attr_weeks: Record<string, number>;
  /** Best first; positions with no familiarity are left out. */
  positions: FamiliarityPosition[];
}

export interface PracticeResponse {
  org_id: number;
  league_year_id: number;
  /** False until the league has installed the familiarity tables. */
  installed: boolean;
  /** Once true, the camp position drill is locked for the season. */
  camp_applied: boolean;
  weeks_in_season: number;
  intensity: number;
  players: PracticePlayer[];
}

/** One player's picks to change. A key left out is untouched; null clears it. */
export interface PracticePick {
  player_id: number;
  position_code?: FamiliarityPositionCode | null;
  attr?: string | null;
  camp_position?: FamiliarityPositionCode | null;
}

export interface PracticeUpdateRequest {
  org_id: number;
  league_year_id?: number;
  items: PracticePick[];
  set_by?: string;
}

/** The save answers with the season it applied to; fetch the list again for the new state. */
export interface PracticeUpdateResponse {
  success: boolean;
  league_year_id: number;
  set: unknown[];
}

export interface PlayerFamiliarityResponse {
  player_id: number;
  installed: boolean;
  level: number;
  /** True only when the asking organisation holds the player's contract. */
  exact: boolean;
  intensity: number;
  ready_line: number | null;
  level_cap: number | null;
  positions: FamiliarityPosition[];
}

// Organization movement and the trade block
// (GET transactions/movement, trade-block; API repo docs/roster_rules.md).

/** A club's player as its own scouts see him, with what a move needs. */
export interface MovementPlayer {
  player_id: number;
  name: string;
  age: number | null;
  /** "Pitcher" or "Position". */
  ptype: string | null;
  position: string | null;
  bats: string | null;
  throws: string | null;
  /** The viewer's scouts' overall. */
  overall: string | number | null;
  org_id: number;
  org_abbrev: string;
  team_abbrev: string | null;
  level_id: number;
  contract_id: number;
  on_ir: boolean;
  contract_year: number | null;
  contract_years: number | null;
  salary: number | null;
  injury: { name: string; weeks_remaining: number } | null;
  /** 0-100, or null when the league has no fatigue record for him. */
  stamina: number | null;
  /** Set while he is on the injured list under a term. */
  il_term: {
    placed_week: number;
    min_weeks: number;
    eligible_week: number;
    /** True until the term is up. */
    locked: boolean;
    reason: string | null;
  } | null;
  on_block: boolean;
  block_note: string | null;
  /** The league moved him to bring the club inside a roster limit. */
  forced: boolean;
}

export interface MovementLevel {
  level_id: number;
  level_name: string;
  /** Active players: the injured list does not count. */
  count: number;
  injured_list: number;
  min_roster: number | null;
  max_roster: number | null;
  over_limit: boolean;
  under_limit: boolean;
  /** The unassigned level has no limit, only this warning. */
  warning: boolean;
}

export interface MovementForcedMove {
  id: number;
  player_id: number;
  contract_id: number;
  from_level: number;
  to_level: number;
  season_week: number;
  league_year_id: number;
  overall: string | null;
  created_at: string | null;
}

export interface MovementRules {
  enforce_limits: boolean;
  il_min_weeks: number;
  il_requires_injury: boolean;
  /** Limits will be acted on before the next games (in season, switched on). */
  limits_enforced_now: boolean;
  unassigned_level: number;
}

export interface TradeBlockNeeds {
  positions: string[];
  note: string | null;
}

export interface MovementView {
  org_id: number;
  org_abbrev: string;
  league_year_id: number;
  /** False until the league server has the roster rules turned on. */
  installed: boolean;
  week: number;
  offseason: boolean;
  rules: MovementRules;
  levels: MovementLevel[];
  players: MovementPlayer[];
  forced_moves: MovementForcedMove[];
  needs: TradeBlockNeeds;
}

/** A player on the league's trade block, as the viewer's scouts see him. */
export type TradeBlockPlayer = Omit<
  MovementPlayer,
  "injury" | "stamina" | "il_term" | "on_block" | "block_note" | "forced"
> & {
  note: string | null;
  listed_at: string | null;
};

export interface TradeBlockClubNeeds extends TradeBlockNeeds {
  org_id: number;
  org_abbrev: string;
}

export interface TradeBlockView {
  installed: boolean;
  players: TradeBlockPlayer[];
  needs: TradeBlockClubNeeds[];
  /** The positions a club may say it is looking for. */
  positions?: string[];
}

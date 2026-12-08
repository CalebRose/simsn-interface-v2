// The pro scouting board (baseball API: services/scouting_board.py,
// docs/scouting_board_frontend_guide.md).

import type { IFAEligiblePlayer } from "./baseballIFAModels";

export interface BoardBattingLine {
  g: number;
  pa: number;
  avg: number | null;
  obp: number | null;
  slg: number | null;
  ops: number | null;
  hr: number;
  rbi: number;
  sb: number;
  bb: number;
  so: number;
}

export interface BoardPitchingLine {
  g: number;
  gs: number;
  /** Innings as baseball writes them: 6.2 is six and two thirds. */
  ip: number;
  w: number;
  sv: number;
  era: number | null;
  whip: number | null;
  k9: number | null;
  bb9: number | null;
  hr9: number | null;
}

/** A pro player as the viewing club's scouts see him. */
export interface ProBoardPlayer {
  player_id: number;
  /** 4 to 9; 9 is MLB. */
  level: number;
  org_id: number;
  org_abbrev: string;
  team_id: number | null;
  on_ir: boolean;
  listed_position: string | null;
  displayovr: number | string | null;
  bio: IFAEligiblePlayer["bio"];
  /** Keyed `<attr>_display` and `<pos>_rating`; a number, a letter grade, or null when hidden. */
  ratings: Record<string, number | string | null>;
  /** Keyed `<attr>_pot`; a letter grade, "?" when unknown. */
  potentials: Record<string, string | null>;
  visibility_context?: { attributes_precise?: boolean; potentials_precise?: boolean };
  /** What the club has confirmed by scouting him. */
  scouted: { ratings: boolean; potentials: boolean };
  contract: {
    salary: number;
    /** What his own club pays of it. */
    holder_salary: number;
    years_remaining: number | null;
  };
  /** His season at the plate; null for a pitcher or a player with no line. */
  batting: BoardBattingLine | null;
  /** His season on the mound; null for a position player. */
  pitching: BoardPitchingLine | null;
  watching: boolean;
}

export type ProBoardStatus = "watchlist" | "scouted" | "unscouted";

export interface ProBoardQuery {
  viewing_org_id: number;
  page?: number;
  per_page?: number;
  level?: number;
  org_id?: number;
  ptype?: "Pitcher" | "Position";
  position?: string;
  min_age?: number;
  max_age?: number;
  search?: string;
  status?: ProBoardStatus;
  /** name, age, level, club, ovr, salary, years, a shown rating or potential, or bat:<stat> / pit:<stat>. */
  sort?: string;
  direction?: "asc" | "desc";
  /** The season the stat lines are from. */
  stats_league_year_id?: number;
}

export interface ProBoardResponse {
  players: ProBoardPlayer[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
  /** Players at each level, keyed "4" to "9". */
  level_counts: Record<string, number>;
  /** Every position in the set, for the filter. */
  positions: string[];
  /** False until the league has installed watchlists. */
  watchlist_installed: boolean;
  watchlist_count: number;
}

export interface WatchlistChange {
  org_id: number;
  player_id: number;
  watching: boolean;
}

/** A typical player at one position of a level, as the viewing club sees the level. */
export interface LeagueContextRow {
  position: string;
  ptype: "Pitcher" | "Position";
  players: number;
  avg_age: number | null;
  avg_ovr: number | null;
  /** Average shown rating, keyed `<attr>_display`. */
  ratings: Record<string, number | null>;
  /** The position's combined line; `players` is how many had one. */
  batting: (BoardBattingLine & { players: number }) | null;
  pitching: (BoardPitchingLine & { players: number }) | null;
}

export interface LeagueContextResponse {
  level: number;
  players: number;
  avg_age: number | null;
  stats_league_year_id: number | null;
  positions: LeagueContextRow[];
}

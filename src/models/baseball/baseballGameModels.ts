// Where a game sits in its season (baseball API: services/game_context.py).

export interface GameRecord {
  wins: number;
  losses: number;
}

/** A club's place in its division (or conference) as of one game. */
export interface GameStanding {
  conference: string | null;
  division: string | null;
  /** 1 is first; clubs level with the one above share its place. */
  rank: number;
  teams: number;
  games_back: number;
  leader_abbrev: string | null;
}

/** One of a club's other games, for stepping to it. */
export interface GameLink {
  game_id: number;
  /** True when the club was at home. */
  home: boolean;
  opponent_id: number;
  opponent_abbrev: string | null;
  season_week: number;
  season_subweek: string | null;
  /** Null for a game with no winner. */
  won: boolean | null;
  score: number;
  opponent_score: number;
}

export interface GameContextSide {
  team_id: number;
  abbrev: string | null;
  /** Through this game. */
  record: GameRecord;
  /** Going into it. */
  record_before: GameRecord;
  home_record: GameRecord;
  away_record: GameRecord;
  /** The club's last ten at most; `games` says how many. */
  last: GameRecord & { games: number };
  /** "W3" or "L1"; null before the club has a result. */
  streak: string | null;
  /** Null when the club has no division or conference. */
  standing: GameStanding | null;
  previous_game: GameLink | null;
  next_game: GameLink | null;
}

export interface GameContext {
  game_id: number;
  season_week: number;
  season_subweek: string | null;
  league_level: number;
  /** "regular", or a postseason kind. */
  game_type: string;
  same_division: boolean;
  same_conference: boolean;
  home: GameContextSide;
  away: GameContextSide;
  /** The run of games between the two clubs this one belongs to. */
  series: {
    game_number: number;
    games: number;
    /** As it stood once this game was over. */
    home_wins: number;
    away_wins: number;
    game_ids: number[];
  };
  /** Every meeting of the two clubs this season, through this game. */
  season_series: { games: number; home_wins: number; away_wins: number };
}

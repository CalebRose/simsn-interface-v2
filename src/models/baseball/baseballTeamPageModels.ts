/**
 * An organization's page (`GET team-pages/<org_id>` and its activity and
 * lineup reads). The MLB club stands for an MLB organization; a college
 * program is its college club. Nothing here carries a rating.
 */

export interface ClubPageTeam {
  id: number;
  team_abbrev: string;
  team_city: string | null;
  team_name: string | null;
  team_nickname: string | null;
  team_level: number;
  conference: string | null;
  division: string | null;
  color_one: string | null;
  color_two: string | null;
  color_three: string | null;
  ballpark_name: string | null;
  ballpark_attendance: number | null;
}

export interface ClubPostseasonRound {
  round: string;
  label: string;
  opponent_id: number;
  wins: number;
  losses: number;
  /** Null while the series is going on. */
  won: boolean | null;
}

export interface ClubPostseasonRun {
  rounds: ClubPostseasonRound[];
  /** "Lost in Division Series", "World Series champions", "In Finals". */
  result: string;
  champion: boolean;
}

export interface ClubSeason {
  league_year_id: number;
  year: number;
  wins: number;
  losses: number;
  pct: number | null;
  runs_for: number;
  runs_against: number;
  run_diff: number;
  /** "NL East", a college conference, or null for a minor league. */
  group: string | null;
  finish: { place: number; of: number; games_back: number } | null;
  postseason: ClubPostseasonRun | null;
}

export interface ClubAffiliate extends ClubPageTeam {
  /** Its level's latest season, or null before it has played. */
  season: ClubSeason | null;
}

export type ClubStaffRole = "owner" | "gm" | "manager" | "scout" | "coach";

export interface ClubStaffTerm {
  id: number;
  org_id: number;
  league_year_id: number;
  league_year: number | null;
  role: ClubStaffRole;
  role_label: string;
  username: string;
  /** Both null: the whole season. */
  first_week: number | null;
  last_week: number | null;
  source: "recorded" | "backfill" | "admin";
  note: string | null;
}

export interface ClubAward {
  player_id: number;
  name: string;
  league_year_id: number;
  year: number | null;
  award_code: string;
  award_name: string;
  category: string | null;
  position: string | null;
  team_id: number | null;
}

export interface ClubLeaderRow {
  player_id: number;
  name: string;
  /** A count, or text for a rate (".300", "2.50"). */
  value: number | string;
  games: number;
}

export interface ClubLeaderCategory {
  key: string;
  label: string;
  rows: ClubLeaderRow[];
}

export interface ClubDraftPick {
  round: number;
  pick_in_round: number;
  overall_pick: number;
  player_id: number;
  name: string;
  ptype: string | null;
  /** The pick came from another organization. */
  acquired: boolean;
}

export interface ClubDraftClass {
  league_year_id: number;
  year: number | null;
  picks: ClubDraftPick[];
}

export interface ClubPage {
  org_id: number;
  org_abbrev: string;
  league: "mlb" | "college";
  team: ClubPageTeam;
  affiliates: ClubAffiliate[];
  staff: {
    /** Seat to username; null for an empty or computer-run seat. */
    current: Partial<Record<ClubStaffRole, string | null>>;
    history: ClubStaffTerm[];
    /** False until the league records staff history. */
    recorded: boolean;
    labels: Record<string, string>;
  };
  /** This season's salaries, the organization's share; null for college. */
  payroll: number | null;
  seasons: ClubSeason[];
  titles: { year: number; league_year_id: number; title: string }[];
  awards: ClubAward[];
  leaders: { batting: ClubLeaderCategory[]; pitching: ClubLeaderCategory[] };
  draft_classes: ClubDraftClass[];
}

export type ClubMoveKind = "promote" | "demote" | "ir_place" | "ir_activate";

export interface ClubInternalMove {
  id: number;
  kind: ClubMoveKind;
  player_id: number | null;
  name: string | null;
  ptype: string | null;
  /** For a promotion or demotion. */
  from_level: number | null;
  to_level: number | null;
  /** For an injured-list move. */
  level: number | null;
  executed_at: string | null;
  executed_by: string | null;
}

export interface ClubTradePlayer {
  player_id: number;
  name: string;
  ptype?: string | null;
}

export interface ClubMlbTrade {
  id: number;
  partner_org_id: number;
  partner_abbrev: string | null;
  executed_at: string | null;
  received: ClubTradePlayer[];
  sent: ClubTradePlayer[];
}

export interface ClubActivity {
  org_id: number;
  /** The start of "the last week". */
  since: string;
  internal_moves: ClubInternalMove[];
  mlb_trades: ClubMlbTrade[];
}

export interface ClubLineupPlayer {
  player_id: number;
  name: string;
  ptype?: string | null;
}

/** Every MLB organization's payroll this season, most first (GET team-pages/payrolls). */
export interface LeaguePayrollClub {
  org_id: number;
  org_abbrev: string;
  payroll: number;
  /** 1 pays the most; clubs that pay the same share a place. */
  rank: number;
}

export interface LeaguePayrolls {
  clubs: LeaguePayrollClub[];
  count: number;
}

/** Why a preview names its starter (GET team-pages/game/:id/preview). */
export type GamePreviewBasis =
  /** The club's next game: whoever the engine would start today. */
  | "next"
  /** A later game: the rotation turn it falls on. */
  | "rotation"
  /** No set rotation: the engine chooses on the day; today's choice stands in. */
  | "unset";

export interface GamePreviewSide {
  team_id: number;
  starting_pitcher: (ClubLineupPlayer & { throws: "L" | "R" | null }) | null;
  lineup: (ClubLineupPlayer & { order: number; position: string | null })[];
  basis: GamePreviewBasis | null;
  /** The club's games still to play before this one. */
  games_before: number | null;
  /** The hand the lineup was set against. */
  vs_hand?: "L" | "R" | null;
  /** Why there is no lineup, when there is none. */
  reason?: string;
}

/** Who should play in a game not yet played, from each club's gameplan as it stands. */
export interface GamePreview {
  game_id: number;
  season_week: number;
  season_subweek: string;
  /** A played game has its box score instead; both sides are then null. */
  played: boolean;
  home: GamePreviewSide | null;
  away: GamePreviewSide | null;
}

export interface ClubProjectedLineup {
  team_id: number;
  week: number;
  starting_pitcher: ClubLineupPlayer | null;
  lineup: (ClubLineupPlayer & { order: number; position: string | null })[];
  bench: ClubLineupPlayer[];
  /** The set rotation in the order its turns come, the man whose turn it is first. */
  rotation?: (ClubLineupPlayer & { slot: number; turn: number; starts_next: boolean })[];
  /** False when the club has set no rotation and the engine picks a starter itself. */
  rotation_set?: boolean;
  /** Why there is no lineup, when there is none. */
  reason?: string;
}

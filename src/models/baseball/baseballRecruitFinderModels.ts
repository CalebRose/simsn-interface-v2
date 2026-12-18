/**
 * The recruit finder (`GET scouting/college-pool?finder=1`): a recruit's pool
 * row with where his recruitment stands and the positions he can play, and a
 * program's roster by position and class (`GET recruiting/needs/<org id>`).
 */
import type { PoolPlayer } from "./baseballScoutingModels";

export type RecruitInterest = "Low" | "Medium" | "High" | "Very High";

export type FamiliarityTier = "Unfamiliar" | "Learning" | "Capable" | "Proficient";

export interface RecruitFamiliarity {
  /** "SS", "1B", "P". */
  position: string;
  /** How ready he is there against the college line. */
  tier: FamiliarityTier;
  /** He has played there; false when it only carries over from another position. */
  played: boolean;
}

export interface RecruitStatus {
  /** "Open", "Listening to Offers", "May Sign Soon", "Signed to ABC". */
  status: string;
  committed_to: {
    org_id: number;
    org_abbrev: string;
    week_committed: number;
    team_id: number | null;
  } | null;
  /** All schools' interest together, blurred for the viewer. */
  interest_gauge: RecruitInterest;
  /** The other schools with at least half the leader's points. */
  competitor_team_ids: number[];
  on_board: boolean;
  /** The program has passed on him. */
  passed: boolean;
  your_points: number;
  /** The program can see some of his potentials. */
  scouted: boolean;
}

export interface FinderRecruit extends PoolPlayer {
  recruiting: RecruitStatus;
  /** Most familiar first. Empty when the league has no familiarity data. */
  familiarity: RecruitFamiliarity[];
}

export interface RecruitFinderResponse {
  total: number;
  page: number;
  per_page: number;
  pages: number;
  players: FinderRecruit[];
  /** Every home area in the pool, for the pick list. */
  areas?: string[];
  /** False until the league has the pass action turned on. */
  pass_installed?: boolean;
}

export type RosterClass = "FR" | "SO" | "JR" | "SR" | "GR";

export interface RosterNeedRow {
  /** "P", "C", "1B" … or "Other". */
  position: string;
  total: number;
  /** In their last year of eligibility. */
  leaving: number;
  returning: number;
  classes: Record<RosterClass, number>;
}

export interface RosterNeeds {
  org_id: number;
  players: number;
  leaving: number;
  /** Recruits signed this cycle. */
  signed: number;
  pass_installed: boolean;
  positions: RosterNeedRow[];
}

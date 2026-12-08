// The rules behind the baseball player window and player page: where a
// player's page lives, what his header shows, which season's line the window
// leads with, and how his injuries and splits read. Pure, so
// scripts/testBaseballPlayer.cjs can check them.

import { SimMLB } from "../_constants/constants";

// ─── The page ───────────────────────────────────────────────────────────────

/** The address of a player's page: shareable, and the same for every viewer. */
export const baseballPlayerPath = (league: string, playerId: number): string =>
  `${league === SimMLB ? "/mlb" : "/collegebaseball"}/player/${playerId}`;

/** The id in a player page's address, or null when it is not one. */
export const playerIdFromParam = (param: string | undefined): number | null => {
  if (!param || !/^\d+$/.test(param)) return null;
  const id = Number(param);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

// ─── The header ─────────────────────────────────────────────────────────────

export const heightText = (inches: number | null | undefined): string => {
  if (!inches || inches <= 0) return "–";
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
};

const HANDS: Record<string, string> = { R: "Right", L: "Left", S: "Switch" };

/** "Right / Left": how he bats and how he throws. */
export const handsText = (
  bats: string | null | undefined,
  throws: string | null | undefined,
): string => `${HANDS[bats ?? ""] ?? "–"} / ${HANDS[throws ?? ""] ?? "–"}`;

/** What a player window's header is given, whichever view it came from. */
export interface PlayerHeaderInfo {
  playerId: number;
  name: string;
  /** "Pitcher" or "Position". */
  ptype?: string | null;
  position?: string | null;
  /** The viewer's scouts' overall, as the server words it. */
  overall?: string | number | null;
  /** The organisation that holds him; none for a free agent or a prospect. */
  orgId?: number | null;
  /** Shown where a team would be: "Free agent", "International prospect". */
  status?: string;
  facts: [label: string, value: string][];
}

interface HeaderBio {
  id?: number;
  firstname?: string;
  lastname?: string;
  age?: number | null;
  ptype?: string | null;
  listed_position?: string | null;
  area?: string | null;
  city?: string | null;
  intorusa?: string | null;
  height?: number | null;
  weight?: number | null;
  bat_hand?: string | null;
  pitch_hand?: string | null;
  arm_angle?: string | null;
  durability?: string | number | null;
  injury_risk?: string | number | null;
  org_id?: number | null;
  stamina?: number;
  has_fatigue_data?: boolean;
}

const bioFacts = (bio: HeaderBio): [string, string][] => {
  const facts: [string, string][] = [];
  const add = (label: string, value: string | number | null | undefined) => {
    if (value !== null && value !== undefined && value !== "") facts.push([label, String(value)]);
  };
  add("Age", bio.age != null ? String(bio.age) : null);
  add("Bats / throws", handsText(bio.bat_hand, bio.pitch_hand));
  if (bio.ptype === "Pitcher") add("Arm angle", bio.arm_angle);
  add("Height", bio.height ? heightText(bio.height) : null);
  add("Weight", bio.weight ? `${bio.weight} lbs` : null);
  add("From", [bio.city, bio.area].filter(Boolean).join(", ") || null);
  add("Durability", bio.durability);
  add("Injury risk", bio.injury_risk);
  // Stamina is only a fact when the league has a fatigue record for him.
  if (bio.has_fatigue_data && bio.stamina != null) add("Stamina", `${Math.round(bio.stamina)}%`);
  return facts;
};

/** The header for a player seen through the scouting view (the usual one). */
export const headerFromScouting = (
  playerId: number,
  player: {
    bio: HeaderBio;
    displayovr?: string | number | null;
    listed_position?: string | null;
  },
  status?: string,
): PlayerHeaderInfo => ({
  playerId,
  name: `${player.bio.firstname ?? ""} ${player.bio.lastname ?? ""}`.trim() || `Player ${playerId}`,
  ptype: player.bio.ptype,
  position: player.listed_position ?? player.bio.listed_position,
  overall: player.displayovr ?? null,
  orgId: status ? null : (player.bio.org_id ?? null),
  status,
  facts: bioFacts(player.bio),
});

/** The header for a free agent whose scouting view has not arrived. */
export const headerFromFreeAgent = (
  playerId: number,
  bio: HeaderBio & { displayovr?: string | number | null },
  war?: number | null,
): PlayerHeaderInfo => {
  const facts = bioFacts(bio);
  if (war != null) facts.push(["WAR last season", String(war)]);
  return {
    playerId,
    name: `${bio.firstname ?? ""} ${bio.lastname ?? ""}`.trim() || `Player ${playerId}`,
    ptype: bio.ptype,
    position: bio.listed_position,
    overall: bio.displayovr ?? null,
    orgId: null,
    status: "Free agent",
    facts,
  };
};

/** The header for an international prospect at auction. */
export const headerFromProspect = (prospect: {
  player_id: number;
  player_name: string;
  age: number;
  ptype: string;
  area: string;
  star_rating: number;
}): PlayerHeaderInfo => ({
  playerId: prospect.player_id,
  name: prospect.player_name,
  ptype: prospect.ptype,
  orgId: null,
  status: "International prospect",
  facts: [
    ["Age", String(prospect.age)],
    ["From", prospect.area],
    ["Stars", `${prospect.star_rating} of 5`],
  ],
});

/** "Pitcher" and "Position" as a header says them. */
export const roleText = (ptype: string | null | undefined, position: string | null | undefined): string => {
  if (position) return position;
  if (ptype === "Pitcher") return "Pitcher";
  return ptype === "Position" ? "Position player" : "";
};

// ─── Injuries ───────────────────────────────────────────────────────────────

interface InjuryEvent {
  status: "active" | "healed";
  injury_name: string;
  weeks_remaining: number;
  weeks_assigned: number;
}

/** The injuries he has now, the longest first. */
export const currentInjuries = <Event extends InjuryEvent>(events: Event[]): Event[] =>
  events
    .filter((event) => event.status === "active")
    .sort((a, b) => b.weeks_remaining - a.weeks_remaining);

/** "Strained hamstring, back in about 3 weeks". */
export const injuryLine = (event: InjuryEvent): string => {
  const weeks = event.weeks_remaining;
  const back =
    weeks <= 0 ? "due back now" : `back in about ${weeks} ${weeks === 1 ? "week" : "weeks"}`;
  return `${event.injury_name}, ${back}`;
};

export const injuryLengthText = (event: InjuryEvent): string =>
  event.status === "active" && event.weeks_remaining > 0
    ? `${event.weeks_remaining} of ${event.weeks_assigned} weeks left`
    : `${event.weeks_assigned} ${event.weeks_assigned === 1 ? "week" : "weeks"}`;

// ─── Seasons ────────────────────────────────────────────────────────────────

/** League year ids do not run in step with years: each is looked up. */
export const seasonLabel = (
  leagueYearId: number,
  seasons: { id: number; year: number }[],
): string => {
  const known = seasons.find((season) => season.id === leagueYearId);
  return known ? String(known.year) : `Season ${leagueYearId}`;
};

/**
 * The season a quick look leads with: the newest one he has a line in,
 * among the seasons the calendar names (newest first), else the highest id.
 */
export const latestSeasonId = (
  rows: { league_year_id: number }[],
  seasons: { id: number; year: number }[],
): number | null => {
  if (rows.length === 0) return null;
  const played = new Set(rows.map((row) => row.league_year_id));
  const known = seasons.find((season) => played.has(season.id));
  return known ? known.id : Math.max(...played);
};

export const rowsOfSeason = <Row extends { league_year_id: number }>(
  rows: Row[] | undefined,
  leagueYearId: number | null,
): Row[] => (rows ?? []).filter((row) => row.league_year_id === leagueYearId);

/** Level ids as a career table names them. */
const LEVEL_NAMES: Record<number, string> = {
  9: "MLB",
  8: "AAA",
  7: "AA",
  6: "High-A",
  5: "A",
  4: "Rookie",
  3: "College",
  2: "INTAM",
  1: "High school",
};

export const levelName = (level: number | null | undefined): string =>
  level == null ? "" : (LEVEL_NAMES[level] ?? `Level ${level}`);

/** The seasons a career has, newest first, without the totals row. */
export const careerSeasons = (rows: { season: number | "Career" }[]): number[] =>
  [...new Set(rows.map((row) => row.season).filter((season): season is number => season !== "Career"))].sort(
    (a, b) => b - a,
  );

// ─── Game log ───────────────────────────────────────────────────────────────

/** A game log newest first, cut to the latest `count` (0 for all). */
export const latestGames = <Row extends { week: number; subweek: string; game_id: number }>(
  rows: Row[],
  count = 0,
): Row[] => {
  const sorted = [...rows].sort(
    (a, b) => b.week - a.week || b.subweek.localeCompare(a.subweek) || b.game_id - a.game_id,
  );
  return count > 0 ? sorted.slice(0, count) : sorted;
};

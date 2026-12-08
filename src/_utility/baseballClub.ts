// The rules behind a baseball organization's page (a "club page"): where it
// lives, how its seasons, staff terms and moves read, and which club a team
// belongs to. Pure, so scripts/testBaseballClub.cjs can check them.

import type {
  ClubInternalMove,
  ClubSeason,
  ClubStaffRole,
  ClubStaffTerm,
} from "../models/baseball/baseballTeamPageModels";

// ─── The page ───────────────────────────────────────────────────────────────

/** The league key for MLB, as the sport constants spell it. */
const MLB_LEAGUE = "SimMLB";

/**
 * The address of an organization's page: shareable and the same for every
 * viewer. An MLB organization's page is its MLB club's; every affiliate's
 * team links to it too.
 */
export const baseballClubPath = (league: string, orgId: number): string =>
  `${league === MLB_LEAGUE ? "/mlb" : "/collegebaseball"}/club/${orgId}`;

/** The id in a club page's address, or null when it is not one. */
export const orgIdFromParam = (param: string | undefined): number | null => {
  if (!param || !/^\d+$/.test(param)) return null;
  const id = Number(param);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

/**
 * The levels an organization's own clubs play at (college up to MLB).
 * National and All-Star teams are filed under an organization but are not
 * its clubs, so they lead to no club page.
 */
const CLUB_LEVELS = new Set([3, 4, 5, 6, 7, 8, 9]);

/** The organization a team (at any of its levels) belongs to, from the league's teams. */
export const orgIdOfTeam = (
  teams:
    | ReadonlyArray<{ team_id: number; team_level: number; org_id?: number | null }>
    | null
    | undefined,
  teamId: number | null | undefined,
): number | null => {
  if (teamId == null) return null;
  const team = (teams ?? []).find((candidate) => candidate.team_id === teamId);
  if (!team || !CLUB_LEVELS.has(team.team_level)) return null;
  return team.org_id ?? null;
};

// ─── Levels ─────────────────────────────────────────────────────────────────

const LEVEL_LABELS: Record<number, string> = {
  9: "MLB",
  8: "AAA",
  7: "AA",
  6: "High-A",
  5: "A",
  4: "Unassigned",
  3: "College",
};

export const clubLevelLabel = (level: number | null | undefined): string =>
  level == null ? "–" : (LEVEL_LABELS[level] ?? `Level ${level}`);

// ─── Seasons ────────────────────────────────────────────────────────────────

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th, 21st. */
export const ordinal = (place: number): string => {
  const tens = place % 100;
  if (tens >= 11 && tens <= 13) return `${place}th`;
  const suffix = ["th", "st", "nd", "rd"][place % 10] ?? "th";
  return `${place}${place % 10 > 3 ? "th" : suffix}`;
};

/** "91–71". */
export const recordText = (season: Pick<ClubSeason, "wins" | "losses">): string =>
  `${season.wins}–${season.losses}`;

/** "+70", "−12", "0". */
export const runDiffText = (diff: number): string =>
  diff > 0 ? `+${diff}` : diff < 0 ? `−${Math.abs(diff)}` : "0";

/** "1st in NL East", "2nd of 5 in NL East, 4 back", "3rd of 30". */
export const finishText = (season: Pick<ClubSeason, "finish" | "group">): string => {
  const { finish, group } = season;
  if (!finish) return "–";
  const where = group ? ` in ${group}` : "";
  if (finish.place === 1) return `1st of ${finish.of}${where}`;
  const back =
    finish.games_back > 0
      ? `, ${Number.isInteger(finish.games_back) ? finish.games_back : finish.games_back.toFixed(1)} back`
      : "";
  return `${ordinal(finish.place)} of ${finish.of}${where}${back}`;
};

/** How the club's season ended: its postseason, or "Missed the postseason" once it is over. */
export const postseasonText = (
  season: Pick<ClubSeason, "postseason">,
  seasonOver: boolean,
): string => {
  if (season.postseason) return season.postseason.result;
  return seasonOver ? "Missed the postseason" : "–";
};

/** The club's totals over every season shown. */
export const allTimeRecord = (
  seasons: ReadonlyArray<Pick<ClubSeason, "wins" | "losses">>,
): { wins: number; losses: number; pct: number | null } => {
  const wins = seasons.reduce((sum, season) => sum + season.wins, 0);
  const losses = seasons.reduce((sum, season) => sum + season.losses, 0);
  return { wins, losses, pct: wins + losses > 0 ? wins / (wins + losses) : null };
};

/** ".562". */
export const pctText = (pct: number | null | undefined): string =>
  pct == null ? "–" : pct.toFixed(3).replace(/^0/, "");

// ─── Staff ──────────────────────────────────────────────────────────────────

/** "the whole season", "week 4", "weeks 4–17", "from week 9", "until week 6". */
export const termWeeksText = (term: Pick<ClubStaffTerm, "first_week" | "last_week">): string => {
  const { first_week: first, last_week: last } = term;
  if (first == null && last == null) return "the whole season";
  if (first != null && last != null) return first === last ? `week ${first}` : `weeks ${first}–${last}`;
  return first != null ? `from week ${first}` : `until week ${last}`;
};

export interface StaffSeason {
  leagueYearId: number;
  year: number | null;
  /** Each seat's terms that season, in week order. */
  seats: { role: ClubStaffRole; label: string; terms: ClubStaffTerm[] }[];
}

/**
 * The staff history by season, newest first, each season's seats in the
 * order given (owner, GM, manager, scout; or the coach).
 */
export const staffBySeason = (
  history: ReadonlyArray<ClubStaffTerm>,
  roles: ReadonlyArray<ClubStaffRole>,
  labels: Readonly<Record<string, string>>,
): StaffSeason[] => {
  const seasons = new Map<number, StaffSeason>();
  for (const term of history) {
    const season = seasons.get(term.league_year_id) ?? {
      leagueYearId: term.league_year_id,
      year: term.league_year,
      seats: [],
    };
    seasons.set(term.league_year_id, season);
    let seat = season.seats.find((candidate) => candidate.role === term.role);
    if (!seat) {
      seat = { role: term.role, label: labels[term.role] ?? term.role_label, terms: [] };
      season.seats.push(seat);
    }
    seat.terms.push(term);
  }
  const roleIndex = (role: ClubStaffRole) => {
    const index = roles.indexOf(role);
    return index < 0 ? roles.length : index;
  };
  return [...seasons.values()]
    .map((season) => ({
      ...season,
      seats: season.seats
        .map((seat) => ({
          ...seat,
          terms: [...seat.terms].sort(
            (a, b) => (a.first_week ?? 0) - (b.first_week ?? 0) || a.id - b.id,
          ),
        }))
        .sort((a, b) => roleIndex(a.role) - roleIndex(b.role)),
    }))
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || b.leagueYearId - a.leagueYearId);
};

/** The seats an organization has, in the order they are shown. */
export const clubRoles = (league: "mlb" | "college"): ClubStaffRole[] =>
  league === "college" ? ["coach"] : ["owner", "gm", "manager", "scout"];

// ─── Moves ──────────────────────────────────────────────────────────────────

/** "Promoted from AAA to MLB", "Placed on the injured list (AA)". */
export const moveText = (move: ClubInternalMove): string => {
  switch (move.kind) {
    case "promote":
      return `Promoted from ${clubLevelLabel(move.from_level)} to ${clubLevelLabel(move.to_level)}`;
    case "demote":
      return `Sent down from ${clubLevelLabel(move.from_level)} to ${clubLevelLabel(move.to_level)}`;
    case "ir_place":
      return move.level != null
        ? `Placed on the injured list (${clubLevelLabel(move.level)})`
        : "Placed on the injured list";
    case "ir_activate":
      return move.level != null
        ? `Back from the injured list (${clubLevelLabel(move.level)})`
        : "Back from the injured list";
    default:
      return "Moved";
  }
};

/** "May 8": the date part of a server timestamp, or "" when there is none. */
export const shortDate = (stamp: string | null | undefined): string => {
  if (!stamp) return "";
  const parsed = new Date(stamp.includes("T") ? stamp : stamp.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

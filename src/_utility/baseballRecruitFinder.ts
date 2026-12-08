// The rules behind the college recruit finder: what a search is, how it is
// kept in the address (so it can be saved and shared), what it asks the
// league server for, and how a recruit's status reads. Pure, so
// scripts/testBaseballRecruitFinder.cjs can check them.

import type {
  FamiliarityTier,
  RecruitFamiliarity,
} from "../models/baseball/baseballRecruitFinderModels";

// ─── A search ───────────────────────────────────────────────────────────────

export type RecruitType = "Position" | "Pitcher";
export type FinderColumns = "potentials" | "stats";

export interface FinderFilters {
  type: RecruitType;
  /** A position he should be able to play: "SS". Position players only. */
  position: string | null;
  /** "can": has played it or is capable by carry-over. "played": has played it. */
  positionMode: "can" | "played";
  /** 0 for any. */
  minStars: number;
  bats: string | null;
  throws: string | null;
  area: string | null;
  search: string;
  /** Leave out recruits who have signed. */
  openOnly: boolean;
  /** At most this many leading competitors; null for any. */
  maxCompetitors: number | null;
  board: "all" | "on" | "off";
  /** "hide" leaves out those passed on; "only" lists them. */
  passed: "hide" | "only";
  /** Only recruits whose potentials the program can see. */
  scoutedOnly: boolean;
  sort: string;
  dir: "asc" | "desc";
  page: number;
  columns: FinderColumns;
}

export const FINDER_PAGE_SIZE = 50;

export const DEFAULT_FINDER_FILTERS: FinderFilters = {
  type: "Position",
  position: null,
  positionMode: "can",
  minStars: 0,
  bats: null,
  throws: null,
  area: null,
  search: "",
  openOnly: true,
  maxCompetitors: null,
  board: "all",
  passed: "hide",
  scoutedOnly: false,
  sort: "star_rating",
  dir: "desc",
  page: 1,
  columns: "potentials",
};

export const FIELD_POSITIONS = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"] as const;

const oneOf = <T extends string>(value: string | null, allowed: readonly T[]): T | null =>
  allowed.includes(value as T) ? (value as T) : null;

const wholeNumber = (value: string | null): number | null =>
  value !== null && /^\d+$/.test(value) ? Number(value) : null;

/** The search an address asks for; anything missing or wrong is the default. */
export const filtersFromSearch = (search: URLSearchParams): FinderFilters => {
  const defaults = DEFAULT_FINDER_FILTERS;
  const type = oneOf(search.get("type"), ["Position", "Pitcher"] as const) ?? defaults.type;
  const stars = wholeNumber(search.get("stars"));
  return {
    type,
    position: type === "Position" ? oneOf(search.get("pos"), FIELD_POSITIONS) : null,
    positionMode: search.get("posmode") === "played" ? "played" : "can",
    minStars: stars !== null && stars >= 1 && stars <= 5 ? stars : 0,
    bats: oneOf(search.get("bats"), ["L", "R", "S"] as const),
    throws: oneOf(search.get("throws"), ["L", "R"] as const),
    area: search.get("area") || null,
    search: search.get("q") ?? "",
    openOnly: search.get("open") !== "0",
    maxCompetitors: wholeNumber(search.get("comp")),
    board: oneOf(search.get("board"), ["on", "off"] as const) ?? "all",
    passed: search.get("passed") === "only" ? "only" : "hide",
    scoutedOnly: search.get("scouted") === "1",
    sort: search.get("sort") || defaults.sort,
    dir: oneOf(search.get("dir"), ["asc", "desc"] as const) ?? defaults.dir,
    page: Math.max(1, wholeNumber(search.get("page")) ?? 1),
    columns: search.get("cols") === "stats" ? "stats" : "potentials",
  };
};

/**
 * A search as address parameters: only what differs from the default, so
 * a plain search has a plain address. `keep` carries the page's other
 * parameters (its tab) over.
 */
export const filtersToSearch = (
  filters: FinderFilters,
  keep: URLSearchParams = new URLSearchParams(),
): URLSearchParams => {
  const next = new URLSearchParams();
  const tab = keep.get("tab");
  if (tab) next.set("tab", tab);
  const defaults = DEFAULT_FINDER_FILTERS;
  if (filters.type !== defaults.type) next.set("type", filters.type);
  if (filters.type === "Position" && filters.position) {
    next.set("pos", filters.position);
    if (filters.positionMode === "played") next.set("posmode", "played");
  }
  if (filters.minStars > 0) next.set("stars", String(filters.minStars));
  if (filters.bats) next.set("bats", filters.bats);
  if (filters.throws) next.set("throws", filters.throws);
  if (filters.area) next.set("area", filters.area);
  if (filters.search.trim()) next.set("q", filters.search.trim());
  if (!filters.openOnly) next.set("open", "0");
  if (filters.maxCompetitors !== null) next.set("comp", String(filters.maxCompetitors));
  if (filters.board !== "all") next.set("board", filters.board);
  if (filters.passed === "only") next.set("passed", "only");
  if (filters.scoutedOnly) next.set("scouted", "1");
  if (filters.sort !== defaults.sort) next.set("sort", filters.sort);
  if (filters.dir !== defaults.dir) next.set("dir", filters.dir);
  if (filters.page > 1) next.set("page", String(filters.page));
  if (filters.columns !== defaults.columns) next.set("cols", filters.columns);
  return next;
};

/** What the search asks the league server for, as a query string. */
export const finderQuery = (filters: FinderFilters, pageSize = FINDER_PAGE_SIZE): string => {
  const query = new URLSearchParams();
  query.set("ptype", filters.type);
  query.set("page", String(filters.page));
  query.set("per_page", String(pageSize));
  query.set("sort", filters.sort);
  query.set("dir", filters.dir);
  if (filters.type === "Position" && filters.position) {
    query.set("fam_pos", filters.position);
    if (filters.positionMode === "played") query.set("fam_played", "1");
  }
  if (filters.minStars > 0) query.set("filter_star_rating_min", String(filters.minStars));
  if (filters.bats) query.set("bats", filters.bats);
  if (filters.throws) query.set("throws", filters.throws);
  if (filters.area) query.set("area", filters.area);
  if (filters.search.trim()) query.set("search", filters.search.trim());
  // A program looking at those it passed on sees them signed or not.
  if (filters.openOnly && filters.passed !== "only") query.set("hide_committed", "1");
  if (filters.maxCompetitors !== null) query.set("competitors_max", String(filters.maxCompetitors));
  if (filters.board !== "all") query.set("board", filters.board);
  query.set("passed", filters.passed);
  if (filters.scoutedOnly) query.set("scouted", "1");
  return query.toString();
};

/** Changing what is searched for goes back to the first page; turning a page does not. */
export const withFilters = (
  filters: FinderFilters,
  changes: Partial<FinderFilters>,
): FinderFilters => {
  const next = { ...filters, ...changes };
  const onlyView = Object.keys(changes).every((key) => key === "page" || key === "columns");
  if (!onlyView) next.page = changes.page ?? 1;
  // A pitcher has no fielding position to ask for.
  if (next.type === "Pitcher") next.position = null;
  return next;
};

/** Columns best read smallest first, so a first press sorts them that way. */
const ASCENDING_FIRST = new Set([
  "lastname",
  "area",
  "competitors",
  "pitching_era",
  "pitching_whip",
  "pitching_bb9",
  "fielding_errors",
  "batting_so",
]);

/** The search after a column heading is pressed. */
export const sortBy = (filters: FinderFilters, key: string): FinderFilters => {
  // A potential sorts by grade, where "ascending" is best first.
  const first = ASCENDING_FIRST.has(key) || key.endsWith("_pot") ? "asc" : "desc";
  const dir = filters.sort === key ? (filters.dir === "asc" ? "desc" : "asc") : first;
  return withFilters(filters, { sort: key, dir });
};

// ─── What is applied ────────────────────────────────────────────────────────

export interface FinderChip {
  key: string;
  label: string;
  /** What removing the chip changes. */
  clear: Partial<FinderFilters>;
}

const competitorText = (max: number): string =>
  max === 0 ? "No school leading on him" : `At most ${max} ${max === 1 ? "school" : "schools"} on him`;

/** The filters in force, each removable. The player type is a switch, not a chip. */
export const filterChips = (filters: FinderFilters): FinderChip[] => {
  const chips: FinderChip[] = [];
  if (filters.position) {
    chips.push({
      key: "position",
      label:
        filters.positionMode === "played"
          ? `Has played ${filters.position}`
          : `Can play ${filters.position}`,
      clear: { position: null, positionMode: "can" },
    });
  }
  if (filters.minStars > 0) {
    chips.push({
      key: "stars",
      label: filters.minStars === 5 ? "5 stars" : `${filters.minStars}+ stars`,
      clear: { minStars: 0 },
    });
  }
  if (filters.bats) {
    chips.push({ key: "bats", label: `Bats ${filters.bats}`, clear: { bats: null } });
  }
  if (filters.throws) {
    chips.push({ key: "throws", label: `Throws ${filters.throws}`, clear: { throws: null } });
  }
  if (filters.area) {
    chips.push({ key: "area", label: `From ${filters.area}`, clear: { area: null } });
  }
  if (filters.search.trim()) {
    chips.push({ key: "search", label: `Name “${filters.search.trim()}”`, clear: { search: "" } });
  }
  if (filters.maxCompetitors !== null) {
    chips.push({
      key: "competitors",
      label: competitorText(filters.maxCompetitors),
      clear: { maxCompetitors: null },
    });
  }
  if (filters.board !== "all") {
    chips.push({
      key: "board",
      label: filters.board === "on" ? "On your board" : "Not on your board",
      clear: { board: "all" },
    });
  }
  if (filters.scoutedOnly) {
    chips.push({ key: "scouted", label: "Scouted by you", clear: { scoutedOnly: false } });
  }
  if (!filters.openOnly) {
    chips.push({ key: "open", label: "Including signed recruits", clear: { openOnly: true } });
  }
  if (filters.passed === "only") {
    chips.push({ key: "passed", label: "Recruits you passed on", clear: { passed: "hide" } });
  }
  return chips;
};

// ─── Columns ────────────────────────────────────────────────────────────────

export interface FinderColumn {
  /** The server's sort key, and for a potential the row's field. */
  key: string;
  label: string;
  title: string;
  kind: "potential" | "stat";
  /** For a stat: where it is in the row's generated stats, and its decimals. */
  stat?: readonly [section: "batting" | "pitching" | "fielding", field: string, decimals: number];
}

const pot = (key: string, label: string, title: string): FinderColumn => ({
  key: `${key}_pot`,
  label,
  title: `${title} potential, as far as you have scouted him`,
  kind: "potential",
});

const stat = (
  key: string,
  label: string,
  title: string,
  section: "batting" | "pitching" | "fielding",
  field: string,
  decimals: number,
): FinderColumn => ({ key, label, title, kind: "stat", stat: [section, field, decimals] });

const COLUMNS: Record<RecruitType, Record<FinderColumns, FinderColumn[]>> = {
  Position: {
    potentials: [
      pot("contact", "Con", "Contact"),
      pot("power", "Pow", "Power"),
      pot("eye", "Eye", "Eye"),
      pot("discipline", "Disc", "Discipline"),
      pot("speed", "Spd", "Speed"),
      pot("baserunning", "Run", "Baserunning"),
      pot("fieldcatch", "Catch", "Fielding: catching"),
      pot("fieldreact", "React", "Fielding: reaction"),
      pot("throwacc", "Acc", "Throwing accuracy"),
      pot("throwpower", "Arm", "Throwing power"),
    ],
    stats: [
      stat("batting_avg", "AVG", "Batting average in high school", "batting", "avg", 3),
      stat("batting_obp", "OBP", "On-base percentage", "batting", "obp", 3),
      stat("batting_slg", "SLG", "Slugging percentage", "batting", "slg", 3),
      stat("batting_hr", "HR", "Home runs", "batting", "home_runs", 0),
      stat("batting_rbi", "RBI", "Runs batted in", "batting", "rbi", 0),
      stat("batting_runs", "R", "Runs", "batting", "runs", 0),
      stat("batting_sb", "SB", "Stolen bases", "batting", "stolen_bases", 0),
      stat("batting_so", "SO", "Strikeouts", "batting", "strikeouts", 0),
      stat("fielding_fpct", "FLD%", "Fielding percentage", "fielding", "fielding_pct", 3),
      stat("fielding_errors", "E", "Errors", "fielding", "errors", 0),
    ],
  },
  Pitcher: {
    potentials: [
      pot("pendurance", "End", "Endurance"),
      pot("pgencontrol", "Ctrl", "Control"),
      pot("pthrowpower", "Velo", "Velocity"),
      pot("psequencing", "Seq", "Sequencing"),
    ],
    stats: [
      stat("pitching_era", "ERA", "Earned run average in high school", "pitching", "era", 2),
      stat("pitching_whip", "WHIP", "Walks and hits per inning", "pitching", "whip", 2),
      stat("pitching_k9", "K/9", "Strikeouts per nine innings", "pitching", "k_per_9", 1),
      stat("pitching_bb9", "BB/9", "Walks per nine innings", "pitching", "bb_per_9", 1),
      stat("pitching_wins", "W", "Wins", "pitching", "wins", 0),
      stat("pitching_so", "SO", "Strikeouts", "pitching", "strikeouts", 0),
      stat("pitching_ip", "IP", "Innings pitched", "pitching", "innings_pitched", 1),
    ],
  },
};

export const finderColumns = (type: RecruitType, set: FinderColumns): FinderColumn[] =>
  COLUMNS[type][set];

/** A stat as text: ".312", "2.45", "17", or "–" when there is none. */
export const statCellText = (value: unknown, decimals: number): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "–";
  const text = value.toFixed(decimals);
  // An average reads ".312", not "0.312".
  return decimals === 3 ? text.replace(/^0\./, ".") : text;
};

// ─── How a recruit reads ────────────────────────────────────────────────────

export type RecruitStatusTone = "signed" | "soon" | "narrowing" | "listening" | "open";

/** How far along a recruitment is, for the status chip's colour. */
export const statusTone = (status: string): RecruitStatusTone => {
  if (status.startsWith("Signed")) return "signed";
  if (status.startsWith("May Sign")) return "soon";
  if (status.startsWith("Narrowing") || status.startsWith("Locking")) return "narrowing";
  if (status.startsWith("Listening")) return "listening";
  return "open";
};

const TIER_ORDER: FamiliarityTier[] = ["Unfamiliar", "Learning", "Capable", "Proficient"];

/**
 * The positions worth showing on a row: those he has played, and any he is
 * at least capable at by carry-over, most familiar first.
 */
export const shownPositions = (
  rows: ReadonlyArray<RecruitFamiliarity>,
  limit = 3,
): RecruitFamiliarity[] =>
  rows
    .filter((row) => row.played || TIER_ORDER.indexOf(row.tier) >= TIER_ORDER.indexOf("Capable"))
    .slice(0, limit);

/** "SS: proficient, has played there" for a position chip's tooltip. */
export const familiarityTitle = (row: RecruitFamiliarity): string =>
  `${row.position}: ${row.tier.toLowerCase()} for college, ${
    row.played ? "has played there" : "by carry-over from the positions he has played"
  }`;

/** The search a thin spot on the roster asks for. */
export const filtersForNeed = (filters: FinderFilters, position: string): FinderFilters =>
  position === "P"
    ? withFilters(filters, { type: "Pitcher", position: null })
    : (FIELD_POSITIONS as readonly string[]).includes(position)
      ? withFilters(filters, { type: "Position", position, positionMode: "can" })
      : filters;

// ─── Comparing ──────────────────────────────────────────────────────────────

export const COMPARE_LIMIT = 4;

/** Adds a recruit to those being compared, or takes him out; full stays full. */
export const toggleCompare = (ids: ReadonlyArray<number>, id: number): number[] => {
  if (ids.includes(id)) return ids.filter((other) => other !== id);
  return ids.length >= COMPARE_LIMIT ? [...ids] : [...ids, id];
};

// ─── Saved searches ─────────────────────────────────────────────────────────

export interface SavedSearch {
  name: string;
  /** The search as address parameters (no page). */
  query: string;
}

export const SAVED_SEARCH_LIMIT = 12;

/** Where a program's saved searches are kept in the browser. */
export const savedSearchKey = (orgId: number): string => `baseball-recruit-searches:${orgId}`;

/** Saved searches from what the browser stored; anything unreadable is none. */
export const readSavedSearches = (stored: string | null): SavedSearch[] => {
  if (!stored) return [];
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedSearch =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as SavedSearch).name === "string" &&
          typeof (item as SavedSearch).query === "string",
      )
      .slice(0, SAVED_SEARCH_LIMIT);
  } catch {
    return [];
  }
};

/** The search as it is saved: without its page. */
export const savedQuery = (filters: FinderFilters): string =>
  filtersToSearch({ ...filters, page: 1 }).toString();

/** The list with a search saved under a name; the same name is replaced. */
export const withSavedSearch = (
  searches: ReadonlyArray<SavedSearch>,
  name: string,
  filters: FinderFilters,
): SavedSearch[] => {
  const trimmed = name.trim().slice(0, 40);
  if (!trimmed) return [...searches];
  const others = searches.filter((search) => search.name.toLowerCase() !== trimmed.toLowerCase());
  return [{ name: trimmed, query: savedQuery(filters) }, ...others].slice(0, SAVED_SEARCH_LIMIT);
};

export const withoutSavedSearch = (
  searches: ReadonlyArray<SavedSearch>,
  name: string,
): SavedSearch[] => searches.filter((search) => search.name !== name);

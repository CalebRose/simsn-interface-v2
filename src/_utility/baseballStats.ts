// The rules behind the baseball Statistics page: which columns each table
// has and in which set, which way each sorts, who qualifies, ranks, and how
// a number against the league is worded. Pure, so
// scripts/testBaseballStats.cjs can check them.

// ─── Columns ────────────────────────────────────────────────────────────────

export type StatKind = "batting" | "pitching" | "fielding";

export interface StatColumn {
  /** The field on the row. */
  key: string;
  label: string;
  /** What the abbreviation stands for. */
  title: string;
  /** The server's name for sorting by this column, when it differs. */
  sort?: string;
  /** The column set it belongs to. */
  set: string;
  /** A smaller number is the better one (ERA, errors). */
  lower?: boolean;
  /** Shown to this many decimals when the value is a number. */
  decimals?: number;
  /** Served as a fraction ("0.147") and shown as a percentage (14.7%). */
  percent?: boolean;
}

/** Columns the server gives as a fraction of 1 and the page shows as a percentage. */
const PERCENT_KEYS = new Set([
  "bb_pct", "k_pct", "xbh_pct", "sb_pct", "gb_pct", "fb_pct", "ld_pct", "hr_fb",
  "barrel_pct", "hard_hit_pct", "med_pct", "soft_pct", "contact_pct", "k_bb_pct",
  "lob_pct", "str_pct", "ir_pct",
]);

const col = (
  set: string,
  key: string,
  label: string,
  title: string,
  extra: Partial<StatColumn> = {},
): StatColumn => ({
  set,
  key,
  label,
  title,
  ...(PERCENT_KEYS.has(key) ? { percent: true } : {}),
  ...extra,
});

export const BATTING_SETS: ReadonlyArray<readonly [string, string]> = [
  ["standard", "Standard"],
  ["advanced", "Advanced"],
  ["batted", "Batted ball"],
  ["more", "More"],
];

export const BATTING_COLUMNS: StatColumn[] = [
  col("standard", "g", "G", "Games"),
  col("standard", "pa", "PA", "Plate appearances"),
  col("standard", "ab", "AB", "At bats"),
  col("standard", "r", "R", "Runs"),
  col("standard", "h", "H", "Hits"),
  col("standard", "2b", "2B", "Doubles"),
  col("standard", "3b", "3B", "Triples"),
  col("standard", "hr", "HR", "Home runs"),
  col("standard", "rbi", "RBI", "Runs batted in"),
  col("standard", "bb", "BB", "Walks"),
  col("standard", "so", "SO", "Strikeouts", { lower: true }),
  col("standard", "sb", "SB", "Stolen bases"),
  col("standard", "cs", "CS", "Caught stealing", { lower: true }),
  col("standard", "avg", "AVG", "Batting average"),
  col("standard", "obp", "OBP", "On-base percentage"),
  col("standard", "slg", "SLG", "Slugging percentage"),
  col("standard", "ops", "OPS", "On-base plus slugging"),

  col("advanced", "pa", "PA", "Plate appearances"),
  col("advanced", "bwar", "bWAR", "Batting wins above replacement", { decimals: 1 }),
  col("advanced", "woba", "wOBA", "Weighted on-base average"),
  col("advanced", "wrc_plus", "wRC+", "Weighted runs created plus: 100 is league average"),
  col("advanced", "ops_plus", "OPS+", "OPS plus: 100 is league average"),
  col("advanced", "iso", "ISO", "Isolated power: slugging less average"),
  col("advanced", "babip", "BABIP", "Batting average on balls in play"),
  col("advanced", "bb_pct", "BB%", "Walk rate"),
  col("advanced", "k_pct", "K%", "Strikeout rate", { lower: true }),
  col("advanced", "bb_k", "BB/K", "Walks for each strikeout"),
  col("advanced", "xbh_pct", "XBH%", "Extra-base hit rate"),
  col("advanced", "sb_pct", "SB%", "Stolen base success rate"),
  col("advanced", "ab_hr", "AB/HR", "At bats for each home run", { lower: true }),

  col("batted", "pa", "PA", "Plate appearances"),
  col("batted", "gb_pct", "GB%", "Ground ball rate"),
  col("batted", "fb_pct", "FB%", "Fly ball rate"),
  col("batted", "ld_pct", "LD%", "Line drive rate"),
  col("batted", "hr_fb", "HR/FB", "Home runs for each fly ball"),
  col("batted", "barrel_pct", "Barrel%", "Barrelled contact rate"),
  col("batted", "hard_hit_pct", "Hard%", "Hard contact rate: barrelled and solid"),
  col("batted", "med_pct", "Med%", "Medium contact rate"),
  col("batted", "soft_pct", "Soft%", "Soft contact rate", { lower: true }),
  col("batted", "contact_pct", "Contact%", "At bats that did not end in a strikeout"),

  col("more", "pa", "PA", "Plate appearances"),
  col("more", "tb", "TB", "Total bases"),
  col("more", "itphr", "ITPHR", "Inside-the-park home runs"),
  col("more", "hbp", "HBP", "Hit by pitch"),
  col("more", "sf", "SF", "Sacrifice flies"),
  col("more", "gidp", "GIDP", "Grounded into double plays", { lower: true }),
  col("more", "rc", "RC", "Runs created"),
  col("more", "sec_a", "SecA", "Secondary average"),
  col("more", "pss", "PSS", "Power-speed score"),
];

export const PITCHING_SETS: ReadonlyArray<readonly [string, string]> = [
  ["standard", "Standard"],
  ["advanced", "Advanced"],
  ["batted", "Batted ball"],
  ["pitches", "Pitches"],
  ["relief", "Relief"],
];

export const PITCHING_COLUMNS: StatColumn[] = [
  col("standard", "g", "G", "Games pitched"),
  col("standard", "gs", "GS", "Games started"),
  col("standard", "w", "W", "Wins", { sort: "wins" }),
  col("standard", "l", "L", "Losses", { lower: true }),
  col("standard", "sv", "SV", "Saves", { sort: "saves" }),
  col("standard", "ip", "IP", "Innings pitched"),
  col("standard", "h", "H", "Hits allowed", { lower: true }),
  col("standard", "r", "R", "Runs allowed", { lower: true }),
  col("standard", "er", "ER", "Earned runs", { lower: true }),
  col("standard", "bb", "BB", "Walks allowed", { lower: true }),
  col("standard", "so", "SO", "Strikeouts"),
  col("standard", "hr", "HR", "Home runs allowed", { lower: true }),
  col("standard", "era", "ERA", "Earned run average", { lower: true }),
  col("standard", "whip", "WHIP", "Walks and hits for each inning", { lower: true }),

  col("advanced", "ip", "IP", "Innings pitched"),
  col("advanced", "pwar", "pWAR", "Pitching wins above replacement", { decimals: 1 }),
  col("advanced", "fip", "FIP", "Fielding-independent pitching", { lower: true }),
  col("advanced", "xfip", "xFIP", "FIP with a league-average home run rate", { lower: true }),
  col("advanced", "era_minus", "ERA-", "ERA against the league: 100 is average, lower is better", { lower: true }),
  col("advanced", "fip_minus", "FIP-", "FIP against the league: 100 is average, lower is better", { lower: true }),
  col("advanced", "k9", "K/9", "Strikeouts for each nine innings"),
  col("advanced", "bb9", "BB/9", "Walks for each nine innings", { lower: true }),
  col("advanced", "hr9", "HR/9", "Home runs for each nine innings", { lower: true }),
  col("advanced", "h9", "H/9", "Hits for each nine innings", { lower: true }),
  col("advanced", "k_pct", "K%", "Strikeout rate"),
  col("advanced", "bb_pct", "BB%", "Walk rate", { lower: true }),
  col("advanced", "k_bb_pct", "K-BB%", "Strikeout rate less walk rate"),
  col("advanced", "k_bb", "K/BB", "Strikeouts for each walk"),
  col("advanced", "babip", "BABIP", "Batting average on balls in play against", { lower: true }),

  col("batted", "ip", "IP", "Innings pitched"),
  col("batted", "gb_pct", "GB%", "Ground ball rate allowed"),
  col("batted", "fb_pct", "FB%", "Fly ball rate allowed"),
  col("batted", "ld_pct", "LD%", "Line drive rate allowed", { lower: true }),
  col("batted", "hr_fb", "HR/FB", "Home runs for each fly ball", { lower: true }),
  col("batted", "barrel_pct", "Barrel%", "Barrelled contact rate allowed", { lower: true }),
  col("batted", "hard_hit_pct", "Hard%", "Hard contact rate allowed", { lower: true }),
  col("batted", "soft_pct", "Soft%", "Soft contact rate allowed"),
  col("batted", "lob_pct", "LOB%", "Runners left on base"),

  col("pitches", "ip", "IP", "Innings pitched"),
  col("pitches", "bf", "BF", "Batters faced"),
  col("pitches", "pitches", "Pitches", "Pitches thrown"),
  col("pitches", "str_pct", "Str%", "Strikes among pitches thrown"),
  col("pitches", "p_ip", "P/IP", "Pitches for each inning", { lower: true }),
  col("pitches", "ip_gs", "IP/GS", "Innings for each start"),
  col("pitches", "hbp", "HBP", "Batters hit", { lower: true }),
  col("pitches", "wp", "WP", "Wild pitches", { lower: true }),
  col("pitches", "wp9", "WP/9", "Wild pitches for each nine innings", { lower: true }),
  col("pitches", "itphr", "ITPHR", "Inside-the-park home runs allowed", { lower: true }),

  col("relief", "g", "G", "Games pitched"),
  col("relief", "ip", "IP", "Innings pitched"),
  col("relief", "sv", "SV", "Saves", { sort: "saves" }),
  col("relief", "hld", "HLD", "Holds", { sort: "holds" }),
  col("relief", "bs", "BS", "Blown saves", { sort: "blown_saves", lower: true }),
  col("relief", "ir", "IR", "Inherited runners"),
  col("relief", "irs", "IRS", "Inherited runners who scored", { lower: true }),
  col("relief", "ir_pct", "IR%", "Share of inherited runners who scored", { lower: true }),
  col("relief", "gidp_induced", "GIDP", "Double plays induced"),
  col("relief", "qs", "QS", "Quality starts", { sort: "quality_starts" }),
  col("relief", "w_pct", "W%", "Share of decisions won"),
];

export const FIELDING_SETS: ReadonlyArray<readonly [string, string]> = [
  ["standard", "Standard"],
];

export const FIELDING_COLUMNS: StatColumn[] = [
  col("standard", "g", "G", "Games"),
  col("standard", "inn", "Inn", "Innings"),
  col("standard", "tc", "TC", "Total chances"),
  col("standard", "po", "PO", "Putouts", { sort: "putouts" }),
  col("standard", "a", "A", "Assists", { sort: "assists" }),
  col("standard", "e", "E", "Errors", { lower: true }),
  col("standard", "dp", "DP", "Double plays"),
  col("standard", "fpct", "FPCT", "Fielding percentage"),
  col("standard", "rf", "RF", "Range factor: putouts and assists for each nine innings"),
  col("standard", "tc_g", "TC/G", "Chances for each game"),
  col("standard", "rf_g", "RF/G", "Putouts and assists for each game"),
  col("standard", "dp_g", "DP/G", "Double plays for each game"),
  col("standard", "po_inn", "PO/Inn", "Putouts for each inning"),
  col("standard", "a_inn", "A/Inn", "Assists for each inning"),
  col("standard", "e_inn", "E/Inn", "Errors for each inning", { lower: true }),
  col("standard", "fwar", "fWAR", "Fielding wins above replacement", { decimals: 1 }),
  col("standard", "err_runs", "ErrR", "Runs from avoiding errors", { decimals: 1 }),
  col("standard", "range_runs", "RngR", "Runs from range", { decimals: 1 }),
  col("standard", "dp_runs", "DPR", "Runs from double plays", { decimals: 1 }),
];

export const STAT_TABLES: Record<
  StatKind,
  {
    sets: ReadonlyArray<readonly [string, string]>;
    columns: StatColumn[];
    /** What the table opens sorted by. */
    sort: string;
  }
> = {
  batting: { sets: BATTING_SETS, columns: BATTING_COLUMNS, sort: "ops" },
  pitching: { sets: PITCHING_SETS, columns: PITCHING_COLUMNS, sort: "era" },
  fielding: { sets: FIELDING_SETS, columns: FIELDING_COLUMNS, sort: "fpct" },
};

export const columnsIn = (kind: StatKind, set: string): StatColumn[] => {
  const table = STAT_TABLES[kind];
  const known = table.sets.some(([key]) => key === set) ? set : table.sets[0][0];
  return table.columns.filter((column) => column.set === known);
};

/** Every column of a table once, for a download. */
export const allColumns = (kind: StatKind): StatColumn[] => {
  const seen = new Set<string>();
  return STAT_TABLES[kind].columns.filter((column) =>
    seen.has(column.key) ? false : (seen.add(column.key), true),
  );
};

export const sortNameOf = (column: StatColumn): string => column.sort ?? column.key;

/** The column a server sort name belongs to, in any set. */
export const columnForSort = (kind: StatKind, sort: string): StatColumn | undefined =>
  STAT_TABLES[kind].columns.find((column) => sortNameOf(column) === sort);

/** The direction a column sorts in first: best at the top. */
export const firstDirection = (column: StatColumn | undefined): "asc" | "desc" =>
  column?.lower ? "asc" : "desc";

export interface StatSort {
  /** The server's name for the column. */
  sort: string;
  order: "asc" | "desc";
}

/** What a table opens sorted by. */
export const firstSort = (kind: StatKind): StatSort => ({
  sort: STAT_TABLES[kind].sort,
  order: firstDirection(columnForSort(kind, STAT_TABLES[kind].sort)),
});

/**
 * A cell's text: a dash for nothing, a percentage for a share, numbers to
 * the column's decimals, and a three-decimal rate the way baseball writes
 * it (.305, not 0.305).
 */
export const statText = (
  value: string | number | null | undefined,
  column?: Pick<StatColumn, "decimals" | "percent">,
): string => {
  if (value === null || value === undefined || value === "") return "–";
  if (column?.percent) {
    const share = Number(value);
    return Number.isFinite(share) ? `${(share * 100).toFixed(1)}%` : String(value);
  }
  if (typeof value === "number") {
    return column?.decimals !== undefined ? value.toFixed(column.decimals) : String(value);
  }
  return /^-?0\.\d{3}$/.test(value) ? value.replace("0.", ".") : value;
};

/** ".305" and "12.5" as numbers; null for nothing. */
export const statNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : null;
};

// ─── Filters ────────────────────────────────────────────────────────────────

/** Position codes the leaderboards filter by, with what they are called. */
export const STAT_POSITIONS: ReadonlyArray<readonly [string, string]> = [
  ["c", "C"],
  ["fb", "1B"],
  ["sb", "2B"],
  ["tb", "3B"],
  ["ss", "SS"],
  ["lf", "LF"],
  ["cf", "CF"],
  ["rf", "RF"],
  ["dh", "DH"],
  ["p", "P"],
];

export interface StatMinimums {
  min_pa: number;
  min_ip: number;
  min_inn: number;
}

/**
 * What qualifies for a rate title when the server has not said: 3.1 plate
 * appearances and one inning for each game a team has played, and about half
 * a team's innings in the field.
 */
export const minimumsFromGames = (teamGames: number): StatMinimums => ({
  min_pa: Math.round(3.1 * teamGames),
  min_ip: Math.round(teamGames),
  min_inn: Math.round(4.5 * teamGames),
});

export const minimumFor = (kind: StatKind, minimums: StatMinimums): number =>
  kind === "batting"
    ? minimums.min_pa
    : kind === "pitching"
      ? minimums.min_ip
      : minimums.min_inn;

export const minimumText = (kind: StatKind, minimums: StatMinimums): string => {
  const value = minimumFor(kind, minimums);
  const unit =
    kind === "batting" ? "plate appearances" : kind === "pitching" ? "innings" : "innings in the field";
  return `${value} ${unit}`;
};

/**
 * The playing time a player needs to be listed in one month or against one
 * opponent. A club's own list has no minimum.
 */
export const splitMinimum = (
  kind: "batting" | "pitching",
  by: "month" | "opponent",
  wholeLeague: boolean,
): number => {
  if (!wholeLeague) return 0;
  if (kind === "batting") return by === "month" ? 30 : 8;
  return by === "month" ? 8 : 3;
};

// ─── Against the league ─────────────────────────────────────────────────────

export const ordinal = (value: number): string => {
  const tens = value % 100;
  if (tens >= 11 && tens <= 13) return `${value}th`;
  const last = value % 10;
  return `${value}${last === 1 ? "st" : last === 2 ? "nd" : last === 3 ? "rd" : "th"}`;
};

/** "3rd of 251, better than 99% of them". */
export const standingText = (rank: number, pool: number, percentile: number): string =>
  `${ordinal(rank)} of ${pool}, at least as good as ${Math.round(percentile)}%`;

export type StandingBand = "top" | "upper" | "middle" | "lower";

/** Where a percentile sits, for the bar's tone. */
export const standingBand = (percentile: number): StandingBand =>
  percentile >= 90 ? "top" : percentile >= 60 ? "upper" : percentile >= 30 ? "middle" : "lower";

/**
 * Ranks rows by a value, 1 for the best; equal values share a rank. Rows
 * without a value get none.
 */
export const rankBy = <Row>(
  rows: Row[],
  valueOf: (row: Row) => number | null,
  idOf: (row: Row) => number,
  lower = false,
): Map<number, number> => {
  const valued = rows
    .map((row) => ({ id: idOf(row), value: valueOf(row) }))
    .filter((entry): entry is { id: number; value: number } => entry.value !== null);
  const ranks = new Map<number, number>();
  for (const entry of valued) {
    const better = valued.filter((other) =>
      lower ? other.value < entry.value : other.value > entry.value,
    ).length;
    ranks.set(entry.id, better + 1);
  }
  return ranks;
};

// ─── Team tables ────────────────────────────────────────────────────────────

export type TeamStatView = "rankings" | "batting" | "pitching" | "fielding";

export const TEAM_VIEWS: ReadonlyArray<readonly [TeamStatView, string]> = [
  ["rankings", "Rankings"],
  ["batting", "Batting"],
  ["pitching", "Pitching"],
  ["fielding", "Fielding"],
];

const team = (key: string, label: string, title: string, lower = false): StatColumn =>
  col("team", key, label, title, { lower });

export const TEAM_COLUMNS: Record<Exclude<TeamStatView, "rankings">, StatColumn[]> = {
  batting: [
    team("r", "R", "Runs"),
    team("h", "H", "Hits"),
    team("2b", "2B", "Doubles"),
    team("3b", "3B", "Triples"),
    team("hr", "HR", "Home runs"),
    team("rbi", "RBI", "Runs batted in"),
    team("bb", "BB", "Walks"),
    team("so", "SO", "Strikeouts", true),
    team("sb", "SB", "Stolen bases"),
    team("avg", "AVG", "Batting average"),
    team("obp", "OBP", "On-base percentage"),
    team("slg", "SLG", "Slugging percentage"),
    team("ops", "OPS", "On-base plus slugging"),
    team("babip", "BABIP", "Batting average on balls in play"),
  ],
  pitching: [
    team("w", "W", "Wins"),
    team("l", "L", "Losses", true),
    team("sv", "SV", "Saves"),
    team("hld", "HLD", "Holds"),
    team("bs", "BS", "Blown saves", true),
    team("qs", "QS", "Quality starts"),
    team("ip", "IP", "Innings pitched"),
    team("r", "R", "Runs allowed", true),
    team("er", "ER", "Earned runs", true),
    team("hr", "HR", "Home runs allowed", true),
    team("bb", "BB", "Walks allowed", true),
    team("so", "SO", "Strikeouts"),
    team("era", "ERA", "Earned run average", true),
    team("whip", "WHIP", "Walks and hits for each inning", true),
    team("k9", "K/9", "Strikeouts for each nine innings"),
    team("bb9", "BB/9", "Walks for each nine innings", true),
    team("hr9", "HR/9", "Home runs for each nine innings", true),
  ],
  fielding: [
    team("fpct", "FPCT", "Fielding percentage"),
    team("e", "E", "Errors", true),
    team("e_g", "E/G", "Errors for each game", true),
    team("dp", "DP", "Double plays"),
    team("dp_g", "DP/G", "Double plays for each game"),
    team("rf", "RF", "Range factor: putouts and assists for each nine innings"),
    team("def_eff", "DefEff", "Share of balls in play turned into outs"),
  ],
};

/** The handful of team numbers a club is summed up by, each with its table. */
export const CLUB_TEAM_FACTS: ReadonlyArray<{
  view: Exclude<TeamStatView, "rankings">;
  key: string;
  label: string;
  lower?: boolean;
}> = [
  { view: "batting", key: "r", label: "Runs" },
  { view: "batting", key: "avg", label: "Average" },
  { view: "batting", key: "ops", label: "OPS" },
  { view: "batting", key: "hr", label: "Home runs" },
  { view: "pitching", key: "era", label: "ERA", lower: true },
  { view: "pitching", key: "whip", label: "WHIP", lower: true },
  { view: "pitching", key: "so", label: "Strikeouts" },
  { view: "fielding", key: "fpct", label: "Fielding" },
];

// ─── A club's players against the league ────────────────────────────────────

/** The columns of the club tables: playing time first, then the measured stats. */
export const CLUB_COLUMNS: Record<"batting" | "pitching", StatColumn[]> = {
  batting: [
    col("club", "avg", "AVG", "Batting average"),
    col("club", "obp", "OBP", "On-base percentage"),
    col("club", "slg", "SLG", "Slugging percentage"),
    col("club", "ops", "OPS", "On-base plus slugging"),
    col("club", "iso", "ISO", "Isolated power: slugging less average"),
    col("club", "hr", "HR", "Home runs"),
    col("club", "rbi", "RBI", "Runs batted in"),
    col("club", "r", "R", "Runs"),
    col("club", "sb", "SB", "Stolen bases"),
    col("club", "bb_pct", "BB%", "Walk rate"),
    col("club", "k_pct", "K%", "Strikeout rate", { lower: true }),
  ],
  pitching: [
    col("club", "era", "ERA", "Earned run average", { lower: true }),
    col("club", "whip", "WHIP", "Walks and hits for each inning", { lower: true }),
    col("club", "k9", "K/9", "Strikeouts for each nine innings"),
    col("club", "bb9", "BB/9", "Walks for each nine innings", { lower: true }),
    col("club", "hr9", "HR/9", "Home runs for each nine innings", { lower: true }),
    col("club", "k_bb", "K/BB", "Strikeouts for each walk"),
    col("club", "so", "SO", "Strikeouts"),
    col("club", "w", "W", "Wins"),
    col("club", "sv", "SV", "Saves"),
  ],
};

// ─── Splits ─────────────────────────────────────────────────────────────────

export const SPLIT_COLUMNS: Record<"batting" | "pitching", StatColumn[]> = {
  batting: [
    col("split", "g", "G", "Games"),
    col("split", "pa", "PA", "Plate appearances"),
    col("split", "ab", "AB", "At bats"),
    col("split", "r", "R", "Runs"),
    col("split", "h", "H", "Hits"),
    col("split", "2b", "2B", "Doubles"),
    col("split", "3b", "3B", "Triples"),
    col("split", "hr", "HR", "Home runs"),
    col("split", "rbi", "RBI", "Runs batted in"),
    col("split", "bb", "BB", "Walks"),
    col("split", "so", "SO", "Strikeouts", { lower: true }),
    col("split", "sb", "SB", "Stolen bases"),
    col("split", "avg", "AVG", "Batting average"),
    col("split", "obp", "OBP", "On-base percentage"),
    col("split", "slg", "SLG", "Slugging percentage"),
    col("split", "ops", "OPS", "On-base plus slugging"),
  ],
  pitching: [
    col("split", "g", "G", "Games pitched"),
    col("split", "gs", "GS", "Games started"),
    col("split", "w", "W", "Wins"),
    col("split", "l", "L", "Losses", { lower: true }),
    col("split", "sv", "SV", "Saves"),
    col("split", "ip", "IP", "Innings pitched", { sort: "ipo" }),
    col("split", "h", "H", "Hits allowed", { lower: true }),
    col("split", "er", "ER", "Earned runs", { lower: true }),
    col("split", "bb", "BB", "Walks allowed", { lower: true }),
    col("split", "so", "SO", "Strikeouts"),
    col("split", "hr", "HR", "Home runs allowed", { lower: true }),
    col("split", "era", "ERA", "Earned run average", { lower: true }),
    col("split", "whip", "WHIP", "Walks and hits for each inning", { lower: true }),
    col("split", "k9", "K/9", "Strikeouts for each nine innings"),
  ],
};

// ─── Downloads ──────────────────────────────────────────────────────────────

export type CsvCell = string | number | null | undefined;

/** A table as headers and rows, the identity columns first. */
export const csvTable = <Row>(
  identity: ReadonlyArray<readonly [string, (row: Row) => CsvCell]>,
  columns: StatColumn[],
  rows: Row[],
): { headers: string[]; rows: CsvCell[][] } => ({
  headers: [...identity.map(([label]) => label), ...columns.map((column) => column.label)],
  rows: rows.map((row) => [
    ...identity.map(([, valueOf]) => valueOf(row)),
    ...columns.map((column) => {
      const value = (row as Record<string, CsvCell>)[column.key];
      return value === null || value === undefined ? "" : statText(value, column);
    }),
  ]),
});

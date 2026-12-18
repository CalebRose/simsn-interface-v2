// What the pro scouting board shows in each view, and how its figures read.
// The API does the sorting and filtering; these name the columns it sorts by.

export type BoardType = "Position" | "Pitcher";

/** [rating attribute, column label, full name] */
export type RatingColumn = readonly [string, string, string];

// The ratings a club compares players on, by the kind of player.
export const BOARD_RATINGS: Record<BoardType, RatingColumn[]> = {
  Position: [
    ["contact", "Con", "Contact"],
    ["power", "Pow", "Power"],
    ["eye", "Eye", "Eye"],
    ["discipline", "Disc", "Discipline"],
    ["speed", "Spd", "Speed"],
    ["fieldreact", "Fld", "Fielding reaction"],
    ["throwpower", "Arm", "Arm strength"],
  ],
  Pitcher: [
    ["pthrowpower", "Velo", "Velocity"],
    ["pgencontrol", "Ctrl", "Control"],
    ["pendurance", "End", "Endurance"],
    ["psequencing", "Seq", "Sequencing"],
    ["pickoff", "Pick", "Pickoff"],
  ],
};

/** [stat key, column label, full name, decimals; 3 means a batting rate] */
export type StatColumn = readonly [string, string, string, number];

export const BOARD_BATTING: StatColumn[] = [
  ["g", "G", "Games", 0],
  ["pa", "PA", "Plate appearances", 0],
  ["avg", "AVG", "Batting average", 3],
  ["obp", "OBP", "On-base percentage", 3],
  ["slg", "SLG", "Slugging", 3],
  ["hr", "HR", "Home runs", 0],
  ["sb", "SB", "Stolen bases", 0],
];

export const BOARD_PITCHING: StatColumn[] = [
  ["g", "G", "Games", 0],
  ["gs", "GS", "Games started", 0],
  ["ip", "IP", "Innings pitched", 1],
  ["era", "ERA", "Earned run average", 2],
  ["whip", "WHIP", "Walks and hits per inning", 2],
  ["k9", "K/9", "Strikeouts per nine innings", 2],
  ["bb9", "BB/9", "Walks per nine innings", 2],
];

/** A stat as a box score prints it: .300 for a batting rate, 3.45 for an ERA. */
export const statText = (
  value: number | null | undefined,
  decimals: number,
): string => {
  if (value === null || value === undefined) return "–";
  if (decimals === 3) return value.toFixed(3).replace(/^0\./, ".");
  return value.toFixed(decimals);
};

/** The sort key the API takes for a rating, a potential or a season stat. */
export const ratingSort = (attr: string): string => `${attr}_display`;
export const potentialSort = (attr: string): string => `${attr}_pot`;
export const statSort = (type: BoardType, stat: string): string =>
  `${type === "Pitcher" ? "pit" : "bat"}:${stat}`;

// Lower is better for these, so the first click on the column sorts low to high.
const LOW_FIRST = new Set(["name", "club", "age", "pit:era", "pit:whip", "pit:bb9", "pit:hr9"]);

/** The direction a column sorts in the first time it is picked: best first. */
export const firstDirection = (sort: string): "asc" | "desc" =>
  LOW_FIRST.has(sort) ? "asc" : "desc";

/** Compare holds a handful of players: adding one already there removes him. */
export const COMPARE_LIMIT = 4;
export const toggleCompare = (ids: number[], playerId: number): number[] => {
  if (ids.includes(playerId)) return ids.filter((id) => id !== playerId);
  return ids.length >= COMPARE_LIMIT ? ids : [...ids, playerId];
};

/**
 * The best value in a row of a comparison, for marking it. Null when fewer
 * than two players have a number there, or they are all level.
 */
export const bestOf = (
  values: (number | null)[],
  lowerIsBetter = false,
): number | null => {
  const known = values.filter((value): value is number => value !== null);
  if (known.length < 2) return null;
  const best = lowerIsBetter ? Math.min(...known) : Math.max(...known);
  return known.every((value) => value === best) ? null : best;
};

const GRADES = ["N", "F", "D-", "D", "D+", "C-", "C", "C+", "B-", "B", "B+", "A-", "A", "A+"];

/** A shown rating or grade as a number, for comparing; null when hidden. */
export const shownNumber = (
  value: number | string | null | undefined,
): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  const grade = GRADES.indexOf(value);
  if (grade >= 0) return 15 + 5 * grade;
  const parsed = Number(value);
  return value.trim() !== "" && Number.isFinite(parsed) ? parsed : null;
};

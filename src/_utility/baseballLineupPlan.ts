// The defense plan as the lineup board edits it. A plan is a flat list of
// assignments; each position's rows, in priority order, are its depth chart.
// The API replaces the whole list on save, so every change here returns a
// new, complete list.

import type {
  DefenseAssignment,
  PositionCode,
} from "../models/baseball/baseballGameplanModels";

/** The positions on the board, in the order the page lists them. */
export const BOARD_POSITIONS: PositionCode[] = [
  "lf",
  "cf",
  "rf",
  "ss",
  "sb",
  "tb",
  "fb",
  "c",
  "dh",
];

/** One position's rows, first choice first. */
export const depthAt = (
  plan: DefenseAssignment[],
  position: PositionCode,
): DefenseAssignment[] =>
  plan
    .filter((row) => row.position_code === position)
    .sort((a, b) => a.priority - b.priority);

/** Puts a position's rows back into the plan, numbered 1..n in the order given. */
const withDepth = (
  plan: DefenseAssignment[],
  position: PositionCode,
  depth: DefenseAssignment[],
): DefenseAssignment[] => [
  ...plan.filter((row) => row.position_code !== position),
  ...depth.map((row, index) => ({ ...row, priority: index + 1 })),
];

/** A new row as the API defaults it: both hands, balanced, weight 1, not locked. */
export const newAssignment = (
  position: PositionCode,
  playerId: number,
): DefenseAssignment => ({
  position_code: position,
  vs_hand: "both",
  player_id: playerId,
  target_weight: 1,
  priority: 0,
  locked: false,
  lineup_role: "balanced",
  min_order: null,
  max_order: null,
});

/** Adds a player to the end of a position's depth chart. */
export const addToDepth = (
  plan: DefenseAssignment[],
  position: PositionCode,
  playerId: number,
): DefenseAssignment[] =>
  withDepth(plan, position, [
    ...depthAt(plan, position),
    newAssignment(position, playerId),
  ]);

export const removeFromDepth = (
  plan: DefenseAssignment[],
  position: PositionCode,
  index: number,
): DefenseAssignment[] =>
  withDepth(
    plan,
    position,
    depthAt(plan, position).filter((_, at) => at !== index),
  );

/** Moves a row up (-1) or down (+1) its position's depth chart. */
export const moveInDepth = (
  plan: DefenseAssignment[],
  position: PositionCode,
  index: number,
  direction: -1 | 1,
): DefenseAssignment[] => {
  const depth = depthAt(plan, position);
  const target = index + direction;
  if (target < 0 || target >= depth.length) return plan;
  [depth[index], depth[target]] = [depth[target], depth[index]];
  return withDepth(plan, position, depth);
};

export const updateInDepth = (
  plan: DefenseAssignment[],
  position: PositionCode,
  index: number,
  patch: Partial<DefenseAssignment>,
): DefenseAssignment[] =>
  withDepth(
    plan,
    position,
    depthAt(plan, position).map((row, at) =>
      at === index ? { ...row, ...patch } : row,
    ),
  );

/**
 * Who a position's depth chart puts first against a pitcher of one hand: the
 * first row for that hand or for both. Null when the position is left to the
 * engine.
 */
export const firstChoice = (
  plan: DefenseAssignment[],
  position: PositionCode,
  hand: "L" | "R",
): DefenseAssignment | null =>
  depthAt(plan, position).find(
    (row) =>
      row.player_id > 0 && (row.vs_hand === "both" || row.vs_hand === hand),
  ) ?? null;

/** True when a position names different first choices against left and right. */
export const isPlatooned = (
  plan: DefenseAssignment[],
  position: PositionCode,
): boolean => {
  const left = firstChoice(plan, position, "L");
  const right = firstChoice(plan, position, "R");
  return (left?.player_id ?? 0) !== (right?.player_id ?? 0);
};

/** Every position each player appears at, for "also at" notes and the hide-assigned filter. */
export const bookings = (
  plan: DefenseAssignment[],
): Map<number, PositionCode[]> => {
  const byPlayer = new Map<number, PositionCode[]>();
  for (const row of plan) {
    if (row.player_id <= 0) continue;
    const positions = byPlayer.get(row.player_id) ?? [];
    if (!positions.includes(row.position_code)) {
      positions.push(row.position_code);
    }
    byPlayer.set(row.player_id, positions);
  }
  return byPlayer;
};

export interface PlanIssue {
  position: PositionCode;
  /** Index in the position's depth chart. */
  index: number;
  message: string;
}

/**
 * What the API would reject, found before the save: a row with no player, a
 * weight that is not above zero, an order range that runs backwards, and the
 * same player listed twice at one position for the same pitcher hand.
 */
export const planIssues = (plan: DefenseAssignment[]): PlanIssue[] => {
  const issues: PlanIssue[] = [];
  for (const position of BOARD_POSITIONS) {
    const seen = new Set<string>();
    depthAt(plan, position).forEach((row, index) => {
      if (row.player_id <= 0) {
        issues.push({ position, index, message: "No player chosen" });
        return;
      }
      if (!(row.target_weight > 0)) {
        issues.push({
          position,
          index,
          message: "Playing-time weight must be above 0",
        });
      }
      if (
        row.min_order !== null &&
        row.max_order !== null &&
        row.min_order > row.max_order
      ) {
        issues.push({
          position,
          index,
          message: "Batting order range runs backwards",
        });
      }
      const key = `${row.player_id}-${row.vs_hand}`;
      if (seen.has(key)) {
        issues.push({
          position,
          index,
          message: "Listed twice here for the same pitcher hand",
        });
      }
      seen.add(key);
    });
  }
  return issues;
};

/** The plan in a stable order, so two equal plans compare equal as text. */
export const planSignature = (plan: DefenseAssignment[]): string =>
  JSON.stringify(
    BOARD_POSITIONS.flatMap((position) =>
      depthAt(plan, position).map((row) => [
        row.position_code,
        row.player_id,
        row.vs_hand,
        row.target_weight,
        row.locked,
        row.lineup_role,
        row.min_order,
        row.max_order,
      ]),
    ),
  );

/** What a row sets beyond the defaults, as short labels for its summary line. */
export const assignmentExtras = (
  row: DefenseAssignment,
  roleLabels: Record<string, string>,
): string[] => {
  const extras: string[] = [];
  if (row.locked) extras.push("Force start");
  if (row.lineup_role !== "balanced") {
    extras.push(roleLabels[row.lineup_role] ?? row.lineup_role);
  }
  if (row.min_order !== null || row.max_order !== null) {
    const low = row.min_order ?? 1;
    const high = row.max_order ?? 9;
    extras.push(low === high ? `Bats ${low}` : `Bats ${low} to ${high}`);
  }
  if (row.target_weight !== 1) extras.push(`Weight ${row.target_weight}`);
  return extras;
};

/**
 * A fielding penalty as a whole percentage, or null when there is none to
 * show. The API sends 0 to 1.
 */
export const penaltyPercent = (penalty: number | undefined): number | null =>
  penalty && penalty > 0 ? Math.max(1, Math.round(penalty * 100)) : null;

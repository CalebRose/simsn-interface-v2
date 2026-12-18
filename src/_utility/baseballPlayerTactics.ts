// Each player's own tactics as the gameplan edits them: the defaults the
// engine uses for a player nobody has touched, the named presets, and the
// rules for applying one setting to several players at once.

import type {
  PlayerStrategy,
  PlayerStrategyValidationDetail,
} from "../models/baseball/baseballGameplanModels";

/** What a player's tactics are until someone sets them. */
export const DEFAULT_TACTICS: Omit<PlayerStrategy, "org_id" | "player_id"> = {
  id: null,
  plate_approach: "normal",
  pitching_approach: "normal",
  baserunning_approach: "normal",
  usage_preference: "normal",
  stealfreq: 1.87,
  pickofffreq: 1.0,
  pitchchoices: [3, 3, 3, 3, 3],
  pitchpull: null,
  pulltend: null,
};

export const STEAL_PRESETS = [
  { label: "None", value: 0 },
  { label: "Some", value: 0.95 },
  { label: "Normal", value: 1.87 },
  { label: "More", value: 3.8 },
  { label: "Frequent", value: 6 },
] as const;

export const PICKOFF_PRESETS = [
  { label: "None", value: 0 },
  { label: "Some", value: 0.5 },
  { label: "Normal", value: 1 },
  { label: "More", value: 2 },
  { label: "Frequent", value: 5 },
] as const;

export const PITCH_PULL_PRESETS = [
  { label: "25", value: 25 },
  { label: "50", value: 50 },
  { label: "100", value: 100 },
] as const;

export const PITCH_WEIGHT_PRESETS = [
  { label: "None", value: 0 },
  { label: "Less", value: 1 },
  { label: "Normal", value: 3 },
  { label: "More", value: 5 },
] as const;

/** What a missing "pull at pitch" starts from when a coach first sets one. */
export const PITCH_PULL_START = 100;

/**
 * The settings one value can sensibly be given to many players at once.
 * Pitch weights are left out: each slot is a different pitch per player.
 */
export type BulkTacticsField =
  | "plate_approach"
  | "stealfreq"
  | "baserunning_approach"
  | "pitching_approach"
  | "usage_preference"
  | "pickofffreq"
  | "pitchpull"
  | "pulltend";

export const BULK_TACTICS_FIELDS: ReadonlyArray<
  readonly [BulkTacticsField, string]
> = [
  ["usage_preference", "Usage"],
  ["plate_approach", "Plate approach"],
  ["stealfreq", "Steal frequency"],
  ["baserunning_approach", "Baserunning"],
  ["pitching_approach", "Pitching approach"],
  ["pickofffreq", "Pickoff frequency"],
  ["pitchpull", "Pull at pitch"],
  ["pulltend", "Pull tendency"],
];

/** A player's tactics as shown: an unsaved edit, else what is saved, else the defaults. */
export const shownTactics = (
  playerId: number,
  orgId: number,
  pending: Map<number, PlayerStrategy>,
  saved: Map<number, PlayerStrategy>,
): PlayerStrategy =>
  pending.get(playerId) ??
  saved.get(playerId) ?? {
    ...DEFAULT_TACTICS,
    pitchchoices: [...DEFAULT_TACTICS.pitchchoices],
    org_id: orgId,
    player_id: playerId,
  };

/**
 * Who a bulk change applies to: everyone selected, or only those still on
 * the default for that setting when the coach asks to leave tuned players
 * alone.
 */
export const bulkTargets = (
  selected: Iterable<number>,
  field: BulkTacticsField,
  onlyDefaults: boolean,
  tacticsFor: (playerId: number) => PlayerStrategy,
): number[] => {
  const targets: number[] = [];
  for (const playerId of selected) {
    if (onlyDefaults && tacticsFor(playerId)[field] !== DEFAULT_TACTICS[field]) {
      continue;
    }
    targets.push(playerId);
  }
  return targets;
};

/** A row as the API takes it: without the fields the server owns. */
export const tacticsPayload = (
  tactics: PlayerStrategy,
): Partial<PlayerStrategy> & { player_id: number } => {
  const payload: Partial<PlayerStrategy> & { player_id: number } = { ...tactics };
  delete payload.id;
  delete payload.org_id;
  delete payload.user_id;
  return payload;
};

/** The API's per-row errors, grouped by player. */
export const errorsByPlayer = (
  details: PlayerStrategyValidationDetail[],
): Map<number, PlayerStrategyValidationDetail[]> => {
  const grouped = new Map<number, PlayerStrategyValidationDetail[]>();
  for (const detail of details) {
    grouped.set(detail.player_id, [
      ...(grouped.get(detail.player_id) ?? []),
      detail,
    ]);
  }
  return grouped;
};

/** True when two sets of tactics would save the same values. */
export const sameTactics = (a: PlayerStrategy, b: PlayerStrategy): boolean =>
  JSON.stringify(tacticsPayload(a)) === JSON.stringify(tacticsPayload(b));

/** What differs from the defaults, as short labels for a player's row. */
export const tacticsHighlights = (
  tactics: PlayerStrategy,
  labels: Record<string, string>,
): string[] => {
  const highlights: string[] = [];
  if (tactics.usage_preference !== DEFAULT_TACTICS.usage_preference) {
    highlights.push(labels[tactics.usage_preference] ?? tactics.usage_preference);
  }
  if (tactics.pitchpull !== null) highlights.push(`Pull at ${tactics.pitchpull}`);
  return highlights;
};

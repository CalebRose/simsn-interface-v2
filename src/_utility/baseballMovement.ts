// The rules behind the organization movement page and the trade block:
// where a player may go, who a roster limit would cost a club, and what a
// club is told to look at. Pure, so scripts/testBaseballMovement.cjs can
// check them. The league server enforces the same rules; these explain them
// before a move is tried.

import {
  MovementLevel,
  MovementPlayer,
  MovementView,
} from "../models/baseball/baseballMovementModels";

// ─── Levels ─────────────────────────────────────────────────────────────────

export const UNASSIGNED_LEVEL = 4;
/** A player this young cannot be sent above the unassigned level. */
export const YOUNGEST_ABOVE_UNASSIGNED = 18;

const LEVEL_LABELS: Record<number, string> = {
  9: "MLB",
  8: "AAA",
  7: "AA",
  6: "High-A",
  5: "A",
  4: "Unassigned",
};

export const movementLevelLabel = (levelId: number): string =>
  LEVEL_LABELS[levelId] ?? `Level ${levelId}`;

// ─── Position groups ────────────────────────────────────────────────────────

export const MOVEMENT_GROUPS = [
  "Starters",
  "Relievers",
  "Catchers",
  "Infield",
  "Outfield",
  "Other",
] as const;
export type MovementGroup = (typeof MOVEMENT_GROUPS)[number];

const GROUP_OF: Record<string, MovementGroup> = {
  SP: "Starters",
  RP: "Relievers",
  P: "Starters",
  C: "Catchers",
  "1B": "Infield",
  "2B": "Infield",
  "3B": "Infield",
  SS: "Infield",
  LF: "Outfield",
  CF: "Outfield",
  RF: "Outfield",
};

export const movementGroup = (player: Pick<MovementPlayer, "position" | "ptype">): MovementGroup => {
  const known = GROUP_OF[(player.position ?? "").toUpperCase()];
  if (known) return known;
  return player.ptype === "Pitcher" ? "Starters" : "Other";
};

/** A scouts' overall as a number; one that is not known sorts lowest. */
export const overallNumber = (overall: string | number | null | undefined): number => {
  const value = typeof overall === "number" ? overall : Number(overall);
  return overall === null || overall === undefined || overall === "" || !Number.isFinite(value)
    ? -1
    : value;
};

/** A level's players for display: by group, then the best first. */
export const playersAt = (
  players: MovementPlayer[],
  levelId: number,
  onInjuredList: boolean,
): MovementPlayer[] =>
  players
    .filter((player) => player.level_id === levelId && player.on_ir === onInjuredList)
    .sort(
      (a, b) =>
        MOVEMENT_GROUPS.indexOf(movementGroup(a)) - MOVEMENT_GROUPS.indexOf(movementGroup(b)) ||
        overallNumber(b.overall) - overallNumber(a.overall) ||
        a.name.localeCompare(b.name),
    );

/** How many of each group a level has among its active players. */
export const groupCounts = (
  players: MovementPlayer[],
  levelId: number,
): [MovementGroup, number][] =>
  MOVEMENT_GROUPS.map(
    (group) =>
      [
        group,
        players.filter(
          (player) =>
            player.level_id === levelId && !player.on_ir && movementGroup(player) === group,
        ).length,
      ] as [MovementGroup, number],
  ).filter(([, count]) => count > 0);

// ─── Roster limits ──────────────────────────────────────────────────────────

/**
 * The players a level would lose to be inside its limit, as the league
 * server picks them: the lowest by the club's scouts' overall, then the
 * oldest, then the highest id.
 */
export const surplusOf = (
  players: MovementPlayer[],
  level: Pick<MovementLevel, "level_id" | "max_roster">,
): MovementPlayer[] => {
  if (level.max_roster === null || level.level_id === UNASSIGNED_LEVEL) return [];
  const active = players.filter(
    (player) => player.level_id === level.level_id && !player.on_ir,
  );
  if (active.length <= level.max_roster) return [];
  return [...active]
    .sort(
      (a, b) =>
        overallNumber(a.overall) - overallNumber(b.overall) ||
        (b.age ?? 0) - (a.age ?? 0) ||
        b.player_id - a.player_id,
    )
    .slice(0, active.length - level.max_roster);
};

/** "26 of 26", or just the count where there is no limit. */
export const levelCountText = (level: MovementLevel): string =>
  level.max_roster !== null && level.level_id !== UNASSIGNED_LEVEL
    ? `${level.count} of ${level.max_roster}`
    : String(level.count);

// ─── What a player may do ───────────────────────────────────────────────────

export type MovementActionKind = "promote" | "demote" | "il_place" | "il_activate";

export interface MovementAction {
  kind: MovementActionKind;
  /** For a promotion or demotion. */
  targetLevel?: number;
  label: string;
  /** Why it cannot be done now; the button is shown, disabled, with this. */
  blocked?: string;
  /** Something to know before doing it: the level is full. */
  caution?: string;
}

/** A level change, with the reason it is refused or the caution it carries. */
export const levelMove = (
  player: MovementPlayer,
  targetLevel: number,
  view: Pick<MovementView, "levels" | "rules">,
): MovementAction => {
  const up = targetLevel > player.level_id;
  const action: MovementAction = {
    kind: up ? "promote" : "demote",
    targetLevel,
    label: movementLevelLabel(targetLevel),
  };
  if (
    up &&
    targetLevel > UNASSIGNED_LEVEL &&
    player.age !== null &&
    player.age < YOUNGEST_ABOVE_UNASSIGNED
  ) {
    action.blocked = `A player under ${YOUNGEST_ABOVE_UNASSIGNED} cannot go above the unassigned level.`;
    return action;
  }
  const level = view.levels.find((entry) => entry.level_id === targetLevel);
  if (
    level &&
    !player.on_ir &&
    targetLevel !== UNASSIGNED_LEVEL &&
    level.max_roster !== null &&
    level.count >= level.max_roster
  ) {
    action.caution = view.rules.limits_enforced_now
      ? `${movementLevelLabel(targetLevel)} is full: unless you make room, its lowest-rated player goes to unassigned before the next games.`
      : `${movementLevelLabel(targetLevel)} is full.`;
  }
  return action;
};

/** Every move open to a player: the other levels, then the injured list. */
export const movementActions = (
  player: MovementPlayer,
  view: Pick<MovementView, "levels" | "rules" | "installed" | "offseason">,
): MovementAction[] => {
  const levels = view.levels
    .map((level) => level.level_id)
    .filter((levelId) => levelId !== player.level_id)
    .sort((a, b) => b - a)
    .map((levelId) => levelMove(player, levelId, view));
  if (player.on_ir) {
    return [
      ...levels,
      {
        kind: "il_activate",
        label: "Take off the injured list",
        blocked: player.il_term?.locked
          ? (player.il_term.reason ?? "His term on the injured list is not up.")
          : undefined,
      },
    ];
  }
  const needsInjury = view.installed && view.rules.il_requires_injury && !view.offseason;
  return [
    ...levels,
    {
      kind: "il_place",
      label: "Put on the injured list",
      blocked:
        needsInjury && !player.injury
          ? "Only a player who is hurt can go on the injured list during the season."
          : undefined,
      caution:
        view.installed && view.rules.il_min_weeks > 0 && !view.offseason
          ? `On the injured list he must stay at least ${view.rules.il_min_weeks} ${view.rules.il_min_weeks === 1 ? "week" : "weeks"}.`
          : undefined,
    },
  ];
};

// ─── What a club is told to look at ─────────────────────────────────────────

export interface MovementPrompt {
  key: string;
  /** "fix" needs a move; "note" is worth knowing. */
  tone: "fix" | "note";
  text: string;
  /** The players it is about, to point at. */
  playerIds: number[];
  /** A forced move the club can acknowledge. */
  forcedMoveId?: number;
}

const names = (players: MovementPlayer[]): string =>
  players.map((player) => player.name).join(", ");

export const movementPrompts = (view: MovementView): MovementPrompt[] => {
  const prompts: MovementPrompt[] = [];
  const byId = new Map(view.players.map((player) => [player.player_id, player]));

  for (const move of view.forced_moves) {
    const player = byId.get(move.player_id);
    prompts.push({
      key: `forced-${move.id}`,
      tone: "fix",
      text: `${player?.name ?? `Player ${move.player_id}`} was moved from ${movementLevelLabel(move.from_level)} to ${movementLevelLabel(move.to_level)} in week ${move.season_week}, because ${movementLevelLabel(move.from_level)} was over its roster limit and he was its lowest-rated player by your scouts. Move him where you want him, or acknowledge it.`,
      playerIds: [move.player_id],
      forcedMoveId: move.id,
    });
  }

  for (const level of view.levels) {
    const label = movementLevelLabel(level.level_id);
    if (level.over_limit && level.max_roster !== null) {
      const surplus = surplusOf(view.players, level);
      const over = level.count - level.max_roster;
      prompts.push({
        key: `over-${level.level_id}`,
        tone: "fix",
        text: `${label} has ${level.count} active players; the limit is ${level.max_roster}. ${
          view.rules.limits_enforced_now
            ? `Before the next games the ${over === 1 ? "lowest-rated one goes" : `${over} lowest-rated go`} to unassigned: ${names(surplus)}.`
            : view.offseason
              ? "Limits are not enforced in the offseason, but will be once the season starts."
              : "Limits are not being enforced yet."
        }`,
        playerIds: surplus.map((player) => player.player_id),
      });
    }
    if (level.under_limit && level.min_roster !== null) {
      prompts.push({
        key: `under-${level.level_id}`,
        tone: "note",
        text: `${label} has ${level.count} active players; it should have at least ${level.min_roster}.`,
        playerIds: [],
      });
    }
    if (level.warning && level.max_roster !== null) {
      prompts.push({
        key: `warn-${level.level_id}`,
        tone: "note",
        text: `${label} holds ${level.count} players. There is no limit there, but over ${level.max_roster} is a lot to carry.`,
        playerIds: [],
      });
    }
  }

  const playing = view.players.filter(
    (player) => player.injury && !player.on_ir && player.level_id !== UNASSIGNED_LEVEL,
  );
  if (playing.length > 0) {
    prompts.push({
      key: "hurt-active",
      tone: "fix",
      text: `Hurt and still on an active roster: ${names(playing)}. A hurt player takes a roster place and cannot play.`,
      playerIds: playing.map((player) => player.player_id),
    });
  }

  const healed = view.players.filter(
    (player) => player.on_ir && !player.injury && !player.il_term?.locked,
  );
  if (healed.length > 0) {
    prompts.push({
      key: "healed",
      tone: "note",
      text: `Healthy again and free to come off the injured list: ${names(healed)}.`,
      playerIds: healed.map((player) => player.player_id),
    });
  }
  return prompts;
};

// ─── A club's season line for a player ──────────────────────────────────────

interface BattingLine {
  player_id: number;
  pa: number;
  avg: string;
  hr: number;
  ops: string;
}
interface PitchingLine {
  player_id: number;
  ip: string;
  era: string;
  so: number;
}

const rate = (value: string): string => (/^0\.\d{3}$/.test(value) ? value.slice(1) : value);

/**
 * A short line of what a player has done this season, from the leaderboards:
 * a pitcher's innings, ERA and strikeouts, a hitter's average, home runs and
 * OPS. A player traded in has a line for each club: the fuller one is used.
 */
export const seasonLines = (
  batting: BattingLine[],
  pitching: PitchingLine[],
): Map<number, { batting?: string; pitching?: string }> => {
  const lines = new Map<number, { batting?: string; pitching?: string; pa?: number; ip?: number }>();
  for (const row of batting) {
    const known = lines.get(row.player_id) ?? {};
    if (row.pa > 0 && row.pa >= (known.pa ?? 0)) {
      lines.set(row.player_id, {
        ...known,
        pa: row.pa,
        batting: `${rate(row.avg)}, ${row.hr} HR, ${rate(row.ops)} OPS in ${row.pa} PA`,
      });
    }
  }
  for (const row of pitching) {
    const innings = Number(row.ip);
    const known = lines.get(row.player_id) ?? {};
    if (innings > 0 && innings >= (known.ip ?? 0)) {
      lines.set(row.player_id, {
        ...known,
        ip: innings,
        pitching: `${row.era} ERA, ${row.so} SO in ${row.ip} IP`,
      });
    }
  }
  return lines;
};

/** The line that describes him: a pitcher's pitching, a hitter's batting. */
export const seasonLineFor = (
  player: Pick<MovementPlayer, "player_id" | "ptype">,
  lines: Map<number, { batting?: string; pitching?: string }>,
): string | null => {
  const line = lines.get(player.player_id);
  if (!line) return null;
  return player.ptype === "Pitcher"
    ? (line.pitching ?? null)
    : (line.batting ?? line.pitching ?? null);
};

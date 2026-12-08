// Spring Training and practice rules shared by the baseball Spring Training
// page: what a camp intensity does to a potential grade and how likely it is
// to backfire, which skills a player can work on, setting many players at
// once, and what has changed since the last save.

export type CampIntensity = "regular" | "intense" | "max";

interface IntensityLike {
  steps_up: number;
  steps_down: number;
  backfire_pct: number;
}

export interface CampOutcome {
  /** The grade the skill trains as when camp goes well. */
  up: string;
  /** The grade it trains as on a backfire; null when there is no risk. */
  down: string | null;
}

/**
 * What a camp does to one skill: the potential grade it trains as this
 * offseason, moved along the league's grade ladder and held at its ends.
 * Null when the potential is hidden or not on the ladder.
 */
export const campOutcome = (
  ladder: string[],
  potential: string | null | undefined,
  intensity: IntensityLike,
): CampOutcome | null => {
  const at = potential ? ladder.indexOf(potential) : -1;
  if (at < 0) return null;
  const step = (by: number) =>
    ladder[Math.min(ladder.length - 1, Math.max(0, at + by))];
  return {
    up: step(intensity.steps_up),
    down: intensity.backfire_pct > 0 ? step(-intensity.steps_down) : null,
  };
};

const gradesText = (steps: number): string =>
  `${steps} grade${steps === 1 ? "" : "s"}`;

/** How risky an intensity is, read from its real backfire odds. */
export type CampRisk = "none" | "some" | "high";

/**
 * None when it cannot backfire, high when a backfire is at least as likely
 * as not, some in between. From the league's odds, so a change to them
 * changes the colour.
 */
export const campRisk = (intensity: IntensityLike): CampRisk =>
  intensity.backfire_pct <= 0 ? "none" : intensity.backfire_pct >= 50 ? "high" : "some";

/** "Always 1 grade better", or "75%: 2 grades better · 25%: 2 grades worse". */
export const campOddsText = (intensity: IntensityLike): string =>
  intensity.backfire_pct > 0
    ? `${100 - intensity.backfire_pct}%: ${gradesText(intensity.steps_up)} better · ${intensity.backfire_pct}%: ${gradesText(intensity.steps_down)} worse`
    : `Always ${gradesText(intensity.steps_up)} better`;

/** What the odds are worth on average, in grades (before the ladder's ends). */
export const campAverageSteps = (intensity: IntensityLike): number => {
  const backfire = intensity.backfire_pct / 100;
  return intensity.steps_up * (1 - backfire) - intensity.steps_down * backfire;
};

/** "No risk", or "25% chance of 2 grades worse instead". */
export const campRiskText = (intensity: IntensityLike): string =>
  intensity.backfire_pct > 0
    ? `${intensity.backfire_pct}% chance of ${intensity.steps_down} grade${intensity.steps_down === 1 ? "" : "s"} worse instead`
    : "No risk";

interface SkillLike {
  attr: string;
  label: string;
  kind: "ability" | "pitch";
}

export interface SkillChoice {
  attr: string;
  label: string;
}

/**
 * The skills one player can work on: every ability, and a pitch slot only
 * if he throws a pitch in it, named for that pitch.
 */
export const skillChoices = (
  skills: SkillLike[],
  pitches: (string | null)[] | undefined,
): { abilities: SkillChoice[]; pitches: SkillChoice[] } => ({
  abilities: skills
    .filter((skill) => skill.kind === "ability")
    .map(({ attr, label }) => ({ attr, label })),
  pitches: skills
    .filter((skill) => skill.kind === "pitch")
    .flatMap((skill) => {
      const slot = Number(skill.attr.replace("pitch", ""));
      const name = pitches?.[slot - 1];
      return name ? [{ attr: skill.attr, label: `${name} (pitch ${slot})` }] : [];
    }),
});

/** A camp focus as edited: no skill means no focus, whatever the intensity. */
export interface FocusDraft {
  attr: string | null;
  intensity: CampIntensity;
}

export const sameFocus = (a: FocusDraft, b: FocusDraft): boolean =>
  a.attr === b.attr && (a.attr === null || a.intensity === b.intensity);

interface BulkFocusPlayer {
  player_id: number;
  focus_attr: string | null;
  intensity: CampIntensity | null;
  locked: boolean;
  pitches: (string | null)[];
}

/** What a bulk change sets. "keep" leaves each player's own choice. */
export interface BulkFocusChoice {
  /** A skill, null for no focus, or "keep". */
  attr: string | null | "keep";
  intensity: CampIntensity | "keep";
  /** Only players who have no focus yet. */
  onlyWithout: boolean;
}

export interface BulkResult<Draft> {
  drafts: Record<number, Draft>;
  /** Players whose plan this changes. */
  changed: number;
  /** Players it could not apply to: locked, or a pitch they do not throw. */
  skipped: number;
}

/**
 * One focus for many players, as unsaved drafts: each player keeps a draft
 * only while it differs from what is saved. A pitch goes only to players who
 * throw one in that slot; a locked player is left alone.
 */
export const bulkFocusDrafts = (
  players: BulkFocusPlayer[],
  drafts: Record<number, FocusDraft>,
  choice: BulkFocusChoice,
  skills: SkillLike[],
): BulkResult<FocusDraft> => {
  const next = { ...drafts };
  let changed = 0;
  let skipped = 0;
  players.forEach((player) => {
    const saved: FocusDraft = {
      attr: player.focus_attr,
      intensity: player.intensity ?? "regular",
    };
    const current = next[player.player_id] ?? saved;
    if (choice.onlyWithout && current.attr !== null) return;
    if (player.locked) {
      skipped += 1;
      return;
    }
    const attr = choice.attr === "keep" ? current.attr : choice.attr;
    if (attr !== null) {
      const choices = skillChoices(skills, player.pitches);
      const allowed = [...choices.abilities, ...choices.pitches].some(
        (skill) => skill.attr === attr,
      );
      if (!allowed) {
        skipped += 1;
        return;
      }
    }
    const wanted: FocusDraft = {
      attr,
      intensity: choice.intensity === "keep" ? current.intensity : choice.intensity,
    };
    if (sameFocus(wanted, current)) return;
    changed += 1;
    if (sameFocus(wanted, saved)) delete next[player.player_id];
    else next[player.player_id] = wanted;
  });
  return { drafts: next, changed, skipped };
};

/**
 * The keys of `draft` whose values differ from `saved`, with the draft's
 * value: what a save has to send. Undefined in the draft means untouched.
 */
export const changedPicks = <Picks extends Record<string, string | null>>(
  saved: Picks,
  draft: Partial<Picks>,
): Partial<Picks> => {
  const changed: Partial<Picks> = {};
  (Object.keys(draft) as (keyof Picks)[]).forEach((key) => {
    const value = draft[key];
    if (value !== undefined && value !== saved[key]) changed[key] = value;
  });
  return changed;
};

/**
 * A full season on one practice attribute is worth `stepsPerSeason` of a
 * potential grade; weeks spent elsewhere earn their share. Returns the share
 * of a grade step banked so far on `attr`, 0 to `stepsPerSeason`.
 */
export const practiceStepShare = (
  weeksOnAttr: number,
  weeksInSeason: number,
  stepsPerSeason: number,
): number =>
  weeksInSeason > 0
    ? Math.min(stepsPerSeason, (weeksOnAttr / weeksInSeason) * stepsPerSeason)
    : 0;

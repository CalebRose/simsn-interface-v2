// Injury report rules shared by the baseball Injuries page: what an injury
// does to a player, how far through recovery he is, and one page of history.

const EFFECT_LABELS: Record<string, string> = {
  contact: "Contact",
  power: "Power",
  speed: "Speed",
  eye: "Eye",
  discipline: "Discipline",
  fieldreact: "Fielding reaction",
  fieldcatch: "Hands",
  fieldspot: "Positioning",
  throwpower: "Arm strength",
  throwacc: "Arm accuracy",
  basereaction: "Base reaction",
  baserunning: "Baserunning",
  catchframe: "Framing",
  catchsequence: "Game calling",
  pendurance: "Endurance",
  pgencontrol: "Control",
  psequencing: "Sequencing",
  pthrowpower: "Velocity",
  pickoff: "Pickoff",
  stamina_pct: "Stamina",
};

export interface InjuryEffect {
  label: string;
  /** How much of the rating is lost, 1 to 100. */
  percent: number;
}

/**
 * The ratings an injury lowers, worst first. The API sends multipliers
 * ({ contact: 0.7 }); anything at or above 1 costs nothing and is left out.
 */
export const injuryEffects = (
  effects: Record<string, number> | null | undefined,
): InjuryEffect[] =>
  Object.entries(effects ?? {})
    .filter(([, multiplier]) => multiplier < 1)
    .map(([attr, multiplier]) => ({
      label: EFFECT_LABELS[attr] ?? attr,
      percent: Math.round((1 - multiplier) * 100),
    }))
    .filter((effect) => effect.percent > 0)
    .sort((a, b) => b.percent - a.percent || a.label.localeCompare(b.label));

/** "Contact −30%, Speed −10%", or an empty string when nothing is lowered. */
export const injuryEffectsText = (
  effects: Record<string, number> | null | undefined,
): string =>
  injuryEffects(effects)
    .map((effect) => `${effect.label} −${effect.percent}%`)
    .join(", ");

/** How far through recovery a player is, 0 to 1. */
export const recoveryShare = (
  weeksAssigned: number,
  weeksRemaining: number,
): number => {
  if (weeksAssigned <= 0) return weeksRemaining > 0 ? 0 : 1;
  return Math.min(1, Math.max(0, 1 - weeksRemaining / weeksAssigned));
};

/** "1 week" or "5 weeks". */
export const weeksText = (weeks: number): string =>
  `${weeks} week${weeks === 1 ? "" : "s"}`;

interface HistoryRowLike {
  team_abbrev: string | null;
  current_level: number | null;
  weeks_remaining: number;
}

export interface InjuryHistoryFilters {
  teamAbbrev?: string | null;
  level?: number | null;
  levelMin?: number | null;
  levelMax?: number | null;
  status?: "active" | "healed" | null;
}

interface HistoryResponseLike<Row> {
  events: Row[];
  total: number;
  page_size?: number;
}

/**
 * The rows to show for one page of injury history. A current API filters
 * and pages on the server and says so with `page_size`; an older one sends
 * every event of the season, which is filtered and paged here instead.
 */
export const injuryHistoryPage = <Row extends HistoryRowLike>(
  response: HistoryResponseLike<Row>,
  filters: InjuryHistoryFilters,
  offset: number,
  pageSize: number,
): { rows: Row[]; total: number } => {
  if (response.page_size !== undefined) {
    return { rows: response.events, total: response.total };
  }
  const matching = response.events.filter((event) => {
    const level = event.current_level;
    if (filters.teamAbbrev && event.team_abbrev !== filters.teamAbbrev) return false;
    if (filters.level != null && level !== filters.level) return false;
    if (filters.levelMin != null && (level === null || level < filters.levelMin)) return false;
    if (filters.levelMax != null && (level === null || level > filters.levelMax)) return false;
    if (filters.status === "active" && event.weeks_remaining <= 0) return false;
    if (filters.status === "healed" && event.weeks_remaining > 0) return false;
    return true;
  });
  return {
    rows: matching.slice(offset, offset + pageSize),
    total: matching.length,
  };
};

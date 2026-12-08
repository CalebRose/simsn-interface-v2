// What the baseball game page works out from a box score and play-by-play:
// the decisions, the scoring plays, who stood out, the notes under each
// batting table, each pitcher's pitches, and the lines that place the game
// in its season.

interface BattingLike {
  player_id: number;
  name: string;
  batting_order?: number;
  itphr?: number;
  ab: number;
  r: number;
  h: number;
  "2b": number;
  "3b": number;
  hr: number;
  rbi: number;
  bb: number;
  hbp: number;
  so: number;
  sb: number;
  cs: number;
}

interface PitchingLike {
  player_id: number;
  name: string;
  gs: number;
  ip: string;
  h: number;
  r: number;
  er: number;
  bb: number;
  so: number;
  hr: number;
  dec: string;
  hold?: number;
  blown_save?: number;
}

/** Outs from innings as a box score writes them: "6.2" is 20 outs. */
export const outsFromInnings = (ip: string): number => {
  const [whole, part] = ip.split(".");
  return (parseInt(whole, 10) || 0) * 3 + (parseInt(part ?? "0", 10) || 0);
};

/** Innings as a box score writes them, from outs: 20 is "6.2". */
export const inningsFromOuts = (outs: number): string =>
  `${Math.floor(outs / 3)}.${outs % 3}`;

export const ordinal = (n: number): string => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};

/** A batting table's totals row. */
export const battingTotals = (lines: BattingLike[]) =>
  lines.reduce(
    (sum, line) => ({
      ab: sum.ab + line.ab,
      r: sum.r + line.r,
      h: sum.h + line.h,
      rbi: sum.rbi + line.rbi,
      bb: sum.bb + line.bb,
      so: sum.so + line.so,
    }),
    { ab: 0, r: 0, h: 0, rbi: 0, bb: 0, so: 0 },
  );

/** "Cohen 2, Pena" for one kind of event across a lineup. */
const tally = (lines: BattingLike[], count: (line: BattingLike) => number): string =>
  lines
    .filter((line) => count(line) > 0)
    .map((line) => {
      const last = line.name.split(" ").slice(1).join(" ") || line.name;
      return count(line) > 1 ? `${last} ${count(line)}` : last;
    })
    .join(", ");

/** The notes printed under a batting table: extra-base hits, steals and the like. */
export const battingNotes = (lines: BattingLike[]): [string, string][] =>
  (
    [
      ["2B", tally(lines, (line) => line["2b"])],
      ["3B", tally(lines, (line) => line["3b"])],
      ["HR", tally(lines, (line) => line.hr)],
      ["Inside-the-park HR", tally(lines, (line) => line.itphr ?? 0)],
      ["SB", tally(lines, (line) => line.sb)],
      ["CS", tally(lines, (line) => line.cs)],
      ["HBP", tally(lines, (line) => line.hbp)],
    ] as [string, string][]
  ).filter(([, names]) => names !== "");

export interface Decisions<P> {
  win: P | null;
  loss: P | null;
  save: P | null;
}

/** The winning and losing pitchers and the save, from both staffs. */
export const gameDecisions = <P extends PitchingLike>(pitchers: P[]): Decisions<P> => ({
  win: pitchers.find((line) => line.dec === "W") ?? null,
  loss: pitchers.find((line) => line.dec === "L") ?? null,
  save: pitchers.find((line) => line.dec === "S") ?? null,
});

/** "6.0 IP, 3 ER, 5 K" */
export const pitchingSummary = (line: PitchingLike): string =>
  `${line.ip} IP, ${line.h} H, ${line.er} ER, ${line.bb} BB, ${line.so} K`;

/** "3-4, HR, 2 RBI, BB" */
export const battingSummary = (line: BattingLike): string =>
  [
    `${line.h}-${line.ab}`,
    line.hr > 0 ? (line.hr > 1 ? `${line.hr} HR` : "HR") : "",
    line["3b"] > 0 ? (line["3b"] > 1 ? `${line["3b"]} 3B` : "3B") : "",
    line["2b"] > 0 ? (line["2b"] > 1 ? `${line["2b"]} 2B` : "2B") : "",
    line.rbi > 0 ? `${line.rbi} RBI` : "",
    line.r > 0 ? `${line.r} R` : "",
    line.bb > 0 ? (line.bb > 1 ? `${line.bb} BB` : "BB") : "",
    line.sb > 0 ? (line.sb > 1 ? `${line.sb} SB` : "SB") : "",
  ]
    .filter(Boolean)
    .join(", ");

/**
 * How much a hitter's game stood out. Total bases, runs driven in and
 * scored, times on base and steals count for him; strikeouts and making
 * outs count a little against. A simple rule, not a rating.
 */
export const hitterScore = (line: BattingLike): number => {
  const singles = line.h - line["2b"] - line["3b"] - line.hr;
  const totalBases = singles + 2 * line["2b"] + 3 * line["3b"] + 4 * line.hr;
  return (
    totalBases * 1.5 +
    line.rbi * 1.5 +
    line.r +
    (line.bb + line.hbp) * 0.75 +
    line.sb * 0.75 -
    line.so * 0.25 -
    (line.ab - line.h) * 0.25
  );
};

/**
 * How much a pitcher's game stood out: outs recorded and strikeouts for
 * him, runs, hits and walks against, with something for a win or a save.
 */
export const pitcherScore = (line: PitchingLike): number =>
  outsFromInnings(line.ip) * 0.5 +
  line.so * 0.5 -
  line.er * 2 -
  (line.r - line.er) * 0.5 -
  line.h * 0.4 -
  line.bb * 0.5 -
  line.hr * 0.5 +
  (line.dec === "W" ? 1.5 : 0) +
  (line.dec === "S" ? 2 : 0);

export interface Performer {
  playerId: number;
  name: string;
  kind: "hitter" | "pitcher";
  line: string;
  score: number;
}

/** The players who did most for one side, best first. */
export const topPerformers = (
  batting: BattingLike[],
  pitching: PitchingLike[],
  count = 3,
): Performer[] =>
  [
    ...batting
      // A man who never batted did nothing at the plate to mention.
      .filter((line) => line.ab + line.bb + line.hbp > 0)
      .map((line) => ({
        playerId: line.player_id,
        name: line.name,
        kind: "hitter" as const,
        line: battingSummary(line),
        score: hitterScore(line),
      })),
    ...pitching.map((line) => ({
      playerId: line.player_id,
      name: line.name,
      kind: "pitcher" as const,
      line: pitchingSummary(line),
      score: pitcherScore(line),
    })),
  ]
    .filter((performer) => performer.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, count);

interface AtBatLike {
  seq: number;
  inning: number;
  half: "top" | "bottom";
  rbi: number;
  runs_scored: unknown[];
  score_after: { home: number; away: number };
}

/** The at-bats on which a run scored, in order. */
export const scoringPlays = <A extends AtBatLike>(atBats: A[]): A[] =>
  atBats.filter((atBat) => (atBat.runs_scored?.length ?? 0) > 0);

export interface HalfInning {
  key: string;
  inning: number;
  half: "top" | "bottom";
  runs: number;
  atBats: number;
}

/** Every half-inning played, with the runs in it, for the inning strip. */
export const halfInnings = (atBats: AtBatLike[]): HalfInning[] => {
  const halves: HalfInning[] = [];
  atBats.forEach((atBat) => {
    const key = `${atBat.inning}-${atBat.half}`;
    let current = halves[halves.length - 1];
    if (!current || current.key !== key) {
      current = { key, inning: atBat.inning, half: atBat.half, runs: 0, atBats: 0 };
      halves.push(current);
    }
    current.runs += atBat.runs_scored?.length ?? 0;
    current.atBats += 1;
  });
  return halves;
};

interface PitchEventLike {
  kind: string;
  pitch?: unknown;
  result?: unknown;
  swing?: unknown;
}

interface PitchedAtBat {
  pitcher: { id: number; name?: string };
  result: string | null;
  events?: PitchEventLike[];
}

export interface PitchMix {
  pitcherId: number;
  name: string;
  pitches: number;
  strikes: number;
  /** Swings that missed. */
  whiffs: number;
  /** Pitch type, how many were thrown, and strikeouts finished with it; most used first. */
  types: { pitch: string; count: number; strikeouts: number }[];
}

const label = (value: unknown): string => (typeof value === "string" ? value : "");

/**
 * What each pitcher threw, from the pitch-by-pitch record. A pitch is a
 * strike unless it was a ball or hit the batter: fouls and balls in play
 * count, as a box score counts them. Pitchers appear in the order they did.
 */
export const pitchMixes = (atBats: PitchedAtBat[]): PitchMix[] => {
  const byPitcher = new Map<number, PitchMix & { byType: Map<string, { count: number; strikeouts: number }> }>();
  atBats.forEach((atBat) => {
    const pitches = (atBat.events ?? []).filter((event) => event.kind === "pitch");
    if (pitches.length === 0) return;
    let mix = byPitcher.get(atBat.pitcher.id);
    if (!mix) {
      mix = {
        pitcherId: atBat.pitcher.id,
        name: atBat.pitcher.name ?? `Pitcher ${atBat.pitcher.id}`,
        pitches: 0,
        strikes: 0,
        whiffs: 0,
        types: [],
        byType: new Map(),
      };
      byPitcher.set(atBat.pitcher.id, mix);
    }
    const own = mix;
    pitches.forEach((event, index) => {
      // The live API sometimes nests a pitch's detail under `pitch` or `result`.
      const nested = [event.pitch, event.result].find(
        (value) => value !== null && typeof value === "object",
      ) as Record<string, unknown> | undefined;
      const type = label(event.pitch) || label(nested?.pitch) || "Unknown";
      const result = label(event.result) || label(nested?.result);
      const swing = label(event.swing) || label(nested?.swing);
      const entry = own.byType.get(type) ?? { count: 0, strikeouts: 0 };
      entry.count += 1;
      own.pitches += 1;
      if (result !== "Ball" && result !== "HBP") own.strikes += 1;
      if (swing === "Swinging") own.whiffs += 1;
      if (atBat.result === "strikeout" && index === pitches.length - 1) entry.strikeouts += 1;
      own.byType.set(type, entry);
    });
  });
  return [...byPitcher.values()].map(({ byType, ...mix }) => ({
    ...mix,
    types: [...byType.entries()]
      .map(([pitch, entry]) => ({ pitch, ...entry }))
      .sort((a, b) => b.count - a.count || a.pitch.localeCompare(b.pitch)),
  }));
};

// ── The game in its season ──

interface StandingLike {
  conference: string | null;
  division: string | null;
  rank: number;
  teams: number;
  games_back: number;
  leader_abbrev: string | null;
}

/** "62-40" */
export const recordText = (record: { wins: number; losses: number }): string =>
  `${record.wins}-${record.losses}`;

/** "2nd in NL East, 1.5 back" or "1st in NL East". */
export const standingText = (standing: StandingLike | null | undefined): string => {
  if (!standing) return "";
  const group = [standing.conference, standing.division].filter(Boolean).join(" ");
  const place = `${ordinal(standing.rank)} in ${group || "its group"}`;
  if (standing.rank === 1 || standing.games_back === 0) {
    return standing.rank === 1 ? place : `${place}, level with the leader`;
  }
  const back = Number.isInteger(standing.games_back)
    ? String(standing.games_back)
    : standing.games_back.toFixed(1);
  return `${place}, ${back} back`;
};

interface SeriesLike {
  game_number: number;
  games: number;
  home_wins: number;
  away_wins: number;
}

/** "Game 2 of 3 · NYM lead 2-0", "series tied 1-1", "NYM won the series 2-1". */
export const seriesText = (
  series: SeriesLike,
  homeAbbrev: string,
  awayAbbrev: string,
): string => {
  if (series.games <= 1) return "";
  const game = `Game ${series.game_number} of ${series.games}`;
  const { home_wins: home, away_wins: away } = series;
  if (home === away) return `${game} · series tied ${home}-${away}`;
  const leader = home > away ? homeAbbrev : awayAbbrev;
  const score = `${Math.max(home, away)}-${Math.min(home, away)}`;
  const over = series.game_number === series.games;
  return `${game} · ${leader} ${over ? `won the series ${score}` : `lead ${score}`}`;
};

/**
 * What the meeting means in the standings, when it means something: the
 * top two of a division, a leader, or clubs within a few games of each
 * other. Empty when there is nothing worth saying.
 */
export const stakesText = (
  home: { abbrev: string | null; standing: StandingLike | null },
  away: { abbrev: string | null; standing: StandingLike | null },
  sameDivision: boolean,
): string => {
  if (!home.standing || !away.standing) return "";
  if (!sameDivision) return "";
  const group = [home.standing.conference, home.standing.division].filter(Boolean).join(" ");
  const ranks = [home.standing.rank, away.standing.rank].sort((a, b) => a - b);
  const gap = Math.abs(home.standing.games_back - away.standing.games_back);
  const apart = Number.isInteger(gap) ? String(gap) : gap.toFixed(1);
  if (ranks[0] === 1 && ranks[1] <= 2) {
    return gap === 0
      ? `The top two in ${group}, level on games.`
      : `First against second in ${group}, ${apart} ${gap === 1 ? "game" : "games"} apart.`;
  }
  return gap <= 3
    ? `${group} rivals ${gap === 0 ? "level on games" : `${apart} ${gap === 1 ? "game" : "games"} apart`}.`
    : `Both clubs play in ${group}.`;
};

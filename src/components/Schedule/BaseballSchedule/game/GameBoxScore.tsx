import { FC } from "react";
import {
  battingNotes,
  battingTotals,
  inningsFromOuts,
  ordinal,
  outsFromInnings,
  pitchMixes,
} from "../../../../_utility/baseballGame";
import {
  BoxScoreBattingLine,
  BoxScorePitchingLine,
  BoxScoreResponse,
  BoxScoreSubstitution,
  PbpV2AtBat,
} from "../../../../models/baseball/baseballStatsModels";
import { SportChip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";

const POSITIONS: Record<string, string> = {
  c: "C",
  fb: "1B",
  sb: "2B",
  tb: "3B",
  ss: "SS",
  lf: "LF",
  cf: "CF",
  rf: "RF",
  dh: "DH",
  p: "P",
  startingpitcher: "P",
};

const position = (raw: string | undefined): string =>
  raw ? (POSITIONS[raw.toLowerCase()] ?? raw.toUpperCase()) : "DH";

const blank = (value: number) => (value > 0 ? value : "");

const BattingTable: FC<{
  lines: BoxScoreBattingLine[];
  teamId: number;
  positionOf: Record<number, string>;
}> = ({ lines, teamId, positionOf }) => {
  if (lines.length === 0) return <SportEmpty>No batting lines for this game.</SportEmpty>;
  const ordered = lines.some((line) => (line.batting_order ?? 0) > 0);
  const seen = new Set<number>();
  const totals = battingTotals(lines);
  const notes = battingNotes(lines);
  return (
    <>
      <div className="overflow-x-auto">
        <table data-keep-table className={`${sportTableClass} min-w-[520px]`}>
          <thead className={sportHeadClass}>
            <tr>
              <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Batter</th>
              <th scope="col" className={sportCell}>Pos</th>
              <th scope="col" className={`${sportCell} text-right`} title="At bats">AB</th>
              <th scope="col" className={`${sportCell} text-right`} title="Runs">R</th>
              <th scope="col" className={`${sportCell} text-right`} title="Hits">H</th>
              <th scope="col" className={`${sportCell} text-right`} title="Runs batted in">RBI</th>
              <th scope="col" className={`${sportCell} text-right`} title="Walks">BB</th>
              <th scope="col" className={`${sportCell} text-right`} title="Strikeouts">SO</th>
              <th scope="col" className={`${sportCell} text-right`} title="Home runs">HR</th>
              <th scope="col" className={`${sportCell} text-right`} title="Stolen bases">SB</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => {
              const slot = line.batting_order ?? 0;
              const starter = !ordered || slot === 0 || !seen.has(slot);
              if (slot > 0) seen.add(slot);
              return (
                <tr key={line.player_id} className={sportRowClass}>
                  <td className={`${sportCell} ${sportStickyCell}`}>
                    <span className={`inline-flex items-center gap-2 ${starter ? "" : "pl-5"}`}>
                      {ordered && starter && slot > 0 && (
                        <span className="w-3 text-right text-xs tabular-nums text-(--text-muted)">
                          {slot}
                        </span>
                      )}
                      <BaseballPlayerLink
                        playerId={line.player_id}
                        name={line.name}
                        teamId={teamId}
                        face={starter}
                        classes={starter ? "" : "font-normal"}
                      />
                      {!starter && <span className="sr-only"> (substitute)</span>}
                    </span>
                  </td>
                  <td className={`${sportCell} text-(--text-muted)`}>
                    {position(line.pos || positionOf[line.player_id])}
                  </td>
                  <td className={sportNum}>{line.ab}</td>
                  <td className={sportNum}>{line.r}</td>
                  <td className={`${sportNum} font-semibold`}>{line.h}</td>
                  <td className={sportNum}>{line.rbi}</td>
                  <td className={sportNum}>{line.bb}</td>
                  <td className={sportNum}>{line.so}</td>
                  <td className={sportNum}>{blank(line.hr)}</td>
                  <td className={sportNum}>{blank(line.sb)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-(--sport-divider) font-semibold">
              <th scope="row" colSpan={2} className={`${sportCell} ${sportStickyCell} text-left`}>
                Totals
              </th>
              <td className={sportNum}>{totals.ab}</td>
              <td className={sportNum}>{totals.r}</td>
              <td className={sportNum}>{totals.h}</td>
              <td className={sportNum}>{totals.rbi}</td>
              <td className={sportNum}>{totals.bb}</td>
              <td className={sportNum}>{totals.so}</td>
              <td className={sportNum} />
              <td className={sportNum} />
            </tr>
          </tfoot>
        </table>
      </div>
      {notes.length > 0 && (
        <dl className="flex flex-wrap gap-x-4 gap-y-0.5 px-3 py-2 text-left text-xs">
          {notes.map(([label, names]) => (
            <div key={label} className="flex gap-1.5">
              <dt className="font-semibold">{label}</dt>
              <dd className="text-(--text-muted)">{names}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
};

const decision = (line: BoxScorePitchingLine): string =>
  [
    line.dec === "W" ? "W" : line.dec === "L" ? "L" : line.dec === "S" ? "SV" : "",
    line.hold ? "H" : "",
    line.blown_save ? "BS" : "",
  ]
    .filter(Boolean)
    .join(", ");

const PitchingTable: FC<{ lines: BoxScorePitchingLine[]; teamId: number }> = ({
  lines,
  teamId,
}) => {
  if (lines.length === 0) return <SportEmpty>No pitching lines for this game.</SportEmpty>;
  const counted = lines.some((line) => line.pc > 0);
  const sum = (read: (line: BoxScorePitchingLine) => number) =>
    lines.reduce((total, line) => total + read(line), 0);
  const extras = (
    [
      ["WP", (line: BoxScorePitchingLine) => line.wp],
      ["HBP", (line: BoxScorePitchingLine) => line.hbp],
    ] as const
  )
    .map(
      ([label, read]) =>
        [
          label,
          lines
            .filter((line) => read(line) > 0)
            .map((line) => {
              const last = line.name.split(" ").slice(1).join(" ") || line.name;
              return read(line) > 1 ? `${last} ${read(line)}` : last;
            })
            .join(", "),
        ] as const,
    )
    .filter(([, names]) => names !== "");
  return (
    <>
    <div className="overflow-x-auto">
      <table data-keep-table className={`${sportTableClass} min-w-[560px]`}>
        <thead className={sportHeadClass}>
          <tr>
            <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Pitcher</th>
            <th scope="col" className={`${sportCell} text-right`} title="Innings pitched">IP</th>
            <th scope="col" className={`${sportCell} text-right`} title="Hits">H</th>
            <th scope="col" className={`${sportCell} text-right`} title="Runs">R</th>
            <th scope="col" className={`${sportCell} text-right`} title="Earned runs">ER</th>
            <th scope="col" className={`${sportCell} text-right`} title="Walks">BB</th>
            <th scope="col" className={`${sportCell} text-right`} title="Strikeouts">SO</th>
            <th scope="col" className={`${sportCell} text-right`} title="Home runs">HR</th>
            {counted && (
              <th scope="col" className={`${sportCell} text-right`} title="Pitches, and strikes among them">
                P-S
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => {
            const mark = decision(line);
            return (
              <tr key={line.player_id} className={sportRowClass}>
                <td className={`${sportCell} ${sportStickyCell}`}>
                  <span className="inline-flex items-center gap-1.5">
                    <BaseballPlayerLink playerId={line.player_id} name={line.name} teamId={teamId} />
                    {mark && <SportChip>{mark}</SportChip>}
                    {line.gs === 1 && line.quality_start === 1 && (
                      <span title="Quality start: six innings or more, three earned runs or fewer">
                        <SportChip>QS</SportChip>
                      </span>
                    )}
                  </span>
                </td>
                <td className={sportNum}>{line.ip}</td>
                <td className={sportNum}>{line.h}</td>
                <td className={sportNum}>{line.r}</td>
                <td className={sportNum}>{line.er}</td>
                <td className={sportNum}>{line.bb}</td>
                <td className={`${sportNum} font-semibold`}>{line.so}</td>
                <td className={sportNum}>{blank(line.hr)}</td>
                {counted && (
                  <td className={sportNum}>
                    {line.pc}-{line.strikes}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-(--sport-divider) font-semibold">
            <th scope="row" className={`${sportCell} ${sportStickyCell} text-left`}>Totals</th>
            <td className={sportNum}>
              {inningsFromOuts(sum((line) => outsFromInnings(line.ip)))}
            </td>
            <td className={sportNum}>{sum((line) => line.h)}</td>
            <td className={sportNum}>{sum((line) => line.r)}</td>
            <td className={sportNum}>{sum((line) => line.er)}</td>
            <td className={sportNum}>{sum((line) => line.bb)}</td>
            <td className={sportNum}>{sum((line) => line.so)}</td>
            <td className={sportNum}>{blank(sum((line) => line.hr))}</td>
            {counted && (
              <td className={sportNum}>
                {sum((line) => line.pc)}-{sum((line) => line.strikes)}
              </td>
            )}
          </tr>
        </tfoot>
      </table>
    </div>
    {extras.length > 0 && (
      <dl className="flex flex-wrap gap-x-4 gap-y-0.5 px-3 py-2 text-left text-xs">
        {extras.map(([label, names]) => (
          <div key={label} className="flex gap-1.5">
            <dt className="font-semibold">{label}</dt>
            <dd className="text-(--text-muted)">{names}</dd>
          </div>
        ))}
      </dl>
    )}
    </>
  );
};

const SUB_KINDS: Record<string, string> = {
  pinch_hit: "Pinch hitter",
  defensive_sub: "Defensive change",
  emergency_pitcher: "Emergency pitcher",
  pitching_change: "Pitching change",
};

/** "Came in leading by 2, 1 out, 2 on (save situation)". */
const entryNote = (sub: BoxScoreSubstitution): string => {
  if (sub.entry_score_diff === undefined) return "";
  const lead =
    sub.entry_score_diff > 0
      ? `leading by ${sub.entry_score_diff}`
      : sub.entry_score_diff < 0
        ? `trailing by ${Math.abs(sub.entry_score_diff)}`
        : "tied";
  const outs = `${sub.entry_outs ?? 0} out${sub.entry_outs === 1 ? "" : "s"}`;
  const runners = sub.entry_runners_on ? `, ${sub.entry_runners_on} on` : "";
  return `Came in ${lead}, ${outs}${runners}${sub.entry_is_save_situation ? " (save situation)" : ""}`;
};

interface GameBoxScoreProps {
  boxScore: BoxScoreResponse;
  /** With pitches, for each pitcher's pitch mix; null or empty when not kept. */
  atBats: PbpV2AtBat[] | null;
}

/** The full box score: both lineups, both staffs, what each pitcher threw, and the changes. */
export const GameBoxScore: FC<GameBoxScoreProps> = ({ boxScore, atBats }) => {
  const { home_team: home, away_team: away } = boxScore;
  const positions = (defense?: Record<string, number>) => {
    const byPlayer: Record<number, string> = {};
    Object.entries(defense ?? {}).forEach(([code, playerId]) => {
      byPlayer[playerId] = code;
    });
    return byPlayer;
  };
  const sides = [
    [away, boxScore.batting.away, boxScore.pitching.away, positions(boxScore.defense?.away)],
    [home, boxScore.batting.home, boxScore.pitching.home, positions(boxScore.defense?.home)],
  ] as const;
  const mixes = pitchMixes(atBats ?? []);
  const subs = boxScore.substitutions ?? [];

  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-2 xl:grid-cols-2">
        {sides.map(([team, batting, , positionOf]) => (
          <SportPanel key={team.id} title={`${team.abbrev} batting`}>
            <BattingTable lines={batting} teamId={team.id} positionOf={positionOf} />
          </SportPanel>
        ))}
      </div>
      <div className="grid gap-2 xl:grid-cols-2">
        {sides.map(([team, , pitching]) => (
          <SportPanel key={team.id} title={`${team.abbrev} pitching`}>
            <PitchingTable lines={pitching} teamId={team.id} />
          </SportPanel>
        ))}
      </div>

      {mixes.length > 0 && (
        <SportPanel title="What each pitcher threw">
          <div className="overflow-x-auto">
            <table data-keep-table className={`${sportTableClass} min-w-[560px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <th scope="col" className={sportCell}>Pitcher</th>
                  <th scope="col" className={`${sportCell} text-right`}>Pitches</th>
                  <th scope="col" className={`${sportCell} text-right`} title="Share of pitches that were strikes, fouls and balls in play included">
                    Strikes
                  </th>
                  <th scope="col" className={`${sportCell} text-right`} title="Swings that missed">
                    Whiffs
                  </th>
                  <th scope="col" className={sportCell}>Pitches thrown</th>
                </tr>
              </thead>
              <tbody>
                {mixes.map((mix) => (
                  <tr key={mix.pitcherId} className={sportRowClass}>
                    <td className={sportCell}>
                      <BaseballPlayerLink playerId={mix.pitcherId} name={mix.name} face={false} />
                    </td>
                    <td className={sportNum}>{mix.pitches}</td>
                    <td className={sportNum}>
                      {Math.round((mix.strikes / mix.pitches) * 100)}%
                    </td>
                    <td className={sportNum}>{mix.whiffs}</td>
                    <td className="px-2 py-1.5 text-left text-(--text-muted)">
                      {mix.types.map((type, index) => (
                        <span key={type.pitch}>
                          {index > 0 ? ", " : ""}
                          <span className="text-(--text-primary)">{type.pitch}</span> {type.count}
                          {type.strikeouts > 0
                            ? ` (${type.strikeouts} K)`
                            : ""}
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
            The number after a pitch is how many he threw; K is strikeouts
            finished with it.
          </p>
        </SportPanel>
      )}

      {subs.length > 0 && (
        <SportPanel title={`Changes · ${subs.length}`}>
          <ul className="flex flex-col">
            {subs.map((sub, index) => (
              <li
                key={`${sub.inning}-${sub.half}-${sub.player_in.id}-${index}`}
                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 border-t border-(--sport-divider) px-3 py-1.5 text-left text-sm first:border-t-0"
              >
                <span className="w-16 shrink-0 text-xs text-(--text-muted)">
                  {sub.half === "top" ? "Top" : "Bot"} {ordinal(sub.inning)}
                </span>
                <span>
                  <BaseballPlayerLink
                    playerId={sub.player_in.id}
                    name={sub.player_in.name}
                    face={false}
                  />{" "}
                  for{" "}
                  <BaseballPlayerLink
                    playerId={sub.player_out.id}
                    name={sub.player_out.name}
                    face={false}
                    classes="font-normal"
                  />
                  <span className="text-(--text-muted)"> at {position(sub.new_position)}</span>
                </span>
                <SportChip tone={sub.type === "emergency_pitcher" ? "attention" : "neutral"}>
                  {SUB_KINDS[sub.type] ?? sub.type}
                </SportChip>
                {entryNote(sub) && (
                  <span className="text-xs text-(--text-muted)">{entryNote(sub)}</span>
                )}
              </li>
            ))}
          </ul>
        </SportPanel>
      )}
    </div>
  );
};

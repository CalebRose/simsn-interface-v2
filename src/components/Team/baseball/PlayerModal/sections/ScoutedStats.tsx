import { FC } from "react";
import type {
  GeneratedStats,
  TextReport,
} from "../../../../../models/baseball/baseballScoutingModels";
import { SportFact } from "../../../../Common/SportTable";
import { PlayerGroupTitle, PlayerPanel } from "./playerPanels";

// What scouts bring back on a player with no league record yet (a high
// school or international player): a written report and a stat line.

const rate = (value: number | null | undefined): string =>
  value == null ? "–" : value.toFixed(3).replace(/^0/, "");
const fixed = (value: number | null | undefined, digits: number): string =>
  value == null ? "–" : value.toFixed(digits);

const REPORT_PARTS: [keyof TextReport, string][] = [
  ["batting", "Batting"],
  ["fielding", "Fielding"],
  ["pitching", "Pitching"],
  ["athletic", "Athleticism"],
];

export const ScoutReport: FC<{ report: TextReport }> = ({ report }) => (
  <PlayerPanel title="Scout's report">
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {REPORT_PARTS.filter(([key]) => report[key]).map(([key, label]) => (
        <div key={key} className="rounded-lg bg-(--sport-surface) p-2">
          <PlayerGroupTitle>{label}</PlayerGroupTitle>
          <p className="text-left text-xs">{report[key]}</p>
        </div>
      ))}
    </div>
  </PlayerPanel>
);

const lineGrid = "grid grid-cols-4 gap-2 sm:grid-cols-8";

/** A stat line a scout reports, as a row of facts for each part of his game. */
export const ScoutedStatLines: FC<{ title: string; stats: GeneratedStats }> = ({
  title,
  stats,
}) => (
  <PlayerPanel title={title}>
    <div className="flex flex-col gap-3">
      {stats.batting && (
        <div>
          <PlayerGroupTitle>Batting</PlayerGroupTitle>
          <div className={lineGrid}>
            <SportFact label="G">{stats.batting.games}</SportFact>
            <SportFact label="AB">{stats.batting.at_bats}</SportFact>
            <SportFact label="H">{stats.batting.hits}</SportFact>
            <SportFact label="HR">{stats.batting.home_runs}</SportFact>
            <SportFact label="RBI">{stats.batting.rbi}</SportFact>
            <SportFact label="AVG">{rate(stats.batting.avg)}</SportFact>
            <SportFact label="OBP">{rate(stats.batting.obp)}</SportFact>
            <SportFact label="SLG">{rate(stats.batting.slg)}</SportFact>
          </div>
        </div>
      )}
      {stats.pitching && (
        <div>
          <PlayerGroupTitle>Pitching</PlayerGroupTitle>
          <div className={lineGrid}>
            <SportFact label="W">{stats.pitching.wins}</SportFact>
            <SportFact label="L">{stats.pitching.losses}</SportFact>
            <SportFact label="ERA">{fixed(stats.pitching.era, 2)}</SportFact>
            <SportFact label="IP">{fixed(stats.pitching.innings_pitched, 1)}</SportFact>
            <SportFact label="SO">{stats.pitching.strikeouts}</SportFact>
            <SportFact label="BB">{stats.pitching.walks}</SportFact>
            <SportFact label="SV">{stats.pitching.saves}</SportFact>
          </div>
        </div>
      )}
      {stats.fielding && (
        <div>
          <PlayerGroupTitle>Fielding</PlayerGroupTitle>
          <div className={lineGrid}>
            <SportFact label="G">{stats.fielding.games}</SportFact>
            <SportFact label="PO">{stats.fielding.putouts}</SportFact>
            <SportFact label="A">{stats.fielding.assists}</SportFact>
            <SportFact label="E">{stats.fielding.errors}</SportFact>
            <SportFact label="FPCT">{rate(stats.fielding.fielding_pct)}</SportFact>
          </div>
        </div>
      )}
    </div>
  </PlayerPanel>
);

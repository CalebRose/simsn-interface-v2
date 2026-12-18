import { FC } from "react";
import { useBaseballPlayerStats } from "../../../../../_hooks/useBaseballPlayer";
import {
  latestSeasonId,
  rowsOfSeason,
  seasonLabel,
} from "../../../../../_utility/baseballPlayer";
import type { ScoutingPlayerResponse } from "../../../../../models/baseball/baseballScoutingModels";
import type {
  PlayerFieldingSeason,
  PlayerPitchingSeason,
  PlayerStatsSeason,
} from "../../../../../models/baseball/baseballStatsModels";
import { SportLoad } from "../../../../Common/SportTable";
import { PlayerNote, PlayerPanel } from "../sections/playerPanels";
import {
  BATTING_FIELDS,
  FIELDING_FIELDS,
  LineColumn,
  LineTable,
  PITCHING_FIELDS,
  fieldColumns,
} from "../sections/PlayerStatTables";
import { ScoutReport, ScoutedStatLines } from "../sections/ScoutedStats";

const team = <Row extends { team_abbrev: string }>(): LineColumn<Row> => ({
  label: "Team",
  text: true,
  value: (row) => row.team_abbrev,
});

const BATTING: LineColumn<PlayerStatsSeason>[] = [team(), ...fieldColumns<PlayerStatsSeason>(BATTING_FIELDS)];
const PITCHING: LineColumn<PlayerPitchingSeason>[] = [team(), ...fieldColumns<PlayerPitchingSeason>(PITCHING_FIELDS)];
const FIELDING: LineColumn<PlayerFieldingSeason>[] = [team(), ...fieldColumns<PlayerFieldingSeason>(FIELDING_FIELDS)];

/**
 * A quick look at how a player is doing: his latest season's lines. A
 * player with no league record shows what his scouts reported instead. His
 * career, game log and splits are on his page.
 */
export const SeasonTab: FC<{
  player: ScoutingPlayerResponse;
  /** The seasons the calendar names, newest first, to label league years. */
  seasons: { id: number; year: number }[];
}> = ({ player, seasons }) => {
  const scouted = player.generated_stats ?? player.counting_stats;
  const stats = useBaseballPlayerStats(scouted ? null : player.bio.id);
  const every = [
    ...(stats.data?.batting ?? []),
    ...(stats.data?.pitching ?? []),
    ...(stats.data?.fielding ?? []),
  ];
  const seasonId = latestSeasonId(every, seasons);
  const batting = rowsOfSeason(stats.data?.batting, seasonId);
  const pitching = rowsOfSeason(stats.data?.pitching, seasonId);
  const fielding = rowsOfSeason(stats.data?.fielding, seasonId);
  const year = seasonId !== null ? seasonLabel(seasonId, seasons) : "";

  return (
    <div className="flex flex-col gap-3">
      {player.text_report && <ScoutReport report={player.text_report} />}
      {scouted ? (
        <ScoutedStatLines title="Statistics" stats={scouted} />
      ) : (
        <SportLoad loading={stats.loading && !stats.data} error={stats.error} rows={3}>
          {seasonId === null ? (
            <PlayerPanel>
              <PlayerNote>He has not played a league game yet.</PlayerNote>
            </PlayerPanel>
          ) : (
            <>
              {batting.length > 0 && (
                <PlayerPanel title={`${year} batting`}>
                  <LineTable
                    caption={`${year} batting`}
                    columns={BATTING}
                    rows={batting}
                    rowKey={(row) => row.team_id}
                  />
                </PlayerPanel>
              )}
              {pitching.length > 0 && (
                <PlayerPanel title={`${year} pitching`}>
                  <LineTable
                    caption={`${year} pitching`}
                    columns={PITCHING}
                    rows={pitching}
                    rowKey={(row) => row.team_id}
                  />
                </PlayerPanel>
              )}
              {fielding.length > 0 && (
                <PlayerPanel title={`${year} fielding`}>
                  <LineTable
                    caption={`${year} fielding`}
                    columns={FIELDING}
                    rows={fielding}
                    rowKey={(row) => `${row.team_id}-${row.pos}`}
                  />
                </PlayerPanel>
              )}
            </>
          )}
        </SportLoad>
      )}
      <PlayerNote>His career, game log and splits are on his player page.</PlayerNote>
    </div>
  );
};

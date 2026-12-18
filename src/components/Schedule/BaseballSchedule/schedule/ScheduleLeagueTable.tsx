import { FC, useState } from "react";
import { ScheduleSummaryRow } from "../../../../models/baseball/baseballModels";
import {
  TeamSummary,
  awayText,
  homeText,
  isPostseasonType,
  monthLabel,
  pctText,
  played,
  recordText,
  runDiffText,
  summarise,
  summaryParts,
  winPct,
} from "../../../../_utility/baseballSchedule";
import { SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportSortHeader,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
  useSportSort,
} from "../../../Common/SportTable";
import { ScheduleTeams, TeamLink } from "./scheduleDisplay";

type SummarySort =
  | "team"
  | "wins"
  | "losses"
  | "pct"
  | "runsFor"
  | "runsAgainst"
  | "diff"
  | "home"
  | "away";

const KINDS = [
  ["regular", "Regular season"],
  ["postseason", "Postseason"],
] as const;

/**
 * The league over a month or a season: every team's record, runs, and its
 * record in each week (a month) or each month (a season).
 */
export const LeagueTable: FC<{
  rows: ScheduleSummaryRow[];
  teams: ScheduleTeams;
  /** The columns after the totals: a week each, or a month each. */
  by: "week" | "month";
  title: string;
}> = ({ rows, teams, by, title }) => {
  const hasRegular = rows.some((row) => !isPostseasonType(row.game_type));
  const hasPostseason = rows.some((row) => isPostseasonType(row.game_type));
  const [asked, setAsked] = useState<"regular" | "postseason">("regular");
  // A span with only one kind of game shows that kind.
  const kind = !hasRegular && hasPostseason ? "postseason" : !hasPostseason ? "regular" : asked;
  const summaries = summarise(rows, kind === "postseason", by);
  const parts = summaryParts(summaries);

  const sort = useSportSort<TeamSummary, SummarySort>(
    summaries,
    (team, key) => {
      const record = team.total;
      switch (key) {
        case "team":
          return teams.name(team.teamId, String(team.teamId));
        case "wins":
          return record.wins;
        case "losses":
          return record.losses;
        case "pct":
          return winPct(record);
        case "runsFor":
          return record.runsFor;
        case "runsAgainst":
          return record.runsAgainst;
        case "diff":
          return played(record) ? record.runsFor - record.runsAgainst : null;
        case "home":
          return record.homeWins + record.homeLosses
            ? record.homeWins / (record.homeWins + record.homeLosses)
            : null;
        case "away": {
          const wins = record.wins - record.homeWins;
          const losses = record.losses - record.homeLosses;
          return wins + losses ? wins / (wins + losses) : null;
        }
      }
    },
    "pct",
    "desc",
  );

  return (
    <SportPanel
      title={`${title} · ${summaries.length} teams`}
      actions={
        hasRegular && hasPostseason ? (
          <SportSegmented
            options={KINDS}
            value={kind}
            onChange={setAsked}
            label="Which games"
          />
        ) : undefined
      }
    >
      {summaries.length === 0 ? (
        <SportEmpty>No games in this part of the season.</SportEmpty>
      ) : (
        <>
          <table data-keep-table className={sportTableClass}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={`${sportCell} w-8 text-right`}>
                  #
                </th>
                <SportSortHeader label="Team" column="team" sort={sort} />
                <SportSortHeader label="W" column="wins" sort={sort} numeric title="Wins" />
                <SportSortHeader label="L" column="losses" sort={sort} numeric title="Losses" />
                <SportSortHeader label="Pct" column="pct" sort={sort} numeric title="Wins over decided games" />
                <SportSortHeader label="RS" column="runsFor" sort={sort} numeric title="Runs scored" />
                <SportSortHeader label="RA" column="runsAgainst" sort={sort} numeric title="Runs allowed" />
                <SportSortHeader label="Diff" column="diff" sort={sort} numeric title="Runs scored less runs allowed" />
                <SportSortHeader label="Home" column="home" sort={sort} numeric />
                <SportSortHeader label="Away" column="away" sort={sort} numeric />
                {parts.map((part) => (
                  <th
                    key={part}
                    scope="col"
                    className={`${sportCell} border-l border-(--sport-divider) text-right`}
                    title={by === "week" ? `Week ${part}` : monthLabel(part)}
                  >
                    {by === "week" ? `Wk ${part}` : part > 12 ? "Post" : `M${part}`}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sort.sorted.map((team, index) => {
                const record = team.total;
                return (
                  <tr key={team.teamId} className={sportRowClass}>
                    <td className={`${sportNum} text-(--text-muted)`}>{index + 1}</td>
                    <th
                      scope="row"
                      className={`${sportCell} ${sportStickyCell} font-normal`}
                    >
                      <TeamLink
                        teamId={team.teamId}
                        fallback={`Team ${team.teamId}`}
                        teams={teams}
                      />
                    </th>
                    <td className={sportNum}>{record.wins}</td>
                    <td className={sportNum}>{record.losses}</td>
                    <td className={sportNum}>{pctText(winPct(record))}</td>
                    <td className={sportNum}>{played(record) ? record.runsFor : "–"}</td>
                    <td className={sportNum}>{played(record) ? record.runsAgainst : "–"}</td>
                    <td className={sportNum}>{runDiffText(record)}</td>
                    <td className={sportNum}>{homeText(record)}</td>
                    <td className={sportNum}>{awayText(record)}</td>
                    {parts.map((part) => (
                      <td
                        key={part}
                        className={`${sportNum} border-l border-(--sport-divider) text-(--text-muted)`}
                      >
                        {team.parts[part] ? recordText(team.parts[part]) : ""}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            Records are for the games in this {by === "week" ? "month" : "season"} only.
            Pick a team to see its games.
          </p>
        </>
      )}
    </SportPanel>
  );
};

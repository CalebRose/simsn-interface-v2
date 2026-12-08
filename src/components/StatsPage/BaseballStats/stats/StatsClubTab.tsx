import { FC, useState } from "react";
import {
  useBaseballClubStats,
  useBaseballTeamStats,
} from "../../../../_hooks/useBaseballStats";
import {
  CLUB_COLUMNS,
  CLUB_TEAM_FACTS,
  firstSort,
  ordinal,
  rankBy,
  statNumber,
  statText,
} from "../../../../_utility/baseballStats";
import {
  StatClubPlayer,
  StatClubResponse,
  TeamStatsResponse,
} from "../../../../models/baseball/baseballStatsModels";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  SportSortHeader,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
  useSportSort,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import { StatsHighs } from "./StatsHighs";
import { StatsLeaderTable } from "./StatsLeaderTable";
import { StandingCell, StatsPageView } from "./statsDisplay";

type TeamRow = Record<string, string | number | null | undefined> & { team_id: number };

/** The club's headline team numbers, each with its place in the league. */
const TeamFacts: FC<{ totals: TeamStatsResponse; teamId: number }> = ({ totals, teamId }) => {
  const tables: Record<string, TeamRow[]> = {
    batting: totals.batting as unknown as TeamRow[],
    pitching: totals.pitching as unknown as TeamRow[],
    fielding: (totals.fielding ?? []) as unknown as TeamRow[],
  };
  const facts = CLUB_TEAM_FACTS.flatMap((fact) => {
    const rows = tables[fact.view];
    const mine = rows.find((row) => row.team_id === teamId);
    if (!mine) return [];
    const rank = rankBy(
      rows,
      (row) => statNumber(row[fact.key]),
      (row) => row.team_id,
      fact.lower,
    ).get(teamId);
    return [{ ...fact, value: statText(mine[fact.key]), rank, of: rows.length }];
  });
  if (facts.length === 0) {
    return <SportEmpty>This club has not played a game in this part of the season.</SportEmpty>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4 lg:grid-cols-8">
      {facts.map((fact) => (
        <SportFact key={`${fact.view}-${fact.key}`} label={fact.label}>
          {fact.value}
          {fact.rank !== undefined && (
            <span className="ml-1 text-xs font-normal text-(--text-muted)">
              {ordinal(fact.rank)} of {fact.of}
            </span>
          )}
        </SportFact>
      ))}
    </div>
  );
};

/**
 * A club's hitters or pitchers, each number with where it stands in the
 * league. Any column sorts; a stat sorts best first, whichever way it runs.
 */
const ClubTable: FC<{ club: StatClubResponse }> = ({ club }) => {
  const columns = CLUB_COLUMNS[club.category];
  const batting = club.category === "batting";
  const volume = (line: Record<string, unknown>) =>
    String(batting ? line.pa : line.ip);
  const league = club.league as unknown as Record<string, string | number>;
  const lowerIsBetter = new Set(
    columns.filter((column) => column.lower).map((column) => column.key),
  );
  const sort = useSportSort<StatClubPlayer, string>(
    club.players,
    (player, key) => {
      const line = player as unknown as Record<string, string | number | null | undefined>;
      if (key === "name") return player.name;
      if (key === "volume") return statNumber(batting ? line.pa : line.ip);
      const value = statNumber(line[key]);
      if (value === null) return null;
      return lowerIsBetter.has(key) ? -value : value;
    },
    "volume",
    "desc",
  );
  return (
    <>
      <table data-keep-table className={sportTableClass}>
        <thead className={sportHeadClass}>
          <tr>
            <SportSortHeader label="Player" column="name" sort={sort} />
            <SportSortHeader
              label={batting ? "PA" : "IP"}
              title={batting ? "Plate appearances" : "Innings pitched"}
              column="volume"
              sort={sort}
              numeric
            />
            {columns.map((column) => (
              <SportSortHeader
                key={column.key}
                label={column.label}
                title={`${column.title}${column.lower ? " (sorts lowest first: lower is better)" : ""}`}
                column={column.key}
                sort={sort}
                numeric
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {sort.sorted.map((player: StatClubPlayer) => {
            const line = player as unknown as Record<string, string | number>;
            return (
              <tr key={player.player_id} className={sportRowClass}>
                <th scope="row" className={`${sportCell} ${sportStickyCell} font-normal`}>
                  <BaseballPlayerLink
                    playerId={player.player_id}
                    name={player.name}
                    teamId={player.team_id}
                  />
                </th>
                <td className={sportNum}>{volume(line)}</td>
                {columns.map((column) => (
                  <StandingCell
                    key={column.key}
                    value={line[column.key]}
                    column={column}
                    percentile={player.percentiles[column.key]}
                    rank={player.ranks[column.key]}
                    pool={club.pool}
                    faint={!player.in_pool}
                  />
                ))}
              </tr>
            );
          })}
          <tr className="border-t border-(--sport-divider) text-(--text-muted)">
            <th scope="row" className={`${sportCell} ${sportStickyCell} font-normal`}>
              League
            </th>
            <td className={sportNum}>{volume(league)}</td>
            {columns.map((column) => (
              <td key={column.key} className={sportNum} title={column.title}>
                {statText(league[column.key], column)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
        The bar under a number is its place among the league&apos;s {club.pool}{" "}
        {batting ? "hitters" : "pitchers"} with at least {club.pool_minimum}{" "}
        {batting ? "plate appearances" : "innings"}: a full bar is the best. Point at a
        number for its rank. Players with less playing time than that are greyed.
      </p>
    </>
  );
};

/** The club's own table without the comparison, for an older league server. */
const PlainClubTable: FC<{
  view: StatsPageView;
  teamId: number;
  category: "batting" | "pitching";
}> = ({ view, teamId, category }) => {
  const [sort, setSort] = useState(() => firstSort(category));
  return (
    <StatsLeaderTable
      view={view}
      kind={category}
      set="standard"
      sort={sort}
      onSort={setSort}
      teamId={teamId}
      minimum={0}
      title={category === "batting" ? "Hitters" : "Pitchers"}
      note="The comparison with the league arrives with the next league server update."
    />
  );
};

const ClubPanel: FC<{
  view: StatsPageView;
  teamId: number;
  category: "batting" | "pitching";
}> = ({ view, teamId, category }) => {
  const club = useBaseballClubStats(view.scope, teamId, category);
  const title = category === "batting" ? "Hitters against the league" : "Pitchers against the league";
  if (club.missing) {
    return <PlainClubTable view={view} teamId={teamId} category={category} />;
  }
  return (
    <SportPanel title={title}>
      <SportLoad loading={club.loading && !club.data} error={club.error} rows={10}>
        {club.data && club.data.players.length > 0 ? (
          <ClubTable club={club.data} />
        ) : (
          <SportEmpty>
            Nobody at this club has {category === "batting" ? "batted" : "pitched"} in this
            part of the season.
          </SportEmpty>
        )}
      </SportLoad>
    </SportPanel>
  );
};

/**
 * A club's own numbers: how the team ranks, then every hitter and pitcher
 * with where each of his numbers stands in the league, and the club's best
 * games.
 */
export const StatsClubTab: FC<{
  view: StatsPageView;
  /** The club shown: the team picked, or the user's own. */
  teamId: number | null;
  teamLabel: string;
}> = ({ view, teamId, teamLabel }) => {
  const totals = useBaseballTeamStats(teamId ? view.scope : null);
  if (!teamId) {
    return (
      <SportPanel>
        <SportEmpty>
          You have no club at this level. Pick a team above to see its numbers.
        </SportEmpty>
      </SportPanel>
    );
  }
  return (
    <>
      <SportPanel title={`${teamLabel} · ${view.scopeLabel}`}>
        <SportLoad loading={totals.loading && !totals.data} error={totals.error} rows={2}>
          {totals.data && <TeamFacts totals={totals.data} teamId={teamId} />}
        </SportLoad>
      </SportPanel>
      <ClubPanel view={view} teamId={teamId} category="batting" />
      <ClubPanel view={view} teamId={teamId} category="pitching" />
      <StatsHighs view={view} teamId={teamId} count={3} />
    </>
  );
};

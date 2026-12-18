import { FC, useState } from "react";
import {
  useBaseballRankings,
  useBaseballTeamStats,
} from "../../../../_hooks/useBaseballStats";
import {
  StatColumn,
  TEAM_COLUMNS,
  TEAM_VIEWS,
  TeamStatView,
  csvTable,
  rankBy,
  statNumber,
  statText,
} from "../../../../_utility/baseballStats";
import {
  StatRankingsResponse,
  StatTeamRanking,
  TeamStatsResponse,
} from "../../../../models/baseball/baseballStatsModels";
import { SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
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
import {
  DownloadButton,
  StatsPageView,
  TeamMark,
  downloadStats,
  fileNameOf,
} from "./statsDisplay";

type TeamRow = Record<string, string | number | null | undefined> & {
  team_id: number;
  team_abbrev: string;
};

const SHOWN = [
  ["values", "Numbers"],
  ["ranks", "League ranks"],
] as const;

const ownRow = "bg-(--sport-surface-2) font-semibold";
/** The pinned name cell paints its own background, so it is told too. */
const nameCell = (own: boolean) =>
  `${sportCell} ${sportStickyCell} ${own ? "bg-(--sport-surface-2)! font-semibold" : "font-normal"}`;

// ─── Team totals ────────────────────────────────────────────────────────────

const TotalsTable: FC<{
  view: StatsPageView;
  rows: TeamRow[];
  columns: StatColumn[];
  ranks: boolean;
}> = ({ view, rows, columns, ranks }) => {
  const rankOf = new Map(
    columns.map((column) => [
      column.key,
      rankBy(rows, (row) => statNumber(row[column.key]), (row) => row.team_id, column.lower),
    ]),
  );
  const sort = useSportSort<TeamRow, string>(
    rows,
    (row, key) => {
      if (key === "team") return row.team_abbrev;
      const rank = rankOf.get(key)?.get(row.team_id);
      // Sorting by rank puts the best first whichever way the stat runs.
      return rank === undefined ? null : -rank;
    },
    columns[0].key,
    "desc",
  );
  if (rows.length === 0) {
    return <SportEmpty>No team has played in this part of the season.</SportEmpty>;
  }
  return (
    <table data-keep-table className={sportTableClass}>
      <thead className={sportHeadClass}>
        <tr>
          <SportSortHeader label="Team" column="team" sort={sort} />
          {columns.map((column) => (
            <SportSortHeader
              key={column.key}
              label={column.label}
              title={column.title}
              column={column.key}
              sort={sort}
              numeric
            />
          ))}
        </tr>
      </thead>
      <tbody>
        {sort.sorted.map((row) => (
          <tr
            key={row.team_id}
            className={`${sportRowClass} ${row.team_id === view.ownTeamId ? ownRow : ""}`}
          >
            <th scope="row" className={nameCell(row.team_id === view.ownTeamId)}>
              <TeamMark view={view} teamId={row.team_id} abbrev={row.team_abbrev} full />
            </th>
            {columns.map((column) => {
              const rank = rankOf.get(column.key)?.get(row.team_id);
              return (
                <td
                  key={column.key}
                  className={`${sportNum} ${rank === 1 ? "font-semibold text-(--accent-success)" : ""}`}
                  title={
                    rank !== undefined
                      ? `${column.title}: ${statText(row[column.key], column)}, rank ${rank} of ${rows.length}`
                      : column.title
                  }
                >
                  {ranks ? (rank ?? "–") : statText(row[column.key], column)}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

// ─── Rankings ───────────────────────────────────────────────────────────────

type RankingSort =
  | "team"
  | "record"
  | "power"
  | "elo"
  | "trend"
  | "rpi"
  | "sos"
  | "expected"
  | "luck"
  | "scored"
  | "allowed"
  | "diff";

const signed = (value: number | undefined, digits = 0): string => {
  if (value === undefined || value === null) return "–";
  const text = value.toFixed(digits);
  // A value that rounds to nothing is written without a sign.
  if (Number(text) === 0) return (0).toFixed(digits);
  return value > 0 ? `+${text}` : text;
};

const fixed = (value: number | undefined, digits: number): string =>
  value === undefined || value === null ? "–" : value.toFixed(digits);

const withRank = (text: string, rank: number | undefined) => (
  <>
    {text}
    {rank !== undefined && (
      <span className="ml-1 text-xs font-normal text-(--text-muted)">{rank}</span>
    )}
  </>
);

const RankingsTable: FC<{ view: StatsPageView; rankings: StatRankingsResponse }> = ({
  view,
  rankings,
}) => {
  const sort = useSportSort<StatTeamRanking, RankingSort>(
    rankings.teams,
    (team, key) => {
      switch (key) {
        case "team":
          return view.teamName(team.team_id, team.team_abbrev ?? "");
        case "record": {
          const games = (team.wins ?? 0) + (team.losses ?? 0);
          return games ? (team.wins ?? 0) / games : null;
        }
        case "power":
          return team.power ?? null;
        case "elo":
          return team.elo ?? null;
        case "trend":
          return team.elo_trend ?? null;
        case "rpi":
          return team.rpi ?? null;
        case "sos":
          return team.sos ?? null;
        case "expected":
          return team.pyth_pct ?? null;
        case "luck":
          return team.luck ?? null;
        case "scored":
          return team.r_per_g ?? null;
        case "allowed":
          return team.ra_per_g === undefined ? null : -team.ra_per_g;
        case "diff":
          return team.run_diff ?? null;
      }
    },
    "power",
    "desc",
  );
  if (rankings.teams.length === 0) {
    return <SportEmpty>No team has played a game yet.</SportEmpty>;
  }
  const weights = rankings.power_weights ?? {};
  const share = (key: string) => `${Math.round((weights[key] ?? 0) * 100)}%`;
  return (
    <>
      <table data-keep-table className={sportTableClass}>
        <thead className={sportHeadClass}>
          <tr>
            <SportSortHeader label="Team" column="team" sort={sort} />
            <SportSortHeader label="W-L" column="record" sort={sort} numeric title="Wins and losses" />
            <SportSortHeader label="Power" column="power" sort={sort} numeric title="Power score, 0 to 100, and its rank" />
            <SportSortHeader label="Elo" column="elo" sort={sort} numeric title="Elo rating, replayed game by game from 1500, and its rank" />
            <SportSortHeader label="Trend" column="trend" sort={sort} numeric title="Change in Elo over the latest games" />
            <SportSortHeader label="RPI" column="rpi" sort={sort} numeric title="Rating percentage index: a quarter its own record, half its opponents', a quarter their opponents'" />
            <SportSortHeader label="SoS" column="sos" sort={sort} numeric title="Strength of schedule: opponents' winning percentage" />
            <SportSortHeader label="Exp W-L" column="expected" sort={sort} numeric title="The record its runs scored and allowed would expect" />
            <SportSortHeader label="Luck" column="luck" sort={sort} numeric title="Wins above the expected record" />
            <SportSortHeader label="R/G" column="scored" sort={sort} numeric title="Runs scored a game" />
            <SportSortHeader label="RA/G" column="allowed" sort={sort} numeric title="Runs allowed a game" />
            <SportSortHeader label="Diff" column="diff" sort={sort} numeric title="Runs scored less runs allowed" />
          </tr>
        </thead>
        <tbody>
          {sort.sorted.map((team) => (
            <tr
              key={team.team_id}
              className={`${sportRowClass} ${team.team_id === view.ownTeamId ? ownRow : ""}`}
            >
              <th scope="row" className={nameCell(team.team_id === view.ownTeamId)}>
                <TeamMark view={view} teamId={team.team_id} abbrev={team.team_abbrev ?? ""} full />
              </th>
              <td className={sportNum}>
                {team.wins ?? 0}-{team.losses ?? 0}
              </td>
              <td className={sportNum}>{withRank(fixed(team.power, 1), team.power_rank)}</td>
              <td className={sportNum}>{withRank(fixed(team.elo, 0), team.elo_rank)}</td>
              <td className={sportNum}>{signed(team.elo_trend, 0)}</td>
              <td className={sportNum}>{withRank(fixed(team.rpi, 3).replace(/^0/, ""), team.rpi_rank)}</td>
              <td className={sportNum}>{fixed(team.sos, 3).replace(/^0/, "")}</td>
              <td className={sportNum}>
                {team.expected_wins === undefined
                  ? "–"
                  : `${Math.round(team.expected_wins)}-${Math.round(team.expected_losses ?? 0)}`}
              </td>
              <td className={sportNum}>{signed(team.luck, 1)}</td>
              <td className={sportNum}>{fixed(team.r_per_g, 2)}</td>
              <td className={sportNum}>{fixed(team.ra_per_g, 2)}</td>
              <td className={sportNum}>{signed(team.run_diff)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
        Regular-season games only. Power is results alone: Elo ({share("elo")}), the record
        over the last {rankings.recent_weeks} weeks ({share("recent")}) and run difference a
        game ({share("run_diff")}). The small number beside a rating is its rank.
      </p>
    </>
  );
};

// ─── The tab ────────────────────────────────────────────────────────────────

const totalsOf = (
  totals: TeamStatsResponse | null,
  shown: Exclude<TeamStatView, "rankings">,
): TeamRow[] =>
  ((shown === "batting"
    ? totals?.batting
    : shown === "pitching"
      ? totals?.pitching
      : totals?.fielding) ?? []) as unknown as TeamRow[];

/**
 * Every team at the level: the rankings (power, Elo, RPI, expected record),
 * and the batting, pitching and fielding totals as numbers or league ranks.
 */
export const StatsTeamsTab: FC<{ view: StatsPageView }> = ({ view }) => {
  const [shown, setShown] = useState<TeamStatView>("rankings");
  const [mode, setMode] = useState<"values" | "ranks">("values");
  const [downloading, setDownloading] = useState(false);
  const rankings = useBaseballRankings(shown === "rankings" ? view.scope : null);
  const totals = useBaseballTeamStats(shown === "rankings" ? null : view.scope);

  const download = async () => {
    if (shown === "rankings") return;
    setDownloading(true);
    await downloadStats(fileNameOf(view.scopeLabel, "team", shown), async () =>
      csvTable<TeamRow>(
        [["Team", (row) => row.team_abbrev]],
        TEAM_COLUMNS[shown],
        totalsOf(totals.data, shown),
      ),
    );
    setDownloading(false);
  };

  return (
    <SportPanel
      title={`${shown === "rankings" ? "Team rankings" : `Team ${shown}`} · ${view.scopeLabel}`}
      actions={
        <>
          {shown !== "rankings" && (
            <SportSegmented options={SHOWN} value={mode} onChange={setMode} label="Show" />
          )}
          <SportSegmented options={TEAM_VIEWS} value={shown} onChange={setShown} label="Table" />
          {shown !== "rankings" && <DownloadButton busy={downloading} onClick={download} />}
        </>
      }
    >
      {shown === "rankings" ? (
        <SportLoad loading={rankings.loading && !rankings.data} error={rankings.error} rows={12}>
          {rankings.data && <RankingsTable view={view} rankings={rankings.data} />}
        </SportLoad>
      ) : (
        <SportLoad loading={totals.loading && !totals.data} error={totals.error} rows={12}>
          <TotalsTable
            key={shown}
            view={view}
            rows={totalsOf(totals.data, shown)}
            columns={TEAM_COLUMNS[shown]}
            ranks={mode === "ranks"}
          />
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            The league&apos;s best in each column is marked. Sorting puts the best first.
          </p>
        </SportLoad>
      )}
    </SportPanel>
  );
};

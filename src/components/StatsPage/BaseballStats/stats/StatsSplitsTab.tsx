import { FC, useState } from "react";
import { useBaseballSplits } from "../../../../_hooks/useBaseballStats";
import { SelectOption } from "../../../../_hooks/useSelectStyles";
import {
  SPLIT_COLUMNS,
  StatColumn,
  csvTable,
  sortNameOf,
  splitMinimum,
  statNumber,
  statText,
} from "../../../../_utility/baseballStats";
import {
  StatSplitBy,
  StatSplitRow,
} from "../../../../models/baseball/baseballStatsModels";
import { SportPanel, SportSegmented, SportSelect } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  SportSortHeader,
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportLinkProps,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
  useSportSort,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import {
  DownloadButton,
  StatsPageView,
  TeamMark,
  downloadStats,
  fileNameOf,
} from "./statsDisplay";

type SplitKind = "batting" | "pitching";

const KINDS = [
  ["batting", "Batting"],
  ["pitching", "Pitching"],
] as const;
const CUTS = [
  ["month", "By month"],
  ["opponent", "By opponent"],
] as const;

/** What the server can put the best of at the top of a list of players. */
const SERVER_SORTS: Record<SplitKind, string[]> = {
  batting: ["ops", "avg", "obp", "slg", "pa", "h", "hr", "rbi", "r", "sb", "bb"],
  pitching: ["era", "whip", "k9", "ip", "so", "w", "sv"],
};
const FIRST_SORT: Record<SplitKind, string> = { batting: "ops", pitching: "era" };
const LISTED = 100;

type Line = Record<string, string | number | null | undefined>;
const valueOf = (row: StatSplitRow, column: StatColumn): number | null =>
  statNumber((row as unknown as Line)[sortNameOf(column)]);

const SplitTable: FC<{
  view: StatsPageView;
  kind: SplitKind;
  rows: StatSplitRow[];
  /** True for a list of players; false for a row a month or opponent. */
  players: boolean;
  firstColumn: string;
  sortKey: string;
  onSortKey: (key: string) => void;
  onPick?: (key: number) => void;
}> = ({ view, kind, rows, players, firstColumn, sortKey, onSortKey, onPick }) => {
  const columns = SPLIT_COLUMNS[kind];
  const lowerFirst = columns.find((column) => column.key === sortKey)?.lower ?? false;
  const sort = useSportSort<StatSplitRow, string>(
    rows,
    (row, key) => {
      if (key === "label") return players ? (row.name ?? "") : (row.key ?? 0);
      const column = columns.find((candidate) => candidate.key === key);
      return column ? valueOf(row, column) : null;
    },
    players ? sortKey : "label",
    players ? (lowerFirst ? "asc" : "desc") : "asc",
  );
  // The server orders a list of players by a few stats; asking for one of
  // them fetches the league's best by it, not the best of what is on screen.
  const sortBy = (key: string, first?: "asc" | "desc") => {
    if (players && key !== "label") onSortKey(key);
    const lower = columns.find((column) => column.key === key)?.lower ?? false;
    sort.sortBy(key, key === "label" ? "asc" : lower ? "asc" : (first ?? "desc"));
  };
  const state = { ...sort, sortBy };
  return (
    <table data-keep-table className={sportTableClass}>
      <thead className={sportHeadClass}>
        <tr>
          <SportSortHeader label={firstColumn} column="label" sort={state} />
          {players && (
            <th scope="col" className={sportCell}>
              Team
            </th>
          )}
          {columns.map((column) => (
            <SportSortHeader
              key={column.key}
              label={column.label}
              title={column.title}
              column={column.key}
              sort={state}
              numeric
            />
          ))}
        </tr>
      </thead>
      <tbody>
        {sort.sorted.map((row) => (
          <tr key={players ? `${row.player_id}-${row.team_id}` : row.key} className={sportRowClass}>
            <th scope="row" className={`${sportCell} ${sportStickyCell} font-normal`}>
              {players && row.player_id !== undefined ? (
                <BaseballPlayerLink
                  playerId={row.player_id}
                  name={row.name ?? `Player ${row.player_id}`}
                  teamId={row.team_id}
                />
              ) : onPick && row.key !== undefined ? (
                <span
                  {...sportLinkProps(() => onPick(row.key as number))}
                  className={sportLinkClass}
                >
                  {row.label}
                </span>
              ) : (
                row.label
              )}
            </th>
            {players && (
              <td className={sportCell}>
                {row.team_id !== undefined && (
                  <TeamMark view={view} teamId={row.team_id} abbrev={row.team_abbrev ?? ""} />
                )}
              </td>
            )}
            {columns.map((column) => (
              <td key={column.key} className={sportNum}>
                {statText((row as unknown as Line)[column.key], column)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

/**
 * Batting and pitching cut by month or by opponent. With nothing picked: a
 * row for each month or opponent, for the team shown or the whole league.
 * Pick one to see its players.
 */
export const StatsSplitsTab: FC<{
  view: StatsPageView;
  /** The team whose splits are shown, or null for the whole league. */
  teamId: number | null;
  teamLabel: string;
}> = ({ view, teamId, teamLabel }) => {
  const [kind, setKind] = useState<SplitKind>("batting");
  const [by, setBy] = useState<StatSplitBy>("month");
  const [picked, setPicked] = useState<number | null>(null);
  const [asked, setAsked] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const serverSort =
    asked && SERVER_SORTS[kind].includes(asked) ? asked : FIRST_SORT[kind];
  const minimum = splitMinimum(kind, by, teamId === null);
  // The overview always loads: it is also the list of months or opponents.
  const overview = useBaseballSplits(view.scope, {
    category: kind,
    by,
    team_id: teamId ?? undefined,
  });
  const players = useBaseballSplits(
    view.scope,
    picked === null
      ? null
      : {
          category: kind,
          by,
          slice: picked,
          team_id: teamId ?? undefined,
          minimum,
          sort: serverSort,
          limit: LISTED,
        },
  );

  const slices = overview.data?.rows ?? [];
  const pickedLabel = slices.find((row) => row.key === picked)?.label ?? null;
  const allLabel = by === "month" ? "Every month" : "Every opponent";
  const options: SelectOption[] = [
    { value: "all", label: allLabel },
    ...slices.map((row) => ({ value: String(row.key), label: row.label ?? String(row.key) })),
  ];
  const change = (next: { kind?: SplitKind; by?: StatSplitBy }) => {
    if (next.kind) setKind(next.kind);
    if (next.by) setBy(next.by);
    setPicked(null);
    setAsked(null);
  };

  const shown = picked === null ? overview : players;
  const rows = shown.data?.rows ?? [];
  const unit = kind === "batting" ? "plate appearances" : "innings";
  const title =
    picked === null
      ? `${teamLabel} ${kind} ${by === "month" ? "by month" : "by opponent"}`
      : `${teamLabel} ${kind} ${by === "month" ? "in" : "against"} ${pickedLabel ?? "…"}`;

  const download = async () => {
    setDownloading(true);
    await downloadStats(fileNameOf(view.scopeLabel, title), async () =>
      csvTable<StatSplitRow>(
        picked === null
          ? [[by === "month" ? "Month" : "Opponent", (row) => row.label]]
          : [
              ["Player", (row) => row.name],
              ["Team", (row) => row.team_abbrev],
            ],
        SPLIT_COLUMNS[kind],
        rows,
      ),
    );
    setDownloading(false);
  };

  return (
    <>
      <SportPanel>
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-left">
          <SportSegmented
            options={KINDS}
            value={kind}
            onChange={(value) => change({ kind: value })}
            label="Batting or pitching"
          />
          <SportSegmented
            options={CUTS}
            value={by}
            onChange={(value) => change({ by: value })}
            label="Cut by"
          />
          <div className="w-48">
            <SportSelect
              aria-label={by === "month" ? "Month" : "Opponent"}
              options={options}
              value={options.find((option) => option.value === String(picked ?? "all")) ?? null}
              onChange={(option) => {
                if (!option) return;
                const value = (option as SelectOption).value;
                setPicked(value === "all" ? null : Number(value));
                setAsked(null);
              }}
              isSearchable={by === "opponent"}
            />
          </div>
        </div>
      </SportPanel>
      <SportPanel
        title={title}
        actions={
          rows.length > 0 ? <DownloadButton busy={downloading} onClick={download} /> : undefined
        }
      >
        <SportLoad loading={shown.loading && !shown.data} error={shown.error} rows={10}>
          {rows.length === 0 ? (
            <SportEmpty>No games in this part of the season.</SportEmpty>
          ) : (
            <>
              <SplitTable
                key={`${kind}-${by}-${picked ?? "all"}`}
                view={view}
                kind={kind}
                rows={rows}
                players={picked !== null}
                firstColumn={picked !== null ? "Player" : by === "month" ? "Month" : "Opponent"}
                sortKey={serverSort}
                onSortKey={setAsked}
                onPick={picked === null ? setPicked : undefined}
              />
              <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
                {picked === null
                  ? `Pick a ${by === "month" ? "month" : "team"} to see its players. A month is four or five weeks of the season.`
                  : teamId === null
                    ? `The league's best ${LISTED} by the column sorted, with at least ${minimum} ${unit} ${by === "month" ? "in the month" : "against this opponent"}.`
                    : "Everyone at the club who played."}
              </p>
            </>
          )}
        </SportLoad>
      </SportPanel>
    </>
  );
};

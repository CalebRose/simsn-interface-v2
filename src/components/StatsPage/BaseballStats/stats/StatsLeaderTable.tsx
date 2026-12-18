import { FC, useState } from "react";
import {
  BaseballLeaderQuery,
  StatLeaderRow,
  fetchBaseballLeaders,
  useBaseballLeaders,
} from "../../../../_hooks/useBaseballStats";
import {
  StatKind,
  StatSort,
  allColumns,
  columnForSort,
  columnsIn,
  csvTable,
  firstDirection,
  sortNameOf,
  statText,
} from "../../../../_utility/baseballStats";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  SportPager,
  SportSortHeader,
  SportSortState,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import {
  DownloadButton,
  StatsPageView,
  TeamMark,
  downloadStats,
  fileNameOf,
} from "./statsDisplay";

const PAGE_SIZE = 50;

const positionOf = (row: StatLeaderRow): string | undefined =>
  "pos" in row ? row.pos : "position" in row ? row.position : undefined;

/**
 * A player leaderboard: batting, pitching or fielding, one column set at a
 * time, sorted and paged by the server.
 */
export const StatsLeaderTable: FC<{
  view: StatsPageView;
  kind: StatKind;
  /** The column set shown. */
  set: string;
  sort: StatSort;
  onSort: (sort: StatSort) => void;
  teamId: number | null;
  position?: string | null;
  role?: "starter" | "reliever" | null;
  /** Playing time needed to be listed; 0 for everyone. */
  minimum: number;
  title: string;
  /** Under the table: who is listed and why. */
  note?: string;
}> = ({ view, kind, set, sort, onSort, teamId, position, role, minimum, title, note }) => {
  const filters = JSON.stringify([view.scope, kind, sort, teamId, position, role, minimum]);
  // The page belongs to the filters it was turned under: new filters start at 1.
  const [paging, setPaging] = useState({ filters, page: 1 });
  const page = paging.filters === filters ? paging.page : 1;
  const [downloading, setDownloading] = useState(false);

  const query: BaseballLeaderQuery = {
    kind,
    sort: sort.sort,
    order: sort.order,
    teamId,
    position: kind === "pitching" ? null : position,
    role: kind === "pitching" ? role : null,
    minimum,
    page,
    pageSize: PAGE_SIZE,
  };
  const leaders = useBaseballLeaders(view.scope, query);
  const columns = columnsIn(kind, set);
  const showPosition = kind !== "pitching";

  const sortState: SportSortState<string> = {
    sortKey: sort.sort,
    direction: sort.order,
    sortBy: (name) =>
      onSort(
        name === sort.sort
          ? { sort: name, order: sort.order === "asc" ? "desc" : "asc" }
          : { sort: name, order: firstDirection(columnForSort(kind, name)) },
      ),
  };

  const download = async () => {
    setDownloading(true);
    await downloadStats(fileNameOf(view.scopeLabel, kind), async () => {
      const everything = await fetchBaseballLeaders(view.scope, { ...query, page: 1, pageSize: 0 });
      return csvTable<StatLeaderRow>(
        [
          ["Player", (row) => row.name],
          ["Team", (row) => row.team_abbrev],
          ...(showPosition
            ? ([["Pos", (row: StatLeaderRow) => positionOf(row) ?? ""]] as const)
            : []),
        ],
        allColumns(kind),
        everything.rows,
      );
    });
    setDownloading(false);
  };

  const rows = leaders.data?.rows ?? [];
  const total = leaders.data?.total ?? 0;

  return (
    <SportPanel
      title={`${title}${total ? ` · ${total.toLocaleString("en-US")}` : ""}`}
      actions={<DownloadButton busy={downloading} onClick={download} />}
    >
      <SportLoad loading={leaders.loading && !leaders.data} error={leaders.error} rows={12}>
        {rows.length === 0 ? (
          <SportEmpty>Nobody matches these filters.</SportEmpty>
        ) : (
          <table
            data-keep-table
            className={`${sportTableClass} ${leaders.loading ? "opacity-60" : ""}`}
            aria-busy={leaders.loading}
          >
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={`${sportCell} w-8 text-right`}>
                  #
                </th>
                <th scope="col" className={`${sportCell} ${sportStickyCell}`}>
                  Player
                </th>
                <th scope="col" className={sportCell}>
                  Team
                </th>
                {showPosition && (
                  <th scope="col" className={sportCell}>
                    Pos
                  </th>
                )}
                {columns.map((column) => (
                  <SportSortHeader
                    key={column.key}
                    label={column.label}
                    title={column.title}
                    column={sortNameOf(column)}
                    sort={sortState}
                    numeric
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={`${row.player_id}-${row.team_id}-${positionOf(row) ?? ""}`}
                  className={sportRowClass}
                >
                  <td className={`${sportNum} text-(--text-muted)`}>
                    {(page - 1) * PAGE_SIZE + index + 1}
                  </td>
                  <th scope="row" className={`${sportCell} ${sportStickyCell} font-normal`}>
                    <BaseballPlayerLink
                      playerId={row.player_id}
                      name={row.name}
                      teamId={row.team_id}
                    />
                  </th>
                  <td className={sportCell}>
                    <TeamMark view={view} teamId={row.team_id} abbrev={row.team_abbrev} />
                  </td>
                  {showPosition && <td className={sportCell}>{positionOf(row) ?? "–"}</td>}
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`${sportNum} ${sortNameOf(column) === sort.sort ? "font-semibold" : ""}`}
                    >
                      {statText(
                        (row as unknown as Record<string, string | number | null>)[column.key],
                        column,
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <SportPager
          offset={(page - 1) * PAGE_SIZE}
          pageSize={PAGE_SIZE}
          total={total}
          onChange={(offset) => setPaging({ filters, page: Math.floor(offset / PAGE_SIZE) + 1 })}
        />
        {note && (
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            {note}
          </p>
        )}
      </SportLoad>
    </SportPanel>
  );
};

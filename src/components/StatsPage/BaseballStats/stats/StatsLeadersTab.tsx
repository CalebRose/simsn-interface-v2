import { FC } from "react";
import {
  StatLeaderRow,
  useBaseballLeaders,
  useBaseballStatLeaders,
} from "../../../../_hooks/useBaseballStats";
import {
  StatKind,
  StatSort,
  minimumText,
  statText,
} from "../../../../_utility/baseballStats";
import { StatLeaderEntry } from "../../../../models/baseball/baseballStatsModels";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportLinkClass,
  sportLinkProps,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import { StatsHighs } from "./StatsHighs";
import { StatsPageView } from "./statsDisplay";

const LEADERS = 5;

/** The server's sort name for each leader category that differs from its key. */
const SORT_NAMES: Record<string, string> = { w: "wins", sv: "saves" };

const LeaderPanel: FC<{
  view: StatsPageView;
  title: string;
  rows: StatLeaderEntry[];
  onOpen: () => void;
}> = ({ view, title, rows, onOpen }) => (
  <SportPanel
    title={title}
    actions={
      <span
        {...sportLinkProps(onOpen)}
        className={`text-xs font-normal text-(--text-muted) ${sportLinkClass}`}
        aria-label={`Full table by ${title}`}
      >
        Full table
      </span>
    }
  >
    {rows.length === 0 ? (
      <SportEmpty>Nobody yet.</SportEmpty>
    ) : (
      <ol className="flex flex-col pb-1">
        {rows.map((row, index) => (
          <li
            key={`${row.player_id}-${row.team_id}`}
            className="flex items-center gap-2 border-t border-(--sport-divider) px-3 py-1.5 text-left text-sm first:border-t-0"
          >
            <span className="w-4 shrink-0 text-right text-xs tabular-nums text-(--text-muted)">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1 truncate">
              <BaseballPlayerLink playerId={row.player_id} name={row.name} teamId={row.team_id} />
            </span>
            <span className="shrink-0 text-xs text-(--text-muted)" title={view.teamName(row.team_id, row.team_abbrev)}>
              {row.team_abbrev}
            </span>
            <span
              className={`w-12 shrink-0 text-right tabular-nums ${index === 0 ? "font-semibold" : ""}`}
            >
              {statText(row.value)}
            </span>
          </li>
        ))}
      </ol>
    )}
  </SportPanel>
);

const warEntries = (rows: StatLeaderRow[] | undefined, key: "bwar" | "pwar"): StatLeaderEntry[] =>
  (rows ?? []).map((row) => ({
    player_id: row.player_id,
    name: row.name,
    team_id: row.team_id,
    team_abbrev: row.team_abbrev,
    value: Number((row as unknown as Record<string, number | null>)[key] ?? 0).toFixed(1),
  }));

/**
 * Who leads the league: the top five in each headline stat, then the best
 * single games of the season. "Full table" opens the whole list sorted that
 * way.
 */
export const StatsLeadersTab: FC<{
  view: StatsPageView;
  onOpenTable: (kind: StatKind, sort: StatSort) => void;
}> = ({ view, onOpenTable }) => {
  const leaders = useBaseballStatLeaders(view.scope);
  const warQuery = (kind: "batting" | "pitching", sort: string) => ({
    kind,
    sort,
    order: "desc" as const,
    page: 1,
    pageSize: LEADERS,
  });
  const battingWar = useBaseballLeaders(view.scope, warQuery("batting", "bwar"));
  const pitchingWar = useBaseballLeaders(view.scope, warQuery("pitching", "pwar"));

  const categories = leaders.data?.categories ?? [];
  const group = (category: "batting" | "pitching") =>
    categories.filter((entry) => entry.category === category);
  const qualifying = leaders.data?.qualifying;

  const section = (
    kind: "batting" | "pitching",
    title: string,
    war: { label: string; key: "bwar" | "pwar"; rows: StatLeaderRow[] | undefined },
  ) => (
    <section className="flex flex-col gap-2" aria-label={title}>
      <h2 className="px-1 text-left text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
        {title}
      </h2>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {group(kind).map((category) => {
          const sort = SORT_NAMES[category.key] ?? category.key;
          const lower = category.key === "era" || category.key === "whip";
          return (
            <LeaderPanel
              key={category.key}
              view={view}
              title={category.label}
              rows={category.rows}
              onOpen={() => onOpenTable(kind, { sort, order: lower ? "asc" : "desc" })}
            />
          );
        })}
        <LeaderPanel
          view={view}
          title={war.label}
          rows={warEntries(war.rows, war.key)}
          onOpen={() => onOpenTable(kind, { sort: war.key, order: "desc" })}
        />
      </div>
    </section>
  );

  return (
    <>
      {leaders.error && (
        <SportPanel>
          <SportEmpty tone={leaders.missing ? "muted" : "error"}>{leaders.error}</SportEmpty>
        </SportPanel>
      )}
      <SportLoad loading={leaders.loading && !leaders.data} rows={10}>
        {section("batting", "Batting", {
          label: "Wins above replacement",
          key: "bwar",
          rows: battingWar.data?.rows,
        })}
        {section("pitching", "Pitching", {
          label: "Wins above replacement",
          key: "pwar",
          rows: pitchingWar.data?.rows,
        })}
        {qualifying && view.scope.statType === "regular" && (
          <p className="px-1 text-left text-xs text-(--text-muted)">
            Averages and rates list only qualified players:{" "}
            {minimumText("batting", qualifying)} for hitters, {minimumText("pitching", qualifying)}{" "}
            for pitchers ({qualifying.team_games} games a team so far).
          </p>
        )}
      </SportLoad>
      <section className="flex flex-col gap-2" aria-label="Best single games">
        <h2 className="px-1 text-left text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
          Best single games
        </h2>
        <StatsHighs view={view} teamId={null} />
      </section>
    </>
  );
};

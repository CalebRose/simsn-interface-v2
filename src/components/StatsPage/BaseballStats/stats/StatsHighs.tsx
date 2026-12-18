import { FC } from "react";
import { useBaseballGameHighs } from "../../../../_hooks/useBaseballStats";
import { scheduleDayLabel } from "../../../../_utility/baseballSchedule";
import { StatHighRow } from "../../../../models/baseball/baseballStatsModels";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportLinkClass,
  sportLinkProps,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import { StatsPageView } from "./statsDisplay";
import { BaseballClubLink } from "../../../Team/baseball/BaseballClubLink";

const HighRow: FC<{ row: StatHighRow; view: StatsPageView }> = ({ row, view }) => (
  <li className="flex items-center gap-2 border-t border-(--sport-divider) px-3 py-1.5 text-left text-sm first:border-t-0">
    <span className="w-8 shrink-0 text-right text-base font-semibold tabular-nums">
      {row.value}
    </span>
    <span className="min-w-0 flex-1 truncate">
      {row.player_id !== null ? (
        <BaseballPlayerLink playerId={row.player_id} name={row.name} teamId={row.team_id} />
      ) : (
        <BaseballClubLink teamId={row.team_id}>
          {view.teamName(row.team_id, row.team_abbrev)}
        </BaseballClubLink>
      )}
    </span>
    <span
      {...sportLinkProps(() => view.openGame(row.game_id))}
      className={`shrink-0 text-xs font-normal text-(--text-muted) ${sportLinkClass}`}
      aria-label={`Open the game against ${row.opp_abbrev}, week ${row.week}, ${scheduleDayLabel(row.subweek)}`}
    >
      {row.player_id !== null ? `${row.team_abbrev} ` : ""}
      {row.against !== undefined ? `${row.value}-${row.against} ` : ""}
      vs {row.opp_abbrev}, wk {row.week}
    </span>
  </li>
);

/**
 * The best single games of the season, a small list for each stat, for the
 * league or for one club. Each row opens its game.
 */
export const StatsHighs: FC<{
  view: StatsPageView;
  /** One club's best, or the league's when null. */
  teamId: number | null;
  /** How many of each to show. */
  count?: number;
}> = ({ view, teamId, count = 5 }) => {
  const highs = useBaseballGameHighs(view.scope, teamId);
  // Before the league server has this view, a club's page just leaves it out.
  if (highs.missing && teamId !== null) return null;
  const categories = (highs.data?.categories ?? []).filter((category) => category.rows.length);
  return (
    <SportLoad loading={highs.loading && !highs.data} error={highs.error} rows={6}>
      {categories.length === 0 ? (
        <SportPanel title="Best single games">
          <SportEmpty>No games have been played yet.</SportEmpty>
        </SportPanel>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {categories.map((category) => (
            <SportPanel key={category.key} title={`${category.label} in a game`}>
              <ol className="flex flex-col pb-1">
                {category.rows.slice(0, count).map((row) => (
                  <HighRow
                    key={`${row.game_id}-${row.player_id ?? row.team_id}`}
                    row={row}
                    view={view}
                  />
                ))}
              </ol>
            </SportPanel>
          ))}
        </div>
      )}
    </SportLoad>
  );
};

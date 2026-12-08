import { FC, useMemo } from "react";
import { KeyedLoad } from "../../../../../_hooks/useKeyedLoad";
import type {
  PlayerAward,
  PlayerAwardsResponse,
} from "../../../../../models/baseball/baseballStatsModels";
import { SportChip } from "../../../../Common/SportKit";
import { SportLoad } from "../../../../Common/SportTable";
import { awardQualifiedLabel, useLeagueYearLabels } from "../../Awards/awardsDisplay";
import { PlayerGroupTitle, PlayerNote, PlayerPanel } from "../sections/playerPanels";

type ShelfGroup = "trophies" | "championships" | "selections";

const SHELVES: [ShelfGroup, string][] = [
  ["trophies", "Trophies"],
  ["championships", "Championships"],
  ["selections", "Selections"],
];

const groupOf = (category: string | undefined): ShelfGroup =>
  category === "selection"
    ? "selections"
    : category === "championship"
      ? "championships"
      : "trophies";

/** His honours: the count of each, then every one by season, newest first. */
export const AwardsTab: FC<{ awards: KeyedLoad<PlayerAwardsResponse> }> = ({ awards }) => {
  const list = awards.data?.awards;
  const summary = awards.data?.summary;
  // Season names come from the session-cached awards history, asked for
  // only once there is something to label.
  const years = useLeagueYearLabels((list?.length ?? 0) > 0);

  const seasons = useMemo(() => {
    const groups = new Map<number, PlayerAward[]>();
    for (const award of list ?? []) {
      groups.set(award.league_year_id, [...(groups.get(award.league_year_id) ?? []), award]);
    }
    return [...groups.entries()];
  }, [list]);

  // "3× MVP · 2× Silver Slugger", most wins first, by kind.
  const shelves = useMemo(() => {
    const kind = new Map((list ?? []).map((award) => [award.award_code, award.category]));
    const lines: Record<ShelfGroup, string[]> = { trophies: [], championships: [], selections: [] };
    Object.entries(summary ?? {})
      .filter(([, entry]) => entry.wins > 0)
      .sort(([, a], [, b]) => b.wins - a.wins)
      .forEach(([code, entry]) => {
        lines[groupOf(kind.get(code))].push(`${entry.wins}× ${entry.name}`);
      });
    return lines;
  }, [list, summary]);

  return (
    <SportLoad loading={awards.loading && !awards.data} error={awards.error} rows={3}>
      <PlayerPanel title="Awards">
        {!list || list.length === 0 ? (
          <PlayerNote>No awards yet.</PlayerNote>
        ) : (
          <div className="flex flex-col gap-3">
            <dl className="flex flex-col gap-0.5 text-sm">
              {SHELVES.filter(([key]) => shelves[key].length > 0).map(([key, label]) => (
                <div key={key} className="flex gap-2">
                  <dt className="text-(--text-muted)">{label}</dt>
                  <dd className="font-semibold">{shelves[key].join(" · ")}</dd>
                </div>
              ))}
            </dl>
            {seasons.map(([leagueYearId, seasonAwards]) => (
              <div key={leagueYearId}>
                <PlayerGroupTitle>
                  {years.get(leagueYearId) ?? `Season ${leagueYearId}`}
                </PlayerGroupTitle>
                <ul className="flex flex-col gap-1">
                  {seasonAwards.map((award) => (
                    <li key={award.award_id} className="flex items-center gap-2 text-sm">
                      <SportChip>{award.category}</SportChip>
                      <span className="min-w-0 flex-1 truncate">
                        {awardQualifiedLabel(award)}
                        {award.team_abbrev && (
                          <span className="text-(--text-muted)"> · {award.team_abbrev}</span>
                        )}
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-xs text-(--text-muted)">
                        {award.is_winner
                          ? award.vote_share != null
                            ? `${Math.round(award.vote_share * 100)}% of the vote`
                            : "Won"
                          : `Finalist, ${award.rank}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </PlayerPanel>
    </SportLoad>
  );
};

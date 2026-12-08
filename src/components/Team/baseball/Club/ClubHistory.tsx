/**
 * The History of a club page: every season, its titles and awards, the
 * franchise's leaders, its draft classes and who has run it.
 */
import { FC } from "react";
import { Link } from "react-router-dom";
import {
  allTimeRecord,
  clubRoles,
  finishText,
  pctText,
  postseasonText,
  recordText,
  runDiffText,
  staffBySeason,
  termWeeksText,
} from "../../../../_utility/baseballClub";
import {
  ClubLeaderCategory,
  ClubPage,
} from "../../../../models/baseball/baseballTeamPageModels";
import { SportChip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";

export const SeasonsPanel: FC<{
  page: ClubPage;
  currentLeagueYearId: number;
  /** The club's schedule for a season. */
  schedulePath: (year: number) => string;
}> = ({ page, currentLeagueYearId, schedulePath }) => {
  const total = allTimeRecord(page.seasons);
  return (
    <SportPanel
      title="Seasons"
      actions={
        page.seasons.length > 1 && (
          <span className="text-xs text-(--text-muted)">
            All time {total.wins}–{total.losses} ({pctText(total.pct)})
          </span>
        )
      }
    >
      {page.seasons.length === 0 ? (
        <SportEmpty>No seasons played yet.</SportEmpty>
      ) : (
        <table className={sportTableClass} data-keep-table>
          <thead>
            <tr className={sportHeadClass}>
              <th className={sportCell}>Season</th>
              <th className={sportNum}>Record</th>
              <th className={sportNum}>Pct</th>
              <th className={sportCell}>Standing</th>
              <th className={sportNum}>Runs</th>
              <th className={sportCell}>Postseason</th>
            </tr>
          </thead>
          <tbody>
            {page.seasons.map((season) => (
              <tr key={season.league_year_id} className={sportRowClass}>
                <td className={sportCell}>
                  <Link to={schedulePath(season.year)} className={sportLinkClass} title="Its schedule">
                    {season.year}
                  </Link>
                </td>
                <td className={sportNum}>{recordText(season)}</td>
                <td className={sportNum}>{pctText(season.pct)}</td>
                <td className={sportCell}>{finishText(season)}</td>
                <td className={sportNum} title={`${season.runs_for} scored, ${season.runs_against} allowed`}>
                  {runDiffText(season.run_diff)}
                </td>
                <td className={sportCell}>
                  {season.postseason?.champion ? (
                    <SportChip tone="attention">{season.postseason.result}</SportChip>
                  ) : (
                    postseasonText(season, season.league_year_id !== currentLeagueYearId)
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </SportPanel>
  );
};

export const AwardsPanel: FC<{ page: ClubPage }> = ({ page }) => (
  <SportPanel title="Award winners">
    {page.awards.length === 0 ? (
      <SportEmpty>No award winners yet.</SportEmpty>
    ) : (
      <table className={sportTableClass} data-keep-table>
        <thead>
          <tr className={sportHeadClass}>
            <th className={sportCell}>Season</th>
            <th className={sportCell}>Award</th>
            <th className={sportCell}>Player</th>
          </tr>
        </thead>
        <tbody>
          {page.awards.map((award) => (
            <tr
              key={`${award.league_year_id}:${award.award_code}:${award.player_id}:${award.position ?? ""}`}
              className={sportRowClass}
            >
              <td className={sportCell}>{award.year ?? "–"}</td>
              <td className={sportCell}>
                {award.award_name}
                {award.position ? ` (${award.position})` : ""}
              </td>
              <td className={sportCell}>
                <BaseballPlayerLink
                  playerId={award.player_id}
                  name={award.name}
                  face={false}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )}
  </SportPanel>
);

const LeaderTable: FC<{ category: ClubLeaderCategory; teamId: number }> = ({
  category,
  teamId,
}) => (
  <div className="min-w-0">
    <h3 className="px-3 pt-2 text-left text-xs font-semibold uppercase tracking-wide text-(--text-muted)">
      {category.label}
    </h3>
    {category.rows.length === 0 ? (
      <p className="px-3 py-1 text-left text-sm text-(--text-muted)">Nobody yet.</p>
    ) : (
      <ol className="flex flex-col text-left text-sm">
        {category.rows.map((row, index) => (
          <li
            key={row.player_id}
            className="flex items-center gap-2 border-t border-(--sport-divider) px-3 py-1.5 first:border-t-0"
          >
            <span className="w-4 shrink-0 text-right tabular-nums text-(--text-muted)">
              {index + 1}
            </span>
            <span className="min-w-0 flex-1 truncate">
              <BaseballPlayerLink
                playerId={row.player_id}
                name={row.name}
                face={false}
                teamId={teamId}
              />
            </span>
            <span className="shrink-0 font-semibold tabular-nums">{row.value}</span>
          </li>
        ))}
      </ol>
    )}
  </div>
);

export const LeadersPanel: FC<{ page: ClubPage }> = ({ page }) => (
  <SportPanel title="Franchise leaders">
    <p className="px-3 text-left text-xs text-(--text-muted)">
      Regular-season totals with the {page.league === "college" ? "program" : "MLB club"}, every
      season together.
    </p>
    <div className="grid gap-x-4 pb-2 sm:grid-cols-2 xl:grid-cols-3">
      {[...page.leaders.batting, ...page.leaders.pitching].map((category) => (
        <LeaderTable key={category.key} category={category} teamId={page.team.id} />
      ))}
    </div>
  </SportPanel>
);

export const DraftClassesPanel: FC<{ page: ClubPage }> = ({ page }) => (
  <SportPanel title="Draft classes">
    {page.draft_classes.length === 0 ? (
      <SportEmpty>No draft picks made yet.</SportEmpty>
    ) : (
      <div className="flex flex-col">
        {page.draft_classes.map((draft) => (
          <div key={draft.league_year_id} className="border-t border-(--sport-divider) first:border-t-0">
            <h3 className="px-3 pt-2 text-left text-sm font-semibold">
              {draft.year ?? "–"} · {draft.picks.length} {draft.picks.length === 1 ? "pick" : "picks"}
            </h3>
            <table className={sportTableClass} data-keep-table>
              <tbody>
                {draft.picks.map((pick) => (
                  <tr key={pick.overall_pick} className={sportRowClass}>
                    <td className={`${sportCell} w-28 text-(--text-muted)`}>
                      Round {pick.round}, #{pick.pick_in_round}
                    </td>
                    <td className={`${sportNum} w-16 text-(--text-muted)`}>{pick.overall_pick}</td>
                    <td className={sportCell}>
                      <BaseballPlayerLink playerId={pick.player_id} name={pick.name} face={false} />
                      <span className="ml-2 text-xs text-(--text-muted)">
                        {pick.ptype === "Pitcher" ? "Pitcher" : "Position player"}
                      </span>
                      {pick.acquired && (
                        <span className="ml-2">
                          <SportChip>Acquired pick</SportChip>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    )}
  </SportPanel>
);

export const StaffHistoryPanel: FC<{ page: ClubPage }> = ({ page }) => {
  const roles = clubRoles(page.league);
  const seasons = staffBySeason(page.staff.history, roles, page.staff.labels);
  return (
    <SportPanel title="Who has run the club">
      {!page.staff.recorded || seasons.length === 0 ? (
        <SportEmpty>
          {page.staff.recorded
            ? "No staff history recorded yet."
            : "Staff history is not being recorded by the league yet."}
        </SportEmpty>
      ) : (
        <table className={sportTableClass} data-keep-table>
          <thead>
            <tr className={sportHeadClass}>
              <th className={sportCell}>Season</th>
              {roles.map((role) => (
                <th key={role} className={sportCell}>
                  {page.staff.labels[role] ?? role}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {seasons.map((season) => (
              <tr key={season.leagueYearId} className={`${sportRowClass} align-top`}>
                <td className={sportCell}>{season.year ?? "–"}</td>
                {roles.map((role) => {
                  const terms = season.seats.find((seat) => seat.role === role)?.terms ?? [];
                  return (
                    <td key={role} className={sportCell}>
                      {terms.length === 0 ? (
                        <span className="text-(--text-muted)">–</span>
                      ) : (
                        <ul>
                          {terms.map((term) => (
                            <li key={term.id} title={term.note ?? undefined}>
                              {term.username}
                              {terms.length > 1 && (
                                <span className="text-xs text-(--text-muted)">
                                  {" "}
                                  ({termWeeksText(term)})
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </SportPanel>
  );
};

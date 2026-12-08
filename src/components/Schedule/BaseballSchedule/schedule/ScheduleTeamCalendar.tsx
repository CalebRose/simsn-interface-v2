import { FC } from "react";
import { ScheduleGame } from "../../../../models/baseball/baseballModels";
import {
  SCHEDULE_DAYS,
  awayText,
  gameState,
  gameTypeOf,
  homeText,
  lastGames,
  monthLabel,
  monthOfWeek,
  pctText,
  played,
  recordOf,
  recordText,
  runDiffText,
  scheduleDayLabel,
  seasonMonths,
  streakOf,
  teamResult,
  winPct,
} from "../../../../_utility/baseballSchedule";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportLinkProps,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { GameTypeChip, ScheduleTeams, resultClass } from "./scheduleDisplay";

const DayCell: FC<{
  games: ScheduleGame[];
  teamId: number;
  teams: ScheduleTeams;
}> = ({ games, teamId, teams }) => (
  <td className={`${sportCell} align-top`}>
    {games.length === 0 && <span className="text-(--text-muted)">–</span>}
    {games.map((game) => {
      const home = game.home_team_id === teamId;
      const opponent = home ? game.away_team_abbrev : game.home_team_abbrev;
      const result = teamResult(game, teamId);
      const mine = home ? game.home_score : game.away_score;
      const theirs = home ? game.away_score : game.home_score;
      return (
        <div key={game.id} className="leading-tight">
          <div className="text-xs text-(--text-muted)">
            {home ? "vs" : "at"} {opponent} <GameTypeChip game={game} />
          </div>
          {result ? (
            <span
              {...sportLinkProps(() => teams.openGame(game.id))}
              className={`tabular-nums ${sportLinkClass}`}
              aria-label={`${result === "W" ? "Won" : result === "L" ? "Lost" : "Tied"} ${mine}-${theirs} ${home ? "against" : "at"} ${opponent}. Open the game.`}
            >
              <span className={resultClass[result]}>{result}</span> {mine}-{theirs}
            </span>
          ) : (
            <span className="text-xs text-(--text-muted)">
              {gameState(game) === "cancelled" ? "Cancelled" : "Not played"}
            </span>
          )}
        </div>
      );
    })}
  </td>
);

/** One month of a team's games: a row for each week, a column for each day. */
const MonthPanel: FC<{
  month: number;
  games: ScheduleGame[];
  teamId: number;
  teams: ScheduleTeams;
  currentWeek: number | null;
}> = ({ month, games, teamId, teams, currentWeek }) => {
  const weeks = [...new Set(games.map((game) => game.season_week))].sort(
    (a, b) => a - b,
  );
  const record = recordOf(games, teamId);
  return (
    <SportPanel
      title={monthLabel(month)}
      actions={
        <span className="text-xs tabular-nums text-(--text-muted)">
          {recordText(record)}
          {played(record) > 0 ? ` · ${runDiffText(record)} runs` : ""}
        </span>
      }
    >
      <table data-keep-table className={sportTableClass}>
        <thead className={sportHeadClass}>
          <tr>
            <th scope="col" className={sportCell}>
              Week
            </th>
            {SCHEDULE_DAYS.map((day) => (
              <th key={day} scope="col" className={sportCell}>
                {scheduleDayLabel(day)}
              </th>
            ))}
            <th scope="col" className={`${sportCell} text-right`}>
              Week
            </th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => {
            const weekGames = games.filter((game) => game.season_week === week);
            return (
              <tr key={week} className={sportRowClass}>
                <th scope="row" className={`${sportCell} align-top font-normal`}>
                  <span className="tabular-nums">{week}</span>
                  {week === currentWeek && (
                    <span className="ml-1 text-xs text-(--accent-primary)">Now</span>
                  )}
                </th>
                {SCHEDULE_DAYS.map((day) => (
                  <DayCell
                    key={day}
                    games={weekGames.filter((game) => game.season_subweek === day)}
                    teamId={teamId}
                    teams={teams}
                  />
                ))}
                <td className={`${sportCell} text-right align-top tabular-nums`}>
                  {recordText(recordOf(weekGames, teamId))}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </SportPanel>
  );
};

/**
 * A team's month or season: the totals, then each month as a grid of weeks
 * and days. The totals count the regular season; the postseason is named
 * apart.
 */
export const TeamCalendar: FC<{
  games: ScheduleGame[];
  teamId: number;
  teams: ScheduleTeams;
  /** "Month 3" or "2026 season": what the totals cover. */
  title: string;
  currentWeek: number | null;
}> = ({ games, teamId, teams, title, currentWeek }) => {
  if (games.length === 0) {
    return (
      <SportPanel>
        <SportEmpty>No games in this part of the season.</SportEmpty>
      </SportPanel>
    );
  }
  const regular = games.filter((game) => gameTypeOf(game) === "regular");
  const postseason = games.filter((game) => gameTypeOf(game) === "playoff");
  const record = recordOf(regular, teamId);
  const post = recordOf(postseason, teamId);
  const last = lastGames(regular, teamId);
  const left = regular.filter((game) => gameState(game) === "scheduled").length;
  const months = seasonMonths(games.map((game) => game.season_week));
  return (
    <>
      <SportPanel title={`${title} · regular season`}>
        <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4 lg:grid-cols-8">
          <SportFact label="Record">{recordText(record)}</SportFact>
          <SportFact label="Win rate">{pctText(winPct(record))}</SportFact>
          <SportFact label="Home">{homeText(record)}</SportFact>
          <SportFact label="Away">{awayText(record)}</SportFact>
          <SportFact label="Runs">
            {played(record) > 0 ? `${record.runsFor} for, ${record.runsAgainst} against` : "–"}
          </SportFact>
          <SportFact label="Streak">{streakOf(regular, teamId) || "–"}</SportFact>
          <SportFact label={`Last ${Math.min(10, played(last)) || 10}`}>
            {recordText(last)}
          </SportFact>
          <SportFact label="Still to play">{left}</SportFact>
        </div>
        {postseason.length > 0 && (
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            Postseason: {recordText(post)} in {postseason.length}{" "}
            {postseason.length === 1 ? "game" : "games"}, not counted above.
          </p>
        )}
      </SportPanel>
      {months.map((month) => (
        <MonthPanel
          key={month}
          month={month}
          games={games.filter((game) => monthOfWeek(game.season_week) === month)}
          teamId={teamId}
          teams={teams}
          currentWeek={currentWeek}
        />
      ))}
    </>
  );
};

import { FC } from "react";
import { ScheduleGame } from "../../../../models/baseball/baseballModels";
import {
  SCHEDULE_DAYS,
  ScheduleSeriesGroup,
  gameState,
  gameTypeOf,
  groupSeries,
  recordOf,
  recordText,
  scheduleDayLabel,
  seriesStanding,
} from "../../../../_utility/baseballSchedule";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportLinkProps,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { useBaseballGameLineups } from "../../../../_hooks/useBaseballSchedule";
import { GameCard, GameTypeChip, ScheduleTeams, TeamLogo } from "./scheduleDisplay";
import { GameLineupsView } from "./ScheduleLineups";

/** A day across the league: every game as a scoreboard card. */
export const LeagueDay: FC<{
  games: ScheduleGame[];
  teams: ScheduleTeams;
  title: string;
}> = ({ games, teams, title }) => {
  const finished = games.filter((game) => gameState(game) === "final").length;
  return (
    <SportPanel
      title={`${title} · ${games.length} ${games.length === 1 ? "game" : "games"}${
        finished && finished < games.length ? `, ${finished} final` : ""
      }`}
    >
      {games.length === 0 ? (
        <SportEmpty>No games on this day.</SportEmpty>
      ) : (
        <div className="grid gap-2 px-3 pb-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {games.map((game) => (
            <GameCard key={game.id} game={game} teams={teams} />
          ))}
        </div>
      )}
    </SportPanel>
  );
};

/** "NYM 7-1": the winner and the runs, the winner's first. */
const scoreLine = (game: ScheduleGame): string => {
  const away = game.away_score ?? 0;
  const home = game.home_score ?? 0;
  if (away === home) return `Tied ${away}-${home}`;
  return away > home
    ? `${game.away_team_abbrev} ${away}-${home}`
    : `${game.home_team_abbrev} ${home}-${away}`;
};

const SeriesCell: FC<{ games: ScheduleGame[]; teams: ScheduleTeams }> = ({
  games,
  teams,
}) => (
  <td className={`${sportCell} text-center tabular-nums`}>
    {games.length === 0 && <span className="text-(--text-muted)">–</span>}
    {games.map((game) => {
      const state = gameState(game);
      if (state === "cancelled") {
        return (
          <div key={game.id} className="text-xs text-(--text-muted)">
            Cancelled
          </div>
        );
      }
      if (state === "scheduled") {
        return (
          <div key={game.id} className="text-xs text-(--text-muted)">
            Not played
          </div>
        );
      }
      return (
        <div key={game.id}>
          <span
            {...sportLinkProps(() => teams.openGame(game.id))}
            className={sportLinkClass}
            aria-label={`${game.away_team_abbrev} ${game.away_score}, ${game.home_team_abbrev} ${game.home_score}. Open the game.`}
          >
            {scoreLine(game)}
          </span>
        </div>
      );
    })}
  </td>
);

/** A week across the league: a row for each series, a column for each day. */
export const LeagueWeek: FC<{
  games: ScheduleGame[];
  teams: ScheduleTeams;
  title: string;
}> = ({ games, teams, title }) => {
  const series = groupSeries(games);
  return (
    <SportPanel title={`${title} · ${series.length} series, ${games.length} games`}>
      {series.length === 0 ? (
        <SportEmpty>No games this week.</SportEmpty>
      ) : (
        <>
          <table data-keep-table className={sportTableClass}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={`${sportCell} ${sportStickyCell}`}>
                  Away at home
                </th>
                {SCHEDULE_DAYS.map((day) => (
                  <th key={day} scope="col" className={`${sportCell} text-center`}>
                    {scheduleDayLabel(day)}
                  </th>
                ))}
                <th scope="col" className={sportCell}>
                  Series
                </th>
              </tr>
            </thead>
            <tbody>
              {series.map((group) => (
                <tr key={group.key} className={sportRowClass}>
                  <th
                    scope="row"
                    className={`${sportCell} ${sportStickyCell} font-normal`}
                  >
                    <span className="flex items-center gap-1.5">
                      <TeamLogo src={teams.logo(group.awayId)} />
                      <span
                        {...sportLinkProps(() => teams.openTeam(group.awayId))}
                        className={sportLinkClass}
                      >
                        {group.awayAbbrev}
                      </span>
                      <span className="text-(--text-muted)">at</span>
                      <TeamLogo src={teams.logo(group.homeId)} />
                      <span
                        {...sportLinkProps(() => teams.openTeam(group.homeId))}
                        className={sportLinkClass}
                      >
                        {group.homeAbbrev}
                      </span>
                      <GameTypeChip game={group.games[0]} />
                    </span>
                  </th>
                  {SCHEDULE_DAYS.map((day) => (
                    <SeriesCell
                      key={day}
                      games={group.games.filter((game) => game.season_subweek === day)}
                      teams={teams}
                    />
                  ))}
                  <td className={`${sportCell} text-(--text-muted)`}>
                    {/* A postseason series runs past one week and one park;
                        the bracket says where it stands. */}
                    {(gameTypeOf(group.games[0]) === "regular" && seriesStanding(group)) || "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            Each score names the winner. Open one for the box score, the
            plays and the replay.
          </p>
        </>
      )}
    </SportPanel>
  );
};

const seriesTitle = (
  series: ScheduleSeriesGroup,
  teamId: number,
  teams: ScheduleTeams,
): string => {
  const home = series.homeId === teamId;
  const opponent = home
    ? teams.name(series.awayId, series.awayAbbrev)
    : teams.name(series.homeId, series.homeAbbrev);
  return `${home ? "Home to" : "Away at"} ${opponent}`;
};

/**
 * A team's day or week: each series as a row of scoreboard cards, each with
 * both sides' lineups (who started, or who should).
 */
export const TeamGames: FC<{
  games: ScheduleGame[];
  teamId: number;
  teams: ScheduleTeams;
  /** What to say when there is nothing: "this week", "on this day". */
  when: string;
}> = ({ games, teamId, teams, when }) => {
  const series = groupSeries(games);
  const lineups = useBaseballGameLineups(games);
  if (series.length === 0) {
    return (
      <SportPanel>
        <SportEmpty>No games {when}.</SportEmpty>
      </SportPanel>
    );
  }
  return (
    <>
      {series.map((group) => {
        const record = recordOf(group.games, teamId);
        return (
          <SportPanel
            key={group.key}
            title={seriesTitle(group, teamId, teams)}
            actions={
              <span className="text-xs text-(--text-muted)">
                {group.games.length}{" "}
                {group.games.length === 1 ? "game" : "games"}
                {recordText(record) !== "–" ? ` · ${recordText(record)}` : ""}
              </span>
            }
          >
            <div className="grid items-start gap-2 px-3 pb-3 sm:grid-cols-2 lg:grid-cols-4">
              {group.games.map((game) => (
                <div key={game.id} className="flex min-w-0 flex-col gap-1.5">
                  <GameCard
                    game={game}
                    teams={teams}
                    label={scheduleDayLabel(game.season_subweek)}
                    forTeamId={teamId}
                  />
                  <GameLineupsView game={game} state={lineups[game.id]} />
                </div>
              ))}
            </div>
          </SportPanel>
        );
      })}
    </>
  );
};

import { FC, useState } from "react";
import {
  useBaseballBracket,
  useBaseballPendingPlayoffGames,
} from "../../../../_hooks/useBaseballPostseason";
import { byeTeams, winsNeeded } from "../../../../_utility/baseballPostseason";
import { scheduleDayLabel } from "../../../../_utility/baseballSchedule";
import {
  MILB_ROUND_ORDER,
  MLB_ROUND_ORDER,
  PendingGame,
  PlayoffSeries,
  ROUND_LABELS,
} from "../../../../models/baseball/baseballEventModels";
import { SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import {
  BracketColumn,
  BracketColumns,
  BracketGameLink,
  BracketLogo,
} from "./bracketDisplay";

const LEVELS = [
  [9, "MLB"],
  [8, "AAA"],
  [7, "AA"],
  [6, "High-A"],
  [5, "A"],
] as const;

const LEAGUES = [
  ["AL", "American League"],
  ["NL", "National League"],
] as const;
/** The rounds played inside a league, before the World Series. */
const LEAGUE_ROUNDS = ["WC", "DS", "CS"];

const hasTeam = (series: PlayoffSeries, teamId: number) =>
  series.team_a.id === teamId || series.team_b.id === teamId;

const StillToPlay: FC<{ games: PendingGame[] }> = ({ games }) => (
  <SportPanel title={`Still to play · ${games.length}`}>
    <table data-keep-table className={sportTableClass}>
      <thead className={sportHeadClass}>
        <tr>
          <th scope="col" className={sportCell}>Game</th>
          <th scope="col" className={sportCell}>Round</th>
          <th scope="col" className={sportCell}>When</th>
          <th scope="col" className={`${sportCell} text-right`}>Series</th>
        </tr>
      </thead>
      <tbody>
        {games.map((game) => (
          <tr key={game.game_id} className={sportRowClass}>
            <td className={`${sportCell} font-semibold`}>
              {game.away_abbrev} at {game.home_abbrev}
            </td>
            <td className={sportCell}>
              {ROUND_LABELS[game.round] ?? game.round}, game {game.wins_a + game.wins_b + 1}
            </td>
            <td className={sportCell}>
              Week {game.season_week}, {scheduleDayLabel(game.season_subweek)}
            </td>
            <td className={sportNum}>
              {game.wins_a}-{game.wins_b}, first to {winsNeeded(game.series_length)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </SportPanel>
);

/** The MLB playoffs and each minor league's, as a bracket by round. */
export const PlayoffsSection: FC<{
  leagueYearId: number;
  seasonYear: number;
  logo: BracketLogo;
  gameLink: BracketGameLink;
}> = ({ leagueYearId, seasonYear, logo, gameLink }) => {
  const [level, setLevel] = useState<number>(9);
  const bracket = useBaseballBracket(leagueYearId, level);
  const pending = useBaseballPendingPlayoffGames(leagueYearId, level);

  const rounds = bracket.data?.rounds ?? {};
  const order: readonly string[] = level === 9 ? MLB_ROUND_ORDER : MILB_ROUND_ORDER;
  const known = order.filter((key) => rounds[key]);
  // Any round the order does not name still shows, after the ones it does.
  const extra = Object.keys(rounds).filter((key) => !order.includes(key));
  // The MLB bracket is two league brackets that meet in the World Series.
  const byLeague =
    level === 9 &&
    Object.values(rounds).some((list) =>
      list.some((series) => series.conference === "AL" || series.conference === "NL"),
    );
  const byes = level === 9 ? byeTeams(rounds.WC ?? [], rounds.DS ?? []) : [];

  const started = known.length + extra.length > 0;
  const column = (key: string, league?: string): BracketColumn => {
    const series = (rounds[key] ?? []).filter(
      (entry) => league === undefined || entry.conference === league,
    );
    return {
      key,
      label: ROUND_LABELS[key] ?? key,
      series,
      // A bye belongs to the league of the series its team plays next.
      byes:
        key === "WC"
          ? byes.filter((team) =>
              (rounds.DS ?? []).some(
                (entry) =>
                  hasTeam(entry, team.id) &&
                  (league === undefined || entry.conference === league),
              ),
            )
          : undefined,
    };
  };
  const games = pending.data ?? [];

  return (
    <>
      <SportPanel>
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <SportSegmented options={LEVELS} value={level} onChange={setLevel} label="Level" />
        </div>
      </SportPanel>
      <SportLoad loading={bracket.loading} error={bracket.error} rows={8}>
        {!started ? (
          <SportPanel>
            <SportEmpty>The {seasonYear} playoffs at this level have not started.</SportEmpty>
          </SportPanel>
        ) : (
          <>
            {games.length > 0 && <StillToPlay games={games} />}
            {byLeague ? (
              <>
                {LEAGUES.map(([league, name]) => (
                  <SportPanel key={league} title={`${seasonYear} playoffs · ${name}`}>
                    <BracketColumns
                      columns={LEAGUE_ROUNDS.map((key) => column(key, league))}
                      logo={logo}
                      gameLink={gameLink}
                    />
                  </SportPanel>
                ))}
                <SportPanel title={`${seasonYear} World Series`}>
                  <BracketColumns
                    columns={[...order, ...extra]
                      .filter((key) => !LEAGUE_ROUNDS.includes(key))
                      .map((key) => column(key))}
                    logo={logo}
                    gameLink={gameLink}
                  />
                </SportPanel>
              </>
            ) : (
              <SportPanel title={`${seasonYear} playoffs`}>
                <BracketColumns
                  columns={[...order, ...extra].map((key) => column(key))}
                  logo={logo}
                  gameLink={gameLink}
                />
              </SportPanel>
            )}
          </>
        )}
      </SportLoad>
    </>
  );
};

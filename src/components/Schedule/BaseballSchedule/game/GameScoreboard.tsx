import { FC } from "react";
import { Link } from "react-router-dom";
import { League } from "../../../../_constants/constants";
import { useAuthStore } from "../../../../context/AuthContext";
import { useSimBaseballStore } from "../../../../context/SimBaseballContext";
import {
  recordText,
  seriesText,
  stakesText,
  standingText,
} from "../../../../_utility/baseballGame";
import { displayLevelFromId } from "../../../../_utility/baseballHelpers";
import { getLogo } from "../../../../_utility/getLogo";
import {
  GameContext,
  GameContextSide,
  GameLink,
} from "../../../../models/baseball/baseballGameModels";
import { BoxScoreResponse } from "../../../../models/baseball/baseballStatsModels";
import { SportButton, SportChip, SportPanel } from "../../../Common/SportKit";
import { sportLinkClass } from "../../../Common/SportTable";
import { BaseballClubLink } from "../../../Team/baseball/BaseballClubLink";

const GAME_TYPES: Record<string, string> = {
  regular: "",
  playoff: "Postseason",
  conf_tournament: "Conference tournament",
  allstar: "All-Star Game",
  wbc: "World Baseball Classic",
};

interface ClubProps {
  league: League;
  teamId: number;
  abbrev: string;
  side: GameContextSide | null;
  won: boolean;
  home: boolean;
}

/** One club on the scoreboard: logo, name, record and where it stands. */
const Club: FC<ClubProps> = ({ league, teamId, abbrev, side, won, home }) => {
  const { currentUser } = useAuthStore();
  const { allTeams } = useSimBaseballStore();
  const team = allTeams?.find((candidate) => candidate.team_id === teamId);
  const logo = getLogo(league, teamId, currentUser?.IsRetro);
  return (
    <div
      className={`flex min-w-0 flex-1 items-center gap-3 ${home ? "flex-row-reverse text-right" : "text-left"}`}
    >
      {logo && (
        <img
          src={logo}
          alt=""
          className="h-12 w-12 shrink-0 object-contain sm:h-16 sm:w-16"
          onError={(event) => {
            (event.target as HTMLImageElement).style.display = "none";
          }}
        />
      )}
      <div className="min-w-0">
        <div className={`truncate text-lg sm:text-xl ${won ? "font-bold" : "font-semibold"}`}>
          <BaseballClubLink teamId={teamId}>
            <span className="sm:hidden">{abbrev}</span>
            <span className="hidden sm:inline">{team?.team_full_name ?? abbrev}</span>
          </BaseballClubLink>
        </div>
        <div className="text-xs text-(--text-muted)">
          {home ? "Home" : "Away"}
          {side ? ` · ${recordText(side.record)}` : ""}
        </div>
        {side?.standing && (
          <div className="text-xs text-(--text-muted)">{standingText(side.standing)}</div>
        )}
      </div>
    </div>
  );
};

const Linescore: FC<{ boxScore: BoxScoreResponse }> = ({ boxScore }) => {
  const line = boxScore.linescore;
  if (!line?.away || !line?.home) return null;
  const count = line.innings ?? Math.max(line.away.runs.length, line.home.runs.length);
  const innings = Array.from({ length: count }, (_, index) => index);
  const cell = "px-1.5 py-1 text-center tabular-nums sm:px-2";
  const rows = [
    [boxScore.away_team.abbrev, line.away, boxScore.away_team.score > boxScore.home_team.score],
    [boxScore.home_team.abbrev, line.home, boxScore.home_team.score > boxScore.away_team.score],
  ] as const;
  return (
    <div className="overflow-x-auto">
      <table data-keep-table className="mx-auto text-sm">
        <caption className="sr-only">Runs by inning</caption>
        <thead className="text-[0.7rem] uppercase text-(--text-muted)">
          <tr>
            <th scope="col" className="px-2 py-1 text-left">
              <span className="sr-only">Club</span>
            </th>
            {innings.map((inning) => (
              <th key={inning} scope="col" className={cell}>
                {inning + 1}
              </th>
            ))}
            <th scope="col" className={`${cell} border-l border-(--sport-divider) font-bold`}>R</th>
            <th scope="col" className={cell}>H</th>
            <th scope="col" className={cell}>E</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([abbrev, side, won]) => (
            <tr key={abbrev} className="border-t border-(--sport-divider)">
              <th scope="row" className={`px-2 py-1 text-left ${won ? "font-bold" : "font-normal"}`}>
                {abbrev}
              </th>
              {innings.map((inning) => {
                const runs = inning < side.runs.length ? side.runs[inning] : "";
                return (
                  <td
                    key={inning}
                    className={`${cell} ${Number(runs) > 0 ? "font-semibold" : "text-(--text-muted)"}`}
                  >
                    {runs}
                  </td>
                );
              })}
              <td className={`${cell} border-l border-(--sport-divider) font-bold`}>{side.R}</td>
              <td className={cell}>{side.H}</td>
              <td className={cell}>{side.E}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/** "W 6-1 v ATL" for a club's game before or after this one. */
const linkText = (game: GameLink): string =>
  `${game.won === null ? "" : game.won ? "W " : "L "}${game.score}-${game.opponent_score} ${game.home ? "v" : "at"} ${game.opponent_abbrev ?? "?"}`;

const Step: FC<{
  side: GameContextSide;
  pathFor: (gameId: number) => string;
}> = ({ side, pathFor }) => (
  <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
    <span className="font-semibold">{side.abbrev}</span>
    {side.previous_game ? (
      <Link to={pathFor(side.previous_game.game_id)} className={sportLinkClass}>
        ← {linkText(side.previous_game)}
      </Link>
    ) : (
      <span className="text-(--text-muted)">Season opener</span>
    )}
    {side.next_game && (
      <Link to={pathFor(side.next_game.game_id)} className={sportLinkClass}>
        {linkText(side.next_game)} →
      </Link>
    )}
    <span className="text-(--text-muted)">
      {side.streak ? `${side.streak} · ` : ""}
      last {side.last.games}: {recordText(side.last)}
    </span>
  </div>
);

interface GameScoreboardProps {
  league: League;
  boxScore: BoxScoreResponse;
  context: GameContext | null;
  /** The page of another game, for the series and the steps either side. */
  pathFor: (gameId: number) => string;
  /** Given when the game has a replay. */
  onWatchHighlights?: () => void;
}

/**
 * The game at a glance, on every section of the page: who played, the
 * score by inning, and where the game sat in each club's season.
 */
export const GameScoreboard: FC<GameScoreboardProps> = ({
  league,
  boxScore,
  context,
  pathFor,
  onWatchHighlights,
}) => {
  const { home_team: home, away_team: away } = boxScore;
  const kind = context ? (GAME_TYPES[context.game_type] ?? context.game_type) : "";
  const series = context ? seriesText(context.series, home.abbrev, away.abbrev) : "";
  const stakes = context ? stakesText(context.home, context.away, context.same_division) : "";
  const season = context?.season_series;

  return (
    <SportPanel>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 text-xs text-(--text-muted)">
        <span>
          {context ? `${displayLevelFromId(context.league_level)} · ` : ""}Week{" "}
          {boxScore.season_week}
          {boxScore.season_subweek ? `, game ${boxScore.season_subweek.toUpperCase()}` : ""}
          {kind ? ` · ${kind}` : ""}
        </span>
        <span className="inline-flex items-center gap-2">
          {context?.same_division && <SportChip>Division game</SportChip>}
          {onWatchHighlights && (
            <SportButton size="xs" variant="primary" onClick={onWatchHighlights}>
              Watch highlights
            </SportButton>
          )}
        </span>
      </div>

      <div className="flex items-center gap-2 px-3 py-3 sm:gap-4">
        <Club
          league={league}
          teamId={away.id}
          abbrev={away.abbrev}
          side={context?.away ?? null}
          won={away.score > home.score}
          home={false}
        />
        <div className="shrink-0 text-center">
          <div className="text-3xl font-bold tabular-nums sm:text-4xl">
            <span className={away.score > home.score ? "" : "text-(--text-muted)"}>
              {away.score}
            </span>
            <span className="mx-2 text-(--text-muted)">–</span>
            <span className={home.score > away.score ? "" : "text-(--text-muted)"}>
              {home.score}
            </span>
          </div>
          <div className="text-[0.7rem] uppercase tracking-wider text-(--text-muted)">
            Final
            {(boxScore.linescore?.innings ?? 9) !== 9
              ? ` / ${boxScore.linescore?.innings}`
              : ""}
          </div>
        </div>
        <Club
          league={league}
          teamId={home.id}
          abbrev={home.abbrev}
          side={context?.home ?? null}
          won={home.score > away.score}
          home
        />
      </div>

      <div className="border-t border-(--sport-divider) px-2 py-2">
        <Linescore boxScore={boxScore} />
      </div>

      {context && (
        <div className="flex flex-col gap-1.5 border-t border-(--sport-divider) px-3 py-2 text-left">
          {(stakes || series || (season && season.games > 1)) && (
            <p className="text-sm">
              {[
                stakes,
                series ? `${series}.` : "",
                season && season.games > 1
                  ? `Season series: ${
                      season.home_wins === season.away_wins
                        ? `tied ${season.home_wins}-${season.away_wins}`
                        : `${season.home_wins > season.away_wins ? home.abbrev : away.abbrev} ${Math.max(season.home_wins, season.away_wins)}-${Math.min(season.home_wins, season.away_wins)}`
                    }.`
                  : "",
              ]
                .filter(Boolean)
                .join(" ")}
            </p>
          )}
          {context.series.game_ids.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-(--text-muted)">This series</span>
              {context.series.game_ids.map((id, index) =>
                id === context.game_id ? (
                  <span
                    key={id}
                    aria-current="page"
                    className="rounded-md bg-(--sport-surface-2) px-2 py-0.5 font-semibold"
                  >
                    Game {index + 1}
                  </span>
                ) : (
                  <Link
                    key={id}
                    to={pathFor(id)}
                    className={`${sportLinkClass} rounded-md px-2 py-0.5`}
                  >
                    Game {index + 1}
                  </Link>
                ),
              )}
            </div>
          )}
          <Step side={context.away} pathFor={pathFor} />
          <Step side={context.home} pathFor={pathFor} />
        </div>
      )}
    </SportPanel>
  );
};

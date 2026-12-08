import { FC } from "react";
import { Link } from "react-router-dom";
import {
  BracketTeam,
  PlayoffSeries,
} from "../../../../models/baseball/baseballEventModels";
import {
  seriesGameText,
  seriesLengthText,
  seriesResultText,
  seriesStatusText,
} from "../../../../_utility/baseballPostseason";
import { sportLinkClass } from "../../../Common/SportTable";
import { BaseballClubLink } from "../../../Team/baseball/BaseballClubLink";

/** A team's logo, or nothing where teams have none (countries). */
export type BracketLogo = (teamId: number) => string | undefined;

/** The address of a game's page. */
export type BracketGameLink = (gameId: number) => string;

/**
 * A series' games in order: a played one opens its page (box score, plays,
 * replay); one still to play says when it is due.
 */
export const SeriesGames: FC<{
  series: PlayoffSeries;
  gameLink: BracketGameLink;
  /** Names each game; "Game 2" by default. */
  label?: (gameNumber: number) => string;
}> = ({ series, gameLink, label = (number) => `Game ${number}` }) => {
  const games = series.games ?? [];
  if (games.length === 0) return null;
  return (
    <ol className="flex flex-col gap-0.5 border-t border-(--sport-divider) pt-1 text-xs">
      {games.map((game) => {
        const text = seriesGameText(series, game);
        const opens = game.played && game.game_outcome !== "CANCELLED";
        return (
          <li key={game.game_id}>
            {opens ? (
              <Link
                to={gameLink(game.game_id)}
                className={`flex justify-between gap-2 text-inherit ${sportLinkClass} font-normal`}
                aria-label={`${label(game.game_number)}: ${text}. Open the game.`}
              >
                <span className="text-(--text-muted)">{label(game.game_number)}</span>
                <span className="tabular-nums underline decoration-dotted underline-offset-2">
                  {text}
                </span>
              </Link>
            ) : (
              <span className="flex justify-between gap-2 text-(--text-muted)">
                <span>{label(game.game_number)}</span>
                <span>{text}</span>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
};

const Logo: FC<{ src?: string }> = ({ src }) =>
  src ? (
    <img
      src={src}
      alt=""
      className="h-5 w-5 shrink-0 object-contain"
      onError={(event) => {
        (event.target as HTMLImageElement).style.display = "none";
      }}
    />
  ) : null;

const TeamLine: FC<{
  team: BracketTeam;
  wins?: number;
  /** "won", "lost", or still open. */
  outcome: "won" | "lost" | "open";
  logo?: BracketLogo;
}> = ({ team, wins, outcome, logo }) => (
  <div
    className={`flex items-center gap-2 text-sm ${
      outcome === "won" ? "font-semibold" : outcome === "lost" ? "text-(--text-muted)" : ""
    }`}
  >
    <Logo src={logo?.(team.id)} />
    <span className="min-w-0 flex-1 truncate">
      {/* A national or All-Star team is no organization's: it stays plain. */}
      <BaseballClubLink teamId={team.id}>{team.abbrev}</BaseballClubLink>
      {team.seed > 0 && (
        <span className="ml-1 text-xs font-normal text-(--text-muted)">
          <span className="sr-only">seed </span>
          {team.seed}
        </span>
      )}
    </span>
    {wins !== undefined && <span className="tabular-nums">{wins}</span>}
  </div>
);

/** One series (or single game) of a bracket: both teams and the wins. */
export const SeriesBox: FC<{
  series: PlayoffSeries;
  logo?: BracketLogo;
  /** Lists the series' games, each opening its page, when given. */
  gameLink?: BracketGameLink;
  /** Replaces "Best of 7" where the round's name says more ("Elimination game"). */
  label?: string;
}> = ({ series, logo, gameLink, label }) => {
  const outcome = (team: BracketTeam) =>
    series.status !== "complete" || !series.winner
      ? "open"
      : series.winner.id === team.id
        ? "won"
        : "lost";
  return (
    <div
      className="flex w-full min-w-48 flex-col gap-1 rounded-lg bg-(--sport-surface-2) px-3 py-2 text-left"
      aria-label={seriesResultText(series)}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-(--text-muted)">
        <span>{label ?? seriesLengthText(series.series_length)}</span>
        <span className={series.status === "active" ? "text-(--accent-primary)" : ""}>
          {seriesStatusText(series)}
        </span>
      </div>
      <TeamLine team={series.team_a} wins={series.wins_a} outcome={outcome(series.team_a)} logo={logo} />
      <TeamLine team={series.team_b} wins={series.wins_b} outcome={outcome(series.team_b)} logo={logo} />
      {gameLink && <SeriesGames series={series} gameLink={gameLink} />}
    </div>
  );
};

/** A team that sits a round out. */
export const ByeBox: FC<{ team: BracketTeam; logo?: BracketLogo }> = ({
  team,
  logo,
}) => (
  <div className="flex w-full min-w-48 flex-col gap-1 rounded-lg bg-(--sport-surface-2) px-3 py-2 text-left">
    <div className="text-xs text-(--text-muted)">Bye</div>
    <TeamLine team={team} outcome="open" logo={logo} />
  </div>
);

export interface BracketColumn {
  key: string;
  label: string;
  series: PlayoffSeries[];
  byes?: BracketTeam[];
}

/** A bracket as columns, a round each, scrolling sideways when it is wide. */
export const BracketColumns: FC<{
  columns: BracketColumn[];
  logo?: BracketLogo;
  gameLink?: BracketGameLink;
}> = ({ columns, logo, gameLink }) => (
  <div className="overflow-x-auto px-3 pb-3">
    <div className="flex min-w-max flex-col gap-4 md:flex-row md:items-start">
      {columns.map((column) => (
        <section key={column.key} className="flex w-full flex-col gap-2 md:w-56">
          <h3 className="text-left text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
            {column.label}
          </h3>
          {(column.byes ?? []).map((team) => (
            <ByeBox key={`bye-${team.id}`} team={team} logo={logo} />
          ))}
          {column.series.map((series) => (
            <SeriesBox
              key={series.series_id}
              series={series}
              logo={logo}
              gameLink={gameLink}
            />
          ))}
          {column.series.length === 0 && !(column.byes ?? []).length && (
            <p className="rounded-lg bg-(--sport-surface-2) px-3 py-2 text-left text-xs text-(--text-muted)">
              To be decided
            </p>
          )}
        </section>
      ))}
    </div>
  </div>
);

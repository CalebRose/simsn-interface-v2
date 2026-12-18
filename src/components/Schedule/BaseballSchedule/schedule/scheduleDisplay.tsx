import { FC } from "react";
import { ScheduleGame } from "../../../../models/baseball/baseballModels";
import {
  GAME_TYPE_LABELS,
  ScheduleResult,
  gameState,
  gameTypeOf,
  teamResult,
} from "../../../../_utility/baseballSchedule";
import { SportChip } from "../../../Common/SportKit";
import { sportLinkClass, sportLinkProps } from "../../../Common/SportTable";
import { BaseballClubLink } from "../../../Team/baseball/BaseballClubLink";

/** What the schedule's views need to know about teams and where games open. */
export interface ScheduleTeams {
  /** The full name, or the abbreviation when the team is not known. */
  name: (teamId: number, fallback: string) => string;
  logo: (teamId: number) => string | undefined;
  conference: (teamId: number) => string | null;
  openGame: (gameId: number) => void;
  openTeam: (teamId: number) => void;
}

export const resultClass: Record<ScheduleResult, string> = {
  W: "text-(--accent-success)",
  L: "text-(--accent-error)",
  T: "text-(--text-muted)",
};

export const TeamLogo: FC<{ src?: string; size?: string }> = ({
  src,
  size = "h-5 w-5",
}) =>
  src ? (
    <img
      src={src}
      alt=""
      className={`${size} shrink-0 object-contain`}
      onError={(event) => {
        (event.target as HTMLImageElement).style.display = "none";
      }}
    />
  ) : (
    <span className={`${size} shrink-0`} />
  );

/** A postseason, All-Star or WBC game's label; nothing for the regular season. */
export const GameTypeChip: FC<{ game: ScheduleGame }> = ({ game }) => {
  const type = gameTypeOf(game);
  return type === "regular" ? null : <SportChip>{GAME_TYPE_LABELS[type]}</SportChip>;
};

const stateText = (game: ScheduleGame): string => {
  const state = gameState(game);
  if (state === "final") return "Final";
  if (state === "cancelled") return "Cancelled";
  return "Not played yet";
};

/**
 * One game as a scoreboard card: both teams, the runs, and where it stands.
 * A finished game opens its own page.
 */
export const GameCard: FC<{
  game: ScheduleGame;
  teams: ScheduleTeams;
  /** Shown above the teams: "Day B", or a week and day. */
  label?: string;
  /** The team whose result is marked (W or L). */
  forTeamId?: number | null;
}> = ({ game, teams, label, forTeamId }) => {
  const final = gameState(game) === "final";
  const result = forTeamId ? teamResult(game, forTeamId) : null;
  const sides = [
    {
      id: game.away_team_id,
      abbrev: game.away_team_abbrev,
      runs: game.away_score,
      won: final && (game.away_score ?? 0) > (game.home_score ?? 0),
    },
    {
      id: game.home_team_id,
      abbrev: game.home_team_abbrev,
      runs: game.home_score,
      won: final && (game.home_score ?? 0) > (game.away_score ?? 0),
    },
  ];
  const link = final ? sportLinkProps(() => teams.openGame(game.id)) : {};
  return (
    <div
      {...link}
      aria-label={
        final
          ? `${game.away_team_abbrev} ${game.away_score}, ${game.home_team_abbrev} ${game.home_score}. Open the game.`
          : undefined
      }
      className={`flex min-w-0 flex-col gap-1 rounded-lg bg-(--sport-surface-2) px-3 py-2 text-left ${
        final ? "cursor-pointer transition-colors hover:bg-(--text-primary)/10" : ""
      }`}
    >
      <div className="flex items-center gap-2 text-xs text-(--text-muted)">
        {label && <span>{label}</span>}
        <GameTypeChip game={game} />
        <span className="ml-auto">
          {result && (
            <span className={`mr-1 font-semibold ${resultClass[result]}`}>{result}</span>
          )}
          {stateText(game)}
        </span>
      </div>
      {sides.map((side, index) => (
        <div
          key={side.id}
          className={`flex items-center gap-2 text-sm ${
            final && !side.won ? "text-(--text-muted)" : ""
          } ${side.won ? "font-semibold" : ""}`}
        >
          <TeamLogo src={teams.logo(side.id)} />
          <span className="min-w-0 flex-1 truncate">
            {teams.name(side.id, side.abbrev)}
            {index === 1 && <span className="sr-only"> (home)</span>}
          </span>
          <span className="tabular-nums">{final ? side.runs : ""}</span>
        </div>
      ))}
    </div>
  );
};

/** A team's name as a link to its own schedule; its logo leads to its club page. */
export const TeamLink: FC<{
  teamId: number;
  fallback: string;
  teams: ScheduleTeams;
}> = ({ teamId, fallback, teams }) => (
  <span className="inline-flex min-w-0 items-center gap-2">
    <BaseballClubLink teamId={teamId} label={`${teams.name(teamId, fallback)}: club page`}>
      <TeamLogo src={teams.logo(teamId)} />
    </BaseballClubLink>
    <span
      {...sportLinkProps(() => teams.openTeam(teamId))}
      className={`truncate ${sportLinkClass}`}
    >
      {teams.name(teamId, fallback)}
    </span>
  </span>
);

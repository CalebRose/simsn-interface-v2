import { FC } from "react";
import { ScheduleGame } from "../../../../models/baseball/baseballModels";
import { GamePreviewSide } from "../../../../models/baseball/baseballTeamPageModels";
import { GameLineupState } from "../../../../_hooks/useBaseballSchedule";
import { SideLineup } from "../../../../_utility/baseballSchedule";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";

/** Why a probable starter is the one named, for his row's tooltip. */
const basisNote = (side: GamePreviewSide | null): string | undefined => {
  if (!side?.basis) return undefined;
  if (side.basis === "next") {
    return "Starts the club's next game: the pitcher the engine would pick today.";
  }
  if (side.basis === "unset") {
    return "The club has set no rotation, so the engine picks a starter on the day. This is today's pick.";
  }
  const before = side.games_before ?? 0;
  return `His turn in the rotation, with ${before} of the club's game${before === 1 ? "" : "s"} still to play before this one.`;
};

const SideColumn: FC<{
  abbrev: string;
  lineup: SideLineup;
  side: GamePreviewSide | null;
  probable: boolean;
}> = ({ abbrev, lineup, side, probable }) => (
  <div className="min-w-0 flex-1">
    <div className="flex items-baseline justify-between gap-1 border-b border-(--sport-divider) pb-0.5 text-xs font-semibold">
      <span className="truncate">{abbrev}</span>
      {probable && side?.vs_hand && (
        <span
          className="shrink-0 font-normal text-(--text-muted)"
          title={`Set against a ${side.vs_hand === "L" ? "left" : "right"}-handed starter`}
        >
          vs {side.vs_hand}HP
        </span>
      )}
    </div>
    {lineup.starter ? (
      <div
        className="flex items-baseline gap-1.5 py-0.5 text-xs"
        title={probable ? basisNote(side) : "Started the game"}
      >
        <span className="w-6 shrink-0 text-right font-semibold text-(--text-muted)">SP</span>
        <BaseballPlayerLink
          playerId={lineup.starter.playerId}
          name={lineup.starter.name}
          face={false}
          classes="min-w-0 truncate font-normal"
        />
        {lineup.starter.throws && (
          <span className="shrink-0 text-(--text-muted)">({lineup.starter.throws})</span>
        )}
      </div>
    ) : (
      <div className="py-0.5 text-xs text-(--text-muted)">
        {side?.reason ?? "No starter named"}
      </div>
    )}
    <ol>
      {lineup.batters.map((batter) => (
        <li key={batter.order} className="flex items-baseline gap-1.5 text-xs leading-5">
          <span className="w-2.5 shrink-0 text-right tabular-nums text-(--text-muted)">
            {batter.order}
          </span>
          <span className="w-6 shrink-0 font-mono text-[0.7rem] text-(--text-muted)">
            {batter.position ?? "–"}
          </span>
          <BaseballPlayerLink
            playerId={batter.playerId}
            name={batter.name}
            face={false}
            classes="min-w-0 truncate font-normal"
          />
        </li>
      ))}
    </ol>
  </div>
);

/**
 * Both sides' lineups under a game's card: who started it once it is
 * played, and who should, from each club's gameplan, until then.
 */
export const GameLineupsView: FC<{
  game: ScheduleGame;
  state: GameLineupState | undefined;
}> = ({ game, state }) => {
  if (!state) return null;
  const probable = state.source === "probable";
  return (
    <section
      aria-label={`${probable ? "Probable lineups" : "Starting lineups"}, ${game.away_team_abbrev} at ${game.home_team_abbrev}`}
      className="rounded-lg border border-(--sport-divider) px-2 py-1.5 text-left"
    >
      <h4
        className="mb-1 text-[0.7rem] font-semibold uppercase tracking-wider text-(--text-muted)"
        title={
          probable
            ? "From each club's gameplan as it stands now: the starter whose turn it is, and the lineup set against the other starter's hand. Rest, injuries and gameplan changes before the game can change it."
            : undefined
        }
      >
        {probable ? "Probable lineups" : "Starting lineups"}
      </h4>
      {state.loading ? (
        <p className="py-2 text-xs text-(--text-muted)" role="status">
          Loading lineups…
        </p>
      ) : state.error || !state.lineups ? (
        <p className="py-2 text-xs text-(--text-muted)">
          {state.error ?? "No lineups for this game."}
        </p>
      ) : (
        <div className="flex gap-3">
          <SideColumn
            abbrev={game.away_team_abbrev}
            lineup={state.lineups.away}
            side={state.sides?.away ?? null}
            probable={probable}
          />
          <SideColumn
            abbrev={game.home_team_abbrev}
            lineup={state.lineups.home}
            side={state.sides?.home ?? null}
            probable={probable}
          />
        </div>
      )}
    </section>
  );
};

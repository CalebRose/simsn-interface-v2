import { FC } from "react";
import { useBaseballAllStar } from "../../../../_hooks/useBaseballPostseason";
import { allStarScore, sortAllStarRoster } from "../../../../_utility/baseballPostseason";
import { AllStarPlayer } from "../../../../models/baseball/baseballEventModels";
import { SportChip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";

const SIDES = [
  ["AL", "American League"],
  ["NL", "National League"],
] as const;

const Roster: FC<{ title: string; players: AllStarPlayer[] }> = ({ title, players }) => {
  const sorted = sortAllStarRoster(players);
  const starters = sorted.filter((player) => player.is_starter).length;
  return (
    <SportPanel title={`${title} · ${sorted.length} players, ${starters} starters`}>
      {sorted.length === 0 ? (
        <SportEmpty>The roster has not been named.</SportEmpty>
      ) : (
        <table data-keep-table className={sportTableClass}>
          <thead className={sportHeadClass}>
            <tr>
              <th scope="col" className={sportCell}>Player</th>
              <th scope="col" className={sportCell}>Position</th>
              <th scope="col" className={sportCell}>Club</th>
              <th scope="col" className={sportCell}>Role</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((player) => (
              <tr key={player.player_id} className={sportRowClass}>
                <th scope="row" className={`${sportCell} font-normal`}>
                  <BaseballPlayerLink playerId={player.player_id} name={player.name} />
                </th>
                <td className={sportCell}>{player.position.toUpperCase()}</td>
                <td className={sportCell}>{player.team ?? "–"}</td>
                <td className={sportCell}>
                  {player.is_starter ? <SportChip>Starter</SportChip> : (
                    <span className="text-(--text-muted)">Reserve</span>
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

/** The All-Star Game: the score once it is played, and both rosters. */
export const AllStarSection: FC<{
  /** The season's All-Star event, or null when there is none. */
  eventId: number | null;
  seasonYear: number;
}> = ({ eventId, seasonYear }) => {
  const game = useBaseballAllStar(eventId);
  if (eventId === null) {
    return (
      <SportPanel>
        <SportEmpty>No All-Star Game has been set up for {seasonYear}.</SportEmpty>
      </SportPanel>
    );
  }
  const result = game.data?.game_result ?? null;
  const score = result ? allStarScore(result) : null;
  return (
    <SportLoad loading={game.loading} error={game.error} rows={8}>
      <SportPanel title={`${seasonYear} All-Star Game`}>
        {score ? (
          <div className="flex items-center justify-center gap-8 px-3 pb-4 pt-1">
            {SIDES.map(([side, name]) => {
              const runs = side === "AL" ? score.al : score.nl;
              const won = score.winner === side;
              return (
                <div
                  key={side}
                  className={`text-center ${won ? "" : "text-(--text-muted)"}`}
                >
                  <div className="text-xs uppercase tracking-wider">{name}</div>
                  <div className="text-4xl font-bold tabular-nums">{runs}</div>
                  <div className="text-xs">{won ? "Won" : score.winner ? "Lost" : "Tied"}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <SportEmpty>
            {game.data && (game.data.rosters?.AL?.length || game.data.rosters?.NL?.length)
              ? "The rosters are named; the game has not been played."
              : "The rosters have not been named yet."}
          </SportEmpty>
        )}
      </SportPanel>
      <div className="grid gap-2 lg:grid-cols-2">
        {SIDES.map(([side, name]) => (
          <Roster key={side} title={name} players={game.data?.rosters?.[side] ?? []} />
        ))}
      </div>
    </SportLoad>
  );
};

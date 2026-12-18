import { FC, useMemo, useState } from "react";
import { Player } from "../../../../models/baseball/baseballModels";
import { DefenseAssignment } from "../../../../models/baseball/baseballGameplanModels";
import { SportButton, SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import {
  BATTING_DISPLAY_ATTRS,
  LineupRoleOptions,
  PositionShortMap,
} from "../BaseballGameplanConstants";
import { SimulatedStarter, simulateWeekLineups } from "../lineupSimulation";
import { Rating, isEstimated, positionRating } from "./lineupDisplay";

const ROLE_LABELS: Record<string, string> = Object.fromEntries(
  LineupRoleOptions.map((option) => [option.value, option.label]),
);

// Short names for the four sample games; the simulator's own labels are long.
const GAME_NAMES = ["A · vs RHP", "B · vs LHP", "C · vs RHP", "D · vs LHP"];

const sameSpot = (a: SimulatedStarter, b: SimulatedStarter | undefined) =>
  Boolean(
    b &&
      a.player.id === b.player.id &&
      a.position === b.position &&
      a.battingSlot === b.battingSlot,
  );

interface LineupPreviewProps {
  players: Player[];
  /** The plan as it stands on screen, saved or not. */
  plan: DefenseAssignment[];
}

/**
 * The batting orders this plan is likely to produce: four sample games of a
 * week, against each pitcher hand, the last two with the day-to-day
 * variation rest brings. It follows the plan on screen, saved or not.
 */
export const LineupPreview: FC<LineupPreviewProps> = ({ players, plan }) => {
  const [game, setGame] = useState(0);
  // Games C and D include random variation; this redraws them.
  const [draw, setDraw] = useState(0);
  const lineups = useMemo(
    () => simulateWeekLineups(players, plan),
    // `draw` is a deliberate trigger: the simulation is random.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [players, plan, draw],
  );
  const shown = lineups[game];
  const first = lineups[0];
  const changes =
    game === 0 || !shown || !first
      ? 0
      : shown.starters.filter(
          (starter) =>
            !sameSpot(
              starter,
              first.starters.find(
                (other) => other.battingSlot === starter.battingSlot,
              ),
            ),
        ).length;

  return (
    <SportPanel
      title="Projected lineups"
      actions={
        <SportButton
          size="xs"
          variant="secondary"
          title="Games C and D vary from day to day; draw them again"
          onClick={() => setDraw((current) => current + 1)}
        >
          Redraw
        </SportButton>
      }
    >
      <div className="px-3 pb-2">
        <SportSegmented<number>
          label="Sample game"
          options={GAME_NAMES.map((name, index) => [index, name] as const)}
          value={game}
          onChange={setGame}
        />
      </div>
      {!shown || shown.starters.length === 0 ? (
        <SportEmpty>There are no players at this level to project.</SportEmpty>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table data-keep-table className={`${sportTableClass} min-w-[420px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <th scope="col" className={`${sportCell} text-right`}>
                    #
                  </th>
                  <th scope="col" className={sportCell}>
                    Player
                  </th>
                  <th scope="col" className={sportCell}>
                    Pos
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    Rtg
                  </th>
                  {BATTING_DISPLAY_ATTRS.map((column) => (
                    <th
                      key={String(column.key)}
                      scope="col"
                      className={`${sportCell} text-right`}
                    >
                      {column.label}
                    </th>
                  ))}
                  <th scope="col" className={sportCell}>
                    Role
                  </th>
                </tr>
              </thead>
              <tbody>
                {[...shown.starters]
                  .sort((a, b) => a.battingSlot - b.battingSlot)
                  .map((starter) => {
                    const changed =
                      game !== 0 &&
                      !sameSpot(
                        starter,
                        first?.starters.find(
                          (other) => other.battingSlot === starter.battingSlot,
                        ),
                      );
                    const estimated = isEstimated(starter.player);
                    return (
                      <tr
                        key={starter.battingSlot}
                        className={`${sportRowClass} ${changed ? "bg-(--accent-warning)/10" : ""}`}
                      >
                        <td className={sportNum}>{starter.battingSlot}</td>
                        <td className={`${sportCell} font-semibold`}>
                          {starter.player.firstname} {starter.player.lastname}
                          {changed && (
                            <span className="ml-1.5 text-xs font-normal text-(--accent-warning)">
                              differs from A
                            </span>
                          )}
                        </td>
                        <td className={sportCell}>
                          {PositionShortMap[starter.position]}
                        </td>
                        <td className={sportNum}>
                          <Rating
                            value={positionRating(starter.player, starter.position)}
                            estimated={estimated}
                          />
                        </td>
                        {BATTING_DISPLAY_ATTRS.map((column) => (
                          <td key={String(column.key)} className={sportNum}>
                            <Rating
                              value={starter.player.ratings?.[column.key] ?? null}
                              estimated={estimated}
                            />
                          </td>
                        ))}
                        <td className={`${sportCell} text-(--text-muted)`}>
                          {ROLE_LABELS[starter.role] ?? starter.role}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
            {game === 0
              ? "Game A is the plan at full strength against a right-hander."
              : changes === 0
                ? "The same lineup as Game A."
                : `${changes} ${changes === 1 ? "spot differs" : "spots differ"} from Game A.`}{" "}
            An estimate: the engine also weighs stamina, injuries, each
            player&apos;s usage setting and the starts he has already had this
            week.
          </p>
        </>
      )}
    </SportPanel>
  );
};

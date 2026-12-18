import { FC } from "react";
import {
  SCOUTING_ACTION_COSTS,
  SCOUTING_ACTION_LABELS,
} from "../../../../../_utility/baseballHelpers";
import type {
  ScoutingBudget,
  ScoutingPlayerResponse,
} from "../../../../../models/baseball/baseballScoutingModels";
import { SportButton, SportChip } from "../../../../Common/SportKit";
import { PlayerPanel } from "./playerPanels";

interface ScoutingActionsProps {
  visibility: ScoutingPlayerResponse["visibility"];
  scoutingBudget: ScoutingBudget | null;
  isUnlocking: boolean;
  onUnlock: (actionType: string) => void;
}

/**
 * What the viewer's scouts can still find out about a player, at a cost in
 * scouting points, and what they already have.
 */
export const ScoutingActions: FC<ScoutingActionsProps> = ({
  visibility,
  scoutingBudget,
  isUnlocking,
  onUnlock,
}) => {
  if (
    !visibility ||
    (visibility.available_actions.length === 0 && visibility.unlocked.length === 0)
  ) {
    return null;
  }
  return (
    <PlayerPanel
      title="Scouting"
      aside={
        scoutingBudget
          ? `${scoutingBudget.remaining_points} of ${scoutingBudget.total_points} points left`
          : undefined
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {visibility.unlocked.map((action) => (
          <SportChip key={action}>
            Done: {SCOUTING_ACTION_LABELS[action] ?? action}
          </SportChip>
        ))}
        {visibility.available_actions.map((action) => {
          const cost = SCOUTING_ACTION_COSTS[action];
          const short = scoutingBudget != null && scoutingBudget.remaining_points < (cost ?? 0);
          return (
            <SportButton
              key={action}
              size="xs"
              variant="secondary"
              disabled={isUnlocking || short}
              title={short ? "Not enough scouting points left" : undefined}
              onClick={() => onUnlock(action)}
            >
              {SCOUTING_ACTION_LABELS[action] ?? action}
              {cost != null ? ` · ${cost} points` : ""}
            </SportButton>
          );
        })}
      </div>
    </PlayerPanel>
  );
};

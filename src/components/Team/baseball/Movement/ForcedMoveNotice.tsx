import { FC } from "react";
import { Link } from "react-router-dom";
import routes from "../../../../_constants/routes";
import { useKeyedLoad } from "../../../../_hooks/useKeyedLoad";
import { BaseballService } from "../../../../_services/baseballService";
import { movementLevelLabel } from "../../../../_utility/baseballMovement";
import { SportChip, SportPanel } from "../../../Common/SportKit";
import { sportLinkClass } from "../../../Common/SportTable";

/**
 * Tells a club, on its roster page, that the league moved players of its to
 * bring a level inside its roster limit, and sends it to Player Movement to
 * put that right. Draws nothing when there is nothing to say, or before the
 * league server has the roster rules.
 */
export const ForcedMoveNotice: FC<{ orgId: number; leagueYearId: number }> = ({
  orgId,
  leagueYearId,
}) => {
  const movement = useKeyedLoad(
    orgId && leagueYearId ? `${orgId}:${leagueYearId}` : null,
    () => BaseballService.GetMovementView(orgId, leagueYearId),
    {
      what: "Roster page: forced roster moves",
      failed: "Roster limit moves could not be checked.",
    },
  );
  const moves = movement.data?.forced_moves ?? [];
  if (moves.length === 0) return null;
  const names = new Map(
    (movement.data?.players ?? []).map((player) => [player.player_id, player.name]),
  );
  return (
    <SportPanel classes="mb-2">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-left text-sm">
        <SportChip tone="attention">Roster limit</SportChip>
        <span className="min-w-0 flex-1">
          {moves
            .map(
              (move) =>
                `${names.get(move.player_id) ?? `Player ${move.player_id}`} was moved from ${movementLevelLabel(move.from_level)} to ${movementLevelLabel(move.to_level)} in week ${move.season_week}`,
            )
            .join("; ")}
          , to bring {moves.length === 1 ? "that level" : "those levels"} inside the roster
          limit.
        </span>
        <Link to={routes.MLB_MOVEMENT} className={sportLinkClass}>
          Put it right in Player Movement
        </Link>
      </div>
    </SportPanel>
  );
};

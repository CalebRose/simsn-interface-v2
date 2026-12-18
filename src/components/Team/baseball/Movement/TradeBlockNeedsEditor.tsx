import { FC, useState } from "react";
import { Link } from "react-router-dom";
import routes from "../../../../_constants/routes";
import { movementLevelLabel } from "../../../../_utility/baseballMovement";
import {
  MovementPlayer,
  TradeBlockNeeds,
} from "../../../../models/baseball/baseballMovementModels";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import { sportLinkClass, sportLinkProps } from "../../../Common/SportTable";

/** The positions a club may say it is looking for, in the order shown. */
export const TRADE_NEED_POSITIONS = [
  "SP",
  "RP",
  "C",
  "1B",
  "2B",
  "3B",
  "SS",
  "LF",
  "CF",
  "RF",
  "DH",
] as const;

/** Where the whole league's trade block is: a tab of the Trades page. */
const LEAGUE_BLOCK = `${routes.MLB_TRADES}?tab=block`;

/**
 * The club's own trade block: the players it has listed, and what it is
 * looking for in return. Every club sees both on the Trades page.
 */
export const TradeBlockNeedsEditor: FC<{
  /** False until the league has the trade block turned on. */
  installed: boolean;
  needs: TradeBlockNeeds;
  /** The club's players on the block. */
  listed: MovementPlayer[];
  busy: boolean;
  /** Scrolls to a player and opens his Move controls. */
  onShow: (playerId: number) => void;
  onRemove: (player: MovementPlayer) => void;
  onSave: (positions: string[], note: string) => void;
}> = ({ installed, needs, listed, busy, onShow, onRemove, onSave }) => {
  const [positions, setPositions] = useState<string[]>(needs.positions);
  const [note, setNote] = useState(needs.note ?? "");
  const changed =
    positions.join(",") !== needs.positions.join(",") || note.trim() !== (needs.note ?? "");
  const toggle = (position: string) =>
    setPositions((current) =>
      TRADE_NEED_POSITIONS.filter((candidate) =>
        candidate === position ? !current.includes(candidate) : current.includes(candidate),
      ),
    );

  if (!installed) {
    return (
      <SportPanel title="Your trade block">
        <p className="px-3 pb-3 text-left text-sm text-(--text-muted)">
          The trade block is not turned on for the league yet. Once it is, the players you
          list and what you are looking for show here, and every club sees them on the{" "}
          <Link to={LEAGUE_BLOCK} className={sportLinkClass}>
            Trades page
          </Link>
          .
        </p>
      </SportPanel>
    );
  }

  return (
    <SportPanel
      title={`Your trade block · ${listed.length} listed`}
      actions={
        <Link to={LEAGUE_BLOCK} className={`text-xs ${sportLinkClass}`}>
          See the league&apos;s trade block
        </Link>
      }
    >
      <div className="flex flex-col gap-3 px-3 pb-3 text-left">
        {listed.length === 0 ? (
          <p className="text-sm text-(--text-muted)">
            None of your players are listed. Press Move on a player below and use &ldquo;Put on
            the trade block&rdquo;.
          </p>
        ) : (
          <ul className="flex flex-col">
            {listed.map((player) => (
              <li
                key={player.player_id}
                className="flex flex-wrap items-center gap-2 border-t border-(--sport-divider) py-1.5 text-sm first:border-t-0"
              >
                <span
                  {...sportLinkProps(() => onShow(player.player_id))}
                  className={sportLinkClass}
                  title="Show him in the lists below"
                >
                  {player.name}
                </span>
                <span className="text-xs text-(--text-muted)">
                  {player.position ?? "–"}, {movementLevelLabel(player.level_id)}, overall{" "}
                  {player.overall ?? "–"}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs text-(--text-muted)">
                  {player.block_note ? `“${player.block_note}”` : ""}
                </span>
                <SportButton
                  size="xs"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => onRemove(player)}
                >
                  Take off
                </SportButton>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2 border-t border-(--sport-divider) pt-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-(--text-muted)">
            What you are looking for
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Positions wanted">
            {TRADE_NEED_POSITIONS.map((position) => {
              const wanted = positions.includes(position);
              return (
                <SportButton
                  key={position}
                  size="xs"
                  variant={wanted ? "primary" : "secondary"}
                  aria-pressed={wanted}
                  onClick={() => toggle(position)}
                >
                  {position}
                </SportButton>
              );
            })}
          </div>
          <label className="flex flex-wrap items-center gap-2 text-xs text-(--text-muted)">
            <span>Note</span>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Optional: prospects, salary relief, a left-handed bat…"
              className="h-8 min-w-0 flex-1 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)"
            />
            <SportButton
              size="sm"
              disabled={busy || !changed}
              onClick={() => onSave(positions, note.trim())}
            >
              Save
            </SportButton>
          </label>
        </div>
      </div>
    </SportPanel>
  );
};

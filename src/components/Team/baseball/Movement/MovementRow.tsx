import { FC, useState } from "react";
import { formatMoneyCompact } from "../../../../_utility/baseballMoney";
import {
  MovementAction,
  movementActions,
  movementLevelLabel,
} from "../../../../_utility/baseballMovement";
import {
  MovementPlayer,
  MovementView,
} from "../../../../models/baseball/baseballMovementModels";
import { SportButton, SportChip } from "../../../Common/SportKit";
import { BaseballPlayerLink } from "../BaseballPlayerCard";

/** What a row asks the page to do. */
export interface MovementDo {
  move: (player: MovementPlayer, action: MovementAction) => void;
  release: (player: MovementPlayer) => void;
  /** A note to list him with, or null to take him off the block. */
  block: (player: MovementPlayer, note: string | null) => void;
}

const inputClass =
  "h-8 min-w-0 flex-1 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)";

/**
 * One player on the movement page: who he is and what bears on moving him,
 * and, opened, everywhere he can go. A row can also be dragged to a level.
 */
export const MovementRow: FC<{
  player: MovementPlayer;
  view: MovementView;
  /** His season in a line, when the league has one. */
  line: string | null;
  open: boolean;
  onToggle: () => void;
  /** Pointed at by a prompt at the top of the page. */
  marked: boolean;
  busy: boolean;
  perform: MovementDo;
}> = ({ player, view, line, open, onToggle, marked, busy, perform }) => {
  const [note, setNote] = useState(player.block_note ?? "");
  const [confirmRelease, setConfirmRelease] = useState(false);
  const actions = open ? movementActions(player, view) : [];
  const levels = actions.filter((action) => action.targetLevel !== undefined);
  const list = actions.find((action) => action.targetLevel === undefined);
  // Each says which move it is about, so they stand without a label.
  const cautions = actions.flatMap((action) =>
    action.caution && !action.blocked ? [action.caution] : [],
  );
  const refusals = [...new Set(actions.flatMap((action) => (action.blocked ? [action.blocked] : [])))];
  const salary =
    player.salary != null && player.contract_year != null && player.contract_years != null
      ? `${formatMoneyCompact(player.salary)}, year ${player.contract_year} of ${player.contract_years}`
      : null;

  return (
    <li
      id={`movement-player-${player.player_id}`}
      draggable={!busy}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", String(player.player_id));
        event.dataTransfer.effectAllowed = "move";
      }}
      className={`border-t border-(--sport-divider) px-3 py-1.5 text-left first:border-t-0 ${
        marked ? "bg-(--accent-warning)/15" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="w-7 shrink-0 text-xs font-semibold text-(--text-muted)">
          {player.position ?? (player.ptype === "Pitcher" ? "P" : "–")}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm">
          <BaseballPlayerLink playerId={player.player_id} name={player.name} />
        </span>
        <span className="shrink-0 text-xs tabular-nums text-(--text-muted)" title="Age">
          {player.age ?? "–"}
        </span>
        <span
          className="w-7 shrink-0 text-right text-sm font-semibold tabular-nums"
          title="Overall, as your scouts see him"
        >
          {player.overall ?? "–"}
        </span>
        <SportButton
          size="xs"
          variant="secondary"
          aria-expanded={open}
          aria-label={`${open ? "Close moves for" : "Move"} ${player.name}`}
          onClick={onToggle}
        >
          {open ? "Close" : "Move"}
        </SportButton>
      </div>

      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 pl-9 text-xs text-(--text-muted)">
        {line && <span>{line}</span>}
        {salary && <span>{salary}</span>}
        {player.stamina !== null && player.stamina < 70 && (
          <span title="Stamina">Stamina {Math.round(player.stamina)}%</span>
        )}
        {player.injury && (
          <SportChip tone="attention">
            Hurt: {player.injury.name}, {player.injury.weeks_remaining}{" "}
            {player.injury.weeks_remaining === 1 ? "week" : "weeks"}
          </SportChip>
        )}
        {player.il_term?.locked && (
          <SportChip>On the list until week {player.il_term.eligible_week}</SportChip>
        )}
        {player.on_block && <SportChip>On the trade block</SportChip>}
        {player.forced && <SportChip tone="attention">Moved for the roster limit</SportChip>}
      </div>

      {open && (
        <div className="mt-2 flex flex-col gap-2 rounded-lg bg-(--sport-surface-2)/60 p-2 pl-9">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-(--text-muted)">Send to</span>
            {levels.map((action) => (
              <SportButton
                key={action.targetLevel}
                size="xs"
                variant="secondary"
                disabled={busy || Boolean(action.blocked)}
                title={action.blocked ?? action.caution}
                onClick={() => perform.move(player, action)}
              >
                {action.label}
              </SportButton>
            ))}
            {list && (
              <SportButton
                size="xs"
                variant="secondary"
                disabled={busy || Boolean(list.blocked)}
                title={list.blocked ?? list.caution}
                onClick={() => perform.move(player, list)}
              >
                {list.label}
              </SportButton>
            )}
          </div>
          {[...refusals, ...cautions].map((text) => (
            <p key={text} className="text-xs text-(--text-muted)">
              {text}
            </p>
          ))}

          {!view.installed ? (
            <p className="text-xs text-(--text-muted)">
              Trade block: not turned on for the league yet.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-(--text-muted)">
                <span className="shrink-0">Trade block note</span>
                <input
                  type="text"
                  maxLength={200}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Optional: what you want back"
                  className={inputClass}
                />
              </label>
              <SportButton
                size="xs"
                variant="secondary"
                disabled={busy || (player.on_block && note.trim() === (player.block_note ?? ""))}
                onClick={() => perform.block(player, note.trim())}
              >
                {player.on_block ? "Change note" : "Put on the trade block"}
              </SportButton>
              {player.on_block && (
                <SportButton
                  size="xs"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => perform.block(player, null)}
                >
                  Take off the block
                </SportButton>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            {confirmRelease ? (
              <>
                <span className="text-xs">
                  Release {player.name} from {movementLevelLabel(player.level_id)}? His contract
                  stays on your books.
                </span>
                <SportButton
                  size="xs"
                  variant="danger"
                  disabled={busy}
                  onClick={() => perform.release(player)}
                >
                  Release him
                </SportButton>
                <SportButton
                  size="xs"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => setConfirmRelease(false)}
                >
                  Keep him
                </SportButton>
              </>
            ) : (
              <SportButton
                size="xs"
                variant="danger"
                disabled={busy}
                onClick={() => setConfirmRelease(true)}
              >
                Release
              </SportButton>
            )}
          </div>
        </div>
      )}
    </li>
  );
};

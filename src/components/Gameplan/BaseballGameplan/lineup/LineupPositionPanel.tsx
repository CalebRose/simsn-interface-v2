import { FC, useState } from "react";
import {
  Player,
  PlayerRatings,
  Ptype,
} from "../../../../models/baseball/baseballModels";
import {
  DefenseAssignment,
  LineupRole,
  PositionCode,
  VsHand,
} from "../../../../models/baseball/baseballGameplanModels";
import { FamiliarityPosition } from "../../../../models/baseball/baseballPracticeModels";
import {
  PlanIssue,
  assignmentExtras,
  depthAt,
} from "../../../../_utility/baseballLineupPlan";
import { resolveDisplayValue } from "../../../../_utility/baseballHelpers";
import {
  SportButton,
  SportChip,
  SportPanel,
  SportSegmented,
} from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import {
  BATTING_DISPLAY_ATTRS,
  DEFENSE_DISPLAY_ATTRS,
  LineupRoleDescriptions,
  LineupRoleOptions,
  PositionDisplayMap,
  PositionShortMap,
} from "../BaseballGameplanConstants";
import {
  FamiliarityMark,
  InjuryMark,
  Rating,
  Stamina,
  isEstimated,
  positionRating,
} from "./lineupDisplay";

type TypeFilter = "position" | "pitchers" | "all";
type Columns = "fielding" | "batting";

const ROLE_LABELS: Record<string, string> = Object.fromEntries(
  LineupRoleOptions.map((option) => [option.value, option.label]),
);

const ORDER_SLOTS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const WEIGHT_STEP = 0.5;
const WEIGHT_MAX = 10;

const fieldClass =
  "h-8 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)";

const playerName = (player: Player | undefined): string =>
  player ? `${player.firstname} ${player.lastname}` : "Unknown player";

interface LineupPositionPanelProps {
  position: PositionCode;
  plan: DefenseAssignment[];
  /** Everyone on the level's roster. */
  players: Player[];
  playersById: Map<number, Player>;
  /** Every position each player is listed at. */
  booked: Map<number, PositionCode[]>;
  issues: PlanIssue[];
  familiarityAt: (
    playerId: number,
    positionCode: string,
  ) => FamiliarityPosition | null | undefined;
  intensity: number;
  onAdd: (playerId: number) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onUpdate: (index: number, patch: Partial<DefenseAssignment>) => void;
}

interface DepthRowProps {
  row: DefenseAssignment;
  index: number;
  count: number;
  position: PositionCode;
  player: Player | undefined;
  problems: string[];
  familiarity: FamiliarityPosition | null | undefined;
  intensity: number;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  onUpdate: (patch: Partial<DefenseAssignment>) => void;
}

/** One row of a depth chart: the player, when he plays, and his finer settings. */
const DepthRow: FC<DepthRowProps> = ({
  row,
  index,
  count,
  position,
  player,
  problems,
  familiarity,
  intensity,
  onRemove,
  onMove,
  onUpdate,
}) => {
  const [open, setOpen] = useState(false);
  const extras = assignmentExtras(row, ROLE_LABELS);
  const name = playerName(player);
  const detailsId = `depth-${position}-${index}-details`;
  return (
    <li className="border-b border-(--sport-divider) px-3 py-2 last:border-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span
          className="w-4 text-center text-sm font-semibold tabular-nums text-(--text-muted)"
          title={index === 0 ? "First choice" : `Choice ${index + 1}`}
        >
          {index + 1}
        </span>
        <span className="min-w-0 flex-1 basis-40 text-left text-sm">
          {row.player_id > 0 ? (
            <BaseballPlayerLink playerId={row.player_id} name={name} />
          ) : (
            <span className="text-(--accent-error)">No player chosen</span>
          )}
          {player && (
            <span className="ml-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 align-middle text-xs text-(--text-muted)">
              <span title="Bats">B: {player.bat_hand ?? "–"}</span>
              <span>
                {PositionShortMap[position]}{" "}
                <Rating
                  value={positionRating(player, position)}
                  estimated={isEstimated(player)}
                  classes="font-semibold"
                />
              </span>
              {position !== "dh" && familiarity !== undefined && (
                <span className="inline-flex items-center gap-1">
                  Familiarity with {PositionShortMap[position]}
                  <FamiliarityMark familiarity={familiarity} intensity={intensity} />
                </span>
              )}
              <Stamina player={player} />
              <InjuryMark player={player} />
            </span>
          )}
        </span>
        <SportSegmented<VsHand>
          label={`When ${name} plays`}
          options={[
            ["both", "Every game"],
            ["R", "vs RHP"],
            ["L", "vs LHP"],
          ]}
          value={row.vs_hand}
          onChange={(value) => onUpdate({ vs_hand: value })}
        />
        <span className="ml-auto inline-flex items-center gap-1">
          <SportButton
            size="xs"
            variant="secondary"
            aria-label={`Move ${name} up`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            ↑
          </SportButton>
          <SportButton
            size="xs"
            variant="secondary"
            aria-label={`Move ${name} down`}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            ↓
          </SportButton>
          <SportButton
            size="xs"
            variant="secondary"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen((current) => !current)}
          >
            {open ? "Hide details" : "Details"}
          </SportButton>
          <SportButton
            size="xs"
            variant="danger"
            aria-label={`Remove ${name} from ${PositionDisplayMap[position]}`}
            onClick={onRemove}
          >
            Remove
          </SportButton>
        </span>
      </div>
      {(extras.length > 0 || problems.length > 0) && (
        <div className="mt-1 flex flex-wrap items-center gap-1 pl-7">
          {extras.map((extra) => (
            <SportChip key={extra}>{extra}</SportChip>
          ))}
          {problems.map((problem) => (
            <span
              key={problem}
              className="text-xs font-semibold text-(--accent-error)"
            >
              {problem}
            </span>
          ))}
        </div>
      )}
      {open && (
        <div
          id={detailsId}
          className="mt-2 grid gap-3 rounded-lg bg-(--sport-surface-2)/50 p-3 text-left sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1 text-xs text-(--text-muted)">
            Batting role
            <select
              className={fieldClass}
              value={row.lineup_role}
              onChange={(event) =>
                onUpdate({ lineup_role: event.target.value as LineupRole })
              }
            >
              {LineupRoleOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <span>
              {LineupRoleDescriptions[row.lineup_role] ??
                "Where the engine tends to bat him."}
            </span>
          </label>
          <fieldset className="flex flex-col gap-1 text-xs text-(--text-muted)">
            <legend className="mb-1">Batting order range</legend>
            <span className="flex items-center gap-2">
              <select
                aria-label="Earliest batting slot"
                className={fieldClass}
                value={row.min_order ?? ""}
                onChange={(event) =>
                  onUpdate({
                    min_order: event.target.value
                      ? Number(event.target.value)
                      : null,
                  })
                }
              >
                <option value="">Any</option>
                {ORDER_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
              to
              <select
                aria-label="Latest batting slot"
                className={fieldClass}
                value={row.max_order ?? ""}
                onChange={(event) =>
                  onUpdate({
                    max_order: event.target.value
                      ? Number(event.target.value)
                      : null,
                  })
                }
              >
                <option value="">Any</option>
                {ORDER_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </span>
            <span>
              Players with a range are placed first, tightest range first.
            </span>
          </fieldset>
          <div className="flex flex-col gap-1 text-xs text-(--text-muted)">
            Playing-time weight
            <span className="flex items-center gap-2">
              <SportButton
                size="xs"
                variant="secondary"
                aria-label="Lower the weight"
                disabled={row.target_weight <= WEIGHT_STEP}
                onClick={() =>
                  onUpdate({
                    target_weight: Math.max(
                      WEIGHT_STEP,
                      row.target_weight - WEIGHT_STEP,
                    ),
                  })
                }
              >
                −
              </SportButton>
              <span className="w-8 text-center text-sm font-semibold tabular-nums text-(--text-primary)">
                {row.target_weight}
              </span>
              <SportButton
                size="xs"
                variant="secondary"
                aria-label="Raise the weight"
                disabled={row.target_weight >= WEIGHT_MAX}
                onClick={() =>
                  onUpdate({
                    target_weight: Math.min(
                      WEIGHT_MAX,
                      row.target_weight + WEIGHT_STEP,
                    ),
                  })
                }
              >
                +
              </SportButton>
            </span>
            <span>
              His share of the starts here against the others listed: 2 and 1
              split about two starts to one.
            </span>
          </div>
          <div className="flex flex-col gap-1 text-xs text-(--text-muted)">
            Force start
            <SportSegmented<"no" | "yes">
              label="Force start"
              options={[
                ["no", "Off"],
                ["yes", "On"],
              ]}
              value={row.locked ? "yes" : "no"}
              onChange={(value) => onUpdate({ locked: value === "yes" })}
            />
            <span>
              Ties him to this position: it is filled first, and he is not
              moved elsewhere. Needed for a pitcher to play the field.
            </span>
          </div>
        </div>
      )}
    </li>
  );
};

/**
 * One position: its depth chart, and everyone who could be added to it,
 * best first, with what a coach needs to choose between them.
 */
export const LineupPositionPanel: FC<LineupPositionPanelProps> = ({
  position,
  plan,
  players,
  playersById,
  booked,
  issues,
  familiarityAt,
  intensity,
  onAdd,
  onRemove,
  onMove,
  onUpdate,
}) => {
  const [type, setType] = useState<TypeFilter>("position");
  const [columns, setColumns] = useState<Columns>("fielding");
  const [hideAssigned, setHideAssigned] = useState(false);
  const [search, setSearch] = useState("");

  const depth = depthAt(plan, position);
  const here = new Set(depth.map((row) => row.player_id));
  const needle = search.trim().toLowerCase();
  const candidates = players
    .filter((player) => {
      if (here.has(player.id)) return false;
      if (type === "position" && player.ptype === Ptype.Pitcher) return false;
      if (type === "pitchers" && player.ptype !== Ptype.Pitcher) return false;
      if (hideAssigned && booked.has(player.id)) return false;
      return (
        !needle ||
        `${player.firstname} ${player.lastname}`.toLowerCase().includes(needle)
      );
    })
    .sort(
      (a, b) =>
        (resolveDisplayValue(positionRating(b, position)).sortValue ?? -1) -
          (resolveDisplayValue(positionRating(a, position)).sortValue ?? -1) ||
        a.lastname.localeCompare(b.lastname),
    );
  // The position's own rating is its own column, so the detail columns skip it.
  const detailColumns =
    columns === "fielding" && position !== "dh"
      ? (DEFENSE_DISPLAY_ATTRS[position] ?? []).slice(1)
      : BATTING_DISPLAY_ATTRS;
  const anyEstimated = candidates.some(isEstimated);

  return (
    <div className="flex flex-col gap-2">
      <SportPanel
        title={`${PositionDisplayMap[position]} · depth chart`}
      >
        {depth.length === 0 ? (
          <SportEmpty>
            Nobody is listed here, so the engine starts the best available
            player by rating. Add a player below to choose for yourself.
          </SportEmpty>
        ) : (
          <>
            <p className="px-3 pb-1 text-left text-xs text-(--text-muted)">
              In order of preference. A player who is too tired or hurt is
              skipped for the next one.
            </p>
            <ol>
              {depth.map((row, index) => (
                <DepthRow
                  // Rows have no id of their own until saved; position and
                  // order identify one while it is on screen.
                  key={`${position}-${index}-${row.player_id}`}
                  row={row}
                  index={index}
                  count={depth.length}
                  position={position}
                  player={playersById.get(row.player_id)}
                  problems={issues
                    .filter(
                      (issue) =>
                        issue.position === position && issue.index === index,
                    )
                    .map((issue) => issue.message)}
                  familiarity={
                    row.player_id > 0
                      ? familiarityAt(row.player_id, position)
                      : undefined
                  }
                  intensity={intensity}
                  onRemove={() => onRemove(index)}
                  onMove={(direction) => onMove(index, direction)}
                  onUpdate={(patch) => onUpdate(index, patch)}
                />
              ))}
            </ol>
          </>
        )}
      </SportPanel>

      <SportPanel
        title={`Add to ${PositionDisplayMap[position]} · ${candidates.length} available`}
        actions={
          <SportSegmented<Columns>
            label="Ratings shown"
            options={[
              ["fielding", "Fielding"],
              ["batting", "Batting"],
            ]}
            value={position === "dh" ? "batting" : columns}
            onChange={setColumns}
          />
        }
      >
        <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
          <SportSegmented<TypeFilter>
            label="Players listed"
            options={[
              ["position", "Position players"],
              ["pitchers", "Pitchers"],
              ["all", "Everyone"],
            ]}
            value={type}
            onChange={setType}
          />
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-(--text-primary)">
            <input
              type="checkbox"
              checked={hideAssigned}
              onChange={(event) => setHideAssigned(event.target.checked)}
            />
            Hide players already in the plan
          </label>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search player"
            aria-label="Search player"
            className={`${fieldClass} w-full placeholder:text-(--text-muted) sm:w-40`}
          />
        </div>
        {candidates.length === 0 ? (
          <SportEmpty>No players match these filters.</SportEmpty>
        ) : (
          <div className="max-h-[28rem] overflow-auto">
            <table data-keep-table className={`${sportTableClass} min-w-[560px]`}>
              <thead className={`${sportHeadClass} sticky top-0 z-[2] bg-(--sport-surface)`}>
                <tr>
                  <th scope="col" className={sportCell}>
                    Player
                  </th>
                  <th scope="col" className={sportCell} title="Bats">
                    B
                  </th>
                  <th
                    scope="col"
                    className={`${sportCell} text-right`}
                    title={`Rating at ${PositionDisplayMap[position]}`}
                  >
                    {PositionShortMap[position]}
                  </th>
                  {position !== "dh" && (
                    <th
                      scope="col"
                      className={sportCell}
                      title={`How ready he is to field ${PositionDisplayMap[position]} at this level`}
                    >
                      Familiarity with {PositionDisplayMap[position]}
                    </th>
                  )}
                  {detailColumns.map((column) => (
                    <th
                      key={String(column.key)}
                      scope="col"
                      className={`${sportCell} text-right`}
                    >
                      {column.label}
                    </th>
                  ))}
                  <th scope="col" className={sportCell}>
                    Stamina
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    Add
                  </th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((player) => {
                  const estimated = isEstimated(player);
                  const elsewhere = booked.get(player.id) ?? [];
                  return (
                    <tr key={player.id} className={sportRowClass}>
                      <td className={`${sportCell} ${sportStickyCell}`}>
                        <BaseballPlayerLink
                          playerId={player.id}
                          name={playerName(player)}
                        />
                        <span className="ml-1.5 inline-flex items-center gap-1 align-middle">
                          {player.listed_position && (
                            <span
                              className="text-xs text-(--text-muted)"
                              title="Listed position"
                            >
                              {player.listed_position}
                            </span>
                          )}
                          {elsewhere.length > 0 && (
                            <span
                              title={`Already listed at ${elsewhere.map((code) => PositionDisplayMap[code]).join(", ")}`}
                            >
                              <SportChip>
                                In plan:{" "}
                                {elsewhere
                                  .map((code) => PositionShortMap[code])
                                  .join(", ")}
                              </SportChip>
                            </span>
                          )}
                          <InjuryMark player={player} />
                        </span>
                      </td>
                      <td className={sportCell}>{player.bat_hand ?? "–"}</td>
                      <td className={`${sportNum} font-semibold`}>
                        <Rating
                          value={positionRating(player, position)}
                          estimated={estimated}
                        />
                      </td>
                      {position !== "dh" && (
                        <td className={sportCell}>
                          <FamiliarityMark
                            familiarity={familiarityAt(player.id, position)}
                            intensity={intensity}
                          />
                        </td>
                      )}
                      {detailColumns.map((column) => (
                        <td key={String(column.key)} className={sportNum}>
                          <Rating
                            value={
                              player.ratings?.[
                                column.key as keyof PlayerRatings
                              ] ?? null
                            }
                            estimated={estimated}
                          />
                        </td>
                      ))}
                      <td className={sportCell}>
                        <Stamina player={player} />
                      </td>
                      <td className={`${sportCell} text-right`}>
                        <SportButton
                          size="xs"
                          aria-label={`Add ${playerName(player)} to ${PositionDisplayMap[position]}`}
                          onClick={() => onAdd(player.id)}
                        >
                          Add
                        </SportButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {anyEstimated && (
          <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
            Ratings with a dotted underline are your scouts&apos; estimates.
          </p>
        )}
      </SportPanel>
    </div>
  );
};

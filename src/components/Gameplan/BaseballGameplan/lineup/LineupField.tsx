import { FC } from "react";
import { Player } from "../../../../models/baseball/baseballModels";
import {
  DefenseAssignment,
  PositionCode,
} from "../../../../models/baseball/baseballGameplanModels";
import { FamiliarityPosition } from "../../../../models/baseball/baseballPracticeModels";
import {
  depthAt,
  firstChoice,
  isPlatooned,
} from "../../../../_utility/baseballLineupPlan";
import {
  PositionDisplayMap,
  PositionShortMap,
} from "../BaseballGameplanConstants";
import {
  FamiliarityMark,
  Rating,
  isEstimated,
  positionRating,
} from "./lineupDisplay";

// Where each fielder stands, as a share of the field's width and height.
// The middle infielders play deeper than the corners, which also keeps four
// spots from crowding one line on a phone.
const SPOTS: Array<{ position: PositionCode; left: number; top: number }> = [
  { position: "lf", left: 17, top: 21 },
  { position: "cf", left: 50, top: 10 },
  { position: "rf", left: 83, top: 21 },
  { position: "ss", left: 34, top: 43 },
  { position: "sb", left: 66, top: 43 },
  { position: "tb", left: 19, top: 62 },
  { position: "fb", left: 81, top: 62 },
  { position: "c", left: 50, top: 87 },
];

interface LineupFieldProps {
  plan: DefenseAssignment[];
  playersById: Map<number, Player>;
  selected: PositionCode;
  onSelect: (position: PositionCode) => void;
  /** Positions with something to fix before the plan can be saved. */
  flagged: Set<PositionCode>;
  familiarityAt: (
    playerId: number,
    positionCode: string,
  ) => FamiliarityPosition | null | undefined;
  intensity: number;
}

interface SpotProps extends Omit<LineupFieldProps, "onSelect" | "selected"> {
  position: PositionCode;
  active: boolean;
  onSelect: () => void;
}

const lastName = (player: Player | undefined): string =>
  player ? player.lastname : "Unknown player";

/** One position on the field: who starts there, and how many are behind him. */
const Spot: FC<SpotProps> = ({
  position,
  active,
  onSelect,
  plan,
  playersById,
  flagged,
  familiarityAt,
  intensity,
}) => {
  const depth = depthAt(plan, position).filter((row) => row.player_id > 0);
  const versusRight = firstChoice(plan, position, "R");
  const versusLeft = firstChoice(plan, position, "L");
  const platoon = isPlatooned(plan, position);
  const lead = versusRight ?? versusLeft;
  const leadPlayer = lead ? playersById.get(lead.player_id) : undefined;
  const others = new Set(depth.map((row) => row.player_id));
  if (versusRight) others.delete(versusRight.player_id);
  if (platoon && versusLeft) others.delete(versusLeft.player_id);
  const hasProblem = flagged.has(position);

  const line = (
    row: DefenseAssignment | null,
    hand: "L" | "R" | null,
  ) => {
    const player = row ? playersById.get(row.player_id) : undefined;
    return (
      <span className="flex w-full items-center justify-center gap-1">
        {hand && (
          <span className="text-[0.6rem] font-normal text-(--text-muted)">
            v{hand}
          </span>
        )}
        {row ? (
          <>
            {position !== "dh" && (
              <FamiliarityMark
                familiarity={familiarityAt(row.player_id, position)}
                intensity={intensity}
                variant="dot"
              />
            )}
            <span className="truncate">{lastName(player)}</span>
            {player && (
              <Rating
                value={positionRating(player, position)}
                estimated={isEstimated(player)}
                classes="text-[0.7rem]"
              />
            )}
          </>
        ) : (
          <span className="font-normal text-(--text-muted)">Auto</span>
        )}
      </span>
    );
  };

  const summary = lead
    ? platoon
      ? `${lastName(versusRight ? playersById.get(versusRight.player_id) : undefined)} against right-handers, ${versusLeft ? lastName(playersById.get(versusLeft.player_id)) : "the engine's pick"} against left-handers`
      : lastName(leadPlayer)
    : "left to the engine";

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${PositionDisplayMap[position]}: ${summary}${hasProblem ? ". Needs attention" : ""}`}
      onClick={onSelect}
      className={`flex w-full flex-col items-center rounded-lg border-2 px-1.5 py-1 text-xs font-semibold leading-tight text-(--text-primary) transition-colors hover:border-(--accent-primary) ${
        active
          ? "border-(--accent-primary) bg-(--sport-surface) [box-shadow:var(--sport-shadow)]"
          : hasProblem
            ? "border-(--accent-error) bg-(--sport-surface)"
            : "border-transparent bg-(--sport-surface) [box-shadow:var(--sport-shadow)]"
      }`}
    >
      <span className="flex items-center gap-1 text-[0.65rem] uppercase tracking-wider text-(--text-muted)">
        {PositionShortMap[position]}
        {others.size > 0 && (
          <span
            className="rounded bg-(--sport-surface-2) px-1 normal-case tracking-normal"
            title={`${others.size} more in the depth chart`}
          >
            +{others.size}
          </span>
        )}
      </span>
      {platoon ? (
        <>
          {line(versusRight, "R")}
          {line(versusLeft, "L")}
        </>
      ) : (
        line(lead, null)
      )}
    </button>
  );
};

/**
 * The team's defensive alignment: every position where it stands on the
 * field, with the designated hitter beside it. Selecting a position opens
 * its depth chart.
 */
export const LineupField: FC<LineupFieldProps> = (props) => {
  const { selected, onSelect, ...rest } = props;
  return (
    <div>
      <div className="relative mx-auto aspect-[10/9] w-full max-w-[34rem]">
        {/* The field itself: an outfield fan and the infield diamond, in the
            theme's colours with a faint grass tint. Decorative. */}
        <svg
          viewBox="0 0 100 90"
          aria-hidden
          className="absolute inset-0 h-full w-full"
        >
          <path
            d="M50 86 L4 34 A62 62 0 0 1 96 34 Z"
            fill="color-mix(in srgb, var(--accent-success) 12%, var(--sport-surface-2))"
          />
          <path
            d="M50 84 L24 55 L50 30 L76 55 Z"
            fill="color-mix(in srgb, var(--accent-warning) 12%, var(--sport-surface-2))"
          />
          <path
            d="M50 86 L4 34 M50 86 L96 34"
            stroke="var(--sport-divider)"
            strokeWidth="0.6"
            fill="none"
          />
          {[
            [50, 84],
            [24, 55],
            [50, 30],
            [76, 55],
          ].map(([x, y]) => (
            <rect
              key={`${x}-${y}`}
              x={x - 1.3}
              y={y - 1.3}
              width="2.6"
              height="2.6"
              transform={`rotate(45 ${x} ${y})`}
              fill="var(--sport-surface)"
              stroke="var(--sport-divider)"
              strokeWidth="0.4"
            />
          ))}
          <circle
            cx="50"
            cy="58"
            r="2.2"
            fill="var(--sport-surface)"
            stroke="var(--sport-divider)"
            strokeWidth="0.4"
          />
        </svg>
        {SPOTS.map(({ position, left, top }) => (
          <div
            key={position}
            className="absolute w-[27%] -translate-x-1/2 -translate-y-1/2 sm:w-[24%]"
            style={{ left: `${left}%`, top: `${top}%` }}
          >
            <Spot
              {...rest}
              position={position}
              active={selected === position}
              onSelect={() => onSelect(position)}
            />
          </div>
        ))}
      </div>
      <div className="mx-auto mt-2 flex max-w-[34rem] items-center gap-2 px-1">
        <div className="w-[40%] sm:w-[30%]">
          <Spot
            {...rest}
            position="dh"
            active={selected === "dh"}
            onSelect={() => onSelect("dh")}
          />
        </div>
        <p className="flex-1 text-left text-xs text-(--text-muted)">
          The designated hitter bats only at levels that play with one. A
          pitcher can bat here only if you list him.
        </p>
      </div>
    </div>
  );
};

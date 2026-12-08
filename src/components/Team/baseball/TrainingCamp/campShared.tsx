import { FC, ReactNode, useState } from "react";
import { displayLevelFromId } from "../../../../_utility/baseballHelpers";
import { CampIntensity, CampRisk, campOddsText, campRisk } from "../../../../_utility/baseballCamp";
import {
  FamiliarityPosition,
  FamiliarityPositionCode,
  PracticeOption,
} from "../../../../models/baseball/baseballPracticeModels";
import { BaseballTeam } from "../../../../models/baseball/baseballModels";
import { SportButton, SportPanel, SportSegmented } from "../../../Common/SportKit";
import { sportCell, sportStickyCell } from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";

// Pieces the Spring Training and Practice boards share: the player cell, the
// level heading, the selects, and setting many players at once.

export type CampKind = "all" | "hitters" | "pitchers";

export interface CampFilter {
  /** Null shows every level. */
  level: number | null;
  kind: CampKind;
}

interface FilterablePlayer {
  name: string;
  level: number;
  ptype: "Pitcher" | "Position";
}

/** The players a filter leaves, top level first, hitters before pitchers. */
export const filterCampPlayers = <P extends FilterablePlayer>(
  players: P[],
  filter: CampFilter,
): P[] =>
  players
    .filter(
      (player) =>
        (filter.level === null || player.level === filter.level) &&
        (filter.kind === "all" ||
          (filter.kind === "pitchers") === (player.ptype === "Pitcher")),
    )
    .sort(
      (a, b) =>
        b.level - a.level ||
        Number(a.ptype === "Pitcher") - Number(b.ptype === "Pitcher") ||
        a.name.localeCompare(b.name),
    );

export const campSelectClass =
  "h-9 w-full min-w-40 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary) disabled:cursor-not-allowed disabled:opacity-50";

/** A select in the bulk panel: as wide as its choices, not the cell. */
export const campBulkSelectClass =
  "h-9 min-w-40 max-w-full rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary) disabled:cursor-not-allowed disabled:opacity-50";

export const CampPlayerCell: FC<{
  playerId: number;
  name: string;
  age: number;
  ptype: "Pitcher" | "Position";
  teamId?: number | null;
}> = ({ playerId, name, age, ptype, teamId }) => (
  <td className={`${sportCell} ${sportStickyCell}`}>
    <span className="flex flex-col items-start">
      <BaseballPlayerLink playerId={playerId} name={name} teamId={teamId} />
      <span className="pl-[2.125rem] text-xs text-(--text-muted)">
        {ptype === "Pitcher" ? "Pitcher" : "Position"} · age {age}
      </span>
    </span>
  </td>
);

/** The row that starts a level's players in an organisation-wide table. */
export const CampLevelHeading: FC<{
  level: number;
  team: BaseballTeam | undefined;
  columns: number;
  children?: ReactNode;
}> = ({ level, team, columns, children }) => (
  <tr className="bg-(--sport-surface-2)">
    <th scope="rowgroup" colSpan={columns} className="px-3 py-1.5 text-left text-sm">
      <span className="font-semibold">{displayLevelFromId(level)}</span>
      {team && (
        <span className="ml-2 font-normal text-(--text-muted)">
          {team.team_full_name}
        </span>
      )}
      {children && (
        <span className="ml-2 text-xs font-normal text-(--text-muted)">
          {children}
        </span>
      )}
    </th>
  </tr>
);

interface PositionSelectProps {
  ariaLabel: string;
  /** What the empty choice is called: "No drill", "Automatic". */
  emptyLabel: string;
  options: PracticeOption[];
  /** The player's familiarity, to say how ready he is at each position. */
  familiarity: FamiliarityPosition[];
  value: FamiliarityPositionCode | null;
  disabled?: boolean;
  onChange: (value: FamiliarityPositionCode | null) => void;
}

/** A position to work at, each with the player's present tier there. */
export const PositionSelect: FC<PositionSelectProps> = ({
  ariaLabel,
  emptyLabel,
  options,
  familiarity,
  value,
  disabled = false,
  onChange,
}) => (
  <select
    aria-label={ariaLabel}
    className={campSelectClass}
    value={value ?? ""}
    disabled={disabled}
    onChange={(event) =>
      onChange((event.target.value || null) as FamiliarityPositionCode | null)
    }
  >
    <option value="">{emptyLabel}</option>
    {options.map((option) => {
      const known = familiarity.find(
        (position) => position.position_code === option.position_code,
      );
      return (
        <option key={option.position_code} value={option.position_code}>
          {option.label} · {known?.tier ?? "Unfamiliar"}
        </option>
      );
    })}
  </select>
);

// ─── Intensity, coloured by its odds ────────────────────────────────────────

interface IntensityOption {
  intensity: CampIntensity;
  steps_up: number;
  steps_down: number;
  backfire_pct: number;
}

/** The colours of a risk: green for none, amber for some, red for coin-flip or worse. */
export const RISK_TONE: Record<CampRisk, { on: string; off: string; card: string; text: string }> = {
  none: {
    on: "bg-(--accent-success) text-white hover:bg-(--accent-success)",
    off: "text-(--accent-success)",
    card: "border-(--accent-success) bg-(--accent-success)/10",
    text: "text-(--accent-success)",
  },
  some: {
    on: "bg-(--accent-warning) text-white hover:bg-(--accent-warning)",
    off: "text-(--accent-warning)",
    card: "border-(--accent-warning) bg-(--accent-warning)/10",
    text: "text-(--accent-warning)",
  },
  high: {
    on: "bg-(--accent-error) text-white hover:bg-(--accent-error)",
    off: "text-(--accent-error)",
    card: "border-(--accent-error) bg-(--accent-error)/10",
    text: "text-(--accent-error)",
  },
};

export const INTENSITY_LABEL: Record<CampIntensity, string> = {
  regular: "Regular",
  intense: "Intense",
  max: "Max",
};

/**
 * Choose an intensity: each coloured by how likely it is to backfire, with
 * its odds on hover. "Leave as is" is offered when `keepLabel` is given.
 */
export const IntensityPicker = <K extends CampIntensity | "keep">({
  label,
  options,
  value,
  onChange,
  disabledReason,
  keepLabel,
}: {
  label: string;
  options: IntensityOption[];
  value: K;
  onChange: (value: K) => void;
  /** Why it cannot be changed, when it cannot. */
  disabledReason?: string;
  keepLabel?: string;
}) => (
  <div
    role="radiogroup"
    aria-label={label}
    className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-lg bg-(--sport-surface-2) p-0.5"
  >
    {keepLabel && (
      <button
        type="button"
        role="radio"
        aria-checked={value === "keep"}
        disabled={Boolean(disabledReason)}
        title={disabledReason}
        onClick={() => onChange("keep" as K)}
        className={`shrink-0 whitespace-nowrap rounded-md border-0 px-2.5 py-1 text-xs transition-colors hover:border-0 disabled:opacity-40 sm:text-sm ${
          value === "keep"
            ? "bg-(--sport-surface) font-semibold text-(--text-primary) [box-shadow:var(--sport-shadow)] hover:bg-(--sport-surface)"
            : "bg-transparent text-(--text-muted) hover:bg-transparent hover:text-(--text-primary)"
        }`}
      >
        {keepLabel}
      </button>
    )}
    {options.map((option) => {
      const active = option.intensity === value;
      const tone = RISK_TONE[campRisk(option)];
      return (
        <button
          key={option.intensity}
          type="button"
          role="radio"
          aria-checked={active}
          disabled={Boolean(disabledReason)}
          title={disabledReason ?? campOddsText(option)}
          onClick={() => onChange(option.intensity as K)}
          className={`shrink-0 whitespace-nowrap rounded-md border-0 px-2.5 py-1 text-xs transition-colors hover:border-0 disabled:opacity-40 sm:text-sm ${
            active
              ? `font-semibold [box-shadow:var(--sport-shadow)] ${tone.on}`
              : `bg-transparent hover:bg-transparent hover:underline ${tone.off}`
          }`}
        >
          {INTENSITY_LABEL[option.intensity]}
        </button>
      );
    })}
  </div>
);

// ─── Setting many players at once ───────────────────────────────────────────

/** Which players a bulk change reaches. Null level is the whole organisation. */
export type BulkScope = CampFilter;

/**
 * A panel for setting many players at once: who it reaches (the
 * organisation or one of its teams, and which players), the choices the
 * board offers, and the button that applies them as unsaved changes.
 */
export const BulkPanel: FC<{
  isCollege: boolean;
  levels: number[];
  teamByLevel: Map<number, BaseballTeam>;
  scope: BulkScope;
  onScopeChange: (scope: BulkScope) => void;
  /** How many players the scope reaches now. */
  reach: number;
  disabled?: boolean;
  /** Said under the choices: what applying does. */
  note: ReactNode;
  onApply: () => void;
  /** Further actions beside Apply. */
  extra?: ReactNode;
  children: ReactNode;
}> = ({
  isCollege,
  levels,
  teamByLevel,
  scope,
  onScopeChange,
  reach,
  disabled = false,
  note,
  onApply,
  extra,
  children,
}) => {
  const [open, setOpen] = useState(true);
  return (
    <SportPanel
      title="Set many players at once"
      actions={
        <SportButton
          size="xs"
          variant="secondary"
          aria-expanded={open}
          onClick={() => setOpen((shown) => !shown)}
        >
          {open ? "Hide" : "Show"}
        </SportButton>
      }
    >
      {open && (
        <div className="flex flex-col gap-3 px-3 pb-3 text-left">
          <div className="flex flex-wrap items-end gap-3">
            {!isCollege && levels.length > 1 && (
              <label className="flex flex-col gap-1 text-xs text-(--text-muted)">
                Apply to
                <select
                  className={campBulkSelectClass}
                  value={scope.level ?? 0}
                  onChange={(event) =>
                    onScopeChange({ ...scope, level: Number(event.target.value) || null })
                  }
                >
                  <option value={0}>The whole organization</option>
                  {levels.map((level) => (
                    <option key={level} value={level}>
                      {displayLevelFromId(level)}
                      {teamByLevel.get(level) ? ` · ${teamByLevel.get(level)?.team_full_name}` : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="flex flex-col gap-1 text-xs text-(--text-muted)">
              Players
              <SportSegmented<CampKind>
                label="Players to apply to"
                options={[
                  ["all", "Everyone"],
                  ["hitters", "Position"],
                  ["pitchers", "Pitchers"],
                ]}
                value={scope.kind}
                onChange={(kind) => onScopeChange({ ...scope, kind })}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">{children}</div>
          <div className="flex flex-wrap items-center gap-2">
            <SportButton size="sm" disabled={disabled || reach === 0} onClick={onApply}>
              Apply to {reach} player{reach === 1 ? "" : "s"}
            </SportButton>
            {extra}
          </div>
          <p className="text-xs text-(--text-muted)">{note}</p>
        </div>
      )}
    </SportPanel>
  );
};

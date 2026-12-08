import { FC, ReactNode } from "react";
import { SportButton, SportPanel, SportSegmented } from "../../Common/SportKit";

// The controls every gameplan section is built from, so a choice, a number
// and a save look and behave the same wherever they appear.

interface GameplanSaveBarProps {
  dirty: boolean;
  saving: boolean;
  /** Why the section cannot be saved yet, if it cannot. */
  problem?: string | null;
  /** Said instead of "Unsaved changes", for a count of what is unsaved. */
  dirtyLabel?: string;
  saveLabel: string;
  resetLabel?: string;
  onReset: () => void;
  onSave: () => void;
  /** Extra actions, shown before Reset. */
  children?: ReactNode;
}

/** One save for a whole section, kept in reach while the page scrolls. */
export const GameplanSaveBar: FC<GameplanSaveBarProps> = ({
  dirty,
  saving,
  problem,
  dirtyLabel = "Unsaved changes",
  saveLabel,
  resetLabel = "Reset",
  onReset,
  onSave,
  children,
}) => (
  <div className="sticky top-0 z-[5]">
    <SportPanel>
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <span
          role="status"
          className={`text-sm font-semibold ${dirty ? "text-(--accent-warning)" : "text-(--text-muted)"}`}
        >
          {dirty ? dirtyLabel : "All changes saved"}
        </span>
        {problem && (
          <span className="text-sm text-(--accent-error)">{problem}</span>
        )}
        <span className="ml-auto inline-flex flex-wrap items-center gap-1.5">
          {children}
          <SportButton
            size="sm"
            variant="secondary"
            disabled={!dirty || saving}
            title="Back to what was last saved"
            onClick={onReset}
          >
            {resetLabel}
          </SportButton>
          <SportButton
            size="sm"
            variant="success"
            disabled={!dirty || saving || Boolean(problem)}
            onClick={onSave}
          >
            {saving ? "Saving…" : saveLabel}
          </SportButton>
        </span>
      </div>
    </SportPanel>
  </div>
);

/** A setting's name with a line saying what it does, above its control. */
export const GameplanField: FC<{
  label: string;
  help?: ReactNode;
  children: ReactNode;
}> = ({ label, help, children }) => (
  <div className="flex min-w-0 flex-col gap-1 text-left">
    <span className="text-sm font-semibold text-(--text-primary)">{label}</span>
    {children}
    {help && <span className="text-xs text-(--text-muted)">{help}</span>}
  </div>
);

interface GameplanChoiceProps<K extends string> {
  label: string;
  help?: ReactNode;
  options: ReadonlyArray<{ value: string; label: string }>;
  value: K;
  onChange: (value: K) => void;
}

/** One of a few named values: an approach, a spacing, a role. */
export const GameplanChoice = <K extends string>({
  label,
  help,
  options,
  value,
  onChange,
}: GameplanChoiceProps<K>) => (
  <GameplanField label={label} help={help}>
    <SportSegmented<K>
      label={label}
      options={options.map(
        (option) => [option.value as K, option.label] as const,
      )}
      value={value}
      onChange={onChange}
    />
  </GameplanField>
);

interface GameplanNumberProps {
  label: string;
  help?: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Named values to jump to. */
  presets?: ReadonlyArray<{ label: string; value: number }>;
}

/** Keeps a number within its range, rounded to the step's precision. */
export const clampToStep = (
  value: number,
  min: number,
  max: number,
  step: number,
): number => {
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number(Math.min(max, Math.max(min, value)).toFixed(decimals));
};

/** A number with buttons either side, a field to type in, and named presets. */
export const GameplanNumber: FC<GameplanNumberProps> = ({
  label,
  help,
  value,
  min,
  max,
  step,
  onChange,
  presets,
}) => (
  <GameplanField label={label} help={help}>
    <span className="flex flex-wrap items-center gap-1.5">
      <SportButton
        size="xs"
        variant="secondary"
        aria-label={`Lower ${label}`}
        disabled={value <= min}
        onClick={() => onChange(clampToStep(value - step, min, max, step))}
      >
        −
      </SportButton>
      <input
        type="number"
        aria-label={label}
        className="h-8 w-20 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-center text-sm tabular-nums text-(--text-primary)"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const typed = Number(event.target.value);
          if (event.target.value !== "" && Number.isFinite(typed)) {
            onChange(clampToStep(typed, min, max, step));
          }
        }}
      />
      <SportButton
        size="xs"
        variant="secondary"
        aria-label={`Raise ${label}`}
        disabled={value >= max}
        onClick={() => onChange(clampToStep(value + step, min, max, step))}
      >
        +
      </SportButton>
      {presets && (
        <SportSegmented<number>
          label={`${label} presets`}
          options={presets.map(
            (preset) => [preset.value, preset.label] as const,
          )}
          value={presets.some((preset) => preset.value === value) ? value : null}
          onChange={onChange}
        />
      )}
    </span>
  </GameplanField>
);

/** The message a failed save or load should show: the API's own when it sent one. */
export const gameplanError = (cause: unknown, fallback: string): string =>
  cause instanceof Error && cause.message && cause.message !== "Failed to fetch"
    ? cause.message
    : fallback;

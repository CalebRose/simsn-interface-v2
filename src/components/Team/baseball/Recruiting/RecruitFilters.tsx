/**
 * The finder's search controls and the chips that say what is applied.
 * Every control changes the search in the address, so a search can be
 * saved, shared and come back to.
 */
import { FC, ReactNode, useEffect, useState } from "react";
import { SelectOption } from "../../../../_hooks/useSelectStyles";
import {
  FIELD_POSITIONS,
  FinderFilters,
  filterChips,
} from "../../../../_utility/baseballRecruitFinder";
import { SportButton, SportPanel, SportSegmented, SportSelect } from "../../../Common/SportKit";

const ANY = "";

/** One pick list over plain text values. */
const Pick: FC<{
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  width?: string;
  searchable?: boolean;
}> = ({ label, value, options, onChange, width = "w-36", searchable = false }) => (
  <label className="flex flex-col gap-0.5 text-left">
    <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-(--text-muted)">
      {label}
    </span>
    <div className={width}>
      <SportSelect
        aria-label={label}
        options={options}
        value={options.find((option) => option.value === value) ?? options[0]}
        onChange={(option) => {
          if (option) onChange((option as SelectOption).value);
        }}
        isSearchable={searchable}
        // The panel scrolls sideways, which would clip an open list.
        menuPortalTarget={document.body}
        menuPosition="fixed"
        styles={{ menuPortal: (base) => ({ ...base, zIndex: 60 }) }}
      />
    </div>
  </label>
);

const Check: FC<{ checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }> = ({
  checked,
  onChange,
  children,
}) => (
  <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm">
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="h-4 w-4 accent-(--accent-primary)"
    />
    {children}
  </label>
);

const STAR_OPTIONS: SelectOption[] = [
  { value: ANY, label: "Any" },
  { value: "2", label: "2 or more" },
  { value: "3", label: "3 or more" },
  { value: "4", label: "4 or more" },
  { value: "5", label: "5 only" },
];
const COMPETITION_OPTIONS: SelectOption[] = [
  { value: ANY, label: "Any" },
  { value: "0", label: "No school leading" },
  { value: "1", label: "At most 1 school" },
  { value: "2", label: "At most 2 schools" },
];
const BOARD_OPTIONS: SelectOption[] = [
  { value: "all", label: "Everyone" },
  { value: "off", label: "Not on your board" },
  { value: "on", label: "On your board" },
];
const HAND = (sides: string[]): SelectOption[] => [
  { value: ANY, label: "Any" },
  ...sides.map((side) => ({
    value: side,
    label: side === "L" ? "Left" : side === "R" ? "Right" : "Switch",
  })),
];
const POSITION_OPTIONS: SelectOption[] = [
  { value: ANY, label: "Any position" },
  ...FIELD_POSITIONS.map((position) => ({ value: position, label: position })),
];

export const RecruitFilters: FC<{
  filters: FinderFilters;
  /** Every home area in the pool. */
  areas: string[];
  /** False until the league has the pass action turned on. */
  passInstalled: boolean;
  onChange: (changes: Partial<FinderFilters>) => void;
  onReset: () => void;
}> = ({ filters, areas, passInstalled, onChange, onReset }) => {
  // The name is searched a moment after typing stops, not on every key.
  const [name, setName] = useState(filters.search);
  useEffect(() => setName(filters.search), [filters.search]);
  useEffect(() => {
    if (name.trim() === filters.search.trim()) return;
    const timer = window.setTimeout(() => onChange({ search: name.trim() }), 350);
    return () => window.clearTimeout(timer);
    // Only typing starts the wait; a new onChange each render must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const chips = filterChips(filters);
  const areaOptions: SelectOption[] = [
    { value: ANY, label: "Anywhere" },
    ...areas.map((area) => ({ value: area, label: area })),
  ];

  return (
    <SportPanel>
      <div className="flex flex-col gap-3 px-3 py-3">
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
          <SportSegmented
            options={[
              ["Position", "Position players"],
              ["Pitcher", "Pitchers"],
            ]}
            value={filters.type}
            onChange={(type) => onChange({ type })}
            label="Player type"
          />
          {filters.type === "Position" && (
            <>
              <Pick
                label="Position"
                value={filters.position ?? ANY}
                options={POSITION_OPTIONS}
                onChange={(value) => onChange({ position: value || null })}
              />
              {filters.position && (
                <SportSegmented
                  options={[
                    ["can", "Can play it"],
                    ["played", "Has played it"],
                  ]}
                  value={filters.positionMode}
                  onChange={(positionMode) => onChange({ positionMode })}
                  label={`How he knows ${filters.position}`}
                />
              )}
            </>
          )}
          <Pick
            label="Stars"
            value={filters.minStars ? String(filters.minStars) : ANY}
            options={STAR_OPTIONS}
            onChange={(value) => onChange({ minStars: Number(value) || 0 })}
            width="w-32"
          />
          {filters.type === "Position" && (
            <Pick
              label="Bats"
              value={filters.bats ?? ANY}
              options={HAND(["L", "R", "S"])}
              onChange={(value) => onChange({ bats: value || null })}
              width="w-28"
            />
          )}
          <Pick
            label="Throws"
            value={filters.throws ?? ANY}
            options={HAND(["L", "R"])}
            onChange={(value) => onChange({ throws: value || null })}
            width="w-28"
          />
          <Pick
            label="Schools on him"
            value={filters.maxCompetitors === null ? ANY : String(filters.maxCompetitors)}
            options={COMPETITION_OPTIONS}
            onChange={(value) => onChange({ maxCompetitors: value === ANY ? null : Number(value) })}
            width="w-44"
          />
          <Pick
            label="Your board"
            value={filters.board}
            options={BOARD_OPTIONS}
            onChange={(value) => onChange({ board: value as FinderFilters["board"] })}
            width="w-44"
          />
          <Pick
            label="Home area"
            value={filters.area ?? ANY}
            options={areaOptions}
            onChange={(value) => onChange({ area: value || null })}
            width="w-44"
            searchable
          />
          <label className="flex flex-col gap-0.5 text-left">
            <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-(--text-muted)">
              Name
            </span>
            <input
              type="search"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="First or last name"
              className="h-9 w-44 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Check checked={filters.openOnly} onChange={(openOnly) => onChange({ openOnly })}>
            Hide signed recruits
          </Check>
          <Check checked={filters.scoutedOnly} onChange={(scoutedOnly) => onChange({ scoutedOnly })}>
            Only those you have scouted
          </Check>
          {passInstalled && (
            <Check
              checked={filters.passed === "only"}
              onChange={(only) => onChange({ passed: only ? "only" : "hide" })}
            >
              Show the ones you passed on
            </Check>
          )}
        </div>

        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Filters applied">
            {chips.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onChange(item.clear)}
                aria-label={`Remove filter: ${item.label}`}
                className="inline-flex items-center gap-1 rounded-full border-0 bg-(--accent-primary)/15 px-2.5 py-0.5 text-xs font-semibold text-(--text-primary) hover:border-0 hover:bg-(--accent-primary)/30"
              >
                {item.label}
                <span aria-hidden>×</span>
              </button>
            ))}
            <SportButton size="xs" variant="secondary" onClick={onReset}>
              Clear all
            </SportButton>
          </div>
        )}
      </div>
    </SportPanel>
  );
};

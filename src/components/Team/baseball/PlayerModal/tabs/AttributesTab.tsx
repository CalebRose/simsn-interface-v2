import { FC, memo } from "react";
import type { VisibilityContext } from "../../../../../models/baseball/baseballModels";
import type { ScoutingPlayerResponse } from "../../../../../models/baseball/baseballScoutingModels";
import { gradeColor, ratingColor } from "../../baseballColorConfig";
import { AttrRow } from "../sections/AttrRow";
import {
  PitchBlock,
  PlayerGroupTitle,
  PlayerNote,
  PlayerPanel,
  PrecisionNote,
} from "../sections/playerPanels";
import {
  BATTING_ATTRS,
  CATCHER_ATTRS,
  FIELDING_ATTRS,
  PEER_COMPARISON_NOTE,
  PITCHING_ATTRS,
  PITCH_SUB_LABELS,
  RUNNING_ATTRS,
} from "../utils/attributeGroups";

/**
 * Whether the ratings outside a player's own role (a pitcher's bat, a
 * hitter's pitches) are laid out, or folded away behind a line to open.
 */
export type CrossRole = "shown" | "folded";

interface AttributesTabProps {
  pool?: string;
  letterGrades?: Record<string, string>;
  attributes?: Record<string, number>;
  ptype: string;
  bio: ScoutingPlayerResponse["bio"];
  visibilityContext?: VisibilityContext;
  displayFormat?: string;
  unlocked?: string[];
  crossRole?: CrossRole;
}

interface Shown {
  letterGrades?: Record<string, string>;
  attributes?: Record<string, number>;
  isHidden: boolean;
  isFuzzed: boolean;
}

const AttrGroup: FC<
  Shown & { title: string; attrs: { key: string; label: string }[] }
> = ({ title, attrs, ...shown }) => (
  <div>
    <PlayerGroupTitle>{title}</PlayerGroupTitle>
    <div className="space-y-0.5">
      {attrs.map((attr) => (
        <AttrRow key={attr.key} attrKey={attr.key} label={attr.label} {...shown} />
      ))}
    </div>
  </div>
);

const PITCH_SUBS = ["pacc", "pcntrl", "pbrk", "consist"];

const PitchCard: FC<Shown & { slot: number; pitchName: string }> = ({
  slot,
  pitchName,
  ...shown
}) => {
  const ovrKey = `pitch${slot}_ovr`;
  const ovr = shown.attributes?.[`${ovrKey}_display`] ?? shown.attributes?.[ovrKey];
  const grade = shown.letterGrades?.[ovrKey];
  return (
    <PitchBlock
      name={pitchName}
      overall={
        ovr != null ? (
          <span className={ratingColor(ovr)}>Overall {ovr.toFixed(0)}</span>
        ) : grade ? (
          <span className={gradeColor(grade)}>Overall {grade}</span>
        ) : undefined
      }
    >
      {PITCH_SUBS.map((sub) => (
        <AttrRow
          key={sub}
          attrKey={`pitch${slot}_${sub}`}
          label={PITCH_SUB_LABELS[sub] ?? sub}
          {...shown}
        />
      ))}
    </PitchBlock>
  );
};

const Pitches: FC<Shown & { slots: { slot: number; name: string }[] }> = ({
  slots,
  ...shown
}) => (
  <div className="mt-3">
    <PlayerGroupTitle>Pitches</PlayerGroupTitle>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {slots.map(({ slot, name }) => (
        <PitchCard key={slot} slot={slot} pitchName={name} {...shown} />
      ))}
    </div>
  </div>
);

/**
 * A player's ratings as the viewer's scouts have them: his own role first,
 * then (for a position player) his fielding, then the rest.
 */
export const AttributesTab: FC<AttributesTabProps> = memo(
  ({
    pool,
    letterGrades,
    attributes,
    ptype,
    bio,
    visibilityContext,
    displayFormat,
    unlocked = [],
    crossRole = "shown",
  }) => {
    const hasLetterGrades = Boolean(letterGrades && Object.keys(letterGrades).length > 0);
    const hasNumeric = Boolean(attributes && Object.keys(attributes).length > 0);
    const isHidden = displayFormat === "hidden" || (pool === "hs" && !displayFormat);
    const isPrecise =
      visibilityContext?.attributes_precise === true ||
      displayFormat === "20-80" ||
      unlocked.includes("pro_attrs_precise") ||
      unlocked.includes("draft_attrs_precise");
    const shown: Shown = { letterGrades, attributes, isHidden, isFuzzed: !isPrecise };

    if (!hasLetterGrades && !hasNumeric) {
      return isHidden ? (
        <PlayerPanel>
          <PlayerNote>
            His ratings are hidden. Use a scouting action to see them.
          </PlayerNote>
        </PlayerPanel>
      ) : null;
    }

    const isPitcher = ptype === "Pitcher";
    const primary = isPitcher
      ? [{ title: "Pitching", attrs: PITCHING_ATTRS }]
      : [
          { title: "Batting", attrs: BATTING_ATTRS },
          { title: "Running", attrs: RUNNING_ATTRS },
        ];
    const fielding = [
      { title: "Fielding", attrs: FIELDING_ATTRS },
      { title: "Catching", attrs: CATCHER_ATTRS },
    ];
    // A pitcher's fielding is compared with other pitchers', so it sits with
    // the rest of what is outside his role.
    const secondary = isPitcher
      ? [
          { title: "Batting", attrs: BATTING_ATTRS },
          { title: "Running", attrs: RUNNING_ATTRS },
          ...fielding,
        ]
      : [{ title: "Pitching", attrs: PITCHING_ATTRS }];
    const slots = [1, 2, 3, 4, 5].flatMap((slot) => {
      const name = bio[`pitch${slot}_name` as keyof typeof bio];
      return typeof name === "string" && name ? [{ slot, name }] : [];
    });

    const secondaryTitle = isPitcher ? "Batting and fielding" : "Pitching";
    const secondaryBody = (
      <>
        <PlayerNote>{PEER_COMPARISON_NOTE}</PlayerNote>
        <div className="mt-2 grid grid-cols-1 gap-3 opacity-70 sm:grid-cols-2">
          {secondary.map((group) => (
            <AttrGroup key={group.title} title={group.title} attrs={group.attrs} {...shown} />
          ))}
        </div>
        {!isPitcher && slots.length > 0 && (
          <div className="opacity-70">
            <Pitches slots={slots} {...shown} />
          </div>
        )}
      </>
    );

    return (
      <div className="flex flex-col gap-3">
        <PlayerPanel
          title={`${isPitcher ? "Pitching" : "Batting and running"}${hasNumeric && hasLetterGrades ? " (grade and number)" : ""}`}
          aside={<PrecisionNote precise={isPrecise && hasNumeric} />}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {primary.map((group) => (
              <AttrGroup key={group.title} title={group.title} attrs={group.attrs} {...shown} />
            ))}
          </div>
          {isPitcher && slots.length > 0 && <Pitches slots={slots} {...shown} />}
        </PlayerPanel>

        {!isPitcher && (
          <PlayerPanel title="Fielding">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {fielding.map((group) => (
                <AttrGroup key={group.title} title={group.title} attrs={group.attrs} {...shown} />
              ))}
            </div>
          </PlayerPanel>
        )}

        {crossRole === "folded" ? (
          <details className="rounded-xl border border-dashed border-(--sport-divider) p-3 text-left">
            <summary className="cursor-pointer text-sm font-semibold text-(--text-muted)">
              {secondaryTitle} (outside his role)
            </summary>
            <div className="mt-2">{secondaryBody}</div>
          </details>
        ) : (
          <PlayerPanel title={`${secondaryTitle} (outside his role)`} quiet>
            {secondaryBody}
          </PlayerPanel>
        )}
      </div>
    );
  },
);

import { FC, memo } from "react";
import type { VisibilityContext } from "../../../../../models/baseball/baseballModels";
import type { ScoutingPlayerResponse } from "../../../../../models/baseball/baseballScoutingModels";
import { gradeColor } from "../../baseballColorConfig";
import {
  PitchBlock,
  PlayerGroupTitle,
  PlayerNote,
  PlayerPanel,
  PrecisionNote,
} from "../sections/playerPanels";
import {
  PEER_COMPARISON_NOTE,
  PITCH_PRIMARY_POTENTIAL_GROUPS,
  PITCH_SECONDARY_POTENTIAL_GROUPS,
  PITCH_SUB_LABELS,
  POS_CATCHING_POTENTIAL_GROUP,
  POS_FIELDING_POTENTIAL_GROUP,
  POS_PRIMARY_POTENTIAL_GROUPS,
  POS_SECONDARY_POTENTIAL_GROUPS,
} from "../utils/attributeGroups";
import type { CrossRole } from "./AttributesTab";

interface PotentialsTabProps {
  potentials?: Record<string, string | null>;
  ptype: string;
  bio: ScoutingPlayerResponse["bio"];
  visibilityContext?: VisibilityContext;
  displayFormat?: string;
  /** The scouting actions the viewer's club has taken on him. */
  unlocked?: string[];
  crossRole?: CrossRole;
}

type Potentials = Record<string, string | null>;

const Grade: FC<{ value: string | null | undefined }> = ({ value }) =>
  value == null || value === "?" ? (
    <span className="text-(--text-muted)" aria-label="Not known">
      ?
    </span>
  ) : (
    <span className={`font-semibold ${gradeColor(value)}`}>{value}</span>
  );

const PotGroup: FC<{
  title: string;
  keys: { key: string; label: string }[];
  potentials: Potentials;
}> = ({ title, keys, potentials }) => (
  <div>
    <PlayerGroupTitle>{title}</PlayerGroupTitle>
    <div className="space-y-0.5">
      {keys.map(({ key, label }) =>
        potentials[key] == null ? null : (
          <div key={key} className="flex justify-between py-0.5 text-xs">
            <span className="text-(--text-muted)">{label}</span>
            <Grade value={potentials[key]} />
          </div>
        ),
      )}
    </div>
  </div>
);

/** The order a pitch's parts are listed in, the same as on his ratings. */
const PITCH_SUB_ORDER = ["pacc", "pcntrl", "pbrk", "consist"];

interface PitchSlot {
  slot: number;
  name: string;
  subs: { key: string; sub: string; value: string | null }[];
}

/** Each pitch he throws, with the potentials the server sent for it. */
const pitchSlots = (potentials: Potentials, bio: ScoutingPlayerResponse["bio"]): PitchSlot[] => {
  const bySlot = new Map<number, PitchSlot["subs"]>();
  for (const key of Object.keys(potentials)) {
    const match = key.match(/^pitch(\d+)_(.+)_pot$/);
    // The pitch's overall is shown on its title line.
    if (!match || match[2] === "ovr") continue;
    const slot = Number(match[1]);
    bySlot.set(slot, [...(bySlot.get(slot) ?? []), { key, sub: match[2], value: potentials[key] }]);
  }
  const place = (sub: string) => {
    const index = PITCH_SUB_ORDER.indexOf(sub);
    return index === -1 ? PITCH_SUB_ORDER.length : index;
  };
  return [1, 2, 3, 4, 5].flatMap((slot) => {
    const name = bio[`pitch${slot}_name` as keyof typeof bio];
    const subs = [...(bySlot.get(slot) ?? [])].sort((a, b) => place(a.sub) - place(b.sub));
    return typeof name === "string" && name && subs.length > 0 ? [{ slot, name, subs }] : [];
  });
};

const PitchPotentials: FC<{ slots: PitchSlot[]; potentials: Potentials }> = ({
  slots,
  potentials,
}) => (
  <div className="mt-3">
    <PlayerGroupTitle>Pitches</PlayerGroupTitle>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {slots.map(({ slot, name, subs }) => {
        const overall = potentials[`pitch${slot}_ovr_pot`];
        return (
          <PitchBlock
            key={slot}
            name={name}
            overall={
              overall != null && overall !== "?" ? (
                <span className={gradeColor(overall)}>Overall {overall}</span>
              ) : undefined
            }
          >
            {subs.map(({ key, sub, value }) => (
              <div key={key} className="flex justify-between py-0.5 text-xs">
                <span className="text-(--text-muted)">{PITCH_SUB_LABELS[sub] ?? sub}</span>
                <Grade value={value} />
              </div>
            ))}
          </PitchBlock>
        );
      })}
    </div>
  </div>
);

/**
 * What a player could become, as the viewer's scouts grade it: his own
 * role first, then (for a position player) his fielding, then the rest.
 */
export const PotentialsTab: FC<PotentialsTabProps> = memo(
  ({ potentials, ptype, bio, visibilityContext, displayFormat, unlocked = [], crossRole = "shown" }) => {
    const precise =
      visibilityContext?.potentials_precise === true ||
      unlocked.some((action) => action.endsWith("potential_precise"));
    if (!potentials || Object.keys(potentials).length === 0) {
      return (
        <PlayerPanel>
          <PlayerNote>
            {displayFormat === "hidden"
              ? "His potentials are hidden. Use a scouting action to see them."
              : "No potentials are known for him."}
          </PlayerNote>
        </PlayerPanel>
      );
    }

    const isPitcher = ptype === "Pitcher";
    const primary = isPitcher ? PITCH_PRIMARY_POTENTIAL_GROUPS : POS_PRIMARY_POTENTIAL_GROUPS;
    const fielding = [POS_FIELDING_POTENTIAL_GROUP, POS_CATCHING_POTENTIAL_GROUP];
    // A pitcher's fielding is compared with other pitchers', so it sits with
    // the rest of what is outside his role.
    const secondary = isPitcher
      ? [...PITCH_SECONDARY_POTENTIAL_GROUPS, ...fielding]
      : POS_SECONDARY_POTENTIAL_GROUPS;
    const slots = pitchSlots(potentials, bio);

    const secondaryTitle = isPitcher ? "Batting and fielding" : "Pitching";
    const secondaryBody = (
      <>
        <PlayerNote>{PEER_COMPARISON_NOTE}</PlayerNote>
        <div className="mt-2 grid grid-cols-1 gap-3 opacity-70 sm:grid-cols-2">
          {secondary.map((group) => (
            <PotGroup key={group.title} title={group.title} keys={group.keys} potentials={potentials} />
          ))}
        </div>
        {!isPitcher && slots.length > 0 && (
          <div className="opacity-70">
            <PitchPotentials slots={slots} potentials={potentials} />
          </div>
        )}
      </>
    );

    return (
      <div className="flex flex-col gap-3">
        <PlayerPanel
          title={isPitcher ? "Pitching potential" : "Batting and running potential"}
          aside={<PrecisionNote precise={precise} />}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {primary.map((group) => (
              <PotGroup key={group.title} title={group.title} keys={group.keys} potentials={potentials} />
            ))}
          </div>
          {isPitcher && slots.length > 0 && (
            <PitchPotentials slots={slots} potentials={potentials} />
          )}
        </PlayerPanel>

        {!isPitcher && (
          <PlayerPanel title="Fielding potential">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {fielding.map((group) => (
                <PotGroup key={group.title} title={group.title} keys={group.keys} potentials={potentials} />
              ))}
            </div>
          </PlayerPanel>
        )}

        {crossRole === "folded" ? (
          <details className="rounded-xl border border-dashed border-(--sport-divider) p-3 text-left">
            <summary className="cursor-pointer text-sm font-semibold text-(--text-muted)">
              {secondaryTitle} potential (outside his role)
            </summary>
            <div className="mt-2">{secondaryBody}</div>
          </details>
        ) : (
          <PlayerPanel title={`${secondaryTitle} potential (outside his role)`} quiet>
            {secondaryBody}
          </PlayerPanel>
        )}
      </div>
    );
  },
);

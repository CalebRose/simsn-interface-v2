import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { useSnackbar } from "notistack";
import { BaseballService } from "../../../../_services/baseballService";
import {
  Player,
  PlayerRatings,
  Ptype,
} from "../../../../models/baseball/baseballModels";
import {
  BullpenRole,
  RotationConfig,
} from "../../../../models/baseball/baseballGameplanModels";
import { resolveDisplayValue } from "../../../../_utility/baseballHelpers";
import {
  ROTATION_MAX,
  ROTATION_MIN,
  StaffPlan,
  addReliever,
  assignStarter,
  bullpenRequest,
  bullpenSignature,
  clearStarter,
  moveReliever,
  moveStarter,
  removeReliever,
  resizeRotation,
  rotationRequest,
  rotationSignature,
  setRelieverRole,
  staffFromApi,
  staffJobs,
} from "../../../../_utility/baseballPitchingStaff";
import { SkeletonRows } from "../../../../_design/SkeletonRows";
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
  BullpenRoleDescriptions,
  BullpenRoleOptions,
} from "../BaseballGameplanConstants";
import { GameplanSaveBar, gameplanError } from "../gameplanControls";
import { InjuryMark, Rating, Stamina, isEstimated } from "../lineup/lineupDisplay";

// What the staff board is choosing a pitcher for.
type Target =
  | { kind: "rotation"; slot: number }
  | { kind: "bullpen" }
  | { kind: "emergency" };

type TypeFilter = "pitchers" | "position" | "all";

const ROLE_LABELS: Record<string, string> = Object.fromEntries(
  BullpenRoleOptions.map((option) => [option.value, option.label]),
);

// The arm, in the columns a coach compares pitchers by.
const PITCHER_COLUMNS: Array<{
  key: keyof PlayerRatings;
  label: string;
  title: string;
}> = [
  { key: "sp_rating", label: "SP", title: "Rating as a starter" },
  { key: "rp_rating", label: "RP", title: "Rating as a reliever" },
  { key: "pendurance_display", label: "End", title: "Endurance" },
  { key: "pgencontrol_display", label: "Ctrl", title: "Control" },
  { key: "pthrowpower_display", label: "Vel", title: "Velocity" },
];

const fieldClass =
  "h-8 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)";

const playerName = (player: Player | undefined): string =>
  player ? `${player.firstname} ${player.lastname}` : "Unknown player";

const ratingSort = (player: Player, key: keyof PlayerRatings): number =>
  resolveDisplayValue(player.ratings?.[key] ?? null).sortValue ?? -1;

/** A pitcher's pitches by name, each with its overall rating. */
const Pitches: FC<{ player: Player }> = ({ player }) => {
  const pitches = [1, 2, 3, 4, 5]
    .map((n) => ({
      name: player[`pitch${n}_name` as keyof Player] as string | null,
      overall: player.ratings?.[`pitch${n}_ovr` as keyof PlayerRatings] ?? null,
    }))
    .filter((pitch) => pitch.name);
  if (pitches.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {pitches.map((pitch) => (
        <span
          key={pitch.name}
          className="whitespace-nowrap rounded bg-(--sport-surface-2) px-1 py-0.5 text-[0.7rem] text-(--text-muted)"
        >
          {pitch.name}{" "}
          <Rating
            value={pitch.overall}
            estimated={isEstimated(player)}
            classes="font-semibold"
          />
        </span>
      ))}
    </span>
  );
};

/** A pitcher as one line: who he is, his arm, his pitches, how fresh he is. */
const PitcherLine: FC<{ player: Player | undefined; playerId: number; keys: Array<keyof PlayerRatings> }> = ({
  player,
  playerId,
  keys,
}) => (
  <span className="min-w-0 flex-1 text-left text-sm">
    <BaseballPlayerLink playerId={playerId} name={playerName(player)} />
    {player && (
      <span className="ml-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 align-middle text-xs text-(--text-muted)">
        <span title="Throws">T: {player.pitch_hand ?? "–"}</span>
        {PITCHER_COLUMNS.filter((column) => keys.includes(column.key)).map(
          (column) => (
            <span key={String(column.key)} title={column.title}>
              {column.label}{" "}
              <Rating
                value={player.ratings?.[column.key] ?? null}
                estimated={isEstimated(player)}
                classes="font-semibold"
              />
            </span>
          ),
        )}
        <Stamina player={player} />
        <InjuryMark player={player} />
        <Pitches player={player} />
      </span>
    )}
  </span>
);

interface PitchingStaffBoardProps {
  teamId: number;
  /** The level's roster, as the organisation's scouts see it. */
  players: Player[];
  onDirtyChange: (dirty: boolean) => void;
}

/**
 * A team's pitching staff: the rotation in order, the bullpen in the order
 * the engine looks through it, and the emergency pitcher. Choose a slot on
 * the left, then a pitcher on the right.
 */
export const PitchingStaffBoard: FC<PitchingStaffBoardProps> = ({
  teamId,
  players,
  onDirtyChange,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const [plan, setPlan] = useState<StaffPlan | null>(null);
  const [saved, setSaved] = useState<StaffPlan | null>(null);
  const [rotationState, setRotationState] = useState<RotationConfig | null>(null);
  const [loading, setLoading] = useState(true);
  // Each part replaces the team's whole list on save, so a staff that
  // failed to load is not editable.
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [target, setTarget] = useState<Target>({ kind: "rotation", slot: 0 });
  const [type, setType] = useState<TypeFilter>("pitchers");
  const [hideAssigned, setHideAssigned] = useState(false);
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      BaseballService.GetRotation(teamId),
      BaseballService.GetBullpen(teamId),
      BaseballService.GetTeamStrategy(teamId),
    ])
      .then(([rotation, bullpen, strategy]) => {
        if (!current) return;
        const staff = staffFromApi(rotation, bullpen, strategy.emergency_pitcher_id);
        setRotationState(rotation);
        setPlan(staff);
        setSaved(staff);
      })
      .catch((cause: unknown) => {
        console.error(`Gameplan: pitching staff for team ${teamId} failed to load`, cause);
        if (current) {
          setLoadError("The pitching staff could not be loaded. Nothing has been changed.");
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [teamId, reloadKey]);

  // A team that has never saved a rotation has nothing to compare with, so
  // its first save always sends one.
  const rotationUnset = rotationState?.rotation_size == null;
  const rotationChanged = Boolean(
    plan &&
      saved &&
      (rotationSignature(plan) !== rotationSignature(saved) ||
        (rotationUnset && plan.rotation.some((id) => id > 0))),
  );
  const bullpenChanged = Boolean(
    plan && saved && bullpenSignature(plan) !== bullpenSignature(saved),
  );
  const emergencyChanged = Boolean(
    plan && saved && plan.emergencyId !== saved.emergencyId,
  );
  const dirty = rotationChanged || bullpenChanged || emergencyChanged;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const playersById = useMemo(
    () => new Map(players.map((player) => [player.id, player])),
    [players],
  );
  const jobs = useMemo(
    () => (plan ? staffJobs(plan, ROLE_LABELS) : new Map<number, string[]>()),
    [plan],
  );

  const save = useCallback(async () => {
    if (!plan || !saved || !rotationState) return;
    setSaving(true);
    // Each part is its own request; one that fails leaves the others saved
    // and stays marked as unsaved.
    const failures: string[] = [];
    let next = saved;
    if (rotationChanged) {
      try {
        const response = await BaseballService.SaveRotation(
          teamId,
          rotationRequest(plan, rotationState),
        );
        setRotationState(response);
        next = { ...next, rotation: plan.rotation };
      } catch (cause) {
        console.error(`Gameplan: rotation for team ${teamId} failed to save`, cause);
        failures.push(`Rotation: ${gameplanError(cause, "could not be saved.")}`);
      }
    }
    if (bullpenChanged) {
      try {
        await BaseballService.SaveBullpen(teamId, {
          pitchers: bullpenRequest(plan),
          emergency_pitcher_id: null,
        });
        next = { ...next, bullpen: plan.bullpen };
      } catch (cause) {
        console.error(`Gameplan: bullpen for team ${teamId} failed to save`, cause);
        failures.push(`Bullpen: ${gameplanError(cause, "could not be saved.")}`);
      }
    }
    if (emergencyChanged) {
      try {
        // The emergency pitcher is stored with the team's tactics.
        await BaseballService.SaveTeamStrategy(teamId, {
          emergency_pitcher_id: plan.emergencyId,
        });
        next = { ...next, emergencyId: plan.emergencyId };
      } catch (cause) {
        console.error(`Gameplan: emergency pitcher for team ${teamId} failed to save`, cause);
        failures.push(`Emergency pitcher: ${gameplanError(cause, "could not be saved.")}`);
      }
    }
    setSaved(next);
    if (failures.length === 0) {
      enqueueSnackbar("Pitching staff saved.", { variant: "success" });
    } else {
      failures.forEach((failure) =>
        enqueueSnackbar(failure, { variant: "error", autoHideDuration: 8000 }),
      );
    }
    setSaving(false);
  }, [plan, saved, rotationState, rotationChanged, bullpenChanged, emergencyChanged, teamId, enqueueSnackbar]);

  if (loading) {
    return (
      <SportPanel>
        <SkeletonRows count={8} classes="p-2" />
      </SportPanel>
    );
  }
  if (loadError || !plan || !saved) {
    return (
      <SportPanel>
        <SportEmpty tone="error">
          {loadError ?? "The pitching staff could not be loaded."}
          <div className="mt-3">
            <SportButton
              size="sm"
              variant="secondary"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </SportButton>
          </div>
        </SportEmpty>
      </SportPanel>
    );
  }

  // A slot dropped by a smaller rotation is no longer a target.
  const liveTarget: Target =
    target.kind === "rotation" && target.slot >= plan.rotation.length
      ? { kind: "rotation", slot: plan.rotation.length - 1 }
      : target;
  const rotationTarget = liveTarget.kind === "rotation" ? liveTarget.slot : -1;
  const sortKey: keyof PlayerRatings =
    liveTarget.kind === "rotation" ? "sp_rating" : "rp_rating";
  const targetName =
    liveTarget.kind === "rotation"
      ? `the No. ${liveTarget.slot + 1} starter`
      : liveTarget.kind === "bullpen"
        ? "the bullpen"
        : "emergency pitcher";
  const needle = search.trim().toLowerCase();
  const candidates = players
    .filter((player) => {
      if (type === "pitchers" && player.ptype !== Ptype.Pitcher) return false;
      if (type === "position" && player.ptype === Ptype.Pitcher) return false;
      if (hideAssigned && jobs.has(player.id)) return false;
      if (liveTarget.kind === "bullpen" && plan.bullpen.some((r) => r.player_id === player.id)) {
        return false;
      }
      if (liveTarget.kind === "rotation" && plan.rotation[liveTarget.slot] === player.id) {
        return false;
      }
      if (liveTarget.kind === "emergency" && plan.emergencyId === player.id) {
        return false;
      }
      return !needle || playerName(player).toLowerCase().includes(needle);
    })
    .sort(
      (a, b) =>
        ratingSort(b, sortKey) - ratingSort(a, sortKey) ||
        a.lastname.localeCompare(b.lastname),
    );
  const choose = (playerId: number) => {
    if (liveTarget.kind === "rotation") {
      setPlan(assignStarter(plan, liveTarget.slot, playerId));
      // On to the next empty slot, if there is one.
      const nextEmpty = plan.rotation.findIndex(
        (id, index) => id === 0 && index !== liveTarget.slot,
      );
      if (nextEmpty >= 0) setTarget({ kind: "rotation", slot: nextEmpty });
    } else if (liveTarget.kind === "bullpen") {
      setPlan(addReliever(plan, playerId));
    } else {
      setPlan({ ...plan, emergencyId: playerId });
    }
  };
  const nextSlot = rotationState?.next_slot ?? null;
  const targetClass = (active: boolean) =>
    `rounded-lg border-2 ${active ? "border-(--accent-primary)" : "border-transparent"}`;

  return (
    <div className="flex flex-col gap-2">
      <GameplanSaveBar
        dirty={dirty}
        saving={saving}
        saveLabel="Save pitching staff"
        onReset={() => setPlan(saved)}
        onSave={save}
      />
      <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <div className="flex min-w-0 flex-col gap-2">
          <SportPanel
            title="Starting rotation"
            actions={
              <SportSegmented<number>
                label="Rotation size"
                options={Array.from(
                  { length: ROTATION_MAX - ROTATION_MIN + 1 },
                  (_, index) =>
                    [ROTATION_MIN + index, `${ROTATION_MIN + index}`] as const,
                )}
                value={plan.rotation.length}
                onChange={(size) => setPlan(resizeRotation(plan, size))}
              />
            }
          >
            <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
              {plan.rotation.length}-man rotation. Starters pitch in this
              order, game after game. A starter who is too tired is skipped
              for a rested arm, and an empty slot goes to the best rested
              pitcher.
            </p>
            <ol className="flex flex-col gap-1 px-2 pb-2">
              {plan.rotation.map((playerId, index) => {
                const active = rotationTarget === index;
                const player = playersById.get(playerId);
                return (
                  <li
                    key={index}
                    className={`${targetClass(active)} flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-(--sport-surface-2)/40 px-2 py-1.5`}
                  >
                    <span className="flex w-10 shrink-0 flex-col items-center">
                      <span className="text-sm font-bold tabular-nums">
                        {index + 1}
                      </span>
                      {nextSlot === index + 1 && (
                        <span
                          className="text-[0.6rem] font-bold uppercase tracking-wider text-(--accent-primary)"
                          title="This slot starts the next game"
                        >
                          Next
                        </span>
                      )}
                    </span>
                    {playerId > 0 ? (
                      <PitcherLine
                        player={player}
                        playerId={playerId}
                        keys={["sp_rating", "pendurance_display", "pgencontrol_display", "pthrowpower_display"]}
                      />
                    ) : (
                      <span className="flex-1 text-left text-sm text-(--text-muted)">
                        Empty
                      </span>
                    )}
                    <span className="ml-auto inline-flex items-center gap-1">
                      <SportButton
                        size="xs"
                        variant={active ? "primary" : "secondary"}
                        aria-pressed={active}
                        onClick={() => setTarget({ kind: "rotation", slot: index })}
                      >
                        {playerId > 0 ? "Change" : "Choose"}
                      </SportButton>
                      <SportButton
                        size="xs"
                        variant="secondary"
                        aria-label={`Move slot ${index + 1} up`}
                        disabled={index === 0}
                        onClick={() => setPlan(moveStarter(plan, index, -1))}
                      >
                        ↑
                      </SportButton>
                      <SportButton
                        size="xs"
                        variant="secondary"
                        aria-label={`Move slot ${index + 1} down`}
                        disabled={index === plan.rotation.length - 1}
                        onClick={() => setPlan(moveStarter(plan, index, 1))}
                      >
                        ↓
                      </SportButton>
                      <SportButton
                        size="xs"
                        variant="danger"
                        aria-label={`Empty slot ${index + 1}`}
                        disabled={playerId === 0}
                        onClick={() => setPlan(clearStarter(plan, index))}
                      >
                        Clear
                      </SportButton>
                    </span>
                  </li>
                );
              })}
            </ol>
            <div className="px-3 pb-3 text-right">
              <SportButton
                size="xs"
                variant="danger"
                disabled={plan.rotation.every((id) => id === 0)}
                title="Empties every slot and keeps the size. Nothing is saved until you press Save."
                onClick={() =>
                  setPlan({ ...plan, rotation: plan.rotation.map(() => 0) })
                }
              >
                Clear rotation
              </SportButton>
            </div>
          </SportPanel>

          <SportPanel
            title={`Bullpen · ${plan.bullpen.length}`}
            actions={
              <SportButton
                size="xs"
                variant={liveTarget.kind === "bullpen" ? "primary" : "secondary"}
                aria-pressed={liveTarget.kind === "bullpen"}
                onClick={() => setTarget({ kind: "bullpen" })}
              >
                Add relievers
              </SportButton>
            }
          >
            <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
              In the order the engine looks through them. A reliever&apos;s role
              says when he is brought in. Pitchers not listed are used after
              these, by rating.
            </p>
            {plan.bullpen.length === 0 ? (
              <SportEmpty>
                No bullpen is set, so relievers are used by rating.
              </SportEmpty>
            ) : (
              <ol className={`${targetClass(liveTarget.kind === "bullpen")} mx-2 mb-2`}>
                {plan.bullpen.map((reliever, index) => {
                  const player = playersById.get(reliever.player_id);
                  const name = playerName(player);
                  return (
                    <li
                      key={reliever.player_id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-(--sport-divider) px-2 py-1.5 last:border-0"
                    >
                      <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-(--text-muted)">
                        {index + 1}
                      </span>
                      <PitcherLine
                        player={player}
                        playerId={reliever.player_id}
                        keys={["rp_rating", "pgencontrol_display", "pthrowpower_display"]}
                      />
                      <span className="ml-auto inline-flex flex-wrap items-center gap-1">
                        <select
                          aria-label={`Role for ${name}`}
                          title={BullpenRoleDescriptions[reliever.role]}
                          className={fieldClass}
                          value={reliever.role}
                          onChange={(event) =>
                            setPlan(
                              setRelieverRole(
                                plan,
                                index,
                                event.target.value as BullpenRole,
                              ),
                            )
                          }
                        >
                          {BullpenRoleOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        <SportButton
                          size="xs"
                          variant="secondary"
                          aria-label={`Move ${name} up`}
                          disabled={index === 0}
                          onClick={() => setPlan(moveReliever(plan, index, -1))}
                        >
                          ↑
                        </SportButton>
                        <SportButton
                          size="xs"
                          variant="secondary"
                          aria-label={`Move ${name} down`}
                          disabled={index === plan.bullpen.length - 1}
                          onClick={() => setPlan(moveReliever(plan, index, 1))}
                        >
                          ↓
                        </SportButton>
                        <SportButton
                          size="xs"
                          variant="danger"
                          aria-label={`Remove ${name} from the bullpen`}
                          onClick={() => setPlan(removeReliever(plan, index))}
                        >
                          Remove
                        </SportButton>
                      </span>
                      <span className="w-full pl-9 text-left text-xs text-(--text-muted)">
                        {BullpenRoleDescriptions[reliever.role]}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            {plan.bullpen.length > 0 && (
              <div className="px-3 pb-3 text-right">
                <SportButton
                  size="xs"
                  variant="danger"
                  title="Empties the bullpen. Nothing is saved until you press Save."
                  onClick={() => setPlan({ ...plan, bullpen: [] })}
                >
                  Clear bullpen
                </SportButton>
              </div>
            )}
          </SportPanel>

          <SportPanel title="Emergency pitcher">
            <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
              The last resort, used only when the whole bullpen is spent. He
              can be anyone on the roster, a position player included.
            </p>
            <div
              className={`${targetClass(liveTarget.kind === "emergency")} mx-2 mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-(--sport-surface-2)/40 px-2 py-1.5`}
            >
              {plan.emergencyId ? (
                <PitcherLine
                  player={playersById.get(plan.emergencyId)}
                  playerId={plan.emergencyId}
                  keys={["rp_rating", "pgencontrol_display", "pthrowpower_display"]}
                />
              ) : (
                <span className="flex-1 text-left text-sm text-(--text-muted)">
                  None chosen
                </span>
              )}
              <span className="ml-auto inline-flex items-center gap-1">
                <SportButton
                  size="xs"
                  variant={liveTarget.kind === "emergency" ? "primary" : "secondary"}
                  aria-pressed={liveTarget.kind === "emergency"}
                  onClick={() => setTarget({ kind: "emergency" })}
                >
                  {plan.emergencyId ? "Change" : "Choose"}
                </SportButton>
                <SportButton
                  size="xs"
                  variant="danger"
                  disabled={!plan.emergencyId}
                  onClick={() => setPlan({ ...plan, emergencyId: null })}
                >
                  Clear
                </SportButton>
              </span>
            </div>
          </SportPanel>
        </div>

        <SportPanel
          title={`Choose ${targetName} · ${candidates.length} available`}
        >
          <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
            <SportSegmented<TypeFilter>
              label="Players listed"
              options={[
                ["pitchers", "Pitchers"],
                ["position", "Position players"],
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
              Hide pitchers already on the staff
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
            <div className="max-h-[40rem] overflow-auto">
              <table data-keep-table className={`${sportTableClass} min-w-[560px]`}>
                <thead className={`${sportHeadClass} sticky top-0 z-[2] bg-(--sport-surface)`}>
                  <tr>
                    <th scope="col" className={sportCell}>
                      Player
                    </th>
                    <th scope="col" className={sportCell} title="Throws">
                      T
                    </th>
                    {PITCHER_COLUMNS.map((column) => (
                      <th
                        key={String(column.key)}
                        scope="col"
                        title={column.title}
                        className={`${sportCell} text-right`}
                      >
                        {column.label}
                      </th>
                    ))}
                    <th scope="col" className={sportCell}>
                      Stamina
                    </th>
                    <th scope="col" className={`${sportCell} text-right`}>
                      {liveTarget.kind === "bullpen" ? "Add" : "Choose"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {candidates.map((player) => {
                    const held = jobs.get(player.id) ?? [];
                    const estimated = isEstimated(player);
                    return (
                      <tr key={player.id} className={sportRowClass}>
                        <td className={`${sportCell} ${sportStickyCell}`}>
                          <BaseballPlayerLink
                            playerId={player.id}
                            name={playerName(player)}
                          />
                          <span className="ml-1.5 inline-flex items-center gap-1 align-middle">
                            {held.length > 0 && (
                              <span title="His job on the staff now; choosing him here moves him">
                                <SportChip>{held.join(", ")}</SportChip>
                              </span>
                            )}
                            <InjuryMark player={player} />
                          </span>
                          <div className="mt-0.5">
                            <Pitches player={player} />
                          </div>
                        </td>
                        <td className={sportCell}>{player.pitch_hand ?? "–"}</td>
                        {PITCHER_COLUMNS.map((column) => (
                          <td
                            key={String(column.key)}
                            className={`${sportNum} ${column.key === sortKey ? "font-semibold" : ""}`}
                          >
                            <Rating
                              value={player.ratings?.[column.key] ?? null}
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
                            aria-label={`${liveTarget.kind === "bullpen" ? "Add" : "Choose"} ${playerName(player)} as ${targetName}`}
                            onClick={() => choose(player.id)}
                          >
                            {liveTarget.kind === "bullpen" ? "Add" : "Choose"}
                          </SportButton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {candidates.some(isEstimated) && (
            <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
              Ratings with a dotted underline are your scouts&apos; estimates.
            </p>
          )}
        </SportPanel>
      </div>
    </div>
  );
};

import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { useSnackbar } from "notistack";
import { ApiError } from "../../../../_helper/fetchHelper";
import { BaseballService } from "../../../../_services/baseballService";
import {
  Player,
  PlayerRatings,
  Ptype,
} from "../../../../models/baseball/baseballModels";
import {
  BaserunningApproach,
  PitchingApproach,
  PlateApproach,
  PlayerStrategy,
  PlayerStrategyValidationDetail,
  PullTendency,
  UsagePreference,
} from "../../../../models/baseball/baseballGameplanModels";
import { displayLevel } from "../../../../_utility/baseballHelpers";
import {
  BULK_TACTICS_FIELDS,
  BulkTacticsField,
  DEFAULT_TACTICS,
  PICKOFF_PRESETS,
  PITCH_PULL_PRESETS,
  PITCH_PULL_START,
  PITCH_WEIGHT_PRESETS,
  STEAL_PRESETS,
  bulkTargets,
  errorsByPlayer,
  sameTactics,
  shownTactics,
  tacticsHighlights,
  tacticsPayload,
} from "../../../../_utility/baseballPlayerTactics";
import { SkeletonRows } from "../../../../_design/SkeletonRows";
import {
  SportButton,
  SportChip,
  SportPanel,
  SportSegmented,
} from "../../../Common/SportKit";
import { SportEmpty, SportFact } from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import {
  BATTING_DISPLAY_ATTRS,
  BaserunningApproachOptions,
  PitchingApproachOptions,
  PlateApproachOptions,
  PullTendencyOptions,
  SP_DISPLAY_ATTRS,
  UsagePreferenceOptions,
} from "../BaseballGameplanConstants";
import {
  GameplanChoice,
  GameplanField,
  GameplanNumber,
  GameplanSaveBar,
  gameplanError,
} from "../gameplanControls";
import { InjuryMark, Rating, Stamina, isEstimated } from "../lineup/lineupDisplay";

type TypeFilter = "all" | "pitchers" | "position";
// "default" stands for null: the team's setting applies.
type PullChoice = PullTendency | "default";

const USAGE_LABELS: Record<string, string> = Object.fromEntries(
  UsagePreferenceOptions.map((option) => [option.value, option.label]),
);
const PULL_OPTIONS = [{ value: "default", label: "Team default" }, ...PullTendencyOptions];

const ATHLETIC_ATTRS: Array<{ key: keyof PlayerRatings; label: string }> = [
  { key: "speed_display", label: "Speed" },
  { key: "baserunning_display", label: "Baserunning" },
];

const HELP = {
  usage:
    "When he is available to play. Only Fully Rested waits for full rest, Play Tired allows short rest, and Desperation uses him regardless. This overrides the lineup: a tired player is skipped for the next man in the depth chart, so choose Desperation to have the lineup followed to the letter.",
  plate:
    "How he approaches his at-bats. Aggressive swings more, Patient works counts, Contact puts the ball in play, Power sells out for extra bases.",
  steal:
    "The chance, per pitch, that he tries to steal when he can. The league average is about 1.87.",
  baserunning:
    "How he runs the bases, apart from stealing. Aggressive takes extra bases and risks outs; Cautious takes them when he clearly has the speed; Conservative plays it very safe.",
  pitching:
    "How he attacks hitters. Aggressive challenges them, Finesse works the corners, Power throws heat, Location aims for spots.",
  pickoff: "How often he throws over to hold a runner.",
  pull: "The pitch count at which the engine considers taking him out. Team default uses the starter's pitch count in Team tactics.",
  tendency:
    "How quickly he is taken out once he starts to struggle. Quick is a short leash, Long a longer one.",
  mix: "How often he throws each pitch, relative to the others. A higher weight means more of that pitch; 0 means never.",
};

const playerName = (player: Player): string =>
  `${player.firstname} ${player.lastname}`;

interface PlayerTacticsBoardProps {
  orgId: number;
  /** The level's roster, as the organisation's scouts see it. */
  players: Player[];
  levelLabel: string;
  onDirtyChange: (dirty: boolean) => void;
}

/**
 * Each player's own tactics: when he plays, how he hits, runs and pitches.
 * Pick a player to edit him, or tick several and apply one setting to all.
 */
export const PlayerTacticsBoard: FC<PlayerTacticsBoardProps> = ({
  orgId,
  players,
  levelLabel,
  onDirtyChange,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const [saved, setSaved] = useState<Map<number, PlayerStrategy>>(new Map());
  // Unsaved edits, by player. They survive moving between players.
  const [pending, setPending] = useState<Map<number, PlayerStrategy>>(new Map());
  const [rowErrors, setRowErrors] = useState<
    Map<number, PlayerStrategyValidationDetail[]>
  >(new Map());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const [type, setType] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [ticked, setTicked] = useState<Set<number>>(new Set());
  const [bulkField, setBulkField] = useState<BulkTacticsField>("usage_preference");
  const [bulkValue, setBulkValue] = useState<PlayerStrategy[BulkTacticsField]>(
    DEFAULT_TACTICS.usage_preference,
  );
  const [bulkOnlyDefaults, setBulkOnlyDefaults] = useState(false);
  const [showMound, setShowMound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setLoadError(null);
    BaseballService.GetOrgPlayerStrategies(orgId)
      .then((response) => {
        if (!current) return;
        setSaved(
          new Map((response.strategies ?? []).map((row) => [row.player_id, row])),
        );
      })
      .catch((cause: unknown) => {
        console.error(`Gameplan: player tactics for org ${orgId} failed to load`, cause);
        if (current) setLoadError("Player tactics could not be loaded.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, reloadKey]);

  const dirty = pending.size > 0;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const tacticsFor = useCallback(
    (playerId: number) => shownTactics(playerId, orgId, pending, saved),
    [orgId, pending, saved],
  );

  const playersById = useMemo(
    () => new Map(players.map((player) => [player.id, player])),
    [players],
  );
  const needle = search.trim().toLowerCase();
  const listed = useMemo(
    () =>
      players
        .filter(
          (player) =>
            type === "all" ||
            (type === "pitchers") === (player.ptype === Ptype.Pitcher),
        )
        .filter(
          (player) => !needle || playerName(player).toLowerCase().includes(needle),
        )
        .sort((a, b) => a.lastname.localeCompare(b.lastname)),
    [players, type, needle],
  );

  /** Stages a change for one player; an edit back to what is saved is dropped. */
  const stage = (playerId: number, next: PlayerStrategy) => {
    const base = saved.get(playerId) ?? shownTactics(playerId, orgId, new Map(), saved);
    setPending((current) => {
      const map = new Map(current);
      if (sameTactics(next, base)) map.delete(playerId);
      else map.set(playerId, next);
      return map;
    });
    if (rowErrors.has(playerId)) {
      setRowErrors((current) => {
        const map = new Map(current);
        map.delete(playerId);
        return map;
      });
    }
  };

  const discard = (playerIds: number[]) => {
    setPending((current) => {
      const map = new Map(current);
      playerIds.forEach((id) => map.delete(id));
      return map;
    });
    setRowErrors((current) => {
      const map = new Map(current);
      playerIds.forEach((id) => map.delete(id));
      return map;
    });
  };

  const save = async (playerIds: number[]) => {
    const rows = playerIds
      .map((id) => pending.get(id))
      .filter((row): row is PlayerStrategy => Boolean(row));
    if (rows.length === 0) return;
    setSaving(true);
    try {
      const response = await BaseballService.SaveOrgPlayerStrategiesBatch(
        orgId,
        rows.map(tacticsPayload),
      );
      const returned = response.strategies ?? [];
      setSaved((current) => {
        const map = new Map(current);
        returned.forEach((row) => map.set(row.player_id, row));
        return map;
      });
      discard(playerIds);
      enqueueSnackbar(
        `Saved tactics for ${rows.length} ${rows.length === 1 ? "player" : "players"}.`,
        { variant: "success" },
      );
    } catch (cause) {
      console.error(`Gameplan: player tactics for org ${orgId} failed to save`, cause);
      const details: unknown =
        cause instanceof ApiError ? cause.body?.details : undefined;
      if (cause instanceof ApiError && cause.status === 400 && Array.isArray(details)) {
        const grouped = errorsByPlayer(details as PlayerStrategyValidationDetail[]);
        setRowErrors(grouped);
        enqueueSnackbar(
          `Nothing was saved: ${grouped.size} ${grouped.size === 1 ? "player has" : "players have"} a setting the league does not accept. They are marked in the list.`,
          { variant: "error", autoHideDuration: 8000 },
        );
      } else if (cause instanceof ApiError && cause.status === 413) {
        enqueueSnackbar(
          "Too many changes to save at once (the limit is 500 players). Save some players first.",
          { variant: "error", autoHideDuration: 8000 },
        );
      } else {
        enqueueSnackbar(gameplanError(cause, "Player tactics could not be saved."), {
          variant: "error",
          autoHideDuration: 8000,
        });
      }
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <SportPanel>
        <SkeletonRows count={8} classes="p-2" />
      </SportPanel>
    );
  }
  if (loadError) {
    return (
      <SportPanel>
        <SportEmpty tone="error">
          {loadError}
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

  const open = openId !== null ? playersById.get(openId) : undefined;
  const editing = open ? tacticsFor(open.id) : null;
  const edit = (patch: Partial<PlayerStrategy>) => {
    if (open && editing) stage(open.id, { ...editing, ...patch });
  };
  const openErrors = open ? (rowErrors.get(open.id) ?? []) : [];
  const isPitcher = open?.ptype === Ptype.Pitcher;
  const moundShown = isPitcher || showMound;

  const bulkIds = bulkTargets(ticked, bulkField, bulkOnlyDefaults, tacticsFor).filter(
    (id) => playersById.has(id),
  );
  const pickBulkField = (field: BulkTacticsField) => {
    setBulkField(field);
    setBulkValue(DEFAULT_TACTICS[field]);
  };
  const applyBulk = () => {
    setPending((current) => {
      const map = new Map(current);
      for (const id of bulkIds) {
        const next = {
          ...shownTactics(id, orgId, map, saved),
          [bulkField]: bulkValue,
        } as PlayerStrategy;
        const base = saved.get(id) ?? shownTactics(id, orgId, new Map(), saved);
        if (sameTactics(next, base)) map.delete(id);
        else map.set(id, next);
      }
      return map;
    });
    enqueueSnackbar(
      `Set for ${bulkIds.length} ${bulkIds.length === 1 ? "player" : "players"}. Save to keep it.`,
      { variant: "info" },
    );
  };

  /** The control for one bulk setting: the same one the single editor uses. */
  const bulkControl = () => {
    switch (bulkField) {
      case "usage_preference":
        return (
          <GameplanChoice<UsagePreference>
            label="Usage"
            options={UsagePreferenceOptions}
            value={bulkValue as UsagePreference}
            onChange={setBulkValue}
          />
        );
      case "plate_approach":
        return (
          <GameplanChoice<PlateApproach>
            label="Plate approach"
            options={PlateApproachOptions}
            value={bulkValue as PlateApproach}
            onChange={setBulkValue}
          />
        );
      case "baserunning_approach":
        return (
          <GameplanChoice<BaserunningApproach>
            label="Baserunning"
            options={BaserunningApproachOptions}
            value={bulkValue as BaserunningApproach}
            onChange={setBulkValue}
          />
        );
      case "pitching_approach":
        return (
          <GameplanChoice<PitchingApproach>
            label="Pitching approach"
            options={PitchingApproachOptions}
            value={bulkValue as PitchingApproach}
            onChange={setBulkValue}
          />
        );
      case "pulltend":
        return (
          <GameplanChoice<PullChoice>
            label="Pull tendency"
            options={PULL_OPTIONS}
            value={(bulkValue as PullTendency | null) ?? "default"}
            onChange={(value) => setBulkValue(value === "default" ? null : value)}
          />
        );
      case "stealfreq":
        return (
          <GameplanNumber
            label="Steal frequency"
            value={bulkValue as number}
            min={0}
            max={100}
            step={0.5}
            presets={STEAL_PRESETS}
            onChange={setBulkValue}
          />
        );
      case "pickofffreq":
        return (
          <GameplanNumber
            label="Pickoff frequency"
            value={bulkValue as number}
            min={0}
            max={100}
            step={0.25}
            presets={PICKOFF_PRESETS}
            onChange={setBulkValue}
          />
        );
      case "pitchpull":
        return (
          <PullAtPitch
            value={bulkValue as number | null}
            onChange={setBulkValue}
          />
        );
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <GameplanSaveBar
        dirty={dirty}
        saving={saving}
        dirtyLabel={`${pending.size} ${pending.size === 1 ? "player has" : "players have"} unsaved changes`}
        problem={
          rowErrors.size > 0
            ? `${rowErrors.size} ${rowErrors.size === 1 ? "player needs" : "players need"} fixing`
            : null
        }
        saveLabel={`Save player tactics (${pending.size})`}
        resetLabel="Discard all"
        onReset={() => discard([...pending.keys()])}
        onSave={() => save([...pending.keys()])}
      />
      {/* The list, then the player being edited, then the tool for changing
          several at once: beside one another on a wide screen, in that
          order on a phone. */}
      <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <SportPanel title={`Players · ${displayLevel(levelLabel)} · ${listed.length}`}>
            <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
              <SportSegmented<TypeFilter>
                label="Players listed"
                options={[
                  ["all", "All"],
                  ["pitchers", "Pitchers"],
                  ["position", "Position"],
                ]}
                value={type}
                onChange={setType}
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search player"
                aria-label="Search player"
                className="h-8 min-w-0 flex-1 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary) placeholder:text-(--text-muted)"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 px-3 pb-2 text-xs text-(--text-muted)">
              <span>
                Tick players to change several at once
                {ticked.size > 0 ? ` · ${ticked.size} ticked` : ""}
              </span>
              <span className="ml-auto inline-flex gap-1">
                <SportButton
                  size="xs"
                  variant="secondary"
                  onClick={() =>
                    setTicked(new Set([...ticked, ...listed.map((p) => p.id)]))
                  }
                >
                  Tick all shown
                </SportButton>
                <SportButton
                  size="xs"
                  variant="secondary"
                  disabled={ticked.size === 0}
                  onClick={() => setTicked(new Set())}
                >
                  Untick all
                </SportButton>
              </span>
            </div>
            {listed.length === 0 ? (
              <SportEmpty>No players match these filters.</SportEmpty>
            ) : (
              <ul className="max-h-[26rem] overflow-y-auto border-t border-(--sport-divider)">
                {listed.map((player) => {
                  const active = player.id === openId;
                  const tactics = tacticsFor(player.id);
                  const unsaved = pending.has(player.id);
                  const failed = rowErrors.has(player.id);
                  return (
                    <li
                      key={player.id}
                      className={`flex items-center gap-2 border-b border-(--sport-divider) px-3 py-1.5 last:border-0 ${active ? "bg-(--accent-primary)/15" : ""}`}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Tick ${playerName(player)} for a change to several players`}
                        checked={ticked.has(player.id)}
                        onChange={() => {
                          const next = new Set(ticked);
                          if (next.has(player.id)) next.delete(player.id);
                          else next.add(player.id);
                          setTicked(next);
                        }}
                      />
                      <span className="min-w-0 flex-1 text-left text-sm">
                        <BaseballPlayerLink
                          playerId={player.id}
                          name={playerName(player)}
                          onOpen={setOpenId}
                        />
                        <span className="ml-1.5 inline-flex flex-wrap items-center gap-1 align-middle">
                          <span className="text-xs text-(--text-muted)">
                            {player.listed_position ??
                              (player.ptype === Ptype.Pitcher ? "P" : "")}
                          </span>
                          {tacticsHighlights(tactics, USAGE_LABELS).map((label) => (
                            <SportChip key={label}>{label}</SportChip>
                          ))}
                          <InjuryMark player={player} />
                          {failed ? (
                            <span className="text-xs font-semibold text-(--accent-error)">
                              Not accepted
                            </span>
                          ) : unsaved ? (
                            <span className="text-xs font-semibold text-(--accent-warning)">
                              Unsaved
                            </span>
                          ) : null}
                        </span>
                      </span>
                      <SportButton
                        size="xs"
                        variant={active ? "primary" : "secondary"}
                        aria-pressed={active}
                        aria-label={`Edit ${playerName(player)}`}
                        onClick={() => setOpenId(player.id)}
                      >
                        Edit
                      </SportButton>
                    </li>
                  );
                })}
              </ul>
            )}
          </SportPanel>
        </div>

        <div className="order-last min-w-0 lg:order-none lg:col-start-1 lg:row-start-2">
          <SportPanel title="Change several players at once">
            <div className="flex flex-col gap-3 px-3 pb-3 text-left">
              <p className="text-xs text-(--text-muted)">
                Tick players in the list, choose one setting and its value,
                then apply. The change is staged like any other edit: nothing
                is saved until you save. Pitch mix is set per player.
              </p>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Setting
                <select
                  className="h-8 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm font-normal text-(--text-primary)"
                  value={bulkField}
                  onChange={(event) =>
                    pickBulkField(event.target.value as BulkTacticsField)
                  }
                >
                  {BULK_TACTICS_FIELDS.map(([field, label]) => (
                    <option key={field} value={field}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {bulkControl()}
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={bulkOnlyDefaults}
                  onChange={(event) => setBulkOnlyDefaults(event.target.checked)}
                />
                Leave players who already have their own value
              </label>
              <div>
                <SportButton
                  size="sm"
                  disabled={bulkIds.length === 0}
                  onClick={applyBulk}
                >
                  {ticked.size === 0
                    ? "Tick players first"
                    : `Apply to ${bulkIds.length} ${bulkIds.length === 1 ? "player" : "players"}`}
                </SportButton>
              </div>
            </div>
          </SportPanel>
        </div>

        {!open || !editing ? (
          <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <SportPanel>
              <SportEmpty>
                Choose a player to set when he plays and how he hits, runs
                and pitches. A player nobody has set uses the engine&apos;s
                defaults.
              </SportEmpty>
            </SportPanel>
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-2 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <SportPanel
              title={playerName(open)}
              actions={
                <>
                  {pending.has(open.id) && <SportChip tone="attention">Unsaved</SportChip>}
                  <SportButton
                    size="xs"
                    variant="secondary"
                    disabled={!pending.has(open.id) || saving}
                    onClick={() => discard([open.id])}
                  >
                    Discard
                  </SportButton>
                  <SportButton
                    size="xs"
                    variant="success"
                    disabled={!pending.has(open.id) || saving}
                    onClick={() => save([open.id])}
                  >
                    Save player
                  </SportButton>
                </>
              }
            >
              {openErrors.length > 0 && (
                <ul className="mx-3 mb-2 rounded-lg bg-(--accent-error)/10 px-3 py-2 text-left text-sm text-(--accent-error)">
                  {openErrors.map((detail) => (
                    <li key={`${detail.field}-${detail.message}`}>
                      {detail.field}: {detail.message}
                    </li>
                  ))}
                </ul>
              )}
              <div className="grid grid-cols-3 gap-3 px-3 pb-3 text-left sm:grid-cols-6">
                <SportFact label="Type">
                  {open.listed_position ?? open.ptype}
                </SportFact>
                <SportFact label="Age">{open.age}</SportFact>
                <SportFact label="Bats / throws">
                  {open.bat_hand ?? "–"} / {open.pitch_hand ?? "–"}
                </SportFact>
                {(isPitcher ? SP_DISPLAY_ATTRS : BATTING_DISPLAY_ATTRS).map(
                  (attr) => (
                    <SportFact key={String(attr.key)} label={attr.label}>
                      <Rating
                        value={open.ratings?.[attr.key] ?? null}
                        estimated={isEstimated(open)}
                      />
                    </SportFact>
                  ),
                )}
                {!isPitcher &&
                  ATHLETIC_ATTRS.map((attr) => (
                    <SportFact key={String(attr.key)} label={attr.label}>
                      <Rating
                        value={open.ratings?.[attr.key] ?? null}
                        estimated={isEstimated(open)}
                      />
                    </SportFact>
                  ))}
                <SportFact label="Stamina">
                  <Stamina player={open} />
                </SportFact>
              </div>
            </SportPanel>

            <SportPanel title="Availability">
              <div className="px-3 pb-3">
                <GameplanChoice<UsagePreference>
                  label="Usage"
                  help={HELP.usage}
                  options={UsagePreferenceOptions}
                  value={editing.usage_preference}
                  onChange={(value) => edit({ usage_preference: value })}
                />
              </div>
            </SportPanel>

            <SportPanel title="At the plate and on the bases">
              <div className="grid gap-4 px-3 pb-3 xl:grid-cols-2">
                <GameplanChoice<PlateApproach>
                  label="Plate approach"
                  help={HELP.plate}
                  options={PlateApproachOptions}
                  value={editing.plate_approach}
                  onChange={(value) => edit({ plate_approach: value })}
                />
                <GameplanChoice<BaserunningApproach>
                  label="Baserunning"
                  help={HELP.baserunning}
                  options={BaserunningApproachOptions}
                  value={editing.baserunning_approach}
                  onChange={(value) => edit({ baserunning_approach: value })}
                />
                <GameplanNumber
                  label="Steal frequency"
                  help={HELP.steal}
                  value={editing.stealfreq}
                  min={0}
                  max={100}
                  step={0.5}
                  presets={STEAL_PRESETS}
                  onChange={(value) => edit({ stealfreq: value })}
                />
              </div>
            </SportPanel>

            {!isPitcher && (
              <SportPanel>
                <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-left text-sm">
                  <input
                    type="checkbox"
                    checked={showMound}
                    onChange={(event) => setShowMound(event.target.checked)}
                  />
                  Show pitching settings for position players
                  <span className="text-xs text-(--text-muted)">
                    (for two-way players and an emergency pitcher)
                  </span>
                </label>
              </SportPanel>
            )}

            {moundShown && (
              <>
                <SportPanel title="On the mound">
                  <div className="grid gap-4 px-3 pb-3 xl:grid-cols-2">
                    <GameplanChoice<PitchingApproach>
                      label="Pitching approach"
                      help={HELP.pitching}
                      options={PitchingApproachOptions}
                      value={editing.pitching_approach}
                      onChange={(value) => edit({ pitching_approach: value })}
                    />
                    <GameplanChoice<PullChoice>
                      label="Pull tendency"
                      help={HELP.tendency}
                      options={PULL_OPTIONS}
                      value={editing.pulltend ?? "default"}
                      onChange={(value) =>
                        edit({ pulltend: value === "default" ? null : value })
                      }
                    />
                    <PullAtPitch
                      value={editing.pitchpull}
                      help={HELP.pull}
                      onChange={(value) => edit({ pitchpull: value })}
                    />
                    <GameplanNumber
                      label="Pickoff frequency"
                      help={HELP.pickoff}
                      value={editing.pickofffreq}
                      min={0}
                      max={100}
                      step={0.25}
                      presets={PICKOFF_PRESETS}
                      onChange={(value) => edit({ pickofffreq: value })}
                    />
                  </div>
                </SportPanel>

                <SportPanel title="Pitch mix">
                  <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
                    {HELP.mix}
                  </p>
                  <div className="flex flex-col gap-3 px-3 pb-3">
                    {[0, 1, 2, 3, 4].map((slot) => {
                      const name = open[`pitch${slot + 1}_name` as keyof Player] as
                        | string
                        | null;
                      if (!name) return null;
                      const overall =
                        open.ratings?.[`pitch${slot + 1}_ovr` as keyof PlayerRatings] ??
                        null;
                      return (
                        <GameplanNumber
                          key={slot}
                          label={name}
                          help={
                            <>
                              Overall{" "}
                              <Rating value={overall} estimated={isEstimated(open)} />
                            </>
                          }
                          value={editing.pitchchoices[slot] ?? 0}
                          min={0}
                          max={10}
                          step={1}
                          presets={PITCH_WEIGHT_PRESETS}
                          onChange={(value) =>
                            edit({
                              pitchchoices: editing.pitchchoices.map(
                                (weight, at) => (at === slot ? value : weight),
                              ),
                            })
                          }
                        />
                      );
                    })}
                    {!open.pitch1_name && (
                      <span className="text-left text-sm text-(--text-muted)">
                        He has no pitches.
                      </span>
                    )}
                  </div>
                </SportPanel>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/** The pitch count a pitcher is pulled at: the team's, or one of his own. */
const PullAtPitch: FC<{
  value: number | null;
  help?: string;
  onChange: (value: number | null) => void;
}> = ({ value, help, onChange }) => (
  <GameplanField label="Pull at pitch" help={value === null ? help : undefined}>
    <SportSegmented<"default" | "own">
      label="Pull at pitch"
      options={[
        ["default", "Team default"],
        ["own", "His own count"],
      ]}
      value={value === null ? "default" : "own"}
      onChange={(choice) =>
        onChange(choice === "default" ? null : (value ?? PITCH_PULL_START))
      }
    />
    {value !== null && (
      <GameplanNumber
        label="Pitch count"
        help={help}
        value={value}
        min={1}
        max={200}
        step={5}
        presets={PITCH_PULL_PRESETS}
        onChange={(next) => onChange(Math.round(next))}
      />
    )}
  </GameplanField>
);

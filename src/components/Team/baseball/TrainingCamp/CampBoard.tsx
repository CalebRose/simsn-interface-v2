import { FC, Fragment, useEffect, useMemo, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { BaseballService } from "../../../../_services/baseballService";
import {
  BulkFocusChoice,
  CampIntensity,
  FocusDraft,
  bulkFocusDrafts,
  campAverageSteps,
  campOddsText,
  campOutcome,
  campRisk,
  sameFocus,
  skillChoices,
} from "../../../../_utility/baseballCamp";
import {
  FamiliarityPositionCode,
  PracticeOptions,
  PracticeResponse,
} from "../../../../models/baseball/baseballPracticeModels";
import {
  BaseballTeam,
  DisplayValue,
  Player,
} from "../../../../models/baseball/baseballModels";
import {
  TrainingCampFocusResponse,
  TrainingCampIntensityOption,
  TrainingCampOptionsResponse,
  TrainingCampPlayer,
} from "../../../../models/baseball/baseballTrainingCampModels";
import {
  GameplanSaveBar,
  gameplanError,
} from "../../../Gameplan/BaseballGameplan/gameplanControls";
import { Rating, isEstimated } from "../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { SportChip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import {
  BulkPanel,
  BulkScope,
  CampFilter,
  CampLevelHeading,
  CampPlayerCell,
  INTENSITY_LABEL,
  IntensityPicker,
  PositionSelect,
  RISK_TONE,
  campBulkSelectClass,
  campSelectClass,
  filterCampPlayers,
} from "./campShared";

const INTENSITIES: CampIntensity[] = ["regular", "intense", "max"];

/** A drill choice in the bulk panel: leave, none, his most familiar position, or a position. */
type BulkDrill = "keep" | "none" | "best" | FamiliarityPositionCode;

const savedFocus = (player: TrainingCampPlayer): FocusDraft => ({
  attr: player.focus_attr,
  intensity: player.intensity ?? "regular",
});

const signedGrades = (steps: number): string => {
  const rounded = Math.round(steps * 100) / 100;
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : "±"}${Math.abs(rounded)} grade${Math.abs(rounded) === 1 ? "" : "s"}`;
};

interface CampBoardProps {
  isCollege: boolean;
  orgId: number;
  username: string | undefined;
  options: TrainingCampOptionsResponse;
  focus: TrainingCampFocusResponse;
  /** Null when positional familiarity is not installed or did not load. */
  practice: PracticeResponse | null;
  practiceOptions: PracticeOptions | null;
  /** The club's players as the roster has them, for ratings and potentials. */
  rosterById: Map<number, Player>;
  teamByLevel: Map<number, BaseballTeam>;
  /** The club's levels, top first. */
  levels: number[];
  filter: CampFilter;
  onSaved: () => void;
  onDirtyChange: (dirty: boolean) => void;
}

/**
 * Spring Training: one skill to push for each player and how hard, and one
 * position to drill, set one by one or for many players at once. Everything
 * here locks when the league runs Spring Training.
 */
export const CampBoard: FC<CampBoardProps> = ({
  isCollege,
  orgId,
  username,
  options,
  focus,
  practice,
  practiceOptions,
  rosterById,
  teamByLevel,
  levels,
  filter,
  onSaved,
  onDirtyChange,
}) => {
  const [focusDrafts, setFocusDrafts] = useState<Record<number, FocusDraft>>({});
  const [drillDrafts, setDrillDrafts] = useState<
    Record<number, FamiliarityPositionCode | null>
  >({});
  const [saving, setSaving] = useState(false);

  // The bulk panel's choices.
  const [scope, setScope] = useState<BulkScope>({ level: null, kind: "all" });
  const [bulkAttr, setBulkAttr] = useState<string>("keep");
  const [bulkIntensity, setBulkIntensity] = useState<CampIntensity | "keep">("keep");
  const [bulkDrill, setBulkDrill] = useState<BulkDrill>("keep");
  const [onlyWithout, setOnlyWithout] = useState(true);

  const intensityByKey = useMemo(() => {
    const map = new Map<CampIntensity, TrainingCampIntensityOption>();
    options.intensities.forEach((option) => map.set(option.intensity, option));
    return map;
  }, [options]);
  const intensityOptions = INTENSITIES.flatMap((key) => {
    const option = intensityByKey.get(key);
    return option ? [option] : [];
  });
  const practiceByPlayer = useMemo(() => {
    const map = new Map(
      (practice?.installed ? practice.players : []).map((player) => [
        player.player_id,
        player,
      ]),
    );
    return map;
  }, [practice]);
  const drillsShown = Boolean(practice?.installed && practiceOptions);
  const campApplied = Boolean(focus.camp_applied);
  const drillsLocked = Boolean(practice?.camp_applied) || campApplied;

  const dirtyCount =
    Object.keys(focusDrafts).length + Object.keys(drillDrafts).length;
  useEffect(() => {
    onDirtyChange(dirtyCount > 0);
  }, [dirtyCount, onDirtyChange]);

  const focusOf = (player: TrainingCampPlayer): FocusDraft =>
    focusDrafts[player.player_id] ?? savedFocus(player);
  const editFocus = (player: TrainingCampPlayer, patch: Partial<FocusDraft>) =>
    setFocusDrafts((drafts) => {
      const next = { ...(drafts[player.player_id] ?? savedFocus(player)), ...patch };
      const rest = { ...drafts };
      if (sameFocus(next, savedFocus(player))) delete rest[player.player_id];
      else rest[player.player_id] = next;
      return rest;
    });
  const savedDrill = (playerId: number): FamiliarityPositionCode | null =>
    practiceByPlayer.get(playerId)?.camp_position ?? null;
  const drillOf = (playerId: number): FamiliarityPositionCode | null =>
    playerId in drillDrafts ? drillDrafts[playerId] : savedDrill(playerId);
  const editDrill = (playerId: number, value: FamiliarityPositionCode | null) =>
    setDrillDrafts((drafts) => {
      const rest = { ...drafts };
      if (value === savedDrill(playerId)) delete rest[playerId];
      else rest[playerId] = value;
      return rest;
    });
  const reset = () => {
    setFocusDrafts({});
    setDrillDrafts({});
  };

  const inScope = filterCampPlayers(focus.players, scope);
  const applyBulk = () => {
    let changed = 0;
    let skipped = 0;
    if (bulkAttr !== "keep" || bulkIntensity !== "keep") {
      const choice: BulkFocusChoice = {
        attr: bulkAttr === "keep" ? "keep" : bulkAttr === "none" ? null : bulkAttr,
        intensity: bulkIntensity,
        onlyWithout,
      };
      const result = bulkFocusDrafts(inScope, focusDrafts, choice, options.skills);
      setFocusDrafts(result.drafts);
      changed += result.changed;
      skipped += result.skipped;
    }
    if (drillsShown && bulkDrill !== "keep" && !drillsLocked) {
      const next = { ...drillDrafts };
      inScope.forEach((player) => {
        const practicePlayer = practiceByPlayer.get(player.player_id);
        if (!practicePlayer) return;
        const current = drillOf(player.player_id);
        if (onlyWithout && current !== null) return;
        const value =
          bulkDrill === "none"
            ? null
            : bulkDrill === "best"
              ? (practicePlayer.positions[0]?.position_code ?? null)
              : bulkDrill;
        if (value === current) return;
        changed += 1;
        if (value === savedDrill(player.player_id)) delete next[player.player_id];
        else next[player.player_id] = value;
      });
      setDrillDrafts(next);
    }
    enqueueSnackbar(
      changed === 0
        ? "Nothing changed: every player in reach already has that."
        : `${changed} change${changed === 1 ? "" : "s"} made. Save Spring Training to keep them.${skipped ? ` ${skipped} player${skipped === 1 ? " was" : "s were"} left alone (locked, or no pitch in that slot).` : ""}`,
      { variant: changed === 0 ? "info" : "success" },
    );
  };

  const save = async () => {
    const edited = focus.players.filter((player) => player.player_id in focusDrafts);
    const toSet = edited.filter((player) => focusDrafts[player.player_id].attr !== null);
    const toClear = edited.filter(
      (player) => focusDrafts[player.player_id].attr === null && player.focus_attr !== null,
    );
    const drills = Object.entries(drillDrafts).map(([playerId, position]) => ({
      player_id: Number(playerId),
      camp_position: position,
    }));
    setSaving(true);
    let wroteSomething = false;
    try {
      if (toSet.length > 0) {
        await BaseballService.SetTrainingCampFocus({
          org_id: orgId,
          league_year_id: focus.league_year_id,
          items: toSet.map((player) => ({
            player_id: player.player_id,
            attr: focusDrafts[player.player_id].attr as string,
            intensity: focusDrafts[player.player_id].intensity,
          })),
          set_by: username,
        });
        wroteSomething = true;
      }
      if (toClear.length > 0) {
        await Promise.all(
          toClear.map((player) =>
            BaseballService.ClearTrainingCampFocus({
              org_id: orgId,
              league_year_id: focus.league_year_id,
              player_id: player.player_id,
            }),
          ),
        );
        wroteSomething = true;
      }
      if (drills.length > 0) {
        await BaseballService.SavePractice({
          org_id: orgId,
          league_year_id: practice?.league_year_id,
          items: drills,
          set_by: username,
        });
        wroteSomething = true;
      }
      enqueueSnackbar("Spring Training saved.", { variant: "success" });
      reset();
      onSaved();
    } catch (cause: unknown) {
      console.error(`Baseball Spring Training: save for org ${orgId} failed`, cause);
      enqueueSnackbar(
        `${gameplanError(cause, "Spring Training could not be saved.")}${wroteSomething ? " Some of it was saved; the page now shows what is on record." : ""}`,
        { variant: "error", autoHideDuration: 7000 },
      );
      // Part of the save went through: show what the league now holds.
      if (wroteSomething) {
        reset();
        onSaved();
      }
    } finally {
      setSaving(false);
    }
  };

  const players = filterCampPlayers(focus.players, filter);
  const columns = drillsShown ? 6 : 5;
  const levelCounts = useMemo(() => {
    const counts = new Map<number, { total: number; withFocus: number }>();
    focus.players.forEach((player) => {
      const count = counts.get(player.level) ?? { total: 0, withFocus: 0 };
      count.total += 1;
      if ((focusDrafts[player.player_id] ?? savedFocus(player)).attr) count.withFocus += 1;
      counts.set(player.level, count);
    });
    return counts;
  }, [focus.players, focusDrafts]);
  const withFocus = focus.players.filter((player) => focusOf(player).attr).length;
  const abilitySkills = options.skills.filter((skill) => skill.kind === "ability");
  const pitchSkills = options.skills.filter((skill) => skill.kind === "pitch");

  return (
    <div className="flex flex-col gap-2">
      <SportPanel title="How Spring Training works">
        <p className="px-3 pb-2 text-left text-sm">
          Spring Training runs once, in the preseason. Give each player one
          skill to push: for this year&apos;s development that skill is treated
          as if its potential were a few grades better, or worse if a hard
          camp backfires.
          {drillsShown && practiceOptions
            ? ` A position drill adds ${practiceOptions.camp_points} points of familiarity at that position (less for older players).`
            : ""}{" "}
          {campApplied
            ? "This season's Spring Training has been run, so these choices are final."
            : "You can change everything here until the league runs Spring Training."}
        </p>
        <ul className="grid gap-2 px-3 pb-3 sm:grid-cols-3">
          {intensityOptions.map((option) => {
            const tone = RISK_TONE[campRisk(option)];
            return (
              <li
                key={option.intensity}
                className={`rounded-lg border-l-4 px-3 py-2 text-left ${tone.card}`}
              >
                <div className="flex items-baseline justify-between gap-2 text-sm font-semibold">
                  <span className={tone.text}>{INTENSITY_LABEL[option.intensity]}</span>
                  <span>
                    {option.backfire_pct > 0 ? `${option.backfire_pct}% risk` : "No risk"}
                  </span>
                </div>
                <div className="text-xs">{campOddsText(option)}</div>
                <div className="text-xs text-(--text-muted)">
                  On average {signedGrades(campAverageSteps(option))}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
          These are the league&apos;s odds this season. A potential near the
          top of the scale has less room to rise, so &ldquo;Trains as&rdquo;
          below shows what each player&apos;s skill would actually reach.
        </p>
      </SportPanel>

      {!campApplied && (
        <BulkPanel
          isCollege={isCollege}
          levels={levels}
          teamByLevel={teamByLevel}
          scope={scope}
          onScopeChange={setScope}
          reach={inScope.length}
          disabled={saving}
          onApply={applyBulk}
          note={
            <>
              Changes are made here on the page, like any other edit: look
              them over, then Save Spring Training. A pitch goes only to
              players who throw one in that slot.
            </>
          }
        >
          <label className="flex flex-col gap-1 text-xs text-(--text-muted)">
            Focus skill
            <select
              className={campBulkSelectClass}
              value={bulkAttr}
              onChange={(event) => setBulkAttr(event.target.value)}
            >
              <option value="keep">Leave as is</option>
              <option value="none">No focus</option>
              <optgroup label="Abilities">
                {abilitySkills.map((skill) => (
                  <option key={skill.attr} value={skill.attr}>
                    {skill.label}
                  </option>
                ))}
              </optgroup>
              {pitchSkills.length > 0 && (
                <optgroup label="Pitches (players who throw one there)">
                  {pitchSkills.map((skill) => (
                    <option key={skill.attr} value={skill.attr}>
                      {skill.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          <div className="flex flex-col gap-1 text-xs text-(--text-muted)">
            Intensity
            <IntensityPicker<CampIntensity | "keep">
              label="Intensity for the players in reach"
              options={intensityOptions}
              value={bulkIntensity}
              onChange={setBulkIntensity}
              keepLabel="Leave as is"
            />
          </div>
          {drillsShown && practiceOptions && (
            <label className="flex flex-col gap-1 text-xs text-(--text-muted)">
              Position drill
              <select
                className={campBulkSelectClass}
                value={bulkDrill}
                disabled={drillsLocked}
                onChange={(event) => setBulkDrill(event.target.value as BulkDrill)}
              >
                <option value="keep">Leave as is</option>
                <option value="none">No drill</option>
                <option value="best">His most familiar position</option>
                {practiceOptions.positions.map((option) => (
                  <option key={option.position_code} value={option.position_code}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-sm text-(--text-primary)">
            <input
              type="checkbox"
              checked={onlyWithout}
              onChange={(event) => setOnlyWithout(event.target.checked)}
            />
            Only players without one yet
          </label>
        </BulkPanel>
      )}

      {!campApplied && (
        <GameplanSaveBar
          dirty={dirtyCount > 0}
          saving={saving}
          dirtyLabel={`${dirtyCount} unsaved change${dirtyCount === 1 ? "" : "s"}`}
          saveLabel="Save Spring Training"
          onReset={reset}
          onSave={save}
        />
      )}

      <SportPanel
        title={`Spring Training plan · ${withFocus} of ${focus.players.length} players have a focus`}
      >
        {players.length === 0 ? (
          <SportEmpty>No players match.</SportEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table data-keep-table className={`${sportTableClass} min-w-[860px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
                  <th scope="col" className={sportCell}>Focus skill</th>
                  <th scope="col" className={sportCell} title="His rating in that skill now, and its potential">
                    Now · potential
                  </th>
                  <th scope="col" className={sportCell}>Intensity</th>
                  <th
                    scope="col"
                    className={sportCell}
                    title="The potential grade the skill develops at this year, and the odds"
                  >
                    Trains as
                  </th>
                  {drillsShown && <th scope="col" className={sportCell}>Position drill</th>}
                </tr>
              </thead>
              <tbody>
                {players.map((player, index) => {
                  const draft = focusOf(player);
                  const locked = player.locked || campApplied;
                  const choices = skillChoices(options.skills, player.pitches);
                  const known =
                    draft.attr === null ||
                    [...choices.abilities, ...choices.pitches].some(
                      (choice) => choice.attr === draft.attr,
                    );
                  const rosterPlayer = rosterById.get(player.player_id);
                  const isAbility = choices.abilities.some(
                    (choice) => choice.attr === draft.attr,
                  );
                  // Ratings and potentials are keyed by attribute name.
                  const rating: DisplayValue =
                    rosterPlayer && isAbility
                      ? ((rosterPlayer.ratings as unknown as Record<string, DisplayValue>)[
                          `${draft.attr}_display`
                        ] ?? null)
                      : null;
                  const potential =
                    rosterPlayer && isAbility
                      ? ((rosterPlayer.potentials as unknown as Record<string, string | null>)[
                          `${draft.attr}_pot`
                        ] ?? null)
                      : null;
                  const intensity = intensityByKey.get(draft.intensity);
                  const outcome =
                    draft.attr && intensity
                      ? campOutcome(options.grade_ladder, potential, intensity)
                      : null;
                  const tone = intensity ? RISK_TONE[campRisk(intensity)] : null;
                  const practicePlayer = practiceByPlayer.get(player.player_id);
                  const startsLevel =
                    !isCollege && (index === 0 || players[index - 1].level !== player.level);
                  const count = levelCounts.get(player.level);
                  const edited =
                    player.player_id in focusDrafts || player.player_id in drillDrafts;
                  return (
                    <Fragment key={player.player_id}>
                      {startsLevel && (
                        <CampLevelHeading
                          level={player.level}
                          team={teamByLevel.get(player.level)}
                          columns={columns}
                        >
                          {count ? `${count.withFocus} of ${count.total} with a focus` : null}
                        </CampLevelHeading>
                      )}
                      <tr
                        className={`${sportRowClass} ${edited ? "bg-(--accent-warning)/10" : ""}`}
                      >
                        <CampPlayerCell
                          playerId={player.player_id}
                          name={player.name}
                          age={player.age}
                          ptype={player.ptype}
                          teamId={teamByLevel.get(player.level)?.team_id}
                        />
                        <td className={sportCell}>
                          <select
                            aria-label={`Focus skill for ${player.name}`}
                            className={campSelectClass}
                            value={draft.attr ?? ""}
                            disabled={locked || saving}
                            onChange={(event) =>
                              editFocus(player, { attr: event.target.value || null })
                            }
                          >
                            <option value="">No focus</option>
                            {!known && draft.attr && (
                              <option value={draft.attr}>
                                {player.focus_label ?? draft.attr}
                              </option>
                            )}
                            <optgroup label="Abilities">
                              {choices.abilities.map((choice) => (
                                <option key={choice.attr} value={choice.attr}>
                                  {choice.label}
                                </option>
                              ))}
                            </optgroup>
                            {choices.pitches.length > 0 && (
                              <optgroup label="Pitches (all four parts)">
                                {choices.pitches.map((choice) => (
                                  <option key={choice.attr} value={choice.attr}>
                                    {choice.label}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        </td>
                        <td className={sportCell}>
                          {draft.attr && isAbility && rosterPlayer ? (
                            <span className="inline-flex items-baseline gap-1.5">
                              <Rating value={rating} estimated={isEstimated(rosterPlayer)} />
                              <span className="text-(--text-muted)">·</span>
                              <span className="font-semibold">{potential ?? "–"}</span>
                            </span>
                          ) : (
                            <span className="text-(--text-muted)">–</span>
                          )}
                        </td>
                        <td className={sportCell}>
                          <IntensityPicker<CampIntensity>
                            label={`Intensity for ${player.name}`}
                            options={intensityOptions}
                            value={draft.intensity}
                            onChange={(value) => editFocus(player, { intensity: value })}
                            disabledReason={
                              locked || saving
                                ? "Locked"
                                : draft.attr === null
                                  ? "Pick a focus skill first"
                                  : undefined
                            }
                          />
                        </td>
                        <td className={sportCell}>
                          {locked && player.focus_attr ? (
                            <SportChip>Applied</SportChip>
                          ) : outcome && intensity && tone ? (
                            <span
                              className={tone.text}
                              title={`${campOddsText(intensity)}${outcome.up === potential ? ". Already at the top of the scale: no room to rise." : ""}`}
                            >
                              {outcome.down ? `${100 - intensity.backfire_pct}%: ` : ""}
                              <span className="font-semibold">{outcome.up}</span>
                              {outcome.down && (
                                <span>
                                  {" "}
                                  · {intensity.backfire_pct}%:{" "}
                                  <span className="font-semibold">{outcome.down}</span>
                                </span>
                              )}
                            </span>
                          ) : draft.attr && intensity && tone ? (
                            <span className={tone.text} title={campOddsText(intensity)}>
                              {intensity.backfire_pct > 0
                                ? `${100 - intensity.backfire_pct}%: +${intensity.steps_up} · ${intensity.backfire_pct}%: −${intensity.steps_down}`
                                : `+${intensity.steps_up}`}
                            </span>
                          ) : (
                            <span className="text-(--text-muted)">–</span>
                          )}
                        </td>
                        {drillsShown && practiceOptions && (
                          <td className={sportCell}>
                            {practicePlayer ? (
                              <PositionSelect
                                ariaLabel={`Position drill for ${player.name}`}
                                emptyLabel="No drill"
                                options={practiceOptions.positions}
                                familiarity={practicePlayer.positions}
                                value={drillOf(player.player_id)}
                                disabled={drillsLocked || saving}
                                onChange={(value) => editDrill(player.player_id, value)}
                              />
                            ) : (
                              <span className="text-(--text-muted)">–</span>
                            )}
                          </td>
                        )}
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SportPanel>
    </div>
  );
};

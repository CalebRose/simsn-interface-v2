import { FC, Fragment, useEffect, useMemo, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { BaseballService } from "../../../../_services/baseballService";
import {
  changedPicks,
  practiceStepShare,
  skillChoices,
} from "../../../../_utility/baseballCamp";
import {
  FamiliarityPositionCode,
  PracticeOptions,
  PracticePick,
  PracticePlayer,
  PracticeResponse,
} from "../../../../models/baseball/baseballPracticeModels";
import { BaseballTeam } from "../../../../models/baseball/baseballModels";
import {
  GameplanSaveBar,
  gameplanError,
} from "../../../Gameplan/BaseballGameplan/gameplanControls";
import { TIER_TONE } from "../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { SportButton } from "../../../Common/SportKit";
import {
  BulkPanel,
  BulkScope,
  CampFilter,
  CampLevelHeading,
  CampPlayerCell,
  PositionSelect,
  campBulkSelectClass,
  campSelectClass,
  filterCampPlayers,
} from "./campShared";

const POSITIONS_SHOWN = 5;

/** A bulk position: leave, automatic, his most familiar, or a position. */
type BulkPosition = "keep" | "auto" | "best" | FamiliarityPositionCode;

/** The two standing picks, as the save sends them. */
type PracticePicks = {
  position_code: FamiliarityPositionCode | null;
  attr: string | null;
};

const savedPicks = (player: PracticePlayer): PracticePicks => ({
  position_code: player.practice_position,
  attr: player.practice_attr,
});

interface PracticeBoardProps {
  isCollege: boolean;
  orgId: number;
  username: string | undefined;
  practice: PracticeResponse;
  options: PracticeOptions;
  /** Each player's pitches by slot, to name the pitch attributes. */
  pitchesByPlayer: Map<number, (string | null)[]>;
  teamByLevel: Map<number, BaseballTeam>;
  /** The club's levels, top first. */
  levels: number[];
  /** Each player's Spring Training focus skill, to import. */
  campFocusByPlayer: Map<number, string | null>;
  filter: CampFilter;
  onSaved: () => void;
  onDirtyChange: (dirty: boolean) => void;
}

/**
 * In-season practice: the position each player works at every week and the
 * attribute he puts extra time into, with how ready he is at each position.
 * Set one by one, for many at once, or copied from Spring Training.
 */
export const PracticeBoard: FC<PracticeBoardProps> = ({
  isCollege,
  orgId,
  username,
  practice,
  options,
  pitchesByPlayer,
  teamByLevel,
  levels,
  campFocusByPlayer,
  filter,
  onSaved,
  onDirtyChange,
}) => {
  const [drafts, setDrafts] = useState<Record<number, Partial<PracticePicks>>>({});
  const [saving, setSaving] = useState(false);
  const [scope, setScope] = useState<BulkScope>({ level: null, kind: "all" });
  const [bulkPosition, setBulkPosition] = useState<BulkPosition>("keep");
  const [bulkAttr, setBulkAttr] = useState<string>("keep");
  const [onlyAutomatic, setOnlyAutomatic] = useState(false);

  const savedByPlayer = useMemo(
    () => new Map(practice.players.map((player) => [player.player_id, savedPicks(player)])),
    [practice.players],
  );
  const changes = useMemo(
    () =>
      Object.entries(drafts).flatMap(([playerId, draft]) => {
        const saved = savedByPlayer.get(Number(playerId));
        const changed = saved ? changedPicks(saved, draft) : {};
        return Object.keys(changed).length > 0
          ? [{ player_id: Number(playerId), ...changed } as PracticePick]
          : [];
      }),
    [drafts, savedByPlayer],
  );
  const dirty = changes.length > 0;
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const edit = (playerId: number, patch: Partial<PracticePicks>) =>
    setDrafts((current) => ({
      ...current,
      [playerId]: { ...current[playerId], ...patch },
    }));
  const picksOf = (player: PracticePlayer): PracticePicks => ({
    ...savedPicks(player),
    ...drafts[player.player_id],
  });

  const inScope = filterCampPlayers(practice.players, scope);
  /** Applies `pick` to every player in reach; it answers null to leave one alone. */
  const applyToScope = (
    pick: (player: PracticePlayer, picks: PracticePicks) => Partial<PracticePicks> | null,
    doneNote: string,
  ) => {
    let changed = 0;
    let skipped = 0;
    const next = { ...drafts };
    inScope.forEach((player) => {
      const current = picksOf(player);
      if (onlyAutomatic && (current.position_code !== null || current.attr !== null)) return;
      const patch = pick(player, current);
      if (!patch) {
        skipped += 1;
        return;
      }
      const merged = { ...current, ...patch };
      if (merged.position_code === current.position_code && merged.attr === current.attr) return;
      changed += 1;
      next[player.player_id] = { ...next[player.player_id], ...patch };
    });
    setDrafts(next);
    enqueueSnackbar(
      changed === 0
        ? "Nothing changed: every player in reach already has that."
        : `${changed} player${changed === 1 ? "" : "s"} changed. ${doneNote}${skipped ? ` ${skipped} left alone.` : ""}`,
      { variant: changed === 0 ? "info" : "success" },
    );
  };
  const applyBulk = () =>
    applyToScope((player) => {
      const patch: Partial<PracticePicks> = {};
      if (bulkPosition !== "keep") {
        patch.position_code =
          bulkPosition === "auto"
            ? null
            : bulkPosition === "best"
              ? (player.positions[0]?.position_code ?? null)
              : bulkPosition;
      }
      if (bulkAttr !== "keep") {
        const attr = bulkAttr === "auto" ? null : bulkAttr;
        if (attr !== null) {
          const choices = skillChoices(options.attributes, pitchesByPlayer.get(player.player_id));
          const allowed = [...choices.abilities, ...choices.pitches].some(
            (choice) => choice.attr === attr,
          );
          // A pitch he does not throw: leave his attribute, still set his position.
          if (!allowed) return bulkPosition !== "keep" ? { position_code: patch.position_code } : null;
        }
        patch.attr = attr;
      }
      return patch;
    }, "Save practice to keep them.");
  // Spring Training's drill becomes the practice position, its focus the
  // practice attribute; a player with neither is left as he is.
  const importFromCamp = () =>
    applyToScope((player) => {
      const patch: Partial<PracticePicks> = {};
      if (player.camp_position) patch.position_code = player.camp_position;
      const focusAttr = campFocusByPlayer.get(player.player_id);
      if (focusAttr) patch.attr = focusAttr;
      return Object.keys(patch).length > 0 ? patch : null;
    }, "Copied from Spring Training; save practice to keep them.");

  const save = async () => {
    setSaving(true);
    try {
      await BaseballService.SavePractice({
        org_id: orgId,
        league_year_id: practice.league_year_id,
        items: changes,
        set_by: username,
      });
      enqueueSnackbar("Practice saved.", { variant: "success" });
      setDrafts({});
      onSaved();
    } catch (cause: unknown) {
      console.error(`Baseball practice: save for org ${orgId} failed`, cause);
      enqueueSnackbar(gameplanError(cause, "Practice could not be saved."), {
        variant: "error",
        autoHideDuration: 6000,
      });
    } finally {
      setSaving(false);
    }
  };

  const players = filterCampPlayers(practice.players, filter);
  const attributeLabel = useMemo(
    () => new Map(options.attributes.map((attribute) => [attribute.attr, attribute.label])),
    [options.attributes],
  );
  const penaltyNote =
    practice.intensity > 0
      ? `This season the league applies ${Math.round(practice.intensity * 100)}% of the fielding penalty for playing a position a player is not ready for.`
      : "This season the league applies no fielding penalty for playing out of position, so the tiers are a guide only.";

  return (
    <div className="flex flex-col gap-2">
      <SportPanel title="How practice works">
        <p className="px-3 pb-3 text-left text-sm">
          These are standing orders for every week of the regular season, and
          can be changed at any time. A <strong>practice position</strong>{" "}
          builds familiarity there each week, whether or not he plays it
          {options.practice_share > 0
            ? ` (about ${Math.round(options.practice_share * 100)}% of what a starter earns)`
            : ""}
          . A <strong>practice attribute</strong> banks weeks toward{" "}
          {options.practice_attr_steps === 1
            ? "one potential grade"
            : `${options.practice_attr_steps} potential grades`}{" "}
          of extra development at the end of the season; split the season and
          each attribute gets its share. Left on automatic, a player works at
          his own position and on his Spring Training focus. Hurt players
          earn nothing.{" "}
          {penaltyNote}
        </p>
      </SportPanel>

      <BulkPanel
        isCollege={isCollege}
        levels={levels}
        teamByLevel={teamByLevel}
        scope={scope}
        onScopeChange={setScope}
        reach={inScope.length}
        disabled={saving}
        onApply={applyBulk}
        extra={
          <SportButton
            size="sm"
            variant="secondary"
            disabled={saving || inScope.length === 0}
            title="Each player's Spring Training position drill becomes his practice position, and his focus skill his practice attribute. A player with neither is left as he is."
            onClick={importFromCamp}
          >
            Import from Spring Training
          </SportButton>
        }
        note={
          <>
            Changes are made here on the page: look them over, then Save
            practice. Import from Spring Training copies each player&apos;s
            drill and focus skill to his practice orders.
          </>
        }
      >
        <label className="flex flex-col gap-1 text-xs text-(--text-muted)">
          Practice position
          <select
            className={campBulkSelectClass}
            value={bulkPosition}
            onChange={(event) => setBulkPosition(event.target.value as BulkPosition)}
          >
            <option value="keep">Leave as is</option>
            <option value="auto">Automatic (his position)</option>
            <option value="best">His most familiar position</option>
            {options.positions.map((option) => (
              <option key={option.position_code} value={option.position_code}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-(--text-muted)">
          Practice attribute
          <select
            className={campBulkSelectClass}
            value={bulkAttr}
            onChange={(event) => setBulkAttr(event.target.value)}
          >
            <option value="keep">Leave as is</option>
            <option value="auto">Automatic (Spring Training focus)</option>
            <optgroup label="Abilities">
              {options.attributes
                .filter((attribute) => attribute.kind === "ability")
                .map((attribute) => (
                  <option key={attribute.attr} value={attribute.attr}>
                    {attribute.label}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Pitches (players who throw one there)">
              {options.attributes
                .filter((attribute) => attribute.kind === "pitch")
                .map((attribute) => (
                  <option key={attribute.attr} value={attribute.attr}>
                    {attribute.label}
                  </option>
                ))}
            </optgroup>
          </select>
        </label>
        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 text-sm text-(--text-primary)">
          <input
            type="checkbox"
            checked={onlyAutomatic}
            onChange={(event) => setOnlyAutomatic(event.target.checked)}
          />
          Only players still on automatic
        </label>
      </BulkPanel>

      <GameplanSaveBar
        dirty={dirty}
        saving={saving}
        dirtyLabel={`${changes.length} player${changes.length === 1 ? "" : "s"} with unsaved changes`}
        saveLabel="Save practice"
        onReset={() => setDrafts({})}
        onSave={save}
      />

      <SportPanel title={`Practice plan · ${players.length} players`}>
        {players.length === 0 ? (
          <SportEmpty>No players match.</SportEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table data-keep-table className={`${sportTableClass} min-w-[900px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
                  <th
                    scope="col"
                    className={sportCell}
                    title="His best positions and his familiarity at each, 0 to 100"
                  >
                    Ready at
                  </th>
                  <th scope="col" className={sportCell}>Practice position</th>
                  <th scope="col" className={sportCell}>Practice attribute</th>
                  <th
                    scope="col"
                    className={sportCell}
                    title="Weeks banked on each attribute this season"
                  >
                    Banked
                  </th>
                </tr>
              </thead>
              <tbody>
                {players.map((player, index) => {
                  const picks = picksOf(player);
                  const choices = skillChoices(
                    options.attributes,
                    pitchesByPlayer.get(player.player_id),
                  );
                  const known =
                    picks.attr === null ||
                    [...choices.abilities, ...choices.pitches].some(
                      (choice) => choice.attr === picks.attr,
                    );
                  const startsLevel =
                    !isCollege && (index === 0 || players[index - 1].level !== player.level);
                  const saved = savedByPlayer.get(player.player_id);
                  const edited =
                    saved !== undefined &&
                    Object.keys(changedPicks(saved, drafts[player.player_id] ?? {})).length > 0;
                  const banked = Object.entries(player.attr_weeks).sort(
                    ([, a], [, b]) => b - a,
                  );
                  return (
                    <Fragment key={player.player_id}>
                      {startsLevel && (
                        <CampLevelHeading
                          level={player.level}
                          team={teamByLevel.get(player.level)}
                          columns={5}
                        />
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
                          <span className="inline-flex flex-wrap gap-1">
                            {player.positions.slice(0, POSITIONS_SHOWN).map((position) => (
                              <span
                                key={position.position_code}
                                title={`${position.label}: ${position.tier}${position.played ? "" : ", from related positions only"}${position.penalty ? `, ${Math.round(position.penalty * 100)}% fielding penalty` : ""}`}
                                className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[0.7rem] font-semibold ${TIER_TONE[position.tier]}`}
                              >
                                {position.label}
                                {position.familiarity !== undefined
                                  ? ` ${Math.round(position.familiarity)}`
                                  : ""}
                                <span className="sr-only"> {position.tier}</span>
                              </span>
                            ))}
                            {player.positions.length === 0 && (
                              <span className="text-(--text-muted)">–</span>
                            )}
                          </span>
                        </td>
                        <td className={sportCell}>
                          <PositionSelect
                            ariaLabel={`Practice position for ${player.name}`}
                            emptyLabel="Automatic (his position)"
                            options={options.positions}
                            familiarity={player.positions}
                            value={picks.position_code}
                            disabled={saving}
                            onChange={(value) =>
                              edit(player.player_id, { position_code: value })
                            }
                          />
                        </td>
                        <td className={sportCell}>
                          <select
                            aria-label={`Practice attribute for ${player.name}`}
                            className={campSelectClass}
                            value={picks.attr ?? ""}
                            disabled={saving}
                            onChange={(event) =>
                              edit(player.player_id, { attr: event.target.value || null })
                            }
                          >
                            <option value="">Automatic (Spring Training focus)</option>
                            {!known && picks.attr && (
                              <option value={picks.attr}>
                                {attributeLabel.get(picks.attr) ?? picks.attr}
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
                        <td className="px-2 py-1.5 text-left text-xs">
                          {banked.length === 0 ? (
                            <span className="text-(--text-muted)">–</span>
                          ) : (
                            banked.map(([attr, weeks]) => (
                              <div key={attr} className="whitespace-nowrap">
                                {choices.pitches.find((choice) => choice.attr === attr)?.label ??
                                  attributeLabel.get(attr) ??
                                  attr}
                                : {weeks} wk
                                <span className="text-(--text-muted)">
                                  {" "}
                                  (
                                  {Math.round(
                                    practiceStepShare(
                                      weeks,
                                      practice.weeks_in_season,
                                      options.practice_attr_steps,
                                    ) * 100,
                                  )}
                                  % of a grade)
                                </span>
                              </div>
                            ))
                          )}
                        </td>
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

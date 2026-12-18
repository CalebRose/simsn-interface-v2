import { FC, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import {
  BaseballDraftPlan,
  useBaseballDraftBoardPlayers,
  useBaseballDraftPreview,
} from "../../../../_hooks/useBaseballDraftRoom";
import {
  DRAFT_LEANS,
  DRAFT_NEEDS,
  EMPTY_DRAFT_PLAN,
  autoReasonText,
  moveOnBoard,
  planProblem,
  planSummary,
  prospectOrigin,
  prospectSpot,
  removeFromBoard,
  samePlan,
} from "../../../../_utility/baseballDraft";
import {
  DraftAgeLean,
  DraftNeedGroup,
  DraftPlan,
  DraftPlanTarget,
  DraftSourceLean,
} from "../../../../models/baseball/baseballDraftModels";
import { GameplanSaveBar } from "../../../Gameplan/BaseballGameplan/gameplanControls";
import { Rating } from "../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { SportButton, SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import {
  BaseballPlayerLink,
  useBaseballScoutingChange,
} from "../../../Team/baseball/BaseballPlayerCard";
import { DraftButton, DraftRoomView, prospectName } from "./draftDisplay";

const PREVIEW_PICKS = 8;
const selectClass =
  "h-9 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)";
const iconButton =
  "inline-flex h-7 w-7 items-center justify-center rounded-md border-0 bg-(--sport-surface-2) p-0 text-sm hover:border-0 disabled:opacity-30";

interface DraftBoardPlanProps {
  room: DraftRoomView;
  plan: BaseballDraftPlan;
  onOpenProspects: () => void;
}

/**
 * How a club drafts when nobody is at the desk: its board (players it will
 * take in this order, whatever else is true), its plan (what it wants its
 * class to look like once the board runs out), and what those add up to.
 */
export const DraftBoardPlan: FC<DraftBoardPlanProps> = ({ room, plan, onOpenProspects }) => {
  const { orgId, leagueYearId, picks } = room;
  const saved = plan.response;
  const needs = saved?.needs ?? DRAFT_NEEDS;
  const board = saved?.board ?? [];
  const picksMade = picks.filter((pick) => pick.player_id !== null).length;
  const picksLeft = picks.filter(
    (pick) => pick.player_id === null && pick.current_org_id === orgId,
  ).length;

  const boardPlayers = useBaseballDraftBoardPlayers(
    saved?.installed ? orgId : null,
    leagueYearId,
    board,
    picksMade,
  );
  const preview = useBaseballDraftPreview(
    saved?.installed ? orgId : null,
    leagueYearId,
    PREVIEW_PICKS,
    `${picksMade}:${plan.version}`,
  );
  const reloadBoard = boardPlayers.reload;
  const reloadPreview = preview.reload;
  // Scouting changes what the club sees, and so who it would take.
  useBaseballScoutingChange(() => {
    reloadBoard();
    reloadPreview();
  });

  // The plan is edited as a draft and saved as a whole.
  const [draft, setDraft] = useState<DraftPlan>(saved?.plan ?? EMPTY_DRAFT_PLAN);
  const [saving, setSaving] = useState(false);
  const savedPlan = saved?.plan;
  useEffect(() => {
    if (savedPlan) setDraft(savedPlan);
  }, [savedPlan]);

  const [boardBusy, setBoardBusy] = useState(false);
  const saveBoard = async (next: number[]) => {
    setBoardBusy(true);
    const problem = await plan.save({ board: next });
    setBoardBusy(false);
    if (problem) enqueueSnackbar(problem, { variant: "error", autoHideDuration: 5000 });
  };

  const savePlan = async () => {
    setSaving(true);
    const problem = await plan.save({ plan: draft });
    setSaving(false);
    enqueueSnackbar(problem ?? "Draft plan saved.", {
      variant: problem ? "error" : "success",
      autoHideDuration: problem ? 5000 : 3000,
    });
  };

  if (orgId === null) {
    return (
      <SportPanel>
        <SportEmpty>A board and a plan belong to a club. You do not run an MLB club.</SportEmpty>
      </SportPanel>
    );
  }

  const setTarget = (index: number, change: Partial<DraftPlanTarget>) =>
    setDraft((before) => ({
      ...before,
      targets: before.targets.map((target, at) => (at === index ? { ...target, ...change } : target)),
    }));
  const moveTarget = (index: number, delta: number) =>
    setDraft((before) => {
      const to = index + delta;
      if (to < 0 || to >= before.targets.length) return before;
      const targets = [...before.targets];
      [targets[index], targets[to]] = [targets[to], targets[index]];
      return { ...before, targets };
    });
  const addTarget = (group: DraftNeedGroup) =>
    setDraft((before) => ({
      ...before,
      targets: [...before.targets, { group, count: 1, ready: false }],
    }));
  const isPitching = (group: DraftNeedGroup) =>
    Boolean(needs.find((need) => need.group === group)?.pitching);
  const dirty = savedPlan ? !samePlan(draft, savedPlan) : false;
  const problem = planProblem(draft, picksLeft);
  const draftedOnBoard = (boardPlayers.data ?? []).filter((player) => player.drafted !== null);

  return (
    <SportLoad loading={plan.loading && !saved} error={saved ? null : plan.error} rows={8}>
      {saved && !saved.installed ? (
        <SportPanel>
          <SportEmpty>
            Boards, plans and autopilot are not turned on for the league yet.
            They arrive with the next league server update.
          </SportEmpty>
        </SportPanel>
      ) : (
        saved && (
          <div className="grid gap-2 lg:grid-cols-2">
            <SportPanel
              title={`Your board · ${board.length}`}
              classes="lg:col-span-2"
              actions={
                <span className="inline-flex gap-1">
                  {draftedOnBoard.length > 0 && (
                    <SportButton
                      size="xs"
                      variant="secondary"
                      disabled={boardBusy}
                      onClick={() =>
                        saveBoard(
                          board.filter((id) => !draftedOnBoard.some((player) => player.player_id === id)),
                        )
                      }
                    >
                      Clear {draftedOnBoard.length} drafted
                    </SportButton>
                  )}
                  <SportButton size="xs" variant="secondary" onClick={onOpenProspects}>
                    Add from prospects
                  </SportButton>
                </span>
              }
            >
              {board.length === 0 ? (
                <SportEmpty>
                  Your board is empty. Star players on the prospects list to
                  add them: your club takes the highest one still available
                  before it looks at anything else.
                </SportEmpty>
              ) : (
                <SportLoad
                  loading={boardPlayers.loading && !boardPlayers.data}
                  error={boardPlayers.error}
                  rows={Math.min(8, board.length)}
                >
                  <div className={`overflow-x-auto ${boardBusy ? "opacity-60" : ""}`}>
                    <table data-keep-table className={`${sportTableClass} min-w-[720px]`}>
                      <caption className="sr-only">Your draft board, in the order you would pick</caption>
                      <thead className={sportHeadClass}>
                        <tr>
                          <th scope="col" className={`${sportCell} text-right`}>#</th>
                          <th scope="col" className={sportCell}>Player</th>
                          <th scope="col" className={sportCell}>Pos</th>
                          <th scope="col" className={`${sportCell} text-right`}>Age</th>
                          <th scope="col" className={sportCell}>From</th>
                          <th scope="col" className={`${sportCell} text-right`} title="His best position rating, as your scouts see it">
                            Best
                          </th>
                          <th scope="col" className={`${sportCell} text-right`} title="The average of the potentials your scouts see">
                            Pot
                          </th>
                          <th scope="col" className={sportCell}>
                            <span className="sr-only">Order</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(boardPlayers.data ?? []).map((player) => {
                          const name = prospectName(player);
                          const place = board.indexOf(player.player_id);
                          const gone = player.drafted !== null;
                          return (
                            <tr key={player.player_id} className={sportRowClass}>
                              <td className={`${sportNum} text-(--text-muted)`}>{place + 1}</td>
                              <td className={sportCell}>
                                <span className={gone ? "opacity-50" : ""}>
                                  <BaseballPlayerLink playerId={player.player_id} name={name} />
                                </span>
                                {player.drafted && (
                                  <span className="ml-2 text-xs text-(--text-muted)">
                                    Taken by {room.abbrev(player.drafted.org_id)} at #
                                    {player.drafted.overall_pick}
                                  </span>
                                )}
                              </td>
                              <td className={sportCell}>{prospectSpot(player)}</td>
                              <td className={sportNum}>{player.age ?? "–"}</td>
                              <td className={`${sportCell} text-(--text-muted)`}>
                                {prospectOrigin(player)}
                              </td>
                              <td className={sportNum}>
                                <Rating value={player.best} estimated={!player.scouted.ratings} />
                              </td>
                              <td className={sportNum}>
                                <Rating
                                  value={player.potential === null ? null : Math.round(player.potential)}
                                  estimated={!player.scouted.potentials}
                                />
                              </td>
                              <td className={sportCell}>
                                <span className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    className={iconButton}
                                    aria-label={`Move ${name} up`}
                                    disabled={boardBusy || place === 0}
                                    onClick={() => saveBoard(moveOnBoard(board, player.player_id, -1))}
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    className={iconButton}
                                    aria-label={`Move ${name} down`}
                                    disabled={boardBusy || place === board.length - 1}
                                    onClick={() => saveBoard(moveOnBoard(board, player.player_id, 1))}
                                  >
                                    ↓
                                  </button>
                                  <button
                                    type="button"
                                    className={iconButton}
                                    aria-label={`Take ${name} off your board`}
                                    disabled={boardBusy}
                                    onClick={() => saveBoard(removeFromBoard(board, player.player_id))}
                                  >
                                    ✕
                                  </button>
                                  {!gone && (
                                    <DraftButton playerId={player.player_id} name={name} room={room} />
                                  )}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </SportLoad>
              )}
              <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
                The board overrides everything: when your pick is made for
                you, the highest player here who is still available is taken,
                whatever your plan says. Changes save as you make them.
              </p>
            </SportPanel>

            <SportPanel title="Your plan">
              <div className="flex flex-col gap-3 px-3 pb-3 text-left">
                <p className="text-sm text-(--text-muted)">
                  Once your board runs out, your club takes the best player
                  who fills one of these needs, until each is filled. After
                  that it takes the best player available.
                </p>
                {draft.targets.length === 0 ? (
                  <p className="text-sm">No needs set.</p>
                ) : (
                  <ol className="flex flex-col gap-1.5">
                    {draft.targets.map((target, index) => (
                      <li
                        key={`${target.group}:${index}`}
                        className="flex flex-wrap items-center gap-2 rounded-lg bg-(--sport-surface-2) px-2 py-1.5"
                      >
                        <input
                          type="number"
                          min={1}
                          max={40}
                          aria-label={`How many: ${needs.find((need) => need.group === target.group)?.label ?? target.group}`}
                          className="h-8 w-14 rounded-md border-0 bg-(--sport-surface) px-2 text-sm tabular-nums"
                          value={target.count}
                          onChange={(event) =>
                            setTarget(index, {
                              count: Math.max(1, Math.min(40, Math.round(Number(event.target.value) || 1))),
                            })
                          }
                        />
                        <select
                          aria-label="Need"
                          className="h-8 min-w-0 flex-1 rounded-md border-0 bg-(--sport-surface) px-2 text-sm"
                          value={target.group}
                          onChange={(event) => {
                            const group = event.target.value as DraftNeedGroup;
                            setTarget(index, {
                              group,
                              ready: isPitching(group) ? false : target.ready,
                            });
                          }}
                        >
                          {needs.map((need) => (
                            <option key={need.group} value={need.group}>
                              {need.label}
                            </option>
                          ))}
                        </select>
                        {!isPitching(target.group) && (
                          <label
                            className="inline-flex items-center gap-1 text-xs"
                            title="Only players with the experience to play there at once, not ones who would have to learn it"
                          >
                            <input
                              type="checkbox"
                              checked={target.ready}
                              onChange={(event) => setTarget(index, { ready: event.target.checked })}
                            />
                            Plays it now
                          </label>
                        )}
                        <span className="inline-flex gap-1">
                          <button
                            type="button"
                            className={iconButton}
                            aria-label="Move this need up"
                            disabled={index === 0}
                            onClick={() => moveTarget(index, -1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className={iconButton}
                            aria-label="Move this need down"
                            disabled={index === draft.targets.length - 1}
                            onClick={() => moveTarget(index, 1)}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className={iconButton}
                            aria-label="Remove this need"
                            onClick={() =>
                              setDraft((before) => ({
                                ...before,
                                targets: before.targets.filter((_target, at) => at !== index),
                              }))
                            }
                          >
                            ✕
                          </button>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                <select
                  aria-label="Add a need"
                  className={selectClass}
                  value=""
                  onChange={(event) => {
                    if (event.target.value) addTarget(event.target.value as DraftNeedGroup);
                  }}
                >
                  <option value="">Add a need…</option>
                  {needs.map((need) => (
                    <option key={need.group} value={need.group}>
                      {need.label}
                    </option>
                  ))}
                </select>

                <div>
                  <div className="mb-1 text-xs font-semibold uppercase text-(--text-muted)">
                    Ready now or ceiling
                  </div>
                  <SportSegmented<number>
                    label="Ready now or ceiling"
                    options={DRAFT_LEANS}
                    value={draft.lean}
                    onChange={(lean) => setDraft((before) => ({ ...before, lean }))}
                  />
                  <p className="mt-1 text-xs text-(--text-muted)">
                    How much the potential your scouts see counts against
                    what a player is today.
                  </p>
                </div>
                <div className="flex flex-wrap gap-4">
                  <div>
                    <div className="mb-1 text-xs font-semibold uppercase text-(--text-muted)">Age</div>
                    <SportSegmented<DraftAgeLean>
                      label="Age preference"
                      options={[
                        ["any", "No preference"],
                        ["younger", "Younger"],
                        ["older", "Older"],
                      ]}
                      value={draft.age}
                      onChange={(age) => setDraft((before) => ({ ...before, age }))}
                    />
                  </div>
                  <div>
                    <div className="mb-1 text-xs font-semibold uppercase text-(--text-muted)">
                      Comes from
                    </div>
                    <SportSegmented<DraftSourceLean>
                      label="Where players come from"
                      options={[
                        ["any", "Anywhere"],
                        ["college", "College only"],
                        ["hs", "High school only"],
                      ]}
                      value={draft.source}
                      onChange={(source) => setDraft((before) => ({ ...before, source }))}
                    />
                  </div>
                </div>
                {problem && <p className="text-sm text-(--accent-warning)">{problem}</p>}
              </div>
              <GameplanSaveBar
                dirty={dirty}
                saving={saving}
                saveLabel="Save plan"
                onReset={() => savedPlan && setDraft(savedPlan)}
                onSave={savePlan}
              />
            </SportPanel>

            <SportPanel title="What autopilot would do">
              <SportLoad loading={preview.loading && !preview.data} error={preview.error} rows={6}>
                {preview.data && (
                  <div className="flex flex-col text-left">
                    <p className="px-3 pb-2 text-sm">
                      {planSummary(saved.plan, needs)}
                      {dirty && (
                        <span className="text-(--text-muted)"> (Save the plan to see your changes here.)</span>
                      )}
                    </p>
                    {preview.data.needs.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5 px-3 pb-3">
                        {preview.data.needs.map((need, index) => (
                          <li
                            key={`${need.group}:${index}`}
                            className="rounded-md bg-(--sport-surface-2) px-2 py-1 text-xs"
                          >
                            <span className="font-semibold">{need.label}</span>{" "}
                            <span className="tabular-nums text-(--text-muted)">
                              {need.filled} of {need.count}
                              {need.ready ? " · plays it now" : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {preview.data.picks.length === 0 ? (
                      <SportEmpty>Nobody is left in your scouts&apos; view of the pool.</SportEmpty>
                    ) : (
                      <ol className="flex flex-col">
                        {preview.data.picks.map((pick, index) => (
                          <li
                            key={pick.player_id}
                            className="flex items-center gap-3 border-t border-(--sport-divider) px-3 py-1.5 text-sm"
                          >
                            <span className="w-5 tabular-nums text-(--text-muted)">{index + 1}</span>
                            <span className="min-w-0 flex-1">
                              <BaseballPlayerLink
                                playerId={pick.player_id}
                                name={pick.player_name ?? `Player ${pick.player_id}`}
                              />
                            </span>
                            <span className="text-xs text-(--text-muted)">
                              {autoReasonText(pick.reason, pick.group_label)}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                    <p className="border-t border-(--sport-divider) px-3 py-2 text-xs text-(--text-muted)">
                      Your next {PREVIEW_PICKS} automatic picks if nobody else
                      picked in between, by what your scouts see today. Your
                      club has {picksLeft} pick{picksLeft === 1 ? "" : "s"} left.
                    </p>
                  </div>
                )}
              </SportLoad>
            </SportPanel>
          </div>
        )
      )}
    </SportLoad>
  );
};

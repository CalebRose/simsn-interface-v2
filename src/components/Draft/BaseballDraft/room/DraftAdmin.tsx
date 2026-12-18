import { FC, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { BaseballService } from "../../../../_services/baseballService";
import {
  clockLength,
  dayLabel,
  dayOfRound,
  draftDays,
  onAutopilot,
  roundClock,
} from "../../../../_utility/baseballDraft";
import { gameplanError } from "../../../Gameplan/BaseballGameplan/gameplanControls";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import { SportFact } from "../../../Common/SportTable";
import { DraftRoomView } from "./draftDisplay";

interface DraftAdminProps {
  room: DraftRoomView;
  clubs: { id: number; abbrev: string }[];
  /** Read the draft again after an action. */
  onChanged: () => void;
}

const numberClass =
  "h-9 w-24 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm tabular-nums text-(--text-primary)";

/**
 * Running the draft: set it up, start each day, pause it, put clubs on
 * autopilot, and move on to signing. The league calendar can start the
 * draft and each draft day on its own; everything here also works by hand.
 */
export const DraftAdmin: FC<DraftAdminProps> = ({ room, clubs, onChanged }) => {
  const { state, leagueYearId } = room;
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<"signing" | "complete" | null>(null);
  const [rounds, setRounds] = useState(20);

  const savedFirst = roundClock(state, 1);
  const savedSecond = roundClock(state, 2);
  const savedRest = state?.clock?.default ?? 90;
  const [first, setFirst] = useState(savedFirst);
  const [second, setSecond] = useState(savedSecond);
  const [rest, setRest] = useState(savedRest);
  useEffect(() => {
    setFirst(savedFirst);
    setSecond(savedSecond);
    setRest(savedRest);
  }, [savedFirst, savedSecond, savedRest]);

  const run = async (work: () => Promise<unknown>, done: string, failed: string) => {
    setBusy(true);
    try {
      await work();
      enqueueSnackbar(done, { variant: "success", autoHideDuration: 3000 });
      setConfirming(null);
      onChanged();
    } catch (cause: unknown) {
      console.error(`Baseball draft admin: "${failed}" for league year ${leagueYearId}`, cause);
      enqueueSnackbar(gameplanError(cause, failed), { variant: "error", autoHideDuration: 6000 });
    } finally {
      setBusy(false);
    }
  };

  if (!state) {
    return (
      <SportPanel title="Set up the draft">
        <div className="flex flex-col gap-3 px-3 pb-3 text-left">
          <p className="text-sm">
            Setting up fixes the order (reverse of last season&apos;s
            standings, the same in every round), creates every pick, applies
            pick trades already agreed, and ranks the pool of high school
            graduates and college players.
          </p>
          <label className="flex items-center gap-2 text-sm">
            Rounds
            <input
              type="number"
              min={1}
              max={40}
              className={numberClass}
              value={rounds}
              onChange={(event) => setRounds(Math.max(1, Math.min(40, Number(event.target.value) || 1)))}
            />
          </label>
          <div>
            <SportButton
              disabled={busy}
              onClick={() =>
                run(
                  () =>
                    BaseballService.InitializeDraft({
                      league_year_id: leagueYearId,
                      total_rounds: rounds,
                      seconds_per_pick: 90,
                      is_snake: false,
                    }),
                  "The draft is set up.",
                  "The draft could not be set up.",
                )
              }
            >
              Set up the draft
            </SportButton>
          </div>
        </div>
      </SportPanel>
    );
  }

  const days = draftDays(state);
  const day = state.day ?? dayOfRound(days, state.current_round);
  const plansReady = state.plans_installed === true;
  const picking = state.phase === "SETUP" || state.phase === "IN_PROGRESS" || state.phase === "PAUSED";
  const auto = state.autopilot_org_ids ?? [];

  return (
    <div className="flex flex-col gap-2">
      <SportPanel title="Run the draft">
        <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
          <SportFact label="Phase">{state.phase.replace("_", " ").toLowerCase()}</SportFact>
          <SportFact label="On the clock">
            Round {state.current_round}, pick {state.current_pick}
          </SportFact>
          <SportFact label="Draft day">{dayLabel(days, day)}</SportFact>
          <SportFact label="Clubs on autopilot">
            {state.automate_all ? "All of them" : `${auto.length} of ${clubs.length}`}
          </SportFact>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-(--sport-divider) px-3 py-3">
          {state.phase === "SETUP" && (
            <SportButton
              disabled={busy}
              onClick={() =>
                run(() => BaseballService.StartDraft(leagueYearId), "The draft has started.", "The draft could not be started.")
              }
            >
              Start the draft
            </SportButton>
          )}
          {state.phase === "IN_PROGRESS" && (
            <>
              <SportButton
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  run(() => BaseballService.PauseDraft(leagueYearId), "The draft is paused.", "The draft could not be paused.")
                }
              >
                Pause
              </SportButton>
              <SportButton
                variant="secondary"
                disabled={busy}
                onClick={() =>
                  run(() => BaseballService.ResetDraftTimer(leagueYearId), "The clock was reset.", "The clock could not be reset.")
                }
              >
                Reset this pick&apos;s clock
              </SportButton>
              {state.current_round_mode === "auto" && (
                <SportButton
                  disabled={busy}
                  onClick={() =>
                    run(() => BaseballService.RunAutoRounds(leagueYearId), "The automatic rounds were picked.", "The automatic rounds could not be run.")
                  }
                >
                  Run the automatic rounds
                </SportButton>
              )}
            </>
          )}
          {state.phase === "PAUSED" && (
            <SportButton
              disabled={busy}
              onClick={() =>
                run(
                  () => BaseballService.ResumeDraft(leagueYearId),
                  state.day_break ? `Day ${day} has started.` : "The draft has resumed.",
                  "The draft could not be resumed.",
                )
              }
            >
              {state.day_break ? `Start ${dayLabel(days, day)}` : "Resume"}
            </SportButton>
          )}
          {picking && state.phase !== "SETUP" && (
            <SportButton
              variant={state.automate_all ? "success" : "secondary"}
              aria-pressed={Boolean(state.automate_all)}
              disabled={busy || !plansReady}
              title={plansReady ? undefined : "Needs the latest league server update"}
              onClick={() =>
                run(
                  () => BaseballService.SetDraftAutopilotAdmin(leagueYearId, !state.automate_all),
                  state.automate_all
                    ? "Clubs pick for themselves again."
                    : "Every club is on autopilot.",
                  "Autopilot could not be changed.",
                )
              }
            >
              {state.automate_all ? "Automate all: on" : "Automate all"}
            </SportButton>
          )}
          {(state.phase === "IN_PROGRESS" || state.phase === "PAUSED") &&
            (confirming === "signing" ? (
              <span className="inline-flex items-center gap-1">
                <span className="text-sm">Picks not made are lost. Sure?</span>
                <SportButton
                  variant="danger"
                  disabled={busy}
                  onClick={() =>
                    run(() => BaseballService.AdvanceToSigning(leagueYearId), "Signing is open.", "Signing could not be opened.")
                  }
                >
                  Close picks, open signing
                </SportButton>
                <SportButton variant="secondary" disabled={busy} onClick={() => setConfirming(null)}>
                  Cancel
                </SportButton>
              </span>
            ) : (
              <SportButton variant="secondary" disabled={busy} onClick={() => setConfirming("signing")}>
                Close picks, open signing
              </SportButton>
            ))}
          {state.phase === "SIGNING" &&
            (confirming === "complete" ? (
              <span className="inline-flex items-center gap-1">
                <span className="text-sm">Unsigned picks go back to school. Sure?</span>
                <SportButton
                  variant="danger"
                  disabled={busy}
                  onClick={() =>
                    run(() => BaseballService.CompleteDraft(leagueYearId), "The draft is complete.", "The draft could not be completed.")
                  }
                >
                  End signing
                </SportButton>
                <SportButton variant="secondary" disabled={busy} onClick={() => setConfirming(null)}>
                  Cancel
                </SportButton>
              </span>
            ) : (
              <SportButton variant="secondary" disabled={busy} onClick={() => setConfirming("complete")}>
                End signing
              </SportButton>
            ))}
        </div>
        <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
          The draft stops at the end of each draft day and waits to be
          started again, by the league calendar (the &quot;Draft: start the
          next draft day&quot; job) or here. With every club on autopilot a
          day runs through in a few minutes. Discord gets a card for each
          pick of the first rounds, a round-up of each later round, and every
          club&apos;s class at the end.
        </p>
      </SportPanel>

      {picking && (
        <SportPanel title="The clock">
          <div className="flex flex-wrap items-end gap-4 px-3 pb-3 text-left">
            {(
              [
                ["Round 1", first, setFirst],
                ["Rounds 2 and 3", second, setSecond],
                ["Every other round", rest, setRest],
              ] as const
            ).map(([label, value, setValue]) => (
              <label key={label} className="flex flex-col gap-1 text-xs font-semibold uppercase text-(--text-muted)">
                {label}
                <span className="flex items-center gap-1 text-sm font-normal normal-case text-(--text-primary)">
                  <input
                    type="number"
                    min={10}
                    max={3600}
                    step={10}
                    className={numberClass}
                    value={value}
                    onChange={(event) => setValue(Math.max(10, Math.min(3600, Number(event.target.value) || 10)))}
                  />
                  seconds
                </span>
              </label>
            ))}
            <SportButton
              variant="secondary"
              disabled={
                busy ||
                !plansReady ||
                (first === savedFirst && second === savedSecond && rest === savedRest)
              }
              onClick={() =>
                run(
                  () =>
                    BaseballService.SetDraftSettings({
                      league_year_id: leagueYearId,
                      clock: { "1": first, "2": second, "3": second },
                      clock_default: rest,
                    }),
                  "The clock is set.",
                  "The clock could not be set.",
                )
              }
            >
              Save the clock
            </SportButton>
          </div>
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            {plansReady
              ? `Now: ${clockLength(savedFirst)} in round 1, ${clockLength(savedSecond)} in rounds 2 and 3, ${clockLength(savedRest)} after. A change applies from the next pick.`
              : "The clock by round arrives with the next league server update. Until then every pick has the same clock."}
          </p>
        </SportPanel>
      )}

      {picking && plansReady && (
        <SportPanel title="Autopilot by club">
          <ul className="grid grid-cols-3 gap-1.5 px-3 pb-3 sm:grid-cols-6 lg:grid-cols-10">
            {clubs.map((club) => {
              const on = auto.includes(club.id);
              return (
                <li key={club.id}>
                  <SportButton
                    size="xs"
                    classes="w-full"
                    variant={on || state.automate_all ? "success" : "secondary"}
                    aria-pressed={on}
                    aria-label={`${club.abbrev} autopilot ${on ? "on" : "off"}`}
                    disabled={busy || Boolean(state.automate_all)}
                    onClick={() =>
                      run(
                        () => BaseballService.SetDraftAutopilotAdmin(leagueYearId, !on, club.id),
                        `${club.abbrev} is ${on ? "off" : "on"} autopilot.`,
                        "Autopilot could not be changed.",
                      )
                    }
                  >
                    {club.abbrev}
                  </SportButton>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            A highlighted club&apos;s picks are made for it at once, from its
            board and plan. {onAutopilot(state, state.on_clock_org_id ?? null)
              ? "The club on the clock is on autopilot."
              : "Clubs with no owner or general manager are always picked for."}
          </p>
        </SportPanel>
      )}
    </div>
  );
};

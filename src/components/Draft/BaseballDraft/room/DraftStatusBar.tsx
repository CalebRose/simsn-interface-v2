import { FC, useState } from "react";
import { enqueueSnackbar } from "notistack";
import {
  clockLength,
  clockText,
  draftStanding,
  longestWait,
  nextPickFor,
  onAutopilot,
  roundClock,
  waitText,
} from "../../../../_utility/baseballDraft";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import { SportFact } from "../../../Common/SportTable";
import { ClubTag, DraftRoomView } from "./draftDisplay";

interface DraftStatusBarProps {
  room: DraftRoomView;
  secondsRemaining: number;
  /** The club's own autopilot switch, as saved. Null while it loads. */
  autopilot: boolean | null;
  /** False until the league server supports plans and autopilot. */
  plansReady: boolean;
  /** Resolves to an error message, or null when the change saved. */
  onAutopilot: (on: boolean) => Promise<string | null>;
  accent?: string;
}

/**
 * The draft at a glance, above every section: where it stands, who is on
 * the clock, when the user's club picks next, and its autopilot switch.
 */
export const DraftStatusBar: FC<DraftStatusBarProps> = ({
  room,
  secondsRemaining,
  autopilot,
  plansReady,
  onAutopilot: setAutopilot,
  accent,
}) => {
  const { state, orgId, picks, currentOverall } = room;
  const [saving, setSaving] = useState(false);
  const live = state?.phase === "IN_PROGRESS";
  const onClock = state?.on_clock_org_id ?? null;
  const next = orgId !== null && state ? nextPickFor(picks, currentOverall, orgId) : null;
  const everyone = Boolean(state?.automate_all);
  const picksOpen = state ? state.phase !== "SIGNING" && state.phase !== "COMPLETE" : true;

  const toggle = async () => {
    if (autopilot === null) return;
    setSaving(true);
    const problem = await setAutopilot(!autopilot);
    setSaving(false);
    if (problem) {
      enqueueSnackbar(problem, { variant: "error", autoHideDuration: 5000 });
    } else {
      enqueueSnackbar(
        autopilot
          ? "Autopilot is off. Your club picks on the clock."
          : "Autopilot is on. Your picks are made from your board and plan.",
        { variant: "success", autoHideDuration: 4000 },
      );
    }
  };

  let nextText = "No picks left";
  if (next && state) {
    if (next.picksAway === 0 && live) {
      nextText = "You are on the clock";
    } else {
      const wait = live ? longestWait(picks, currentOverall, next.pick, state) : null;
      nextText = `Round ${next.pick.round}, pick ${next.pick.pick_in_round} (#${next.pick.overall_pick})`;
      if (live && wait) {
        nextText += wait.sameDay
          ? ` · ${next.picksAway} away, ${waitText(wait.seconds)} at most`
          : " · on a later draft day";
      }
    }
  }

  return (
    <SportPanel accent={accent}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-3 py-3 text-left">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-sm font-semibold">{draftStanding(state)}</p>
          {live && state && (
            <p className="mt-0.5 text-sm text-(--text-muted)">
              On the clock: <ClubTag abbrev={room.abbrev(onClock)} mine={onClock === orgId} />
              {onAutopilot(state, onClock)
                ? " (autopilot: picking now)"
                : ` · ${clockLength(roundClock(state, state.current_round))} a pick this round`}
            </p>
          )}
        </div>

        {live && state && !onAutopilot(state, onClock) && (
          <div
            className={`text-4xl font-bold tabular-nums ${secondsRemaining <= 15 ? "text-(--accent-error)" : ""}`}
            role="timer"
            aria-label={`Time left for this pick: ${clockText(secondsRemaining)}`}
          >
            {clockText(secondsRemaining)}
          </div>
        )}

        {orgId !== null && state && picksOpen && (
          <SportFact label="Your next pick">
            <span className={room.myTurn ? "text-(--accent-primary)" : ""}>{nextText}</span>
          </SportFact>
        )}

        {orgId !== null && picksOpen && (
          <div className="flex items-center gap-2">
            <div className="text-right text-xs text-(--text-muted)">
              <div className="font-semibold uppercase">Autopilot</div>
              <div>
                {!plansReady
                  ? "Not turned on for the league yet"
                  : everyone
                    ? "On for every club (set by the league)"
                    : autopilot
                      ? "Your picks are made for you"
                      : "You pick on the clock"}
              </div>
            </div>
            <SportButton
              size="sm"
              variant={autopilot || everyone ? "success" : "secondary"}
              aria-pressed={Boolean(autopilot)}
              disabled={!plansReady || autopilot === null || saving || everyone}
              onClick={toggle}
            >
              {autopilot ? "On" : "Off"}
            </SportButton>
          </div>
        )}
      </div>
    </SportPanel>
  );
};

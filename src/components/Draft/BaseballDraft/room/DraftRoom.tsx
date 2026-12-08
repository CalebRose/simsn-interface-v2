import { FC } from "react";
import { useBaseballDraftPreview } from "../../../../_hooks/useBaseballDraftRoom";
import {
  autoReasonText,
  clockLength,
  dayLabel,
  dayOfRound,
  draftDays,
  onAutopilot,
  roundClock,
} from "../../../../_utility/baseballDraft";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import { AutopilotChip, ClubTag, DraftButton, DraftRoomView } from "./draftDisplay";

const COMING_UP = 12;
const LATEST = 15;

interface DraftRoomProps {
  room: DraftRoomView;
  /** False until the league server supports plans and autopilot. */
  plansReady: boolean;
  /** Changes when the club's board or plan is saved. */
  planVersion: number;
  onOpenProspects: () => void;
  onOpenPlan: () => void;
}

/**
 * The live draft: who picks next and what has just happened, with the
 * user's own move beside it. When the club is on the clock, its board's
 * first choice is one press away.
 */
export const DraftRoom: FC<DraftRoomProps> = ({
  room,
  plansReady,
  planVersion,
  onOpenProspects,
  onOpenPlan,
}) => {
  const { state, picks, orgId, currentOverall } = room;
  const made = picks.filter((pick) => pick.player_id !== null);
  // The preview follows the draft: every pick can change who is left.
  const preview = useBaseballDraftPreview(
    plansReady && state && state.phase !== "SIGNING" && state.phase !== "COMPLETE" ? orgId : null,
    room.leagueYearId,
    3,
    `${made.length}:${planVersion}`,
  );

  if (!state) {
    return (
      <SportPanel>
        <SportEmpty>
          The league has not set this year&apos;s draft up yet. You can scout
          prospects and build your board and plan in the meantime.
        </SportEmpty>
      </SportPanel>
    );
  }

  const days = draftDays(state);
  const upcoming = picks
    .filter((pick) => pick.player_id === null && pick.overall_pick >= currentOverall)
    .sort((a, b) => a.overall_pick - b.overall_pick)
    .slice(0, COMING_UP);
  const latest = [...made].sort((a, b) => b.overall_pick - a.overall_pick).slice(0, LATEST);
  const today = state.day ?? dayOfRound(days, state.current_round);
  const picking = state.phase === "IN_PROGRESS" || state.phase === "PAUSED" || state.phase === "SETUP";

  return (
    <div className="grid gap-2 lg:grid-cols-3">
      {orgId !== null && picking && (
        <SportPanel
          title={room.myTurn ? "You are on the clock" : "Your next automatic pick"}
          classes="lg:col-span-3"
          actions={
            <span className="inline-flex gap-1">
              <SportButton size="xs" variant="secondary" onClick={onOpenPlan}>
                Board and plan
              </SportButton>
              <SportButton size="xs" variant="secondary" onClick={onOpenProspects}>
                All prospects
              </SportButton>
            </span>
          }
        >
          {!plansReady ? (
            <SportEmpty>
              Boards, plans and autopilot are not turned on for the league
              yet. Draft from the prospects list when your club is up.
            </SportEmpty>
          ) : (
            <SportLoad loading={preview.loading && !preview.data} error={preview.error} rows={3}>
              {preview.data && preview.data.picks.length === 0 ? (
                <SportEmpty>Nobody is left in your scouts&apos; view of the pool.</SportEmpty>
              ) : (
                <ol className="flex flex-col">
                  {(preview.data?.picks ?? []).map((pick, index) => (
                    <li
                      key={pick.player_id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-(--sport-divider) px-3 py-2 text-left first:border-t-0"
                    >
                      <span className="w-6 text-sm tabular-nums text-(--text-muted)">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <BaseballPlayerLink
                          playerId={pick.player_id}
                          name={pick.player_name ?? `Player ${pick.player_id}`}
                        />
                      </span>
                      <span className="text-xs text-(--text-muted)">
                        {autoReasonText(pick.reason, pick.group_label)}
                      </span>
                      <DraftButton
                        playerId={pick.player_id}
                        name={pick.player_name ?? `player ${pick.player_id}`}
                        room={room}
                      />
                    </li>
                  ))}
                </ol>
              )}
              <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
                {room.myTurn
                  ? "Draft one of these, or anyone from the prospects list. If the clock runs out, the first one here is taken."
                  : "This is who your club would take, in order, if your picks came up now: your board first, then your plan, then the best player your scouts see. It changes as other clubs pick."}
              </p>
            </SportLoad>
          )}
        </SportPanel>
      )}

      <SportPanel title="Coming up" classes="lg:col-span-1">
        {upcoming.length === 0 ? (
          <SportEmpty>Every pick has been made.</SportEmpty>
        ) : (
          <ol className="flex flex-col">
            {upcoming.map((pick, index) => {
              const first = index === 0 && state.phase === "IN_PROGRESS";
              const newDay =
                index > 0 &&
                dayOfRound(days, pick.round) !== dayOfRound(days, upcoming[index - 1].round);
              return (
                <li key={pick.pick_id}>
                  {newDay && (
                    <div className="border-t border-(--sport-divider) bg-(--sport-surface-2) px-3 py-1 text-left text-xs font-semibold text-(--text-muted)">
                      {dayLabel(days, dayOfRound(days, pick.round))}
                    </div>
                  )}
                  <div
                    className={`flex items-center gap-2 border-t border-(--sport-divider) px-3 py-1.5 text-left text-sm ${index === 0 ? "border-t-0" : ""} ${first ? "bg-(--sport-surface-2)" : ""}`}
                  >
                    <span className="w-16 shrink-0 text-xs tabular-nums text-(--text-muted)">
                      R{pick.round} · {pick.pick_in_round}
                    </span>
                    <ClubTag
                      abbrev={room.abbrev(pick.current_org_id)}
                      mine={pick.current_org_id === orgId}
                    />
                    {pick.current_org_id !== pick.original_org_id && (
                      <span className="text-xs text-(--text-muted)">
                        from {room.abbrev(pick.original_org_id)}
                      </span>
                    )}
                    <span className="ml-auto inline-flex items-center gap-2 text-xs text-(--text-muted)">
                      {onAutopilot(state, pick.current_org_id) ? (
                        <AutopilotChip />
                      ) : first ? (
                        "On the clock"
                      ) : (
                        clockLength(roundClock(state, pick.round))
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {picking && (
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
            {dayLabel(days, today)}. A club on autopilot picks at once; anyone
            else has the round&apos;s clock, and the club&apos;s automatic
            pick is made if it runs out.
          </p>
        )}
      </SportPanel>

      <SportPanel title={`Latest picks${made.length ? ` · ${made.length} made` : ""}`} classes="lg:col-span-2">
        {latest.length === 0 ? (
          <SportEmpty>No picks yet.</SportEmpty>
        ) : (
          <ol className="flex flex-col">
            {latest.map((pick, index) => (
              <li
                key={pick.pick_id}
                className={`flex items-center gap-2 border-t border-(--sport-divider) px-3 py-1.5 text-left text-sm ${index === 0 ? "border-t-0" : ""}`}
              >
                <span className="w-16 shrink-0 text-xs tabular-nums text-(--text-muted)">
                  R{pick.round} · #{pick.overall_pick}
                </span>
                <span className="w-10 shrink-0">
                  <ClubTag
                    abbrev={room.abbrev(pick.current_org_id)}
                    mine={pick.current_org_id === orgId}
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <BaseballPlayerLink
                    playerId={pick.player_id as number}
                    name={pick.player_name ?? `Player ${pick.player_id}`}
                  />
                </span>
                {pick.is_auto_pick && <AutopilotChip />}
              </li>
            ))}
          </ol>
        )}
      </SportPanel>
    </div>
  );
};

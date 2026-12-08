import { FC } from "react";
import {
  gameDecisions,
  ordinal,
  pitchingSummary,
  scoringPlays,
  topPerformers,
} from "../../../../_utility/baseballGame";
import {
  BoxScorePitchingLine,
  BoxScoreResponse,
  PbpV2AtBat,
} from "../../../../models/baseball/baseballStatsModels";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import { SportEmpty } from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";

const Decision: FC<{
  label: string;
  line: BoxScorePitchingLine | null;
  teamId: number;
}> = ({ label, line, teamId }) =>
  line ? (
    <div className="min-w-0 text-left">
      <div className="text-xs uppercase text-(--text-muted)">{label}</div>
      <BaseballPlayerLink playerId={line.player_id} name={line.name} teamId={teamId} />
      <div className="pl-[2.125rem] text-xs text-(--text-muted)">{pitchingSummary(line)}</div>
    </div>
  ) : null;

interface GameStoryProps {
  boxScore: BoxScoreResponse;
  /** Null while loading; empty when the game keeps no play-by-play. */
  atBats: PbpV2AtBat[] | null;
  /** Given when the game has a replay: plays it from one at-bat. */
  onWatch?: (seq: number) => void;
  onSeeAllPlays: () => void;
}

/**
 * The game in a minute: who got the decisions, how the runs came in, and
 * who stood out on each side.
 */
export const GameStory: FC<GameStoryProps> = ({
  boxScore,
  atBats,
  onWatch,
  onSeeAllPlays,
}) => {
  const { home_team: home, away_team: away } = boxScore;
  const homeIds = new Set(boxScore.pitching.home.map((line) => line.player_id));
  const decided = gameDecisions([...boxScore.pitching.away, ...boxScore.pitching.home]);
  const teamOf = (line: BoxScorePitchingLine | null) =>
    line && homeIds.has(line.player_id) ? home.id : away.id;
  const scoring = scoringPlays(atBats ?? []);
  const sides = [
    [away, topPerformers(boxScore.batting.away, boxScore.pitching.away)],
    [home, topPerformers(boxScore.batting.home, boxScore.pitching.home)],
  ] as const;

  return (
    <div className="flex flex-col gap-2">
      {(decided.win || decided.loss || decided.save) && (
        <SportPanel title="Decisions">
          <div className="grid gap-3 px-3 pb-3 sm:grid-cols-3">
            <Decision label="Win" line={decided.win} teamId={teamOf(decided.win)} />
            <Decision label="Loss" line={decided.loss} teamId={teamOf(decided.loss)} />
            <Decision label="Save" line={decided.save} teamId={teamOf(decided.save)} />
          </div>
        </SportPanel>
      )}

      <SportPanel
        title={`How the runs scored${scoring.length ? ` · ${scoring.length} plays` : ""}`}
        actions={
          (atBats?.length ?? 0) > 0 ? (
            <SportButton size="xs" variant="secondary" onClick={onSeeAllPlays}>
              Every play
            </SportButton>
          ) : undefined
        }
      >
        {atBats === null ? (
          <SportEmpty>Loading the plays…</SportEmpty>
        ) : atBats.length === 0 ? (
          <SportEmpty>
            Play-by-play is not kept for this game. The inning-by-inning
            score is above.
          </SportEmpty>
        ) : scoring.length === 0 ? (
          <SportEmpty>No runs scored.</SportEmpty>
        ) : (
          <ol className="flex flex-col">
            {scoring.map((play) => {
              const homeBatting = play.half === "bottom";
              return (
                <li
                  key={play.seq}
                  className="flex items-start gap-3 border-t border-(--sport-divider) px-3 py-2 text-left first:border-t-0"
                >
                  <span className="w-14 shrink-0 text-xs text-(--text-muted)">
                    {play.half === "top" ? "Top" : "Bot"} {ordinal(play.inning)}
                    <span className="block font-semibold text-(--text-primary)">
                      {homeBatting ? home.abbrev : away.abbrev}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 text-sm">{play.description}</span>
                  <span className="shrink-0 text-right text-sm tabular-nums">
                    <span className={homeBatting ? "text-(--text-muted)" : "font-semibold"}>
                      {away.abbrev} {play.score_after.away}
                    </span>
                    <span className="mx-1 text-(--text-muted)">·</span>
                    <span className={homeBatting ? "font-semibold" : "text-(--text-muted)"}>
                      {home.abbrev} {play.score_after.home}
                    </span>
                    {onWatch && (
                      <span className="mt-1 block">
                        <SportButton
                          size="xs"
                          variant="secondary"
                          aria-label={`Watch: ${play.description}`}
                          onClick={() => onWatch(play.seq)}
                        >
                          Watch
                        </SportButton>
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </SportPanel>

      <div className="grid gap-2 md:grid-cols-2">
        {sides.map(([team, performers]) => (
          <SportPanel key={team.id} title={`${team.abbrev} standouts`}>
            {performers.length === 0 ? (
              <SportEmpty>Nobody stood out.</SportEmpty>
            ) : (
              <ul className="flex flex-col gap-2 px-3 pb-3">
                {performers.map((performer) => (
                  <li key={`${performer.kind}:${performer.playerId}`} className="text-left">
                    <BaseballPlayerLink
                      playerId={performer.playerId}
                      name={performer.name}
                      teamId={team.id}
                    />
                    <div className="pl-[2.125rem] text-xs text-(--text-muted)">
                      {performer.line}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SportPanel>
        ))}
      </div>
    </div>
  );
};

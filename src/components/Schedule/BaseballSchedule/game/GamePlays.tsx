import { FC, useMemo, useRef, useState } from "react";
import { halfInnings, ordinal } from "../../../../_utility/baseballGame";
import {
  BoxScoreResponse,
  PbpV2AtBat,
  PbpV2Event,
} from "../../../../models/baseball/baseballStatsModels";
import { SportButton, SportChip, SportPanel, SportSegmented } from "../../../Common/SportKit";
import { SportEmpty } from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import { BaseballGameReplay } from "../BaseballGameReplay";

type PlayFilter = "all" | "scoring" | "hits";

const HITS = new Set(["single", "double", "triple", "home_run", "inside_the_park_hr"]);

const label = (value: unknown): string => (typeof value === "string" ? value : "");

/** One pitch, steal or pickoff inside an at-bat. */
const EventLine: FC<{ event: PbpV2Event }> = ({ event }) => {
  if (event.kind !== "pitch") {
    return (
      <li className="flex gap-2">
        <span className="w-8 shrink-0 text-center" aria-hidden>
          ↳
        </span>
        <span>
          {event.runner?.name ?? "Runner"}: {label(event.result).replace(/_/g, " ")}
        </span>
      </li>
    );
  }
  // The live API sometimes nests a pitch's detail under `pitch` or `result`.
  const nested = [event.pitch, event.result].find(
    (value) => value !== null && typeof value === "object",
  ) as { pitch?: string; result?: string; swing?: string } | undefined;
  const type = label(event.pitch) || label(nested?.pitch);
  const result = label(event.result) || label(nested?.result);
  const swing = label(event.swing) || label(nested?.swing);
  return (
    <li className="flex gap-2">
      <span className="w-8 shrink-0 text-center tabular-nums">
        {event.balls ?? 0}-{event.strikes ?? 0}
      </span>
      <span>
        {[type, result].filter(Boolean).join(", ")}
        {swing && swing !== "None" && swing !== "Looking" ? ` (${swing.toLowerCase()})` : ""}
      </span>
    </li>
  );
};

/** The bases after a play, as three marks: third, second, first. */
const Bases: FC<{ runners: PbpV2AtBat["runners_after"] }> = ({ runners }) => {
  const on = [runners["3B"], runners["2B"], runners["1B"]].map((runner) => runner != null);
  if (!on.some(Boolean)) return null;
  const names = ["third", "second", "first"].filter((_, index) => on[index]);
  return (
    <span
      className="ml-1.5 inline-flex items-center gap-0.5 align-middle"
      title={`On ${names.join(" and ")}`}
    >
      {on.map((occupied, index) => (
        <span
          key={index}
          aria-hidden
          className={`h-1.5 w-1.5 rotate-45 ${occupied ? "bg-(--accent-warning)" : "bg-(--text-muted)/30"}`}
        />
      ))}
      <span className="sr-only">Runners on {names.join(" and ")}</span>
    </span>
  );
};

interface GamePlaysProps {
  gameId: number;
  boxScore: BoxScoreResponse;
  /** Null while loading; empty when the game keeps no play-by-play. */
  atBats: PbpV2AtBat[] | null;
  hasReplay: boolean;
  /** What the replay shows first, from the URL: null for none yet. */
  replay: { kind: "highlights" } | { kind: "matchup"; matchup: number } | null;
  /** A play picked elsewhere on the page: the replay opens on it. */
  watchSeq?: number | null;
}

/**
 * Every play of the game by half-inning, with a strip to jump between
 * innings. Where the game has a replay it sits beside the list, and picking
 * a play there plays it.
 */
export const GamePlays: FC<GamePlaysProps> = ({
  gameId,
  boxScore,
  atBats,
  hasReplay,
  replay,
  watchSeq: firstWatchSeq = null,
}) => {
  const [filter, setFilter] = useState<PlayFilter>("all");
  const [showPitches, setShowPitches] = useState(false);
  const [openSeqs, setOpenSeqs] = useState<Set<number>>(new Set());
  // The at-bat picked with Watch; the replay then plays the game from it.
  const [watchSeq, setWatchSeq] = useState<number | null>(firstWatchSeq);
  const [replayOpen, setReplayOpen] = useState(replay !== null || firstWatchSeq !== null);
  const sections = useRef<Record<string, HTMLElement | null>>({});
  const { home_team: home, away_team: away } = boxScore;

  const all = useMemo(() => atBats ?? [], [atBats]);
  const halves = useMemo(() => halfInnings(all), [all]);
  const shown = useMemo(
    () =>
      all.filter((atBat) =>
        filter === "scoring"
          ? (atBat.runs_scored?.length ?? 0) > 0
          : filter === "hits"
            ? atBat.result !== null && HITS.has(atBat.result)
            : true,
      ),
    [all, filter],
  );

  const watch = (seq: number) => {
    setWatchSeq(seq);
    setReplayOpen(true);
  };
  const toggle = (seq: number) =>
    setOpenSeqs((open) => {
      const next = new Set(open);
      if (next.has(seq)) next.delete(seq);
      else next.add(seq);
      return next;
    });
  const jump = (key: string) =>
    sections.current[key]?.scrollIntoView({ behavior: "smooth", block: "start" });

  if (atBats === null) {
    return (
      <SportPanel>
        <SportEmpty>Loading the plays…</SportEmpty>
      </SportPanel>
    );
  }

  const replayPanel = hasReplay && replayOpen && (
    <SportPanel
      title="Replay"
      actions={
        <SportButton size="xs" variant="secondary" onClick={() => setReplayOpen(false)}>
          Close
        </SportButton>
      }
    >
      <div className="px-2 pb-2">
        {/* Mounted only while open, so playback stops when it is closed. */}
        <BaseballGameReplay
          gameId={gameId}
          actionId={watchSeq}
          matchup={watchSeq == null && replay?.kind === "matchup" ? replay.matchup : null}
        />
      </div>
    </SportPanel>
  );

  if (all.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        {replayPanel}
        <SportPanel>
          <SportEmpty>
            Play-by-play is not kept for this game. Minor league games never
            have it, and past seasons keep it only for MLB postseason games.
          </SportEmpty>
        </SportPanel>
      </div>
    );
  }

  const groups = halves
    .map((half) => ({
      half,
      plays: shown.filter((atBat) => atBat.inning === half.inning && atBat.half === half.half),
    }))
    .filter((group) => group.plays.length > 0);

  return (
    <div className={hasReplay && replayOpen ? "grid gap-2 xl:grid-cols-2 xl:items-start" : ""}>
      {replayPanel && <div className="xl:sticky xl:top-2 xl:order-2">{replayPanel}</div>}

      <div className="flex min-w-0 flex-col gap-2">
        <SportPanel
          title="Innings"
          actions={
            hasReplay && !replayOpen ? (
              <SportButton size="xs" variant="primary" onClick={() => setReplayOpen(true)}>
                Open replay
              </SportButton>
            ) : undefined
          }
        >
          <div className="flex flex-wrap gap-1 px-3 pb-2">
            {halves.map((half) => (
              <button
                key={half.key}
                type="button"
                onClick={() => jump(half.key)}
                title={`${half.half === "top" ? "Top" : "Bottom"} of the ${ordinal(half.inning)}: ${half.runs} run${half.runs === 1 ? "" : "s"}`}
                className={`inline-flex h-8 min-w-9 items-center justify-center gap-0.5 rounded-md border-0 px-1.5 text-xs tabular-nums hover:border-0 ${
                  half.runs > 0
                    ? "bg-(--accent-primary)/15 font-semibold text-(--text-primary)"
                    : "bg-(--sport-surface-2) text-(--text-muted)"
                }`}
              >
                <span aria-hidden>{half.half === "top" ? "▲" : "▼"}</span>
                {half.inning}
                {half.runs > 0 && <span className="sr-only">, {half.runs} runs</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 px-3 pb-3">
            <SportSegmented<PlayFilter>
              label="Plays shown"
              options={[
                ["all", "Every play"],
                ["scoring", "Scoring"],
                ["hits", "Hits"],
              ]}
              value={filter}
              onChange={setFilter}
            />
            <SportButton
              size="xs"
              variant="secondary"
              aria-pressed={showPitches}
              isSelected={showPitches}
              onClick={() => setShowPitches((shownNow) => !shownNow)}
            >
              {showPitches ? "Hide pitches" : "Show every pitch"}
            </SportButton>
            <span className="text-xs text-(--text-muted)">
              ▲ is {away.abbrev} batting, ▼ is {home.abbrev}. Shaded innings had runs.
            </span>
          </div>
        </SportPanel>

        {groups.length === 0 && (
          <SportPanel>
            <SportEmpty>No plays match.</SportEmpty>
          </SportPanel>
        )}

        {groups.map(({ half, plays }) => {
          const last = all.filter(
            (atBat) => atBat.inning === half.inning && atBat.half === half.half,
          );
          const end = last[last.length - 1];
          const left = [end.runners_after["1B"], end.runners_after["2B"], end.runners_after["3B"]]
            .filter(Boolean).length;
          return (
            <section
              key={half.key}
              ref={(node) => {
                sections.current[half.key] = node;
              }}
              aria-label={`${half.half === "top" ? "Top" : "Bottom"} of the ${ordinal(half.inning)}`}
              className="scroll-mt-2"
            >
              <SportPanel
                title={`${half.half === "top" ? "Top" : "Bottom"} ${ordinal(half.inning)} · ${half.half === "top" ? away.abbrev : home.abbrev} batting`}
                actions={
                  <span className="text-xs tabular-nums text-(--text-muted)">
                    {away.abbrev} {end.score_after.away} · {home.abbrev} {end.score_after.home}
                  </span>
                }
              >
                <ol className="flex flex-col">
                  {plays.map((atBat) => {
                    const scored = (atBat.runs_scored?.length ?? 0) > 0;
                    const open = showPitches || openSeqs.has(atBat.seq);
                    const events = atBat.events ?? [];
                    const pitchCount = events.filter((event) => event.kind === "pitch").length;
                    return (
                      <li
                        key={atBat.seq}
                        className={`border-t border-(--sport-divider) px-3 py-1.5 text-left first:border-t-0 ${scored ? "bg-(--accent-primary)/10" : ""}`}
                      >
                        <div className="flex items-start gap-2">
                          <span
                            className="w-12 shrink-0 pt-0.5 text-xs text-(--text-muted)"
                            title={`${atBat.outs_before} out before the play`}
                          >
                            {atBat.outs_before} out
                          </span>
                          <span className="min-w-0 flex-1 text-sm">
                            <span className={scored ? "font-semibold" : ""}>
                              {atBat.description}
                            </span>
                            <Bases runners={atBat.runners_after} />
                            {scored && (
                              <span className="ml-1.5">
                                <SportChip>
                                  {away.abbrev} {atBat.score_after.away} · {home.abbrev}{" "}
                                  {atBat.score_after.home}
                                </SportChip>
                              </span>
                            )}
                            <span className="ml-1.5 text-xs text-(--text-muted)">
                              off{" "}
                              <BaseballPlayerLink
                                playerId={atBat.pitcher.id}
                                name={atBat.pitcher.name ?? "the pitcher"}
                                face={false}
                                classes="font-normal"
                              />
                            </span>
                          </span>
                          <span className="inline-flex shrink-0 gap-1">
                            {events.length > 0 && !showPitches && (
                              <SportButton
                                size="xs"
                                variant="secondary"
                                aria-expanded={open}
                                onClick={() => toggle(atBat.seq)}
                              >
                                {open
                                  ? "Hide"
                                  : pitchCount === 1
                                    ? "1 pitch"
                                    : `${pitchCount} pitches`}
                              </SportButton>
                            )}
                            {hasReplay && (
                              <SportButton
                                size="xs"
                                variant="secondary"
                                isSelected={watchSeq === atBat.seq && replayOpen}
                                aria-label={`Watch: ${atBat.description}`}
                                onClick={() => watch(atBat.seq)}
                              >
                                Watch
                              </SportButton>
                            )}
                          </span>
                        </div>
                        {open && events.length > 0 && (
                          <ol className="mt-1 flex flex-col gap-0.5 pl-12 text-xs text-(--text-muted)">
                            {events.map((event, index) => (
                              <EventLine key={index} event={event} />
                            ))}
                          </ol>
                        )}
                      </li>
                    );
                  })}
                </ol>
                {filter === "all" && (
                  <p className="border-t border-(--sport-divider) px-3 py-1.5 text-left text-xs text-(--text-muted)">
                    {half.runs} run{half.runs === 1 ? "" : "s"},{" "}
                    {last.filter((atBat) => atBat.result !== null && HITS.has(atBat.result)).length}{" "}
                    hits, {left} left on base
                  </p>
                )}
              </SportPanel>
            </section>
          );
        })}
      </div>
    </div>
  );
};

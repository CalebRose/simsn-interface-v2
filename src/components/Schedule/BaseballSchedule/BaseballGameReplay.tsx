/**
 * Baseball game replay.
 *
 * It draws nothing itself. Every pixel comes from the backend's own drawing
 * code, kept unedited in src/_vendor/simbb-field-view, fed the backend's own
 * data for the game. Nothing here draws on the canvas or over it, and the
 * bundle keeps its own timing. The rules are in the backend's
 * docs/interface-handoff/replay-viewer/README.md. The bundle is large, so it
 * is fetched only when a replay is first opened.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../../../_design/Buttons";
import { Text } from "../../../_design/Typography";
import { baseballUrl } from "../../../_constants/urls";
import type {
  Highlights,
  Manifest,
  MatchupView,
} from "../../../_vendor/simbb-field-view/simbb-field-view.js";

type Lib = typeof import("../../../_vendor/simbb-field-view/simbb-field-view.js");
type GamePlayer = ReturnType<Lib["playGame"]>;
type SequenceItem = ReturnType<Lib["gameSequence"]>[number];
export type ReplayMode = "highlights" | "condensed" | "full";

// public/simbb/fonts: the three fonts the drawing names.
const FONTS_URL = "/simbb/fonts";
// baseballUrl ends in /api/v1/ .
const API = baseballUrl.replace(/\/$/, "");

let libReady: Promise<Lib> | null = null;
/** The drawing code with its fonts registered: loaded once per visit. */
const loadLib = () =>
  (libReady ??= import(
    "../../../_vendor/simbb-field-view/simbb-field-view.js"
  ).then(async (lib) => {
    await lib.loadFonts(FONTS_URL);
    return lib;
  }));

class NotRetained extends Error {}

async function getJson<T>(path: string): Promise<T> {
  // Public routes: no Authorization header.
  const res = await fetch(`${API}${path}`);
  const body = await res.json().catch(() => ({}));
  if (res.status === 404 && body?.error === "not_retained")
    throw new NotRetained();
  if (!res.ok) throw new Error(body?.message ?? `HTTP ${res.status}`);
  return body as T;
}

type Status =
  | { kind: "loading" }
  | { kind: "ready" }
  | { kind: "missing" }
  | { kind: "error"; message: string };

const MODES: Array<[ReplayMode, string]> = [
  ["highlights", "Highlights"],
  ["condensed", "Condensed"],
  ["full", "Full game"],
];

const SPEEDS = [0.5, 1, 2];

interface Props {
  gameId: number;
  /** What to play first. Default: the highlight reel. */
  mode?: ReplayMode;
  /** Start at the matchup holding this action id: a play-by-play at-bat's `seq`. Plays the full game from there. */
  actionId?: number | null;
  /** Start at this matchup number (from a link). Plays the full game from there. */
  matchup?: number | null;
}

export const BaseballGameReplay = ({
  gameId,
  mode: firstMode,
  actionId,
  matchup,
}: Props) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<GamePlayer | null>(null);
  const [mode, setMode] = useState<ReplayMode>(
    actionId != null || matchup != null ? "full" : (firstMode ?? "highlights"),
  );
  const [status, setStatus] = useState<Status>({ kind: "loading" });
  const [items, setItems] = useState<SequenceItem[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(1);

  // A new at-bat was picked in the play-by-play: play the full game from it.
  useEffect(() => {
    if (actionId != null) setMode("full");
  }, [actionId]);

  useEffect(() => {
    let cancelled = false;
    setStatus({ kind: "loading" });
    setItems([]);
    (async () => {
      const lib = await loadLib();
      const manifest = await getJson<Manifest>(
        `/games/${gameId}/replay-manifest`,
      );
      const entries =
        mode === "highlights"
          ? (await getJson<Highlights>(`/games/${gameId}/replay-highlights`))
              .highlights
          : manifest.matchups;
      if (cancelled || !canvasRef.current) return;
      const sequence = lib.gameSequence(entries, manifest.teams, mode);
      const wanted =
        actionId != null
          ? manifest.matchups.find(
              (m) =>
                m.first_action_id <= actionId && actionId <= m.last_action_id,
            )?.n
          : (matchup ?? undefined);
      const startAt =
        wanted != null
          ? Math.max(
              0,
              sequence.findIndex((i) => i.n === wanted),
            )
          : 0;
      gameRef.current?.destroy();
      gameRef.current = lib.playGame(canvasRef.current, {
        items: sequence,
        loadView: (n) =>
          getJson<MatchupView>(`/games/${gameId}/replay/${n}/view`),
        final: lib.finalCard(manifest.teams, manifest.final),
        startAt,
        onItem: (i, _item, view) => {
          setIndex(i);
          if (view.view_version > lib.VIEW_VERSION_SUPPORTED)
            console.warn(
              `simbb-field-view.js supports view version ${lib.VIEW_VERSION_SUPPORTED} but the API sent ${view.view_version}: update src/_vendor/simbb-field-view.`,
            );
        },
        onTime: (t, total) => setProgress(total ? t / total : 0),
        onEnd: () => setPlaying(false),
        onError: (e) =>
          setStatus({
            kind: "error",
            message: e instanceof Error ? e.message : String(e),
          }),
      });
      setItems(sequence);
      setStatus({ kind: "ready" });
      gameRef.current.play();
      setPlaying(true);
    })().catch((e: unknown) => {
      if (cancelled) return;
      setStatus(
        e instanceof NotRetained
          ? { kind: "missing" }
          : {
              kind: "error",
              message: e instanceof Error ? e.message : String(e),
            },
      );
    });
    return () => {
      cancelled = true;
      gameRef.current?.destroy();
      gameRef.current = null;
    };
  }, [gameId, actionId, matchup, mode]);

  const toggle = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    if (g.playing) g.pause();
    else g.play();
    setPlaying(g.playing);
  }, []);

  const scrub = (value: number) => {
    const p = gameRef.current?.current;
    if (p) p.seek(value * p.durationMs);
  };

  const changeSpeed = (value: number) => {
    setSpeed(value);
    gameRef.current?.setSpeed(value);
  };

  const current = items[index];
  return (
    <div>
      {/* The drawing size is fixed at 960 x 540 by the bundle; CSS scales it.
          Never resize the drawing buffer or draw over it. */}
      <canvas
        ref={canvasRef}
        width={960}
        height={540}
        className="block w-full h-auto rounded-md"
        style={{ aspectRatio: "16 / 9", background: "#0d1626" }}
      />
      {status.kind === "loading" && (
        <Text variant="body" classes="text-gray-400 py-3">
          Loading replay...
        </Text>
      )}
      {status.kind === "missing" && (
        <Text variant="body" classes="text-gray-400 py-3">
          This game has no replay. Replays are kept for MLB and college games of
          the current season; the box score and play-by-play remain.
        </Text>
      )}
      {status.kind === "error" && (
        <Text variant="body" classes="text-red-500 py-3">
          Replay could not be shown: {status.message}
        </Text>
      )}
      {status.kind === "ready" && (
        <>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <Button
              size="xs"
              variant="secondaryOutline"
              onClick={() => gameRef.current?.previous()}
              aria-label="Previous matchup"
            >
              Prev
            </Button>
            <Button size="xs" variant="primary" onClick={toggle}>
              {playing ? "Pause" : "Play"}
            </Button>
            <Button
              size="xs"
              variant="secondaryOutline"
              onClick={() => gameRef.current?.next()}
              aria-label="Next matchup"
            >
              Next
            </Button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.001}
              value={progress}
              onChange={(e) => scrub(Number(e.target.value))}
              className="flex-1 min-w-[140px]"
              aria-label="Position in this matchup"
            />
            {SPEEDS.map((value) => (
              <Button
                key={value}
                size="xs"
                variant={speed === value ? "primary" : "secondaryOutline"}
                onClick={() => changeSpeed(value)}
                aria-pressed={speed === value}
              >
                {value}x
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            {MODES.map(([value, label]) => (
              <Button
                key={value}
                size="xs"
                variant={mode === value ? "primary" : "secondaryOutline"}
                onClick={() => setMode(value)}
                aria-pressed={mode === value}
              >
                {label}
              </Button>
            ))}
            {current && (
              <Text variant="xs" classes="text-gray-500 dark:text-gray-400">
                {index + 1} of {items.length} ·{" "}
                {current.entry.half === "top" ? "Top" : "Bottom"}{" "}
                {current.entry.inning} · {current.entry.description}
              </Text>
            )}
          </div>
        </>
      )}
    </div>
  );
};

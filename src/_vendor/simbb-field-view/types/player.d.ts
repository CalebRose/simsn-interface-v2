/**
 * Browser playback: draws a matchup on a canvas against the real clock.
 * One canvas per viewer, drawn only by this module.
 */
import type { Assets } from './assets.js';
import { type Timeline, type TimelineOptions } from './timeline.js';
import type { MatchupView } from './types.js';
export interface PlayerOptions {
    /** Faces and logos from loadAssets(view). Without them, icons show jersey numbers. */
    assets?: Assets;
    /** Playback rate: 1 is normal, 0.5 is half speed. */
    speed?: number;
    loop?: boolean;
    timeline?: Partial<TimelineOptions>;
    /** Called on every frame drawn, with the clip time and its length. */
    onTime?: (tMs: number, durationMs: number) => void;
    /** Called once when playback reaches the end (not when looping). */
    onEnd?: () => void;
}
export interface MatchupPlayer {
    readonly timeline: Timeline;
    readonly durationMs: number;
    readonly playing: boolean;
    readonly timeMs: number;
    play(): void;
    pause(): void;
    /** Jump to a clip time and draw it. */
    seek(tMs: number): void;
    setSpeed(speed: number): void;
    /** Jump to the start of the next / previous pitch or play. */
    nextBeat(): void;
    prevBeat(): void;
    /** Stop and release the animation frame. */
    destroy(): void;
}
export declare function playMatchup(canvas: HTMLCanvasElement, view: MatchupView, options?: PlayerOptions): MatchupPlayer;

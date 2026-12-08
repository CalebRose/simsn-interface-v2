/**
 * Browser playback of a whole game or a highlight reel: plays a sequence of
 * matchups one after another on one canvas, fetching each view as it is
 * needed and the next one ahead of time.
 */
import type { Assets } from './assets.js';
import { type MatchupPlayer } from './player.js';
import type { Card, SequenceItem } from './sequence.js';
import type { MatchupView } from './types.js';
export interface GamePlayerOptions {
    items: readonly SequenceItem[];
    /** Fetch one matchup's view, e.g. from /games/<id>/replay/<n>/view. */
    loadView: (n: number) => Promise<MatchupView>;
    /** The card that closes the sequence (finalCard). */
    final?: Card | null;
    speed?: number;
    /** Start at this item (0-based). */
    startAt?: number;
    /** A new item is on screen. */
    onItem?: (index: number, item: SequenceItem, view: MatchupView, assets: Assets) => void;
    /** Clip time within the current item. */
    onTime?: (tMs: number, durationMs: number) => void;
    onEnd?: () => void;
    onError?: (error: unknown) => void;
}
export interface GamePlayer {
    readonly index: number;
    readonly count: number;
    readonly playing: boolean;
    /** The matchup player on screen, for scrubbing within it. */
    readonly current: MatchupPlayer | null;
    play(): void;
    pause(): void;
    next(): void;
    previous(): void;
    goTo(index: number): void;
    setSpeed(speed: number): void;
    destroy(): void;
}
export declare function playGame(canvas: HTMLCanvasElement, options: GamePlayerOptions): GamePlayer;

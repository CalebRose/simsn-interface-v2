/**
 * drawFrame: one frame of a matchup clip. Every frame stands alone (any time,
 * any order), so the same call serves playback, scrubbing and the MP4 encoder.
 */
import { type Assets } from './assets.js';
import { type GameState } from './bug.js';
import type { Ctx2D } from './canvas.js';
import { type Cast } from './theme.js';
import { type Moment, type Timeline } from './timeline.js';
import type { MatchupView } from './types.js';
export interface Prepared {
    view: MatchupView;
    timeline: Timeline;
    assets: Assets;
    cast: Cast;
    width: number;
    height: number;
}
/** `assets` are the faces and logos (loadAssets in a browser). Without them, icons show jersey numbers. */
export declare function prepare(view: MatchupView, timeline: Timeline, assets?: Assets): Prepared;
/**
 * What the score bug shows at a moment. The count and the pitch count move
 * when the pitch arrives; outs, bases and score move when the play is over.
 */
export declare function gameStateAt(view: MatchupView, m: Moment): GameState;
export declare function drawFrame(ctx: Ctx2D, p: Prepared, tMs: number): void;

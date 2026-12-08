/**
 * The broadcast furniture: the score bug (top left) and the matchup bar along
 * the bottom, which carries the league logo at its right-hand end.
 */
import { type Assets } from './assets.js';
import { type Ctx2D } from './canvas.js';
import type { BaseState, Count, MatchupView, Score } from './types.js';
export interface GameState {
    score: Score;
    outs: number;
    count: Count;
    bases: BaseState;
    /** Pitches the pitcher has thrown in the game, or null when not known. */
    pitchCount: number | null;
}
export declare function drawScoreBug(ctx: Ctx2D, view: MatchupView, assets: Assets, state: GameState): void;
/** The bar along the bottom: who is at bat, who is pitching, what just happened, the league. */
export declare function drawTicker(ctx: Ctx2D, view: MatchupView, assets: Assets, width: number, height: number, text: string, detail: string): void;

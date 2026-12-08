/**
 * The battery scene: pitcher against batter from overhead, tilted so the
 * plate end is large. Players are face icons, all one size. The strike zone
 * and the list of pitches sit in a panel on the right.
 */
import { type Ctx2D } from './canvas.js';
import { type Cast } from './theme.js';
import type { Phase } from './timeline.js';
import type { Beat, MatchupView } from './types.js';
export interface PitchFamily {
    key: string;
    color: string;
    /** Solid for hard pitches, dashed for breaking balls, dotted for off-speed. */
    dash: number[];
}
export declare function pitchFamily(pitchType: string | null | undefined): PitchFamily;
/** Screen position of a point `x` ft across (catcher's right positive), `d` ft out from the plate. */
export declare function laneAt(x: number, d: number): {
    x: number;
    y: number;
    s: number;
};
/**
 * The hands travel around the batter: from behind him, across the plate, out
 * in front. The barrel turns further and later than the hands, lagging early
 * and whipping through. `p` is 0 (held back) to 1 (follow-through).
 */
export declare function batAt(cx: number, cy: number, side: 'L' | 'R', p: number): {
    hx: number;
    hy: number;
    tx: number;
    ty: number;
};
export interface BatteryMoment {
    beat: Beat;
    phase: Phase;
    /** 0..1 through the phase. */
    progress: number;
    /** Milliseconds into the phase. */
    localMs: number;
}
export declare function drawBatteryScene(ctx: Ctx2D, view: MatchupView, cast: Cast, m: BatteryMoment, _width: number, height: number): void;
/** A card over the dimmed battery scene: the matchup title, or a beat with nothing to animate. */
export declare function drawCard(ctx: Ctx2D, view: MatchupView, cast: Cast, title: string, subtitle: string, width: number, height: number): void;
export declare function matchupTitle(view: MatchupView): {
    title: string;
    subtitle: string;
};

import { type Ctx2D } from './canvas.js';
import { type Cast, type MarkerColors } from './theme.js';
import type { Beat, FieldGeometry, FieldTracks, MatchupView } from './types.js';
/** Maps field feet to screen pixels for one play. */
export interface Camera {
    scale: number;
    cx: number;
    cy: number;
    width: number;
    height: number;
}
export declare function fenceDistance(field: FieldGeometry, angleDeg: number): number;
/**
 * One fixed camera per play, framed on everything that happens in it: the
 * diamond, every place the ball goes, every runner. An infield play is shown
 * close; a ball to the wall pulls back to the whole park.
 */
export declare function cameraFor(view: MatchupView, tracks: FieldTracks, width: number, height: number): Camera;
export declare function toScreen(cam: Camera, x: number, y: number): {
    x: number;
    y: number;
};
export declare function drawMarker(ctx: Ctx2D, x: number, y: number, r: number, c: MarkerColors, label: string, alpha: number, face?: unknown): void;
export interface FieldMoment {
    beat: Beat;
    /** Milliseconds into the play (held at its end during the result hold). */
    tMs: number;
    /** True once the play is over and its result is on screen. */
    finished: boolean;
}
export declare function drawFieldScene(ctx: Ctx2D, view: MatchupView, cast: Cast, m: FieldMoment, width: number, height: number): void;

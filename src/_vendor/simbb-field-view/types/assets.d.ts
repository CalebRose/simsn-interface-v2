/**
 * Images the renderer draws: player faces and logos. The caller loads them
 * (the browser and the server load images differently) and hands them over;
 * the renderer only draws. Anything missing is skipped: a marker without a
 * face shows the jersey number, a missing logo leaves its space empty.
 */
import type { Ctx2D, ImageLike } from './canvas.js';
import type { MatchupView, Team } from './types.js';
export interface Assets {
    /** Square head-and-shoulders tiles by person id (players and the umpire). */
    faces: Map<number, ImageLike>;
    logos: {
        home: ImageLike | null;
        away: ImageLike | null;
        league: ImageLike | null;
    };
}
export declare const NO_ASSETS: Assets;
export declare function teamLogo(view: MatchupView, assets: Assets, team: Team): ImageLike | null;
/** Draw an image inside a box, keeping its proportions, centred. */
export declare function drawFitted(ctx: Ctx2D, image: ImageLike | null | undefined, x: number, y: number, w: number, h: number): void;
/** A box's width for an image shown at height `h`. */
export declare function fittedWidth(image: ImageLike | null | undefined, h: number): number;

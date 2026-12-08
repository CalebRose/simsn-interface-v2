/** Loading faces and logos in a browser. */
import { type Assets } from './assets.js';
import type { MatchupView } from './types.js';
/**
 * Register the graphics fonts from `fontsBaseUrl` (the folder holding the
 * .ttf files). Await once per page, before the first frame: text drawn before
 * the fonts arrive uses a fallback with different widths.
 */
export declare function loadFonts(fontsBaseUrl: string): Promise<void>;
/**
 * Everything a matchup view draws: each person's face and the three logos.
 * Await this before the first frame. Nothing here throws: an image that
 * fails to load is left out.
 */
export declare function loadAssets(view: MatchupView): Promise<Assets>;

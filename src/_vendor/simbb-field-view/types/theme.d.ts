/** Colours, fonts and small drawing helpers shared by both scenes. */
import { type Assets } from './assets.js';
import type { Ctx2D } from './canvas.js';
import type { MatchupView, Person, Team } from './types.js';
/** The drawing version. Bump when the look changes; clips are cached by it. */
export declare const RENDER_VERSION = 2;
export declare const COLORS: {
    readonly night: "#0d1626";
    readonly panel: "rgba(8, 14, 26, 0.86)";
    readonly panelEdge: "rgba(255, 255, 255, 0.14)";
    readonly text: "#f4f6fa";
    readonly dim: "#9aa6b8";
    readonly grass: "#2f7d3b";
    readonly grassDark: "#286c33";
    readonly infieldGrass: "#358a42";
    readonly dirt: "#b3895a";
    readonly dirtDark: "#9c7548";
    readonly outside: "#15291c";
    readonly chalk: "#f5f5f0";
    readonly ball: "#ffffff";
    readonly good: "#4ade80";
    readonly bad: "#f87171";
    readonly warn: "#fbbf24";
    readonly info: "#60a5fa";
};
/**
 * The graphics font: Barlow Condensed (SIL Open Font License), shipped in
 * fonts/. Each weight is registered under its own family name, the same in
 * the browser (loadFonts) and on the server, so every machine draws the same
 * glyphs at the same widths. The fallback only shows if the fonts were not
 * loaded.
 */
export declare const FONT_FILES: {
    readonly 600: {
        readonly family: "SimBB Semibold";
        readonly file: "BarlowCondensed-SemiBold.ttf";
    };
    readonly 700: {
        readonly family: "SimBB Bold";
        readonly file: "BarlowCondensed-Bold.ttf";
    };
    readonly 800: {
        readonly family: "SimBB Extrabold";
        readonly file: "BarlowCondensed-ExtraBold.ttf";
    };
};
export type FontWeight = keyof typeof FONT_FILES;
export declare function font(px: number, weight?: FontWeight): string;
/** Relative luminance, 0 (black) to 1 (white). */
export declare function luminance(hex: string | null | undefined): number;
export declare function textOn(hex: string): string;
export interface MarkerColors {
    fill: string;
    ring: string;
    text: string;
}
/**
 * A team's marker colours: its first colour, ringed by the first of its other
 * colours that stands apart from it. A marker must read on grass and on dirt,
 * so a ring too close to the fill is replaced by white or near-black.
 */
export declare function teamColors(team: Team | undefined, fallback: string): MarkerColors;
export interface Cast {
    assets: Assets;
    people: Map<number, Person>;
    batting: Team;
    fielding: Team;
    battingColors: MarkerColors;
    fieldingColors: MarkerColors;
}
export declare function castOf(view: MatchupView, assets?: Assets): Cast;
export declare function lastName(name: string | null | undefined): string;
/** Text with a dark outline, readable over grass, dirt or a marker. */
export declare function outlinedText(ctx: Ctx2D, text: string, x: number, y: number, fill?: string): void;
export declare function titleCase(text: string | null | undefined): string;

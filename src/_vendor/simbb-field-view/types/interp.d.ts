/**
 * Pure interpolation over the view's tracks. The browser player and the
 * server-side clip renderer share this, so they always agree. Never simulates.
 */
import type { BallSegment, Keyframe, PitchPathPoint } from './types.js';
export interface PlayerPoint {
    x: number;
    y: number;
    /** The state he is in or moving into. */
    state: string;
    /** True while he is between two different positions. */
    moving: boolean;
    /** Direction of travel in radians (field coordinates), when moving. */
    heading: number;
}
export declare function playerAt(keyframes: readonly Keyframe[], tMs: number): PlayerPoint;
export interface BallPoint {
    x: number;
    y: number;
    z: number;
    /** The segment the ball is in, or the last one finished. -1 before the first. */
    segment: number;
    /** True while the ball is in flight (inside a segment). */
    live: boolean;
}
/** Ball position at `tMs`. Between segments it rests where the last one ended. */
export declare function ballAt(segments: readonly BallSegment[], tMs: number): BallPoint | null;
/** A pitch's position `f` of the way to the plate (0 release, 1 plate). */
export declare function pitchAt(path: readonly PitchPathPoint[], f: number): PitchPathPoint;

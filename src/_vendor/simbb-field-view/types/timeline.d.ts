/**
 * The clip schedule for one matchup: which beat is on screen at each moment,
 * and in which phase. Pure and deterministic, so the browser and the clip
 * encoder show the same thing at the same time, and any moment can be drawn
 * on its own (for scrubbing).
 */
import type { Beat, MatchupView } from './types.js';
export type Phase = 
/** The card before the matchup. */
'intro'
/** A closing card after the matchup (the final score of a game or reel). */
 | 'outro'
/** Plate view: the pitcher is set, the previous pitches are on the zone. */
 | 'set'
/** Plate view: the pitch is on its way. */
 | 'flight'
/** Plate view: the pitch has arrived and its call is shown. */
 | 'call'
/** Field view: the play is running. */
 | 'field'
/** Field view: the play is over and its result is shown. */
 | 'field_hold'
/** A card with no animation (intentional walk). */
 | 'card';
export interface Segment {
    phase: Phase;
    beat: number;
    startMs: number;
    endMs: number;
}
export interface Timeline {
    segments: Segment[];
    durationMs: number;
    options: TimelineOptions;
}
export interface TimelineOptions {
    /** Title card length. */
    introMs: number;
    /** Pitcher set, before each pitch. */
    setMs: number;
    /** Pitch flight speed against real life (1 = real). */
    pitchSpeed: number;
    /** The call stays up this long after a pitch. */
    callMs: number;
    /** The result stays up this long after a field play. */
    fieldHoldMs: number;
    cardMs: number;
    /** Field plays run this many times faster than the engine's own clock. */
    fieldRate: number;
    /** Start at this beat, skipping the ones before it (their pitches still show on the zone). */
    startBeat: number;
    /** The intro card's text. Null uses "Batter vs Pitcher" and the inning. */
    introCard: {
        title: string;
        subtitle: string;
    } | null;
    /** A closing card, shown for `outroMs` after the last beat. */
    outroCard: {
        title: string;
        subtitle: string;
    } | null;
    outroMs: number;
}
export declare const DEFAULT_TIMELINE: TimelineOptions;
/** How long a pitch's flight is on screen. */
export declare function flightMs(beat: Beat, o?: TimelineOptions): number;
export declare function matchupTimeline(view: MatchupView, options?: Partial<TimelineOptions>): Timeline;
export interface Moment {
    segment: Segment;
    beat: Beat;
    /** Milliseconds into the segment. */
    localMs: number;
    /** 0..1 through the segment. */
    progress: number;
}
/** What is on screen at `tMs` (clamped to the clip). */
export declare function momentAt(view: MatchupView, timeline: Timeline, tMs: number): Moment | null;
/** Frame times for a clip at `fps`. */
export declare function frameTimes(timeline: Timeline, fps: number): number[];
/** The time each beat starts, for "step to next pitch" controls. */
export declare function beatStarts(timeline: Timeline): number[];

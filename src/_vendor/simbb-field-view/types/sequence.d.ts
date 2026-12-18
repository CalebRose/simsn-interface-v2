import type { ManifestEntry, Team } from './types.js';
/**
 * full        every matchup, every pitch
 * condensed   every matchup, only the pitch or play that decided it
 * highlights  the highlight reel, only the pitch or play that decided each
 */
export type GameMode = 'full' | 'condensed' | 'highlights';
export interface Card {
    title: string;
    subtitle: string;
}
export interface SequenceItem {
    /** Matchup number, for /games/<id>/replay/<n>/view. */
    n: number;
    /** Play only the matchup's final beat (the earlier pitches still show on the zone). */
    lastBeatOnly: boolean;
    /** The card before the matchup. Null uses the matchup's own "Batter vs Pitcher". */
    card: Card | null;
    cardMs: number;
    entry: ManifestEntry;
}
export interface Teams {
    home: Team;
    away: Team;
}
export declare function halfLabel(entry: ManifestEntry): string;
export declare function scoreLine(teams: Teams, score: {
    home: number;
    away: number;
}): string;
/** The matchups to play, in order, for a mode. `entries` is the manifest's matchups, or the reel's highlights. */
export declare function gameSequence(entries: readonly ManifestEntry[], teams: Teams, mode: GameMode): SequenceItem[];
/** The card that closes a game or a reel. */
export declare function finalCard(teams: Teams, final: {
    home: number | null;
    away: number | null;
}): Card;

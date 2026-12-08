/**
 * The matchup view payload from GET /api/v1/games/<id>/replay/<n>/view
 * (services/replay_view.py). The renderer draws this and computes nothing
 * about the game: every position and number arrives finished.
 */
/** The newest view payload version this renderer was built against (the API's REPLAY_VIEW_VERSION). */
export declare const VIEW_VERSION_SUPPORTED = 2;
export interface Team {
    id: number;
    abbrev: string | null;
    name: string | null;
    colors: [string | null, string | null, string | null];
    logo_url: string | null;
}
export interface Person {
    id: number;
    name: string | null;
    team_id: number;
    jersey_number: string | null;
    position?: string;
    /** facesjs face data (the interface's FaceDataResponse). */
    face?: unknown;
}
export interface Count {
    balls: number;
    strikes: number;
}
export type BaseState = {
    '1B': number | null;
    '2B': number | null;
    '3B': number | null;
};
export interface Score {
    home: number;
    away: number;
}
export interface PitchPathPoint {
    /** 0 at release, 1 at the plate. */
    t: number;
    /** Feet across the plate, catcher's view. */
    x: number;
    /** Feet above the ground. */
    z: number;
    /** Feet from the plate. */
    d: number;
}
export type PitchCall = 'ball' | 'called_strike' | 'swinging_strike' | 'foul' | 'in_play' | 'hit_by_pitch';
export interface Pitch {
    pitch_type: string | null;
    velocity_mph: number;
    call: PitchCall;
    in_zone: boolean;
    framed: boolean;
    missed_call: boolean;
    wild: boolean;
    location: {
        x: number;
        z: number;
    };
    release: {
        x: number;
        z: number;
        d: number;
    };
    break_in: {
        x: number;
        drop: number;
    };
    flight_ms: number;
    path: PitchPathPoint[];
    pitcher_hand: 'L' | 'R';
    batter: {
        side: 'L' | 'R';
        action: 'take' | 'swing' | 'hit_by_pitch';
        contact: 'miss' | 'foul' | 'in_play' | null;
    };
}
export interface Keyframe {
    t_ms: number;
    x: number;
    y: number;
    state: string;
}
export interface PlayerTrack {
    player_id: number;
    /** A fielding position, `batter` or `runner`. */
    role: string;
    keyframes: Keyframe[];
}
export interface BallSegment {
    kind: string;
    from_ms: number;
    to_ms: number;
    from: [number, number, number];
    to: [number, number, number];
    vz0: number;
    /** ft/s^2; 0 for a ball rolling or carried. */
    gravity: number;
}
export interface Anchor {
    t_ms: number;
    label: string;
    base?: number;
    runner_id?: number | null;
    player_id?: number;
}
export interface FieldTracks {
    duration_ms: number;
    players: PlayerTrack[];
    ball: BallSegment[];
    anchors: Anchor[];
}
export interface BattedBallDisplay {
    contact: string | null;
    trajectory: string | null;
    exit_velocity_mph: number | null;
    spray_angle_deg: number | null;
    distance_ft: number | null;
    home_to_first_s: number | null;
    hang_time_s?: number;
}
export interface Beat {
    seq: number;
    action_id: number;
    kind: 'pitch' | 'steal' | 'pickoff' | 'intentional_walk' | 'other';
    scene: 'plate' | 'field';
    text: string;
    count_before: Count;
    count_after: Count;
    outs_before: number;
    outs_after: number;
    bases_before: BaseState;
    bases_after: BaseState;
    score_before: Score;
    score_after: Score;
    pitch?: Pitch;
    plate_result?: string | null;
    in_play?: {
        result: string | null;
        text?: string | null;
        display: BattedBallDisplay;
        direction: string | null;
        depth: string | null;
    };
    attempt?: {
        type: string;
        runner_id: number | null;
        from_base: number | null;
        result: string | null;
    };
    field_tracks?: FieldTracks | null;
}
export interface FieldGeometry {
    bases: Record<'1' | '2' | '3', [number, number]>;
    home: [number, number];
    mound: [number, number];
    fence: {
        line_ft: number;
        center_ft: number;
        foul_line_deg: number;
        curve_exponent: number;
    };
    fielders: Record<string, [number, number]>;
}
export interface MatchupSummary {
    n: number;
    inning: number;
    half: 'top' | 'bottom';
    batter: {
        id: number;
        name: string | null;
    } | null;
    pitcher: {
        id: number;
        name: string | null;
    } | null;
    result: string | null;
    /** The play named from what happened, e.g. "Grounds out, short to first". */
    play?: string | null;
    description: string | null;
    /** Pitches this pitcher had thrown in the game before this matchup. */
    pitcher_pitches_before?: number;
}
/** One matchup in GET /games/<id>/replay-manifest (and in replay-highlights, with `rank`). */
export interface ManifestEntry {
    n: number;
    /** The engine action ids this matchup spans. A v2 play-by-play at-bat's `seq` falls inside one matchup's range. */
    first_action_id: number;
    last_action_id: number;
    inning: number;
    half: 'top' | 'bottom';
    batter: {
        id: number;
        name: string | null;
    } | null;
    pitcher: {
        id: number;
        name: string | null;
    } | null;
    result: string | null;
    play: string | null;
    description: string | null;
    outs_before: number;
    outs_after: number;
    score_before: Score;
    score_after: Score;
    runs: number;
    pitches: number;
    in_play: boolean;
    tags: string[];
    win_probability_home: {
        before: number;
        after: number;
    };
    win_probability_swing: number;
    highlight_score: number;
    rank?: number;
}
export interface Manifest {
    game_id: number;
    teams: {
        home: Team;
        away: Team;
    };
    final: {
        home: number | null;
        away: number | null;
    };
    matchup_count: number;
    matchups: ManifestEntry[];
}
export interface Highlights {
    game_id: number;
    teams: {
        home: Team;
        away: Team;
    };
    final: {
        home: number | null;
        away: number | null;
    };
    matchup_count: number;
    count: number;
    highlights: ManifestEntry[];
}
export interface MatchupView {
    view_version: number;
    game_id: number;
    matchup: MatchupSummary;
    matchup_count: number;
    prev: number | null;
    next: number | null;
    teams: {
        home: Team;
        away: Team;
        batting: number;
        fielding: number;
    };
    league?: {
        kind: 'college' | 'pro';
        level: number | null;
        logo_url: string | null;
    };
    /** The plate umpire: an icon with a face, nothing more. */
    umpire?: {
        id: number;
        face?: unknown;
    };
    people: Person[];
    defense: Record<string, number | null>;
    strike_zone: {
        left: number;
        right: number;
        bottom: number;
        top: number;
    };
    field: FieldGeometry;
    beats: Beat[];
    playback: {
        width: number;
        height: number;
        fps: number;
        between_pitches_ms: number;
        result_hold_ms: number;
    };
}

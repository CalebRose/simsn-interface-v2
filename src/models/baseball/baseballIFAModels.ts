// ═══════════════════════════════════════════════
// International Free Agency (IFA) Models
// ═══════════════════════════════════════════════

// ── IFA State ───────────────────────────────────────────────

export type IFAStatus = "pending" | "active" | "complete";

export interface IFAState {
    league_year_id: number;
    current_week: number;
    total_weeks: number;
    status: IFAStatus;
}

// ── Auction Phase ───────────────────────────────────────────

export type IFAAuctionPhase = "open" | "listening" | "finalize" | "completed";

export const IFA_PHASE_COLORS: Record<IFAAuctionPhase, string> = {
    open: "green",
    listening: "yellow",
    finalize: "red",
    completed: "gray",
};

// ── Bonus Pool ──────────────────────────────────────────────

export interface IFABonusPool {
    org_id: number;
    total_pool: number;
    spent: number;
    committed: number;
    remaining: number;
    standing_rank: number;
}

// ── Eligible Players ────────────────────────────────────────

export interface IFAPlayerScouting {
    unlocked: string[];
    attrs_precise: boolean;
    pots_precise: boolean;
    available_actions: string[];
}

export interface IFAEligiblePlayer {
    player_id: number;
    listed_position: string | null;
    star_rating: number;
    slot_value: number;
    bio: {
        firstname: string;
        lastname: string;
        age: number;
        ptype: "Pitcher" | "Position";
        area: string;
        height: number;
        weight: number;
        bat_hand: string;
        pitch_hand: string;
        arm_angle: string | null;
        durability: number | string;
        injury_risk: number | string;
        pitch1_name: string | null;
        pitch2_name: string | null;
        pitch3_name: string | null;
        pitch4_name: string | null;
        pitch5_name: string | null;
    };
    ratings: Record<string, any>;
    potentials: Record<string, any>;
    scouting: IFAPlayerScouting;
}

// ── Board (Main View) ──────────────────────────────────────

export interface IFAMyOffer {
    bonus: number;
    status?: IFAOfferStatus;
}

export interface IFAAuctionEntry {
    auction_id: number;
    player_id: number;
    listed_position: string | null;
    phase: IFAAuctionPhase;
    star_rating: number;
    slot_value: number;
    entered_week: number;
    /** The window week the auction's present phase began. */
    phase_started_week?: number;
    active_offers: number;
    competitors: string[];
    my_offer: IFAMyOffer | null;
    /** The viewer's offer whatever became of it; null if the club never bid. */
    my_offer_status?: IFAOfferStatus | null;
    displayovr?: number | string | null;
    visibility_context?: { attributes_precise?: boolean; potentials_precise?: boolean };
    bio: {
        firstname: string;
        lastname: string;
        age: number;
        ptype: "Pitcher" | "Position";
        area: string;
        height: number;
        weight: number;
        bat_hand: string;
        pitch_hand: string;
        arm_angle: string | null;
        durability: number | string;
        injury_risk: number | string;
        pitch1_name: string | null;
        pitch2_name: string | null;
        pitch3_name: string | null;
        pitch4_name: string | null;
        pitch5_name: string | null;
    };
    ratings: Record<string, any>;
    potentials: Record<string, any>;
    scouting: IFAPlayerScouting;
}

/** The window's rules, as the league has them configured. */
export interface IFARules {
    phase_duration_weeks: number;
    min_age: number;
    /** Slot value (the least a player accepts) by star rating, "1" to "5". */
    slot_values: Record<string, number>;
    contract_years: number;
    salary_per_year: number;
    target_level: number;
}

export interface IFABoardResponse {
    state: IFAState;
    /** Null until the league has set the pools for this window. */
    pool: IFABonusPool | null;
    rules?: IFARules;
    auctions: IFAAuctionEntry[];
}

// ── Prospects (the eligible pool, a page at a time) ─────────

export interface IFAProspectAuction {
    auction_id: number;
    phase: IFAAuctionPhase;
    phase_started_week: number;
    entered_week: number;
    active_offers: number;
    my_offer: { bonus: number; status: IFAOfferStatus } | null;
}

export interface IFAProspect {
    player_id: number;
    listed_position: string | null;
    star_rating: number;
    slot_value: number;
    displayovr: number | string | null;
    bio: IFAEligiblePlayer["bio"];
    /** Keyed `<attr>_display`; a number, a letter grade, or null when hidden. */
    ratings: Record<string, number | string | null>;
    /** Keyed `<attr>_pot`; a letter grade, "?" when unknown. */
    potentials: Record<string, string | null>;
    visibility_context?: { attributes_precise?: boolean; potentials_precise?: boolean };
    /** His live auction this window, if a club has opened one. */
    auction: IFAProspectAuction | null;
    shortlisted: boolean;
}

export type IFAProspectStatus = "available" | "auction" | "shortlist";
export type IFAProspectSort = "stars" | "name" | "age" | "area";

export interface IFAProspectQuery {
    league_year_id: number;
    viewing_org_id: number;
    page?: number;
    per_page?: number;
    ptype?: "Pitcher" | "Position";
    stars?: number;
    area?: string;
    search?: string;
    min_age?: number;
    max_age?: number;
    status?: IFAProspectStatus;
    sort?: IFAProspectSort;
    direction?: "asc" | "desc";
}

export interface IFAProspectsResponse {
    players: IFAProspect[];
    total: number;
    page: number;
    per_page: number;
    pages: number;
    /** Every country in the pool, for the filter. */
    areas: string[];
    /** False until the league has installed shortlists. */
    shortlist_installed: boolean;
}

export interface IFAShortlistResponse {
    org_id: number;
    installed: boolean;
    player_ids: number[];
}

export interface IFAShortlistRequest {
    org_id: number;
    player_id: number;
    on: boolean;
}

export interface IFAShortlistChange {
    org_id: number;
    player_id: number;
    shortlisted: boolean;
}

/** One club's pool in the league-wide list. */
export interface IFAPoolRow extends IFABonusPool {
    team_abbrev: string;
}

/** A finished auction: signed (with a winner) or expired (without). */
export interface IFAHistoryEntry {
    auction_id: number;
    player_id: number;
    firstName: string;
    lastName: string;
    player_name?: string;
    age: number;
    ptype: "Pitcher" | "Position";
    area?: string | null;
    phase: "completed" | "expired";
    star_rating: number;
    slot_value: number;
    winner_abbrev: string | null;
    winner_org_id?: number | null;
    winning_bonus: number | null;
}

// ── Auction Detail ──────────────────────────────────────────

export type IFAOfferStatus = "active" | "outbid" | "withdrawn" | "won" | "lost" | "failed";

export interface IFAAuctionOffer {
    offer_id: number;
    org_abbrev: string;
    status: IFAOfferStatus;
    submitted_week: number;
    bonus?: number; // Only present when is_mine === true
    is_mine: boolean;
}

export interface IFAAuctionDetail {
    auction_id: number;
    player_id: number;
    player_name: string;
    age: number;
    ptype: "Pitcher" | "Position";
    area: string;
    phase: IFAAuctionPhase;
    star_rating: number;
    slot_value: number;
    entered_week: number;
    winning_offer_id: number | null;
    offers: IFAAuctionOffer[];
}

// ── Start Auction ───────────────────────────────────────────

export interface IFAStartAuctionRequest {
    player_id: number;
    league_year_id: number;
    /** The club opening the auction. */
    org_id?: number;
    /** With a bonus, the club's opening offer is placed in the same step. */
    bonus?: number;
    executed_by?: string;
}

export interface IFAStartAuctionResponse {
    auction_id: number;
    player_id: number;
    player_name: string;
    phase: IFAAuctionPhase;
    star_rating: number;
    slot_value: number;
    age: number;
    /** Present when the auction was opened with an offer. */
    offer?: IFAOfferResponse;
}

// ── Submit / Update Offer ───────────────────────────────────

export interface IFAOfferRequest {
    org_id: number;
    bonus: number;
    league_year_id: number;
    executed_by?: string;
}

export interface IFAOfferResponse {
    offer_id: number;
    is_update: boolean;
    bonus: number;
    phase: IFAAuctionPhase;
}

// ── Withdraw Offer ──────────────────────────────────────────

export interface IFAWithdrawResponse {
    withdrawn: boolean;
}

// ── Org's Active Offers ─────────────────────────────────────

export interface IFAOrgOffer {
    offer_id: number;
    auction_id: number;
    player_id: number;
    player_name: string;
    age: number;
    ptype: "Pitcher" | "Position";
    bonus: number;
    status: IFAOfferStatus;
    auction_phase: IFAAuctionPhase | "expired";
    star_rating: number;
    slot_value: number;
    area?: string | null;
    submitted_week?: number;
    last_updated_week?: number;
    phase_started_week?: number;
    entered_week?: number;
    /** Rival clubs still bidding: named, never priced. */
    competitors?: string[];
    /** The club he signed with, once the auction is over. */
    signed_with?: string | null;
}

// ── Admin: Advance Week ─────────────────────────────────────

export interface IFAAdvanceWeekRequest {
    league_year_id: number;
}

export interface IFAPhaseTransitions {
    open_to_listening: number;
    listening_to_finalize: number;
    finalize_to_completed: number;
    still_open: number;
    expired?: number;
}

export interface IFAAdvanceWeekResponse {
    league_year_id: number;
    previous_week: number;
    new_week: number;
    status: IFAStatus;
    players_ranked?: number;
    pools_allocated?: number;
    phase_transitions?: IFAPhaseTransitions;
}

// ── Offer Status Colors ─────────────────────────────────────

export const IFA_OFFER_STATUS_COLORS: Record<IFAOfferStatus, string> = {
    active: "green",
    won: "blue",
    outbid: "yellow",
    lost: "red",
    failed: "red",
    withdrawn: "gray",
};

// ── Star Rating Helpers ─────────────────────────────────────

export const starRatingLabel = (stars: number): string => {
    return "\u2605".repeat(stars) + "\u2606".repeat(5 - stars);
};

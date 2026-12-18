// ═══════════════════════════════════════════════
// Trade Proposal DTOs
// ═══════════════════════════════════════════════

export interface SalaryRetention {
    retaining_org_id: number;
    retention_pct: number; // 0.0–1.0
}

export interface TradeProposalBody {
    players_to_b: number[];   // player IDs going to receiving org
    players_to_a: number[];   // player IDs going to proposing org
    salary_retention?: Record<number, SalaryRetention>;
    cash_a_to_b?: number;     // signed: positive = A sends cash to B
    /** A note from the proposing club to the other, at most 500 characters. */
    message?: string | null;
}

export interface ProposeTradeRequest {
    proposing_org_id: number;
    receiving_org_id: number;
    league_year_id: number;
    proposal: TradeProposalBody;
}

export interface ProposeTradeResponse {
    proposal_id: number;
    status: string;
    message: string;
}

// ═══════════════════════════════════════════════
// Trade Proposal (returned from API)
// ═══════════════════════════════════════════════

export type TradeProposalStatus =
    | "proposed"
    | "counterparty_accepted"
    | "counterparty_rejected"
    | "admin_approved"
    | "admin_rejected"
    | "executed"
    | "rejected"
    | "cancelled"
    | "expired";

/** A player in a trade as he stands now. No ratings: those depend on who is looking. */
export interface TradePlayerSummary {
    player_id: number;
    name: string;
    ptype: "Pitcher" | "Position" | null;
    age: number | null;
    listed_position: string | null;
    /** 4 to 9; 9 is MLB. Null once he has no live contract. */
    level: number | null;
    /** The club holding him now, which after a trade is not the one that sent him. */
    holder_org_id: number | null;
    holder_abbrev: string | null;
    /** This season's salary on his live contract. */
    salary: number | null;
    /** Seasons left on it, this one included. */
    years_remaining: number | null;
    /** The holding club's share of that salary, 0 to 1; under 1 when clubs that traded him before still pay part. */
    holder_share?: number | null;
    /** What the holding club pays of it this season. */
    holder_salary?: number | null;
}

// ═══════════════════════════════════════════════
// Who pays what of a contract
// ═══════════════════════════════════════════════

export interface ContractShare {
    org_id: number;
    org_abbrev: string | null;
    is_holder: boolean;
    /** 0 to 1. */
    share: number;
    amount: number;
}

export interface ContractShareSeason {
    /** The contract year, 1 for its first. */
    year: number;
    detail_id: number;
    salary: number;
    /** True for a year already played. */
    past: boolean;
    shares: ContractShare[];
    total_share: number;
    holders: number;
    /** False when the shares do not add to the whole salary. */
    balanced: boolean;
}

export interface ContractShareReport {
    player_id: number;
    balanced: boolean;
    contracts: {
        contract_id: number;
        years: number;
        current_year: number;
        is_extension: boolean;
        seasons: ContractShareSeason[];
    }[];
}

export interface TradeProposal {
    id: number;
    proposing_org_id: number;
    receiving_org_id: number;
    league_year_id: number;
    status: TradeProposalStatus;
    proposal: TradeProposalBody;
    note?: string;
    created_at?: string;
    updated_at?: string;
    proposed_at?: string | null;
    counterparty_acted_at?: string | null;
    admin_acted_at?: string | null;
    executed_at?: string | null;
    counterparty_note?: string | null;
    admin_note?: string | null;
    // Sent by a current API; absent from an older one.
    proposing_org_abbrev?: string | null;
    receiving_org_abbrev?: string | null;
    /** Keyed by player id. */
    players?: Record<string, TradePlayerSummary>;
    /** While the trade can still go through: anything that would now stop it. */
    problems?: string[];
}

export interface PaginatedTradeProposals {
    proposals: TradeProposal[];
    total: number;
    limit: number;
    offset: number;
}

// ═══════════════════════════════════════════════
// Action Request (accept/reject/cancel)
// ═══════════════════════════════════════════════

export interface TradeProposalActionRequest {
    note?: string;
}

// ═══════════════════════════════════════════════
// Admin: Approve Trade
// ═══════════════════════════════════════════════

export interface AdminApproveTradeRequest {
    league_year_id: number;
    game_week_id: number;
    note?: string;
    executed_by?: string;
}

export interface AdminApproveTradeResponse {
    proposal_id: number;
    status: string;
    trade_result: {
        transaction_id: number;
        org_a_id: number;
        org_b_id: number;
        players_to_b: number[];
        players_to_a: number[];
        cash_a_to_b: number;
    };
}

// ═══════════════════════════════════════════════
// Admin: Reject Trade
// ═══════════════════════════════════════════════

export interface AdminRejectTradeRequest {
    note?: string;
}

// ═══════════════════════════════════════════════
// Admin: Direct Trade Execution
// ═══════════════════════════════════════════════

export interface DirectTradeRequest {
    org_a_id: number;
    org_b_id: number;
    league_year_id: number;
    game_week_id: number;
    players_to_b?: number[];
    players_to_a?: number[];
    salary_retention?: Record<string, { retention_pct: number }>;
    cash_a_to_b?: number;
    executed_by?: string;
}

export interface DirectTradeResponse {
    transaction_id: number;
    org_a_id: number;
    org_b_id: number;
    players_to_b: number[];
    players_to_a: number[];
    cash_a_to_b: number;
}

// ═══════════════════════════════════════════════
// Roster Context (for trade review)
// ═══════════════════════════════════════════════

export interface TradeRosterPlayer {
    contract_id: number;
    player_id: number;
    player_name: string;
    position: string;
    current_level: number;
    onIR: number;
    salary: number;
}

export interface RosterLevelStatus {
    level_id: number;
    level_name: number;
    count: number;
    min_roster: number;
    max_roster: number;
    over_limit: boolean;
    under_limit: boolean;
}

// ═══════════════════════════════════════════════
// Transaction Log & Rollback
// ═══════════════════════════════════════════════

export interface TransactionLogEntry {
    id: number;
    org_id: number;
    type: string;
    details: any;
    created_at: string;
}

export interface RollbackRequest {
    transaction_id: number;
}

export interface RollbackResponse {
    status: string;
    transaction_id: number;
}

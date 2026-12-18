import { useCallback, useEffect, useMemo, useState } from "react";
import { Border } from "../../../_design/Borders";
import { Text } from "../../../_design/Typography";
import { PageContainer } from "../../../_design/Container";
import {
  SportBannerAside,
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { useAuthStore } from "../../../context/AuthContext";
import { RecruitFinder } from "./Recruiting/RecruitFinder";
import { SimCollegeBaseball } from "../../../_constants/constants";
import { getLogo } from "../../../_utility/getLogo";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { useModal } from "../../../_hooks/useModal";
import { BaseballService } from "../../../_services/baseballService";
import { ScoutingBudget } from "../../../models/baseball/baseballScoutingModels";
import { PoolPagination } from "./BaseballScouting/PoolPagination";
import { ScoutingBudgetBar } from "./BaseballScouting/ScoutingBudgetBar";
import { PlayerModal } from "./PlayerModal";
import { useTeamColors } from "../../../_hooks/useTeamColors";
import { isBrightColor } from "../../../_utility/isBrightColor";
import type {
  RecruitingState,
  BoardPlayer,
  Commitment,
  InvestmentStateResponse,
} from "../../../models/baseball/baseballRecruitingModels";
import { useSnackbar } from "notistack";
import "./baseballMobile.css";

// ═══════════════════════════════════════════════
// Status badge colors
// ═══════════════════════════════════════════════

const getStatusBadgeClasses = (status: string): string => {
  if (status.startsWith("Signed"))
    return "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400";
  switch (status) {
    case "May Sign this Week":
      return "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300";
    case "May Sign Soon":
      return "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300";
    case "Narrowing to Top 3":
    case "Locking Down Top 5":
      return "bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300";
    case "Listening to Offers":
      return "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300";
    default:
      return "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300";
  }
};

// ═══════════════════════════════════════════════
// Tabs
// ═══════════════════════════════════════════════

type Tab = "pool" | "board" | "commitments";

const TABS: ReadonlyArray<readonly [Tab, string]> = [
  ["pool", "Find recruits"],
  ["board", "My board"],
  ["commitments", "Commitments"],
];

// ═══════════════════════════════════════════════
// Main page component
// ═══════════════════════════════════════════════

interface BaseballRecruitingPageProps {
  league: string;
}

export const BaseballRecruitingPage = (_props: BaseballRecruitingPageProps) => {
  const { enqueueSnackbar } = useSnackbar();
  const { collegeOrganization, seasonContext, allTeams } =
    useSimBaseballStore();
  const orgId = collegeOrganization?.id ?? 0;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;

  const { currentUser } = useAuthStore();
  // The tab is in the address, beside the finder's search.
  const [activeTab, setActiveTab] = useSportSectionTab(TABS, "pool");

  // ── Team colors ──
  const primaryTeam = useMemo(() => {
    if (!collegeOrganization?.teams) return null;
    return Object.values(collegeOrganization.teams)[0] ?? null;
  }, [collegeOrganization]);

  const teamColors = useTeamColors(
    primaryTeam?.color_one ?? undefined,
    primaryTeam?.color_two ?? undefined,
    primaryTeam?.color_three ?? undefined,
  );
  let headerColor = teamColors.One;
  let borderColor = teamColors.Two;
  if (isBrightColor(headerColor)) {
    [headerColor, borderColor] = [borderColor, headerColor];
  }

  // ── Scouting budget ──
  const [budgetRefreshKey, setBudgetRefreshKey] = useState(0);
  const [scoutingBudget, setScoutingBudget] = useState<ScoutingBudget | null>(
    null,
  );

  // ── Scouting Modal ──
  const scoutingModal = useModal();
  const [selectedPlayerId, setSelectedPlayerId] = useState<number>(0);

  const openScoutingModal = (playerId: number) => {
    setSelectedPlayerId(playerId);
    scoutingModal.handleOpenModal();
  };

  // ── Recruiting state ──
  const [recruitingState, setRecruitingState] =
    useState<RecruitingState | null>(null);
  useEffect(() => {
    if (!leagueYearId) return;
    BaseballService.GetRecruitingState(leagueYearId)
      .then(setRecruitingState)
      .catch(() => {});
  }, [leagueYearId]);

  // ── Board data ──
  const [boardPlayers, setBoardPlayers] = useState<BoardPlayer[]>([]);
  const [boardLoading, setBoardLoading] = useState(false);
  const loadBoard = useCallback(() => {
    if (!orgId || !leagueYearId) return;
    setBoardLoading(true);
    BaseballService.GetRecruitingBoard(orgId, leagueYearId)
      .then((r) => {
        const players = r.players ?? [];
        setBoardPlayers(players);
      })
      .catch((err) => {
        console.error(
          "[RecruitingBoard] fetch failed:",
          err,
          "status:",
          err?.status,
        );
        setBoardPlayers([]);
      })
      .finally(() => setBoardLoading(false));
  }, [orgId, leagueYearId]);

  // Load board IDs on mount so pool tab can show board status
  useEffect(() => {
    if (orgId && leagueYearId) loadBoard();
  }, [orgId, leagueYearId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeTab === "board") loadBoard();
  }, [activeTab, loadBoard]);

  const handleRemoveFromBoard = useCallback(
    async (playerId: number) => {
      try {
        await BaseballService.RemoveFromBoard({
          org_id: orgId,
          league_year_id: leagueYearId,
          player_id: playerId,
        });
        setBoardPlayers((prev) => prev.filter((p) => p.player_id !== playerId));
        enqueueSnackbar("Removed from board", {
          variant: "info",
          autoHideDuration: 2000,
        });
      } catch (err: any) {
        enqueueSnackbar(err?.message || "Failed to remove from board", {
          variant: "error",
        });
      }
    },
    [orgId, leagueYearId, enqueueSnackbar],
  );

  // The finder reads its rows again when the window closes: a scouting
  // action may have uncovered a recruit's potentials.
  const handleScoutingModalClose = useCallback(() => {
    scoutingModal.handleCloseModal();
    setBudgetRefreshKey((k) => k + 1);
  }, [scoutingModal]);

  // ── Investment data ──
  const [investState, setInvestState] =
    useState<InvestmentStateResponse | null>(null);
  const [investLoading, setInvestLoading] = useState(false);
  const [investAllocations, setInvestAllocations] = useState<
    Record<number, number>
  >({});
  const [investSaving, setInvestSaving] = useState(false);

  const loadInvestments = useCallback(() => {
    if (!orgId || !leagueYearId) return;
    setInvestLoading(true);
    BaseballService.GetInvestments(orgId, leagueYearId)
      .then((r) => {
        setInvestState(r);
        const allocs: Record<number, number> = {};
        r.investments.forEach((inv) => {
          allocs[inv.player_id] = inv.points;
        });
        setInvestAllocations(allocs);
      })
      .catch(() => {})
      .finally(() => setInvestLoading(false));
  }, [orgId, leagueYearId]);

  useEffect(() => {
    if (activeTab === "board") loadInvestments();
  }, [activeTab, loadInvestments]);

  const investSpent = useMemo(() => {
    return Object.values(investAllocations).reduce(
      (sum, v) => sum + (v || 0),
      0,
    );
  }, [investAllocations]);

  const investBudget = investState?.weekly_budget ?? 100;
  const investMaxPerPlayer = investState?.max_per_player ?? 20;
  const investRemaining = investBudget - investSpent;

  const handleInvestChange = useCallback(
    (playerId: number, value: number) => {
      const clamped = Math.max(0, Math.min(investMaxPerPlayer, value));
      setInvestAllocations((prev) => ({
        ...prev,
        [playerId]: clamped,
      }));
    },
    [investMaxPerPlayer],
  );

  const handleSaveInvestments = useCallback(async () => {
    if (!investState || investState.status !== "active") return;
    if (investRemaining < 0) {
      enqueueSnackbar(`Over budget by ${Math.abs(investRemaining)} points`, {
        variant: "error",
      });
      return;
    }
    setInvestSaving(true);
    try {
      // Include every board player so the backend can zero-out removed allocations
      const investments = boardPlayers.map((bp) => ({
        player_id: bp.player_id,
        points: investAllocations[bp.player_id] ?? 0,
      }));
      const resp = await BaseballService.SubmitInvestment({
        org_id: orgId,
        league_year_id: leagueYearId,
        week: investState.current_week,
        investments,
      });
      if (resp.errors?.length) {
        resp.errors.forEach((e) =>
          enqueueSnackbar(`Player ${e.player_id}: ${e.error}`, {
            variant: "error",
          }),
        );
      }
      if (resp.accepted?.length) {
        enqueueSnackbar(
          `Investments saved (${resp.budget_remaining} pts remaining)`,
          { variant: "success", autoHideDuration: 2000 },
        );
      }
      loadInvestments();
    } catch (err: any) {
      enqueueSnackbar(err?.message || "Failed to save investments", {
        variant: "error",
      });
    } finally {
      setInvestSaving(false);
    }
  }, [
    investState,
    investAllocations,
    investRemaining,
    boardPlayers,
    orgId,
    leagueYearId,
    enqueueSnackbar,
    loadInvestments,
  ]);

  // ── Commitments data ──
  const [commitments, setCommitments] = useState<Commitment[]>([]);
  const [commitmentsPage, setCommitmentsPage] = useState(1);
  const [commitmentsTotalPages, setCommitmentsTotalPages] = useState(0);
  const [commitmentsLoading, setCommitmentsLoading] = useState(false);
  // Client-side sort of the current commitments page. null = server order (Week Committed).
  const [commitmentSort, setCommitmentSort] = useState<
    { key: "name" | "stars" | "week" | "points"; dir: "asc" | "desc" } | null
  >(null);

  const loadCommitments = useCallback(() => {
    if (!leagueYearId) return;
    setCommitmentsLoading(true);
    BaseballService.GetCommitments({
      league_year_id: leagueYearId,
      page: commitmentsPage,
      per_page: 50,
    })
      .then((r) => {
        setCommitments(r.commitments);
        setCommitmentsTotalPages(r.total_pages);
      })
      .catch(() => setCommitments([]))
      .finally(() => setCommitmentsLoading(false));
  }, [leagueYearId, commitmentsPage]);

  useEffect(() => {
    if (activeTab === "commitments") loadCommitments();
  }, [activeTab, loadCommitments]);

  // Sort the current commitments page client-side (backend has no sort param).
  const sortedCommitments = useMemo(() => {
    if (!commitmentSort) return commitments;
    const { key, dir } = commitmentSort;
    const mult = dir === "asc" ? 1 : -1;
    const valueOf = (c: Commitment): number | string => {
      switch (key) {
        case "name": return c.player_name;
        case "stars": return c.star_rating;
        case "week": return c.week_committed;
        case "points": return c.points_total;
      }
    };
    return [...commitments].sort((a, b) => {
      const av = valueOf(a);
      const bv = valueOf(b);
      if (typeof av === "string" || typeof bv === "string") {
        return String(av).localeCompare(String(bv)) * mult;
      }
      return (av - bv) * mult;
    });
  }, [commitments, commitmentSort]);

  const toggleCommitmentSort = useCallback(
    (key: "name" | "stars" | "week" | "points") => {
      setCommitmentSort((prev) =>
        prev?.key === key
          ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
          // Stars/Week/Points are most useful high-to-low first; Name ascending.
          : { key, dir: key === "name" ? "asc" : "desc" },
      );
    },
    [],
  );

  // Build competitor list, prepending own team when the org has invested,
  // sorted alphabetically by team name
  const teamNameMap = useMemo(() => {
    const m = new Map<number, string>();
    allTeams.forEach((t) => m.set(t.team_id, t.team_full_name));
    return m;
  }, [allTeams]);

  // Commitments only carry org_id, but college logos/names are keyed by
  // team_id. College orgs have a single team (team_level 3).
  const collegeTeamIdByOrgId = useMemo(() => {
    const m = new Map<number, number>();
    allTeams.forEach((t) => {
      if (t.org_id != null && t.team_level === 3) m.set(t.org_id, t.team_id);
    });
    return m;
  }, [allTeams]);

  const th = "px-2 py-1 text-xs font-semibold text-left whitespace-nowrap";
  const td = "px-2 py-1";

  if (!collegeOrganization) {
    return (
      <PageContainer>
        <Text variant="h4">No organization found.</Text>
      </PageContainer>
    );
  }

  const myTeamId = primaryTeam?.team_id;
  const getCompetitorIds = (
    ids: number[] | undefined | null,
    hasOwnPoints: boolean,
  ) => {
    const base = [...(ids ?? [])];
    if (hasOwnPoints && myTeamId && !base.includes(myTeamId)) {
      base.push(myTeamId);
    }
    base.sort((a, b) =>
      (teamNameMap.get(a) ?? "").localeCompare(teamNameMap.get(b) ?? ""),
    );
    return base;
  };

  return (
    <PageContainer>
      <div className="flex-col w-[95vw] sm:w-[90vw] md:w-full md:mb-6 px-2">
        {/* The page's controls sit on the banner; the banner names the page. */}
        <SportBannerAside>
            {orgId > 0 && leagueYearId > 0 && (
              <ScoutingBudgetBar
                orgId={orgId}
                leagueYearId={leagueYearId}
                onBudgetLoaded={setScoutingBudget}
                refreshKey={budgetRefreshKey}
              />
            )}
        </SportBannerAside>

        {/* Recruiting Status Banner */}
        {recruitingState && (
          <div
            className={`px-4 py-2 mb-2 rounded-sm text-sm ${
              recruitingState.status === "active"
                ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300"
                : recruitingState.status === "complete"
                  ? "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                  : "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300"
            }`}
          >
            {recruitingState.status === "active" &&
              `Recruiting Week ${recruitingState.current_week} of ${recruitingState.total_weeks}`}
            {recruitingState.status === "pending" &&
              "Recruiting has not started yet"}
            {recruitingState.status === "complete" && "Recruiting is complete"}
          </div>
        )}

        <SportBannerSections tabs={TABS} value={activeTab} onChange={setActiveTab} />

        {activeTab === "pool" && (
          <RecruitFinder
            orgId={orgId}
            leagueYearId={leagueYearId}
            ownTeamId={primaryTeam?.team_id}
            username={currentUser?.username}
            refreshKey={budgetRefreshKey}
            onOpenPlayer={openScoutingModal}
            onBoardChanged={loadBoard}
          />
        )}

        {/* The board and the commitments list */}
        {activeTab !== "pool" && (
        <Border
          classes="p-4"
          styles={{ borderTop: `3px solid ${headerColor}` }}
        >
          {/* ── Board Tab ── */}
          {activeTab === "board" && (
            <>
              {boardLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Text
                    variant="body"
                    classes="text-gray-500 dark:text-gray-400"
                  >
                    Loading board...
                  </Text>
                </div>
              ) : boardPlayers.length === 0 ? (
                <Text
                  variant="body-small"
                  classes="text-gray-500 dark:text-gray-400"
                >
                  No players on your board yet. Scout players from the Scouting
                  Pool tab to add them.
                </Text>
              ) : (
                <>
                  {/* Investment Budget Bar */}
                  {investState?.status === "active" && (
                    <div className="mb-4 p-3 rounded-sm bg-gray-50 dark:bg-gray-700/50">
                      <div className="flex items-center justify-between mb-2">
                        <Text variant="small" classes="font-semibold">
                          Week {investState.current_week} — Recruiting Points
                        </Text>
                        <Text
                          variant="small"
                          classes={
                            investRemaining < 0
                              ? "text-red-500 font-semibold"
                              : "text-gray-500 dark:text-gray-400"
                          }
                        >
                          {investSpent} / {investBudget} used ({investRemaining}{" "}
                          remaining)
                        </Text>
                      </div>
                      <div className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${investRemaining < 0 ? "bg-red-500" : investRemaining === 0 ? "bg-green-500" : "bg-blue-500"}`}
                          style={{
                            width: `${Math.min(100, (investSpent / investBudget) * 100)}%`,
                          }}
                        />
                      </div>
                      <div className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                        Max {investMaxPerPlayer} pts per player
                      </div>
                    </div>
                  )}
                  {investState?.status === "pending" && (
                    <div className="mb-4 p-3 rounded-sm bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300 text-sm">
                      Recruiting has not started yet. Point investment will be
                      available once recruiting is active.
                    </div>
                  )}
                  {investState?.status === "complete" && (
                    <div className="mb-4 p-3 rounded-sm bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 text-sm">
                      Recruiting is complete. Point investment is closed.
                    </div>
                  )}

                  <div className="baseball-table-wrapper overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-700 bg-gray-50 dark:bg-gray-700">
                          <th className={th}></th>
                          <th className={th}>Name</th>
                          <th className={th}>Stars</th>
                          <th className={th}>Rank</th>
                          <th className={th}>Type</th>
                          <th className={th}>Invest</th>
                          <th className={th}>Total Pts</th>
                          <th className={th}>Interest</th>
                          <th className={th}>Competitors</th>
                          <th className={th}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {boardPlayers.map((bp) => {
                          const allocation =
                            investAllocations[bp.player_id] ?? 0;
                          const isSigned = bp.status.startsWith("Signed");
                          return (
                            <tr
                              key={bp.player_id}
                              className="border-b border-gray-800 hover:bg-gray-700/30 cursor-pointer"
                              onClick={() => openScoutingModal(bp.player_id)}
                            >
                              <td
                                className={td}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  className="w-6 h-6 rounded-sm text-xs font-bold bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-800/40 transition-colors"
                                  title="Remove from board"
                                  onClick={() =>
                                    handleRemoveFromBoard(bp.player_id)
                                  }
                                >
                                  ✕
                                </button>
                              </td>
                              <td className={`${td} font-medium`}>
                                {bp.player_name}
                              </td>
                              <td className={td}>
                                {bp.star_rating != null ? (
                                  <>
                                    <span className="text-yellow-500">
                                      {"★".repeat(bp.star_rating)}
                                    </span>
                                    <span className="text-gray-600">
                                      {"★".repeat(5 - bp.star_rating)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-gray-500">—</span>
                                )}
                              </td>
                              <td className={td}>
                                {bp.rank_overall != null
                                  ? `#${bp.rank_overall}`
                                  : "—"}
                              </td>
                              <td className={td}>
                                {bp.ptype === "Pitcher" ? "P" : "Pos"}
                              </td>
                              <td
                                className={td}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {investState?.status === "active" &&
                                !isSigned ? (
                                  <input
                                    type="number"
                                    min={0}
                                    max={investMaxPerPlayer}
                                    value={allocation}
                                    onChange={(e) =>
                                      handleInvestChange(
                                        bp.player_id,
                                        parseInt(e.target.value) || 0,
                                      )
                                    }
                                    className="w-14 text-center text-sm border rounded-sm px-1 py-0.5 dark:bg-gray-700 dark:border-gray-600
                                    [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  />
                                ) : (
                                  <span className="text-gray-400">
                                    {allocation || "—"}
                                  </span>
                                )}
                              </td>
                              <td className={`${td} font-semibold`}>
                                {bp.your_points}
                              </td>
                              <td className={td}>
                                <span
                                  className={`px-2 py-0.5 text-xs rounded-full ${
                                    bp.interest_gauge === "Very High"
                                      ? "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300"
                                      : bp.interest_gauge === "High"
                                        ? "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300"
                                        : bp.interest_gauge === "Medium"
                                          ? "bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300"
                                          : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400"
                                  }`}
                                >
                                  {bp.interest_gauge}
                                </span>
                              </td>
                              <td className={td}>
                                {(() => {
                                  const cIds = getCompetitorIds(
                                    bp.competitor_team_ids,
                                    bp.your_points > 0,
                                  );
                                  return cIds.length > 0 ? (
                                    <div className="flex items-center gap-1 flex-wrap">
                                      {cIds.map((tid) => (
                                        <img
                                          key={tid}
                                          src={getLogo(
                                            SimCollegeBaseball,
                                            tid,
                                            false,
                                          )}
                                          alt={teamNameMap.get(tid) ?? ""}
                                          title={teamNameMap.get(tid) ?? ""}
                                          className="w-5 h-5 object-contain"
                                        />
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-gray-500">—</span>
                                  );
                                })()}
                              </td>
                              <td className={td}>
                                <span
                                  className={`px-2 py-0.5 text-xs rounded-full whitespace-nowrap ${getStatusBadgeClasses(bp.status)}`}
                                >
                                  {bp.status}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Save button */}
                  {investState?.status === "active" && (
                    <div className="flex items-center justify-end gap-3 mt-4">
                      {investRemaining < 0 && (
                        <Text variant="small" classes="text-red-500">
                          Over budget by {Math.abs(investRemaining)} pts
                        </Text>
                      )}
                      {investRemaining > 0 && (
                        <Text variant="small" classes="text-gray-400">
                          {investRemaining} pts unallocated
                        </Text>
                      )}
                      <button
                        onClick={handleSaveInvestments}
                        disabled={investSaving || investRemaining < 0}
                        className={`px-4 py-1.5 text-sm font-medium rounded-sm transition-colors ${
                          investSaving || investRemaining < 0
                            ? "bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                            : "bg-blue-600 hover:bg-blue-700 text-white"
                        }`}
                      >
                        {investSaving ? "Saving..." : "Save Investments"}
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* ── Commitments Tab ── */}
          {activeTab === "commitments" && (
            <>
              {commitmentsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Text
                    variant="body"
                    classes="text-gray-500 dark:text-gray-400"
                  >
                    Loading commitments...
                  </Text>
                </div>
              ) : commitments.length === 0 ? (
                <Text
                  variant="body-small"
                  classes="text-gray-500 dark:text-gray-400"
                >
                  No commitments yet.
                </Text>
              ) : (
                <>
                  <div className="baseball-table-wrapper overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-700 bg-gray-50 dark:bg-gray-700">
                          {(() => {
                            const sortArrow = (
                              key: "name" | "stars" | "week" | "points",
                            ) =>
                              commitmentSort?.key === key
                                ? commitmentSort.dir === "asc"
                                  ? " ▲"
                                  : " ▼"
                                : "";
                            const sortableTh = `${th} cursor-pointer select-none hover:bg-gray-100 dark:hover:bg-gray-600`;
                            return (
                              <>
                                <th
                                  className={sortableTh}
                                  onClick={() => toggleCommitmentSort("name")}
                                >
                                  Player{sortArrow("name")}
                                </th>
                                <th className={th}>School</th>
                                <th className={th}>Competitors</th>
                                <th
                                  className={sortableTh}
                                  onClick={() => toggleCommitmentSort("stars")}
                                >
                                  Stars{sortArrow("stars")}
                                </th>
                                <th className={th}>Type</th>
                                <th
                                  className={sortableTh}
                                  onClick={() => toggleCommitmentSort("week")}
                                >
                                  Week{sortArrow("week")}
                                </th>
                                <th
                                  className={sortableTh}
                                  onClick={() => toggleCommitmentSort("points")}
                                >
                                  Points{sortArrow("points")}
                                </th>
                              </>
                            );
                          })()}
                        </tr>
                      </thead>
                      <tbody>
                        {sortedCommitments.map((c) => {
                          const committedTeamId =
                            collegeTeamIdByOrgId.get(c.org_id) ?? 0;
                          return (
                          <tr
                            key={c.player_id}
                            className="border-b border-gray-800 hover:bg-gray-700/30"
                          >
                            <td className={`${td} font-medium`}>
                              {c.player_name}
                            </td>
                            <td className={td}>
                              <div className="flex items-center gap-1">
                                <img
                                  src={getLogo(
                                    SimCollegeBaseball,
                                    committedTeamId,
                                    false,
                                  )}
                                  alt={c.org_abbrev}
                                  title={
                                    teamNameMap.get(committedTeamId) ??
                                    c.org_abbrev
                                  }
                                  className="w-5 h-5 object-contain"
                                />
                                {c.org_abbrev}
                              </div>
                            </td>
                            <td className={td}>
                              {(() => {
                                const sorted = [
                                  ...(c.competitor_team_ids ?? []),
                                ].sort((a, b) =>
                                  (teamNameMap.get(a) ?? "").localeCompare(
                                    teamNameMap.get(b) ?? "",
                                  ),
                                );
                                return sorted.length > 0 ? (
                                  <div className="flex items-center gap-1 flex-wrap">
                                    {sorted.map((tid) => (
                                      <img
                                        key={tid}
                                        src={getLogo(
                                          SimCollegeBaseball,
                                          tid,
                                          false,
                                        )}
                                        alt={teamNameMap.get(tid) ?? ""}
                                        title={teamNameMap.get(tid) ?? ""}
                                        className="w-5 h-5 object-contain"
                                      />
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-gray-500">—</span>
                                );
                              })()}
                            </td>
                            <td className={td}>
                              <span className="text-yellow-500">
                                {"★".repeat(c.star_rating)}
                              </span>
                              <span className="text-gray-600">
                                {"★".repeat(5 - c.star_rating)}
                              </span>
                            </td>
                            <td className={td}>
                              {c.ptype === "Pitcher" ? "P" : "Pos"}
                            </td>
                            <td className={td}>{c.week_committed}</td>
                            <td className={td}>{c.points_total}</td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <PoolPagination
                    page={commitmentsPage}
                    totalPages={commitmentsTotalPages}
                    onPageChange={setCommitmentsPage}
                  />
                </>
              )}
            </>
          )}
        </Border>
        )}
      </div>

      {/* Scouting Modal */}
      {selectedPlayerId > 0 && (
        <PlayerModal
          isOpen={scoutingModal.isModalOpen}
          onClose={handleScoutingModalClose}
          playerId={selectedPlayerId}
          orgId={orgId}
          leagueYearId={leagueYearId}
          scoutingBudget={scoutingBudget}
          onBudgetChanged={() => setBudgetRefreshKey((k) => k + 1)}
          league="SimCollegeBaseball"
          context="scouting"
        />
      )}
    </PageContainer>
  );
};

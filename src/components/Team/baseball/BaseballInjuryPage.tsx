import { FC, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { PageContainer } from "../../../_design/Container";
import { SelectOption } from "../../../_hooks/useSelectStyles";
import {
  League,
  SimCollegeBaseball,
  SimMLB,
} from "../../../_constants/constants";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { useAuthStore } from "../../../context/AuthContext";
import { displayLevelFromId, knownSeasons } from "../../../_utility/baseballHelpers";
import { getLogo } from "../../../_utility/getLogo";
import { BaseballService } from "../../../_services/baseballService";
import {
  useBaseballInjuryHistory,
  useBaseballInjuryReport,
} from "../../../_hooks/useBaseballInjuries";
import {
  InjuryHistoryFilters,
  injuryEffectsText,
  injuryHistoryPage,
  recoveryShare,
  weeksText,
} from "../../../_utility/baseballInjuries";
import {
  InjuryHistoryItem,
  InjuryHistoryParams,
  InjuryReportItem,
} from "../../../models/baseball/baseballStatsModels";
import { BaseballTeam } from "../../../models/baseball/baseballModels";
import {
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import {
  SportButton,
  SportChip,
  SportPanel,
  SportSegmented,
  SportSelect,
} from "../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  SportPager,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../Common/SportTable";
import { useBaseballOrg } from "../../LandingPage/baseballNav";
import { BaseballPlayerLink } from "./BaseballPlayerCard";
import { BaseballClubLink } from "./BaseballClubLink";

type InjurySection = "club" | "league" | "history";
type HistoryScope = "club" | "league";
type HistoryStatus = "all" | "active" | "healed";

const ALL = "__all__";
const HISTORY_PAGE_SIZE = 50;
const PRO_LEVELS = [9, 8, 7, 6, 5, 4];
const COLLEGE_LEVEL = 3;

const errorMessage = (cause: unknown, fallback: string): string =>
  cause instanceof Error && cause.message ? cause.message : fallback;

/** How far through recovery a player is, as a bar and the weeks left. */
const Recovery: FC<{ assigned: number; remaining: number }> = ({
  assigned,
  remaining,
}) => {
  const share = recoveryShare(assigned, remaining);
  return (
    <span
      className="inline-flex items-center gap-2"
      title={`Out ${weeksText(assigned)} in all; ${weeksText(remaining)} to go`}
    >
      <span
        aria-hidden
        className="h-1.5 w-14 overflow-hidden rounded-full bg-(--sport-surface-2)"
      >
        <span
          className="block h-full rounded-full bg-(--accent-primary)"
          style={{ width: `${Math.round(share * 100)}%` }}
        />
      </span>
      <span className="tabular-nums">
        {remaining > 0 ? `${weeksText(remaining)} left` : "Ready"}
      </span>
    </span>
  );
};

const TeamCell: FC<{
  league: League;
  teamId: number | null | undefined;
  abbrev: string | null;
}> = ({ league, teamId, abbrev }) => {
  const { currentUser } = useAuthStore();
  if (!abbrev) return <span className="text-(--text-muted)">–</span>;
  const logo = teamId ? getLogo(league, teamId, currentUser?.IsRetro) : "";
  return (
    <span className="inline-flex items-center gap-1.5">
      {logo && (
        <img
          src={logo}
          alt=""
          className="h-4 w-4 object-contain"
          onError={(event) => {
            (event.target as HTMLImageElement).style.display = "none";
          }}
        />
      )}
      <BaseballClubLink teamId={teamId}>{abbrev}</BaseballClubLink>
    </span>
  );
};

const Affects: FC<{ effects: Record<string, number> | undefined }> = ({
  effects,
}) => {
  const text = injuryEffectsText(effects);
  return text ? (
    <span className="whitespace-normal">{text}</span>
  ) : (
    <span className="text-(--text-muted)">–</span>
  );
};

interface InjuryTableProps {
  league: League;
  injuries: InjuryReportItem[];
  showTeam: boolean;
  /** Draws the injured reserve column; given only for the user's own club. */
  action?: (injury: InjuryReportItem) => ReactNode;
}

const InjuryTable: FC<InjuryTableProps> = ({
  league,
  injuries,
  showTeam,
  action,
}) => (
  <div className="overflow-x-auto">
    <table data-keep-table className={`${sportTableClass} min-w-[680px]`}>
      <thead className={sportHeadClass}>
        <tr>
          <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
          {showTeam && <th scope="col" className={sportCell}>Team</th>}
          <th scope="col" className={sportCell}>Level</th>
          <th scope="col" className={sportCell}>Injury</th>
          <th scope="col" className={sportCell} title="Ratings lowered while he is hurt">
            Affects
          </th>
          <th scope="col" className={sportCell}>Recovery</th>
          {action && <th scope="col" className={sportCell}>Injured reserve</th>}
        </tr>
      </thead>
      <tbody>
        {injuries.map((injury) => (
          <tr key={`${injury.player_id}:${injury.injury_code}`} className={sportRowClass}>
            <td className={`${sportCell} ${sportStickyCell}`}>
              <span className="inline-flex items-center gap-1.5">
                <BaseballPlayerLink
                  playerId={injury.player_id}
                  name={injury.name}
                  teamId={injury.team_id}
                />
                {injury.on_ir && !action && <SportChip>IR</SportChip>}
              </span>
            </td>
            {showTeam && (
              <td className={sportCell}>
                <TeamCell league={league} teamId={injury.team_id} abbrev={injury.team_abbrev} />
              </td>
            )}
            <td className={`${sportCell} text-(--text-muted)`}>
              {displayLevelFromId(injury.current_level) || "–"}
            </td>
            <td className={`${sportCell} capitalize`}>{injury.injury_name}</td>
            <td className="px-2 py-1.5 text-left">
              <Affects effects={injury.effects} />
            </td>
            <td className={sportCell}>
              <Recovery assigned={injury.weeks_assigned} remaining={injury.weeks_remaining} />
            </td>
            {action && <td className={sportCell}>{action(injury)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

interface Props {
  league: string;
}

/**
 * Who is hurt: the user's own club with its injured reserve, the whole
 * league, and the season's history of injuries.
 */
export const BaseballInjuryPage = ({ league }: Props) => {
  const { allTeams, seasonContext, allRosters, bootstrappedOrgId, loadBootstrapForOrg } =
    useSimBaseballStore();
  const isCollege = league === SimCollegeBaseball;
  const leagueName: League = isCollege ? SimCollegeBaseball : SimMLB;
  const { org } = useBaseballOrg(leagueName);
  const orgId = org?.id ?? null;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;

  // The roster in the store must be this league's club: it holds the
  // contract ids the injured reserve needs.
  useEffect(() => {
    if (org && org.id !== bootstrappedOrgId) loadBootstrapForOrg(org.id);
  }, [org, bootstrappedOrgId, loadBootstrapForOrg]);

  const sections: ReadonlyArray<readonly [InjurySection, string]> = [
    ...(org ? ([["club", "My club"]] as const) : []),
    ["league", "League"],
    ["history", "History"],
  ];
  const [section, setSection] = useSportSectionTab(
    sections,
    org ? "club" : "league",
  );

  // ── Teams of this league, for the filters ──
  const leagueTeams = useMemo<BaseballTeam[]>(
    () =>
      (allTeams ?? []).filter((team) =>
        isCollege
          ? team.team_level === COLLEGE_LEVEL
          : team.team_level >= 4 && team.team_level <= 9,
      ),
    [allTeams, isCollege],
  );
  const leagueTeamIds = useMemo(
    () => new Set(leagueTeams.map((team) => team.team_id)),
    [leagueTeams],
  );
  const [level, setLevel] = useState<number | null>(null);
  const [teamId, setTeamId] = useState<number | null>(null);
  const levelOptions: ReadonlyArray<readonly [number, string]> = [
    [0, "All levels"],
    ...PRO_LEVELS.map((id) => [id, displayLevelFromId(id)] as const),
  ];
  const teamOptions = useMemo<SelectOption[]>(
    () => [
      { value: ALL, label: "All teams" },
      ...leagueTeams
        // With no level picked, the list is the clubs, not their affiliates.
        .filter((team) =>
          isCollege ? true : team.team_level === (level ?? 9),
        )
        .sort((a, b) => a.team_full_name.localeCompare(b.team_full_name))
        .map((team) => ({
          value: String(team.team_id),
          label: team.team_full_name,
        })),
    ],
    [leagueTeams, isCollege, level],
  );
  const pickedTeam = teamId
    ? leagueTeams.find((team) => team.team_id === teamId)
    : undefined;
  const pickLevel = (next: number) => {
    setLevel(next || null);
    setTeamId(null);
  };
  const filters = (
    <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
      {!isCollege && (
        <SportSegmented<number>
          label="Level"
          options={levelOptions}
          value={level ?? 0}
          onChange={pickLevel}
        />
      )}
      <div className="w-full sm:w-64">
        <SportSelect
          aria-label="Team"
          options={teamOptions}
          value={teamOptions.find((option) => option.value === String(teamId ?? ALL)) ?? null}
          onChange={(option) => {
            const value = (option as SelectOption | null)?.value;
            setTeamId(value && value !== ALL ? Number(value) : null);
          }}
          isSearchable
        />
      </div>
    </div>
  );

  // ── Hurt today ──
  const clubReport = useBaseballInjuryReport(orgId, section === "club" && orgId !== null);
  const leagueReport = useBaseballInjuryReport(null, section === "league");
  const clubInjuries = useMemo(
    () =>
      [...clubReport.injuries].sort(
        (a, b) =>
          (b.current_level ?? 0) - (a.current_level ?? 0) ||
          b.weeks_remaining - a.weeks_remaining,
      ),
    [clubReport.injuries],
  );
  const leagueInjuries = useMemo(
    () =>
      leagueReport.injuries.filter(
        (injury) =>
          injury.team_id !== null &&
          leagueTeamIds.has(injury.team_id) &&
          (level === null || injury.current_level === level) &&
          (teamId === null || injury.team_id === teamId),
      ),
    [leagueReport.injuries, leagueTeamIds, level, teamId],
  );

  // ── Injured reserve (own club only) ──
  const contractByPlayer = useMemo(() => {
    const map = new Map<number, number>();
    const roster = allRosters.find((candidate) => candidate.org_id === orgId);
    roster?.players.forEach((player) => {
      if (player.contract) map.set(player.id, player.contract.id);
    });
    return map;
  }, [allRosters, orgId]);
  const [movingPlayerId, setMovingPlayerId] = useState<number | null>(null);
  const reloadClub = clubReport.reload;
  const moveOnReserve = useCallback(
    async (injury: InjuryReportItem) => {
      const contractId = contractByPlayer.get(injury.player_id);
      if (!contractId || !leagueYearId) return;
      setMovingPlayerId(injury.player_id);
      try {
        if (injury.on_ir) {
          const result = await BaseballService.ActivateFromIR({
            contract_id: contractId,
            league_year_id: leagueYearId,
          });
          enqueueSnackbar(`${injury.name} activated from the injured reserve.`, {
            variant: "success",
            autoHideDuration: 3000,
          });
          if (result.roster_warning?.over_limit) {
            enqueueSnackbar(
              `That level now has ${result.roster_warning.count} players; its limit is ${result.roster_warning.max_roster}.`,
              { variant: "warning", autoHideDuration: 6000 },
            );
          }
        } else {
          await BaseballService.PlaceOnIR({
            contract_id: contractId,
            league_year_id: leagueYearId,
          });
          enqueueSnackbar(`${injury.name} placed on the injured reserve.`, {
            variant: "success",
            autoHideDuration: 3000,
          });
        }
        reloadClub();
      } catch (cause: unknown) {
        console.error(
          `Baseball injuries: injured reserve move for player ${injury.player_id} failed`,
          cause,
        );
        enqueueSnackbar(
          errorMessage(cause, "The injured reserve move did not go through."),
          { variant: "error", autoHideDuration: 5000 },
        );
      } finally {
        setMovingPlayerId(null);
      }
    },
    [contractByPlayer, leagueYearId, reloadClub],
  );
  const reserveAction = (injury: InjuryReportItem) => {
    if (!contractByPlayer.has(injury.player_id)) {
      return injury.on_ir ? <SportChip>On IR</SportChip> : null;
    }
    const moving = movingPlayerId === injury.player_id;
    return (
      <span className="inline-flex items-center gap-2">
        {injury.on_ir && <SportChip>On IR</SportChip>}
        <SportButton
          size="xs"
          variant="secondary"
          disabled={moving}
          onClick={() => moveOnReserve(injury)}
        >
          {moving ? "Working…" : injury.on_ir ? "Activate" : "Place on IR"}
        </SportButton>
      </span>
    );
  };

  // ── History ──
  const [scope, setScope] = useState<HistoryScope>(org ? "club" : "league");
  const [status, setStatus] = useState<HistoryStatus>("all");
  const [offset, setOffset] = useState(0);
  // In the offseason the calendar is already on next season, which has no
  // injuries yet: open on the last season with results.
  const [pickedSeasonId, setPickedSeasonId] = useState<number | null>(null);
  const seasonId =
    pickedSeasonId ?? seasonContext?.display_league_year_id ?? leagueYearId;
  const seasonOptions = useMemo<SelectOption[]>(
    () =>
      knownSeasons(seasonContext).map((season) => ({
        value: String(season.id),
        label: `${season.year} season`,
      })),
    [seasonContext],
  );
  useEffect(() => {
    setOffset(0);
  }, [scope, status, seasonId, level, teamId]);

  const historyFilters: InjuryHistoryFilters = {
    status: status === "all" ? null : status,
    ...(scope === "league"
      ? {
          teamAbbrev: pickedTeam?.team_abbrev ?? null,
          level,
          levelMin: isCollege ? COLLEGE_LEVEL : 4,
          levelMax: isCollege ? COLLEGE_LEVEL : 9,
        }
      : {}),
  };
  const historyQuery: InjuryHistoryParams | null =
    section === "history" && seasonId > 0 && (scope === "league" || orgId !== null)
      ? {
          league_year_id: seasonId,
          status: historyFilters.status ?? undefined,
          ...(scope === "club"
            ? { org_id: orgId ?? undefined }
            : {
                team_id: teamId ?? undefined,
                level: level ?? undefined,
                level_min: historyFilters.levelMin ?? undefined,
                level_max: historyFilters.levelMax ?? undefined,
              }),
          page: offset / HISTORY_PAGE_SIZE + 1,
          page_size: HISTORY_PAGE_SIZE,
        }
      : null;
  const [servedUnpaged, setServedUnpaged] = useState(false);
  // An API that sends the whole season at once is paged here, so turning
  // the page must not fetch it all again.
  const historyKey = historyQuery
    ? JSON.stringify(servedUnpaged ? { ...historyQuery, page: 1 } : historyQuery)
    : "";
  const history = useBaseballInjuryHistory(historyQuery, historyKey);
  useEffect(() => {
    if (history.response) setServedUnpaged(history.response.page_size === undefined);
  }, [history.response]);
  const historyPage = history.response
    ? injuryHistoryPage<InjuryHistoryItem>(
        history.response,
        historyFilters,
        offset,
        HISTORY_PAGE_SIZE,
      )
    : { rows: [], total: 0 };

  if (!seasonContext) {
    return (
      <PageContainer>
        <SportPanel>
          <SportLoad loading rows={6}>
            {null}
          </SportLoad>
        </SportPanel>
      </PageContainer>
    );
  }

  const onReserve = clubInjuries.filter((injury) => injury.on_ir).length;
  const backSoon = clubInjuries.filter((injury) => injury.weeks_remaining <= 2).length;
  const longest = clubInjuries.reduce(
    (most, injury) => Math.max(most, injury.weeks_remaining),
    0,
  );

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerSections tabs={sections} value={section} onChange={setSection} />

        {section === "club" && (
          <SportLoad loading={clubReport.loading} error={clubReport.error} rows={6}>
            <SportPanel title="Hurt today">
              <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
                <SportFact label="Players out">{clubInjuries.length}</SportFact>
                <SportFact label="On injured reserve">{onReserve}</SportFact>
                <SportFact label="Back within 2 weeks">{backSoon}</SportFact>
                <SportFact label="Longest still out">
                  {longest > 0 ? weeksText(longest) : "–"}
                </SportFact>
              </div>
              {clubInjuries.length === 0 ? (
                <SportEmpty>
                  Nobody {isCollege ? "on your roster" : "in your organization"} is hurt.
                </SportEmpty>
              ) : (
                <>
                  <InjuryTable
                    league={leagueName}
                    injuries={clubInjuries}
                    showTeam={false}
                    action={reserveAction}
                  />
                  <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
                    A hurt player cannot play until his weeks are up. On the
                    injured reserve he stops counting against his level&apos;s
                    roster limit; activate him when he is ready.
                  </p>
                </>
              )}
            </SportPanel>
          </SportLoad>
        )}

        {section === "league" && (
          <SportPanel title={`Hurt today · ${leagueInjuries.length}`}>
            {filters}
            <SportLoad loading={leagueReport.loading} error={leagueReport.error} rows={8}>
              {leagueInjuries.length === 0 ? (
                <SportEmpty>Nobody is hurt at these teams.</SportEmpty>
              ) : (
                <InjuryTable league={leagueName} injuries={leagueInjuries} showTeam />
              )}
            </SportLoad>
          </SportPanel>
        )}

        {section === "history" && (
          <SportPanel
            title={`Injuries · ${historyPage.total.toLocaleString("en-US")}`}
            actions={
              seasonOptions.length > 1 ? (
                <div className="w-40">
                  <SportSelect
                    aria-label="Season"
                    options={seasonOptions}
                    value={
                      seasonOptions.find((option) => option.value === String(seasonId)) ?? null
                    }
                    onChange={(option) => {
                      const value = (option as SelectOption | null)?.value;
                      if (value) setPickedSeasonId(Number(value));
                    }}
                  />
                </div>
              ) : undefined
            }
          >
            <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
              {org && (
                <SportSegmented<HistoryScope>
                  label="Whose injuries"
                  options={[
                    ["club", "My club"],
                    ["league", "League"],
                  ]}
                  value={scope}
                  onChange={setScope}
                />
              )}
              <SportSegmented<HistoryStatus>
                label="Status"
                options={[
                  ["all", "All"],
                  ["active", "Still out"],
                  ["healed", "Healed"],
                ]}
                value={status}
                onChange={setStatus}
              />
            </div>
            {scope === "league" && filters}
            <SportLoad loading={history.loading} error={history.error} rows={10}>
              {historyPage.rows.length === 0 ? (
                <SportEmpty>No injuries match.</SportEmpty>
              ) : (
                <div className="overflow-x-auto">
                  <table data-keep-table className={`${sportTableClass} min-w-[760px]`}>
                    <thead className={sportHeadClass}>
                      <tr>
                        <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
                        <th scope="col" className={sportCell} title="Where he is now">Team</th>
                        <th scope="col" className={sportCell}>Level</th>
                        <th scope="col" className={sportCell}>Injury</th>
                        <th scope="col" className={sportCell}>When</th>
                        <th scope="col" className={sportCell}>Affects</th>
                        <th scope="col" className={`${sportCell} text-right`}>Out</th>
                        <th scope="col" className={sportCell}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {historyPage.rows.map((event) => (
                        <tr key={event.event_id} className={sportRowClass}>
                          <td className={`${sportCell} ${sportStickyCell}`}>
                            <BaseballPlayerLink
                              playerId={event.player_id}
                              name={event.name}
                              teamId={event.team_id}
                              face={false}
                            />
                          </td>
                          <td className={sportCell}>
                            <TeamCell
                              league={leagueName}
                              teamId={event.team_id}
                              abbrev={event.team_abbrev}
                            />
                          </td>
                          <td className={`${sportCell} text-(--text-muted)`}>
                            {displayLevelFromId(event.current_level) || "–"}
                          </td>
                          <td className={`${sportCell} capitalize`}>{event.injury_name}</td>
                          <td
                            className={`${sportCell} text-(--text-muted)`}
                            title={event.created_at?.replace("T", " ")}
                          >
                            {event.season_week != null
                              ? `Week ${event.season_week}${event.season_subweek ?? ""}`
                              : (event.created_at?.split(/[T ]/)[0] ?? "–")}
                            {event.source === "pregame" ? ", before a game" : ""}
                          </td>
                          <td className="px-2 py-1.5 text-left">
                            <Affects effects={event.effects} />
                          </td>
                          <td className={sportNum}>{weeksText(event.weeks_assigned)}</td>
                          <td className={sportCell}>
                            {event.weeks_remaining > 0 ? (
                              <SportChip tone="attention">
                                {weeksText(event.weeks_remaining)} left
                              </SportChip>
                            ) : (
                              <span className="text-(--text-muted)">Healed</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SportLoad>
            <SportPager
              offset={offset}
              pageSize={HISTORY_PAGE_SIZE}
              total={historyPage.total}
              onChange={setOffset}
            />
            <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
              Team and level are where the player is now, which may not be
              where he was hurt.
            </p>
          </SportPanel>
        )}
      </div>
    </PageContainer>
  );
};

/**
 * Baseball statistics. It opens on the user's own club against the league;
 * the league's leaders, the full batting, pitching and fielding tables, the
 * team tables and rankings, and the splits are a tab away. One bar of
 * filters (season, regular season or postseason, level, team) holds across
 * the tabs and is kept in the address.
 */
import { FC, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { League, SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import { PageContainer } from "../../../_design/Container";
import {
  BaseballStatScope,
  useBaseballQualifying,
} from "../../../_hooks/useBaseballStats";
import { SelectOption } from "../../../_hooks/useSelectStyles";
import {
  NUMERIC_LEVEL_MAP,
  getPrimaryBaseballTeam,
  getResultsSeason,
  knownSeasons,
} from "../../../_utility/baseballHelpers";
import {
  STAT_POSITIONS,
  STAT_TABLES,
  StatKind,
  StatMinimums,
  StatSort,
  firstSort,
  minimumFor,
  minimumText,
  minimumsFromGames,
} from "../../../_utility/baseballStats";
import { getLogo } from "../../../_utility/getLogo";
import { useAuthStore } from "../../../context/AuthContext";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { BaseballStatType } from "../../../models/baseball/baseballStatsModels";
import {
  SportBannerAside,
  SportBannerPicker,
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportPanel, SportSegmented, SportSelect } from "../../Common/SportKit";
import { SportLoad } from "../../Common/SportTable";
import { baseballGamePath } from "../../Schedule/BaseballSchedule/BaseballGamePage";
import { StatsClubTab } from "./stats/StatsClubTab";
import { StatsLeaderTable } from "./stats/StatsLeaderTable";
import { StatsLeadersTab } from "./stats/StatsLeadersTab";
import { StatsSplitsTab } from "./stats/StatsSplitsTab";
import { StatsTeamsTab } from "./stats/StatsTeamsTab";
import { StatsPageView } from "./stats/statsDisplay";

type StatsTab = "club" | "leaders" | StatKind | "teams" | "splits";

const TABS: ReadonlyArray<readonly [StatsTab, string]> = [
  ["club", "Club"],
  ["leaders", "Leaders"],
  ["batting", "Batting"],
  ["pitching", "Pitching"],
  ["fielding", "Fielding"],
  ["teams", "Teams"],
  ["splits", "Splits"],
];

const LEVELS = [
  [9, "MLB"],
  [8, "AAA"],
  [7, "AA"],
  [6, "High-A"],
  [5, "A"],
] as const;
const COLLEGE_LEVEL = 3;
const MLB_LEVEL = 9;

const PARTS: ReadonlyArray<readonly [BaseballStatType, string]> = [
  ["regular", "Regular season"],
  ["playoff", "Postseason"],
];
const ROLES = [
  ["all", "All pitchers"],
  ["starter", "Starters"],
  ["reliever", "Relievers"],
] as const;
const LISTED = [
  ["qualified", "Qualified"],
  ["everyone", "Everyone"],
] as const;

const ALL = "all";
const isKind = (tab: StatsTab): tab is StatKind =>
  tab === "batting" || tab === "pitching" || tab === "fielding";

interface BaseballStatsPageProps {
  league: string;
}

export const BaseballStatsPage: FC<BaseballStatsPageProps> = ({ league }) => {
  const { currentUser } = useAuthStore();
  const { allTeams, seasonContext, mlbOrganization, collegeOrganization, standings } =
    useSimBaseballStore();
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const [tab, setTab] = useSportSectionTab(TABS, "club");
  const college = league === SimCollegeBaseball;
  const organization = college ? collegeOrganization : mlbOrganization;

  // What only one table uses stays here; what holds across tabs is in the address.
  const [sets, setSets] = useState<Record<StatKind, string>>({
    batting: "standard",
    pitching: "standard",
    fielding: "standard",
  });
  const [sorts, setSorts] = useState<Record<StatKind, StatSort>>({
    batting: firstSort("batting"),
    pitching: firstSort("pitching"),
    fielding: firstSort("fielding"),
  });
  const [positions, setPositions] = useState<Record<"batting" | "fielding", string>>({
    batting: ALL,
    fielding: ALL,
  });
  const [role, setRole] = useState<(typeof ROLES)[number][0]>("all");
  // Null: qualified players for the league, everyone for one team.
  const [listed, setListed] = useState<(typeof LISTED)[number][0] | null>(null);

  const show = (changes: Record<string, string | number | null>) =>
    setSearch(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null) next.delete(key);
          else next.set(key, String(value));
        }
        return next;
      },
      { replace: true },
    );

  // ── Season, part and level ──
  const seasons = knownSeasons(seasonContext);
  const results = getResultsSeason(seasonContext);
  const askedSeason = Number(search.get("season"));
  const leagueYearId = seasons.some((season) => season.id === askedSeason)
    ? askedSeason
    : results.leagueYearId;
  const seasonYear = seasons.find((season) => season.id === leagueYearId)?.year ?? results.leagueYear;
  const statType: BaseballStatType = search.get("type") === "playoff" ? "playoff" : "regular";
  const askedLevel = Number(search.get("level"));
  const level = college
    ? COLLEGE_LEVEL
    : LEVELS.some(([value]) => value === askedLevel)
      ? askedLevel
      : MLB_LEVEL;
  const levelLabel = college
    ? "college"
    : (LEVELS.find(([value]) => value === level)?.[1] ?? "MLB");
  const scope: BaseballStatScope = { leagueYearId, leagueLevel: level, statType };

  // ── Teams ──
  const levelTeams = (allTeams ?? [])
    .filter((team) => team.team_level === level)
    .sort((a, b) => a.team_full_name.localeCompare(b.team_full_name));
  const teamById = new Map(levelTeams.map((team) => [team.team_id, team]));
  const ownTeamId =
    (organization
      ? college
        ? getPrimaryBaseballTeam(organization)?.team_id
        : organization.teams?.[NUMERIC_LEVEL_MAP[level]]?.team_id
      : undefined) ?? null;
  const askedTeam = Number(search.get("team"));
  const pickedTeamId = teamById.has(askedTeam) ? askedTeam : null;
  // The Club tab is always about one club: the one picked, or the user's own.
  const clubTeamId = pickedTeamId ?? (ownTeamId !== null && teamById.has(ownTeamId) ? ownTeamId : null);
  // Splits open on that club too, unless the whole league is asked for.
  const splitsTeamId = search.get("team") === ALL ? null : clubTeamId;
  const shownTeamId =
    tab === "club" ? clubTeamId : tab === "splits" ? splitsTeamId : pickedTeamId;
  const teamLabel = (teamId: number | null) =>
    teamId === null ? "League" : (teamById.get(teamId)?.team_full_name ?? "Team");

  const view: StatsPageView = {
    scope,
    scopeLabel: `${seasonYear} ${levelLabel}${statType === "playoff" ? " postseason" : ""}`,
    ownTeamId,
    teamName: (teamId, fallback) => teamById.get(teamId)?.team_full_name ?? fallback,
    logo: (teamId) =>
      getLogo((college ? SimCollegeBaseball : SimMLB) as League, teamId, currentUser?.IsRetro),
    openGame: (gameId) => navigate(baseballGamePath(league, gameId)),
  };

  // ── Who qualifies ──
  const qualifying = useBaseballQualifying(statType === "regular" ? scope : null);
  const gamesPlayed = Math.max(
    0,
    ...standings
      .filter((row) => row.team_level === level)
      .map((row) => row.wins + row.losses),
  );
  // An older league server does not say: work it out from the standings,
  // which only cover the season being played.
  const minimums: StatMinimums =
    statType !== "regular"
      ? minimumsFromGames(0)
      : (qualifying.data ??
        minimumsFromGames(leagueYearId === results.leagueYearId ? gamesPlayed : 0));
  const everyone = (listed ?? (pickedTeamId === null ? "qualified" : "everyone")) === "everyone";

  const seasonOptions: SelectOption[] = seasons.map((season) => ({
    value: String(season.id),
    label: String(season.year),
  }));
  const teamOptions: SelectOption[] = [
    ...(tab === "club" ? [] : [{ value: ALL, label: tab === "splits" ? "Whole league" : "All teams" }]),
    ...levelTeams.map((team) => ({ value: String(team.team_id), label: team.team_full_name })),
  ];
  const positionOptions = (kind: "batting" | "fielding"): SelectOption[] => [
    { value: ALL, label: "All positions" },
    ...STAT_POSITIONS.filter(([code]) => kind === "fielding" || code !== "p").map(
      ([code, label]) => ({ value: code, label }),
    ),
  ];

  if (!seasonContext) {
    return (
      <PageContainer>
        <SportPanel>
          <SportLoad loading rows={8}>
            {null}
          </SportLoad>
        </SportPanel>
      </PageContainer>
    );
  }

  const teamPicker = tab !== "leaders" && tab !== "teams";
  const kind = isKind(tab) ? tab : null;
  const minimum = kind && !everyone ? minimumFor(kind, minimums) : 0;

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        {teamPicker && (
          <SportBannerAside>
            <SportBannerPicker
              aria-label="Team"
              options={teamOptions}
              value={
                teamOptions.find(
                  (option) => option.value === (shownTeamId === null ? ALL : String(shownTeamId)),
                ) ?? null
              }
              onChange={(option) => {
                if (!option) return;
                const value = (option as SelectOption).value;
                // On Splits "Whole league" is a choice; elsewhere it is no filter.
                show({ team: value === ALL ? (tab === "splits" ? ALL : null) : value });
              }}
              isSearchable
            />
          </SportBannerAside>
        )}
        <SportBannerSections tabs={TABS} value={tab} onChange={setTab} />

        <SportPanel>
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-left">
            {seasonOptions.length > 1 && (
              <div className="w-24">
                <SportSelect
                  aria-label="Season"
                  options={seasonOptions}
                  value={seasonOptions.find((option) => option.value === String(leagueYearId)) ?? null}
                  onChange={(option) => {
                    if (!option) return;
                    const id = Number((option as SelectOption).value);
                    show({ season: id === results.leagueYearId ? null : id });
                  }}
                />
              </div>
            )}
            <SportSegmented
              options={PARTS}
              value={statType}
              onChange={(value) => show({ type: value === "regular" ? null : value })}
              label="Part of the season"
            />
            {!college && (
              <SportSegmented
                options={LEVELS}
                value={level}
                onChange={(value) => show({ level: value === MLB_LEVEL ? null : value, team: null })}
                label="Level"
              />
            )}
            {(kind === "batting" || kind === "fielding") && (
              <div className="w-40">
                <SportSelect
                  aria-label="Position"
                  options={positionOptions(kind)}
                  value={
                    positionOptions(kind).find((option) => option.value === positions[kind]) ?? null
                  }
                  onChange={(option) => {
                    if (option) {
                      setPositions({ ...positions, [kind]: (option as SelectOption).value });
                    }
                  }}
                />
              </div>
            )}
            {kind === "pitching" && (
              <SportSegmented options={ROLES} value={role} onChange={setRole} label="Role" />
            )}
            {kind && statType === "regular" && (
              <SportSegmented
                options={LISTED}
                value={everyone ? "everyone" : "qualified"}
                onChange={setListed}
                label="Who is listed"
              />
            )}
            {kind && STAT_TABLES[kind].sets.length > 1 && (
              <SportSegmented
                options={STAT_TABLES[kind].sets}
                value={sets[kind]}
                onChange={(value) => setSets({ ...sets, [kind]: value })}
                label="Columns"
              />
            )}
          </div>
        </SportPanel>

        {tab === "club" && (
          <StatsClubTab view={view} teamId={clubTeamId} teamLabel={teamLabel(clubTeamId)} />
        )}
        {tab === "leaders" && (
          <StatsLeadersTab
            view={view}
            onOpenTable={(openKind, sort) => {
              setSorts({ ...sorts, [openKind]: sort });
              setSets({ ...sets, [openKind]: sort.sort.endsWith("war") ? "advanced" : "standard" });
              setListed(null);
              show({ tab: openKind, team: null });
            }}
          />
        )}
        {kind && (
          <StatsLeaderTable
            view={view}
            kind={kind}
            set={sets[kind]}
            sort={sorts[kind]}
            onSort={(sort) => setSorts({ ...sorts, [kind]: sort })}
            teamId={pickedTeamId}
            position={kind === "pitching" || positions[kind] === ALL ? null : positions[kind]}
            role={role === "all" ? null : role}
            minimum={minimum}
            title={`${teamLabel(pickedTeamId)} ${kind} · ${view.scopeLabel}`}
            note={
              statType !== "regular"
                ? "Postseason totals. Everyone who played is listed."
                : everyone
                  ? "Everyone who played is listed."
                  : `Qualified players only: at least ${minimumText(kind, minimums)}.`
            }
          />
        )}
        {tab === "teams" && <StatsTeamsTab view={view} />}
        {tab === "splits" && (
          <StatsSplitsTab view={view} teamId={splitsTeamId} teamLabel={teamLabel(splitsTeamId)} />
        )}
      </div>
    </PageContainer>
  );
};

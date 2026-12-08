/**
 * An organization's page (`/mlb/club/<org id>`, `/collegebaseball/club/<org id>`):
 * one page per organization, the MLB club standing for it and its
 * affiliates listed briefly. Overview: the season, the lineup it would field
 * today, its last week of moves, its MLB trades and its trade block. History:
 * every season, its awards, leaders, draft classes and who has run it.
 * Nothing on it is a true rating: the trade block shows the viewer's scouts'.
 */
import { FC } from "react";
import { enqueueSnackbar } from "notistack";
import { Link, useNavigate, useParams } from "react-router-dom";
import { League, SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import routes from "../../../_constants/routes";
import { PageContainer } from "../../../_design/Container";
import { Logo } from "../../../_design/Logo";
import {
  useBaseballClubActivity,
  useBaseballClubPage,
  useBaseballProjectedLineup,
} from "../../../_hooks/useBaseballClub";
import { useBaseballTradeBlock } from "../../../_hooks/useBaseballMovement";
import { useBaseballScheduleGames } from "../../../_hooks/useBaseballSchedule";
import {
  allTimeRecord,
  baseballClubPath,
  clubLevelLabel,
  clubRoles,
  orgIdFromParam,
  orgIdOfTeam,
  pctText,
} from "../../../_utility/baseballClub";
import { getResultsSeason } from "../../../_utility/baseballHelpers";
import { formatMoney } from "../../../_utility/baseballMoney";
import { getLogo } from "../../../_utility/getLogo";
import { useAuthStore } from "../../../context/AuthContext";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { ClubPage } from "../../../models/baseball/baseballTeamPageModels";
import {
  SportBannerSections,
  useSportBannerContent,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportButton, SportChip, SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportFact, SportLoad, sportLinkClass } from "../../Common/SportTable";
import { baseballGamePath } from "../../Schedule/BaseballSchedule/BaseballGamePage";
import { TeamGames } from "../../Schedule/BaseballSchedule/schedule/ScheduleGames";
import { ScheduleTeams } from "../../Schedule/BaseballSchedule/schedule/scheduleDisplay";
import {
  AwardsPanel,
  DraftClassesPanel,
  LeadersPanel,
  SeasonsPanel,
  StaffHistoryPanel,
} from "./Club/ClubHistory";
import {
  ClubTradeBlockPanel,
  MlbTradesPanel,
  ProjectedLineupPanel,
  RecentMovesPanel,
  SeasonPanel,
} from "./Club/ClubOverview";

type ClubSection = "overview" | "history";

const SECTIONS: ReadonlyArray<readonly [ClubSection, string]> = [
  ["overview", "Overview"],
  ["history", "History"],
];

type BaseballLeague = typeof SimMLB | typeof SimCollegeBaseball;

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    enqueueSnackbar("Link to this club copied.", { variant: "success", autoHideDuration: 2000 });
  } catch (cause: unknown) {
    console.error("Baseball club page: copying the link failed", cause);
    enqueueSnackbar("The link could not be copied. Copy it from the address bar.", {
      variant: "error",
      autoHideDuration: 4000,
    });
  }
};

const clubName = (page: ClubPage): string =>
  [page.team.team_city, page.team.team_nickname].filter(Boolean).join(" ") ||
  page.team.team_name ||
  page.team.team_abbrev;

/** The name, the seats, the money and the honours, with the ways into its other pages. */
const ClubHeader: FC<{
  page: ClubPage;
  /** The club's full name as the league lists it. */
  name: string;
  league: BaseballLeague;
  own: boolean;
  accent?: string;
}> = ({ page, name, league, own, accent }) => {
  const { currentUser } = useAuthStore();
  const college = league === SimCollegeBaseball;
  const total = allTimeRecord(page.seasons);
  const teamId = page.team.id;
  const links: [string, string][] = [
    [
      "Roster",
      `${college ? routes.COLLEGE_BASEBALL_TEAM : routes.MLB_TEAM}?org=${page.org_id}`,
    ],
    [
      "Schedule",
      `${college ? routes.COLLEGE_BASEBALL_SCHEDULE : routes.MLB_SCHEDULE}?team=${teamId}`,
    ],
    [
      "Statistics",
      `${college ? routes.COLLEGE_BASEBALL_STATS : routes.MLB_STATS}?tab=club&team=${teamId}`,
    ],
  ];
  return (
    <SportPanel
      accent={accent}
      actions={
        <SportButton size="xs" variant="secondary" onClick={copyLink}>
          Copy link to this page
        </SportButton>
      }
    >
      <div className="flex flex-col gap-3 px-3 pb-3 text-left sm:flex-row sm:gap-4">
        <div className="flex shrink-0 items-center justify-center">
          <Logo
            url={getLogo(league as League, teamId, currentUser?.IsRetro)}
            variant="large"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold leading-tight">{name}</h1>
            {own && <SportChip>Your club</SportChip>}
            {page.titles.map((title) => (
              <SportChip key={title.league_year_id} tone="attention">
                {title.year} {title.title}
              </SportChip>
            ))}
          </div>
          <p className="text-sm text-(--text-muted)">
            {[
              clubLevelLabel(page.team.team_level),
              [page.team.conference, page.team.division].filter(Boolean).join(" "),
              page.team.ballpark_name,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-4">
            {clubRoles(page.league).map((role) => (
              <SportFact key={role} label={page.staff.labels[role] ?? role}>
                {page.staff.current[role] ?? <span className="text-(--text-muted)">Open</span>}
              </SportFact>
            ))}
            {page.payroll != null && (
              <SportFact label="Payroll this season">{formatMoney(page.payroll)}</SportFact>
            )}
            {page.seasons.length > 0 && (
              <SportFact label="All time">
                {total.wins}–{total.losses}{" "}
                <span className="text-(--text-muted)">({pctText(total.pct)})</span>
              </SportFact>
            )}
          </div>
          <nav aria-label="This club's other pages" className="flex flex-wrap gap-3 text-sm">
            {links.map(([label, path]) => (
              <Link key={label} to={path} className={sportLinkClass}>
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </SportPanel>
  );
};

/** This week's games, when the season is under way. */
const WeekGames: FC<{ league: BaseballLeague; page: ClubPage }> = ({ league, page }) => {
  const navigate = useNavigate();
  const { seasonContext, allTeams } = useSimBaseballStore();
  const { currentUser } = useAuthStore();
  const week = seasonContext?.current_week_index ?? 0;
  const inSeason = !getResultsSeason(seasonContext).isPastSeason && week > 0;
  const games = useBaseballScheduleGames(
    inSeason
      ? {
          seasonYear: seasonContext?.league_year ?? 0,
          leagueLevel: page.team.team_level,
          teamId: page.team.id,
          weeks: [week, week],
        }
      : null,
  );
  if (!inSeason) return null;
  const teams: ScheduleTeams = {
    name: (id, fallback) => allTeams.find((team) => team.team_id === id)?.team_full_name ?? fallback,
    logo: (id) => getLogo(league as League, id, currentUser?.IsRetro),
    conference: (id) => allTeams.find((team) => team.team_id === id)?.conference ?? null,
    openGame: (gameId) => navigate(baseballGamePath(league, gameId)),
    openTeam: (id) => {
      const orgId = orgIdOfTeam(allTeams, id);
      if (orgId) navigate(baseballClubPath(league, orgId));
    },
  };
  return (
    <div className="flex flex-col gap-2">
      <h2 className="px-1 text-left text-sm font-semibold uppercase tracking-wide text-(--text-muted)">
        Week {week}
      </h2>
      {games.error ? (
        <SportPanel>
          <SportEmpty tone="error">{games.error}</SportEmpty>
        </SportPanel>
      ) : games.loading ? (
        <SportPanel>
          <SportLoad loading rows={2}>
            {null}
          </SportLoad>
        </SportPanel>
      ) : (
        <TeamGames games={games.games} teamId={page.team.id} teams={teams} when="this week" />
      )}
    </div>
  );
};

const ClubBody: FC<{ league: BaseballLeague; page: ClubPage }> = ({ league, page }) => {
  const { seasonContext, mlbOrganization, collegeOrganization, allTeams } = useSimBaseballStore();
  const college = league === SimCollegeBaseball;
  const viewerOrg = college ? collegeOrganization : mlbOrganization;
  const own = viewerOrg?.id === page.org_id;
  const [section, setSection] = useSportSectionTab(SECTIONS, "overview");
  const currentLeagueYearId = seasonContext?.current_league_year_id ?? 0;
  const results = getResultsSeason(seasonContext);
  const week = seasonContext?.current_week_index ?? 0;
  const accent = page.team.color_one ?? undefined;

  const activity = useBaseballClubActivity(college ? null : page.org_id, currentLeagueYearId);
  const lineup = useBaseballProjectedLineup(
    section === "overview" ? page.team.id : null,
    currentLeagueYearId,
    Math.max(1, week),
  );
  // The block is read as the viewer's scouts see it, so it needs the viewer's MLB club.
  const block = useBaseballTradeBlock(
    !college && section === "overview" ? (mlbOrganization?.id ?? null) : null,
  );

  const teamFullName =
    allTeams.find((team) => team.team_id === page.team.id)?.team_full_name ?? clubName(page);
  useSportBannerContent({
    title: teamFullName,
    subtitle: `${page.org_abbrev} · ${college ? "college program" : "organization"}`,
  });

  const shownSeason =
    page.seasons.find((season) => season.league_year_id === results.leagueYearId) ?? null;
  const scheduleRoute = college ? routes.COLLEGE_BASEBALL_SCHEDULE : routes.MLB_SCHEDULE;
  const gameplanPath = own ? (college ? routes.COLLEGE_BASEBALL_GAMEPLAN : routes.MLB_GAMEPLAN) : null;

  return (
    <>
      <SportBannerSections tabs={SECTIONS} value={section} onChange={setSection} />
      <ClubHeader page={page} name={teamFullName} league={league} own={own} accent={accent} />

      {section === "overview" && (
        <>
          <SeasonPanel
            page={page}
            season={shownSeason}
            seasonOver={results.isPastSeason}
            year={results.leagueYear}
          />
          <WeekGames league={league} page={page} />
          <div className="grid items-start gap-2 lg:grid-cols-2">
            <ProjectedLineupPanel lineup={lineup} teamId={page.team.id} gameplanPath={gameplanPath} />
            <div className="flex min-w-0 flex-col gap-2">
              {!college && <RecentMovesPanel activity={activity} />}
              {!college && <MlbTradesPanel activity={activity} />}
              {!college && mlbOrganization && (
                <ClubTradeBlockPanel orgId={page.org_id} block={block} />
              )}
            </div>
          </div>
        </>
      )}

      {section === "history" && (
        <>
          <SeasonsPanel
            page={page}
            currentLeagueYearId={currentLeagueYearId}
            schedulePath={(year) => `${scheduleRoute}?tab=season&season=${year}&team=${page.team.id}`}
          />
          <div className="grid items-start gap-2 lg:grid-cols-2">
            <AwardsPanel page={page} />
            <StaffHistoryPanel page={page} />
          </div>
          <LeadersPanel page={page} />
          {!college && <DraftClassesPanel page={page} />}
        </>
      )}
    </>
  );
};

export const BaseballClubPage: FC<{ league: BaseballLeague }> = ({ league }) => {
  const params = useParams();
  const orgId = orgIdFromParam(params.orgId);
  const page = useBaseballClubPage(orgId);

  return (
    <PageContainer>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2 md:mb-6 md:px-0">
        {orgId === null ? (
          <SportPanel>
            <SportEmpty>That is not a club&apos;s address: the id should be a number.</SportEmpty>
          </SportPanel>
        ) : page.data && page.data.org_id === orgId ? (
          <ClubBody key={orgId} league={league} page={page.data} />
        ) : (
          <SportPanel>
            <SportLoad loading={page.loading} error={page.error} rows={10}>
              {null}
            </SportLoad>
          </SportPanel>
        )}
      </div>
    </PageContainer>
  );
};

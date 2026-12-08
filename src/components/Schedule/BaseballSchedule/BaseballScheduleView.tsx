/**
 * The baseball schedule: the league's games or one team's, by day, week,
 * month or season. What is shown is kept in the address, so a view can be
 * linked to and coming back from a game returns to it.
 */
import { FC, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { League, SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import { PageContainer } from "../../../_design/Container";
import { SelectOption } from "../../../_hooks/useSelectStyles";
import {
  useBaseballScheduleGames,
  useBaseballScheduleSeason,
  useBaseballScheduleSummary,
} from "../../../_hooks/useBaseballSchedule";
import {
  LEVEL_ORDER,
  LEVEL_TO_NUMERIC,
  NUMERIC_LEVEL_MAP,
  displayLevel,
  getPrimaryBaseballTeam,
  getResultsSeason,
  knownSeasons,
} from "../../../_utility/baseballHelpers";
import {
  SCHEDULE_DAYS,
  SchedulePoint,
  ScheduleSpan,
  isScheduleDay,
  nearestWeek,
  scheduleDayLabel,
  spanTitle,
  spanWeekRange,
  stepSchedule,
} from "../../../_utility/baseballSchedule";
import { getLogo } from "../../../_utility/getLogo";
import { useAuthStore } from "../../../context/AuthContext";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import {
  BaseballOrganization,
  BaseballSeasonContext,
} from "../../../models/baseball/baseballModels";
import {
  SportBannerAside,
  SportBannerPicker,
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import {
  SportButton,
  SportPanel,
  SportSegmented,
  SportSelect,
} from "../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../Common/SportTable";
import { baseballGamePath } from "./BaseballGamePage";
import { BaseballClubLink } from "../../Team/baseball/BaseballClubLink";
import { LeagueDay, LeagueWeek, TeamGames } from "./schedule/ScheduleGames";
import { LeagueTable } from "./schedule/ScheduleLeagueTable";
import { TeamCalendar } from "./schedule/ScheduleTeamCalendar";
import { ScheduleTeams } from "./schedule/scheduleDisplay";

interface BaseballScheduleViewProps {
  league: string;
  organization: BaseballOrganization;
  seasonContext: BaseballSeasonContext;
}

const SPANS: ReadonlyArray<readonly [ScheduleSpan, string]> = [
  ["day", "Day"],
  ["week", "Week"],
  ["month", "Month"],
  ["season", "Season"],
];

const WHOLE_LEAGUE = "all";
const COLLEGE_LEVEL = 3;
const MLB_LEVEL = 9;
/** Players not assigned to a club play no games. */
const NO_SCHEDULE = "scraps";

export const BaseballScheduleView: FC<BaseballScheduleViewProps> = ({
  league,
  organization,
  seasonContext,
}) => {
  const { currentUser } = useAuthStore();
  const { allTeams } = useSimBaseballStore();
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const college = league === SimCollegeBaseball;

  // During the offseason the calendar is on next year, which has no results
  // yet, so the page opens on the last season played, as a whole.
  const resultsSeason = getResultsSeason(seasonContext);
  const [span, setSpan] = useSportSectionTab(
    SPANS,
    resultsSeason.isPastSeason ? "season" : "week",
  );

  /** Changes what is shown; a null value goes back to the default. */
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

  // ── Level (an MLB organisation's clubs each have a schedule) ──
  const orgLevels = college
    ? []
    : LEVEL_ORDER.filter((key) => key !== NO_SCHEDULE && organization.teams?.[key]).map(
        (key) => [LEVEL_TO_NUMERIC[key], displayLevel(key)] as const,
      );
  const askedLevel = Number(search.get("level"));
  const level = college
    ? COLLEGE_LEVEL
    : orgLevels.some(([value]) => value === askedLevel)
      ? askedLevel
      : MLB_LEVEL;

  // ── Teams ──
  const levelTeams = useMemo(
    () =>
      (allTeams ?? [])
        .filter((team) => team.team_level === level)
        .sort((a, b) => a.team_full_name.localeCompare(b.team_full_name)),
    [allTeams, level],
  );
  const teamById = useMemo(
    () => new Map(levelTeams.map((team) => [team.team_id, team])),
    [levelTeams],
  );
  const ownTeamId = college
    ? getPrimaryBaseballTeam(organization)?.team_id
    : organization.teams?.[NUMERIC_LEVEL_MAP[level]]?.team_id;
  const ownTeam = ownTeamId ? teamById.get(ownTeamId) : undefined;
  const askedTeam = search.get("team");
  const teamId =
    askedTeam === WHOLE_LEAGUE
      ? null
      : teamById.has(Number(askedTeam))
        ? Number(askedTeam)
        : (ownTeam?.team_id ?? null);

  const teams: ScheduleTeams = {
    name: (id, fallback) => teamById.get(id)?.team_full_name ?? fallback,
    logo: (id) =>
      getLogo((college ? SimCollegeBaseball : SimMLB) as League, id, currentUser?.IsRetro),
    conference: (id) => teamById.get(id)?.conference ?? null,
    openGame: (gameId) => navigate(baseballGamePath(league, gameId)),
    openTeam: (id) => show({ team: id }),
  };

  // ── Season ──
  const askedSeason = Number(search.get("season"));
  const seasonYear = askedSeason > 0 ? askedSeason : resultsSeason.leagueYear;
  const season = useBaseballScheduleSeason(seasonYear, level, teamId);
  const seasonYears = [
    ...new Set([
      ...(season.seasons ?? []),
      ...knownSeasons(seasonContext).map((known) => known.year),
      seasonYear,
    ]),
  ].sort((a, b) => b - a);
  const seasonOptions: SelectOption[] = seasonYears.map((year) => ({
    value: String(year),
    label: String(year),
  }));

  // ── Where in the season ──
  const weeks = season.weeks ?? [];
  const currentWeek =
    seasonYear === seasonContext.league_year && seasonContext.current_week_index > 0
      ? seasonContext.current_week_index
      : null;
  const askedWeek = Number(search.get("week"));
  const askedDay = search.get("day");
  const point: SchedulePoint = {
    week: nearestWeek(weeks, askedWeek > 0 ? askedWeek : (currentWeek ?? weeks[0] ?? 1)),
    day: isScheduleDay(askedDay) ? askedDay : "a",
  };
  const goTo = (to: SchedulePoint) => show({ week: to.week, day: to.day });
  const previous = stepSchedule(span, point, -1, weeks);
  const next = stepSchedule(span, point, 1, weeks);
  const title = spanTitle(span, point, seasonYear);
  const range = spanWeekRange(span, point, weeks);

  // ── Conference (college, league-wide) ──
  const conferences = useMemo(
    () =>
      [
        ...new Set(
          levelTeams
            .map((team) => team.conference)
            .filter((name): name is string => Boolean(name)),
        ),
      ].sort(),
    [levelTeams],
  );
  const askedConference = search.get("conf");
  const conference =
    !college || teamId !== null || askedConference === WHOLE_LEAGUE
      ? null
      : conferences.includes(askedConference ?? "")
        ? askedConference
        : (ownTeam?.conference ?? null);

  // ── Data: a list of games, or (league-wide months and seasons) a summary ──
  const ready = season.weeks !== null && weeks.length > 0;
  const summarised = teamId === null && (span === "month" || span === "season");
  const gamesAnswer = useBaseballScheduleGames(
    ready && !summarised
      ? {
          seasonYear,
          leagueLevel: level,
          teamId,
          weeks: range,
          day: span === "day" ? point.day : undefined,
        }
      : null,
  );
  const summaryAnswer = useBaseballScheduleSummary(
    ready && summarised ? { seasonYear, leagueLevel: level, weeks: range } : null,
    conference,
  );
  const games =
    conference === null
      ? gamesAnswer.games
      : gamesAnswer.games.filter(
          (game) =>
            teams.conference(game.home_team_id) === conference ||
            teams.conference(game.away_team_id) === conference,
        );

  const teamOptions: SelectOption[] = [
    { value: WHOLE_LEAGUE, label: "Whole league" },
    ...levelTeams.map((team) => ({
      value: String(team.team_id),
      label: team.team_full_name,
    })),
  ];
  const conferenceOptions: SelectOption[] = [
    { value: WHOLE_LEAGUE, label: "All conferences" },
    ...conferences.map((name) => ({ value: name, label: name })),
  ];

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerAside>
          <SportBannerPicker
            aria-label="Team"
            options={teamOptions}
            value={
              teamOptions.find(
                (option) => option.value === (teamId === null ? WHOLE_LEAGUE : String(teamId)),
              ) ?? null
            }
            onChange={(option) => {
              if (option) show({ team: (option as SelectOption).value });
            }}
            isSearchable
          />
        </SportBannerAside>
        <SportBannerSections tabs={SPANS} value={span} onChange={setSpan} label="Span" />

        <SportPanel>
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-left">
            <div className="w-24">
              <SportSelect
                aria-label="Season"
                options={seasonOptions}
                value={seasonOptions.find((option) => option.value === String(seasonYear)) ?? null}
                onChange={(option) => {
                  if (!option) return;
                  const year = Number((option as SelectOption).value);
                  show({
                    season: year === resultsSeason.leagueYear ? null : year,
                    week: null,
                    day: null,
                  });
                }}
              />
            </div>
            {orgLevels.length > 1 && (
              <SportSegmented
                options={orgLevels}
                value={level}
                onChange={(value) =>
                  show({ level: value === MLB_LEVEL ? null : value, team: null })
                }
                label="Level"
              />
            )}
            {college && teamId === null && (
              <div className="w-56">
                <SportSelect
                  aria-label="Conference"
                  options={conferenceOptions}
                  value={
                    conferenceOptions.find(
                      (option) => option.value === (conference ?? WHOLE_LEAGUE),
                    ) ?? null
                  }
                  onChange={(option) => {
                    if (option) show({ conf: (option as SelectOption).value });
                  }}
                  isSearchable
                />
              </div>
            )}
            {span !== "season" && (
              <div className="flex items-center gap-1">
                <SportButton
                  size="sm"
                  variant="secondary"
                  disabled={!previous}
                  aria-label={`Previous ${span}`}
                  onClick={() => previous && goTo(previous)}
                >
                  ‹
                </SportButton>
                <span className="min-w-28 text-center text-sm font-semibold">{title}</span>
                <SportButton
                  size="sm"
                  variant="secondary"
                  disabled={!next}
                  aria-label={`Next ${span}`}
                  onClick={() => next && goTo(next)}
                >
                  ›
                </SportButton>
              </div>
            )}
            {span === "day" && (
              <SportSegmented
                options={SCHEDULE_DAYS.map((day) => [day, scheduleDayLabel(day)] as const)}
                value={point.day}
                onChange={(day) => show({ week: point.week, day })}
                label="Day of the week"
              />
            )}
            {span !== "season" && currentWeek !== null && point.week !== currentWeek && (
              <SportButton
                size="sm"
                variant="secondary"
                onClick={() => show({ week: null, day: null })}
              >
                Go to this week
              </SportButton>
            )}
            {seasonYear !== seasonContext.league_year && (
              <span className="text-xs text-(--text-muted)">
                {resultsSeason.isPastSeason && seasonYear === resultsSeason.leagueYear
                  ? `Offseason: the ${seasonYear} season is the last one played.`
                  : `A past season.`}
              </span>
            )}
            {teamId !== null && (
              <BaseballClubLink teamId={teamId} classes="ml-auto text-sm">
                {teams.name(teamId, "This team")}: club page
              </BaseballClubLink>
            )}
          </div>
        </SportPanel>

        <SportLoad loading={season.loading && season.weeks === null} error={season.error} rows={8}>
          {weeks.length === 0 ? (
            <SportPanel>
              <SportEmpty>
                {teamId === null
                  ? `No games are scheduled for ${seasonYear} at this level yet.`
                  : `This team has no games scheduled for ${seasonYear} yet.`}
              </SportEmpty>
            </SportPanel>
          ) : summarised ? (
            <SportLoad
              loading={summaryAnswer.loading && !summaryAnswer.summary}
              error={summaryAnswer.error}
              rows={10}
            >
              <LeagueTable
                rows={summaryAnswer.summary?.rows ?? []}
                teams={teams}
                by={span === "month" ? "week" : "month"}
                title={conference ? `${title} · ${conference}` : title}
              />
            </SportLoad>
          ) : (
            <SportLoad loading={gamesAnswer.loading} error={gamesAnswer.error} rows={8}>
              {gamesAnswer.partial && (
                <SportPanel>
                  <SportEmpty>
                    There are more games than one page holds, so some are
                    missing. Narrow to a conference or a team.
                  </SportEmpty>
                </SportPanel>
              )}
              {teamId !== null && (span === "day" || span === "week") && (
                <TeamGames
                  games={games}
                  teamId={teamId}
                  teams={teams}
                  when={span === "day" ? "on this day" : "this week"}
                />
              )}
              {teamId !== null && (span === "month" || span === "season") && (
                <TeamCalendar
                  games={games}
                  teamId={teamId}
                  teams={teams}
                  title={title}
                  currentWeek={currentWeek}
                />
              )}
              {teamId === null && span === "day" && (
                <LeagueDay
                  games={games}
                  teams={teams}
                  title={conference ? `${title} · ${conference}` : title}
                />
              )}
              {teamId === null && span === "week" && (
                <LeagueWeek
                  games={games}
                  teams={teams}
                  title={conference ? `${title} · ${conference}` : title}
                />
              )}
            </SportLoad>
          )}
        </SportLoad>
      </div>
    </PageContainer>
  );
};

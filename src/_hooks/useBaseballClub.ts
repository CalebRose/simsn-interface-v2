import { BaseballService } from "../_services/baseballService";
import type {
  ClubActivity,
  ClubPage,
  ClubProjectedLineup,
  LeaguePayrolls,
} from "../models/baseball/baseballTeamPageModels";
import { KeyedLoad, useKeyedLoad } from "./useKeyedLoad";

const NOT_LIVE = "Club pages are not on the league server yet.";

/** An organization's page. Pass null to wait. */
export const useBaseballClubPage = (orgId: number | null): KeyedLoad<ClubPage> =>
  useKeyedLoad(
    orgId ? `club:${orgId}` : null,
    () => BaseballService.GetClubPage(orgId as number),
    {
      what: `Baseball club page: organization ${orgId}`,
      failed: "This club's page could not be loaded.",
      notLive: NOT_LIVE,
    },
  );

/** The last week's internal moves and the season's MLB trades. */
export const useBaseballClubActivity = (
  orgId: number | null,
  leagueYearId: number,
): KeyedLoad<ClubActivity> =>
  useKeyedLoad(
    orgId && leagueYearId ? `club-activity:${orgId}:${leagueYearId}` : null,
    () => BaseballService.GetClubActivity(orgId as number, leagueYearId),
    {
      what: `Baseball club page: activity of organization ${orgId}`,
      failed: "This club's recent moves could not be loaded.",
      notLive: NOT_LIVE,
    },
  );

/** Every MLB club's payroll this season, ranked. Pass false to wait. */
export const useBaseballLeaguePayrolls = (enabled: boolean): KeyedLoad<LeaguePayrolls> =>
  useKeyedLoad(
    enabled ? "league-payrolls" : null,
    () => BaseballService.GetLeaguePayrolls(),
    {
      what: "Baseball finances: league payrolls",
      failed: "The league's payrolls could not be loaded.",
      notLive: "Payroll rankings are not on the league server yet.",
    },
  );

/** The lineup the club would field today. Pass a null team to wait. */
export const useBaseballProjectedLineup = (
  teamId: number | null,
  leagueYearId: number,
  week: number,
): KeyedLoad<ClubProjectedLineup> =>
  useKeyedLoad(
    teamId && leagueYearId ? `club-lineup:${teamId}:${leagueYearId}:${week}` : null,
    () => BaseballService.GetClubProjectedLineup(teamId as number, leagueYearId, week),
    {
      what: `Baseball club page: projected lineup of team ${teamId}`,
      failed: "The projected lineup could not be loaded.",
      notLive: NOT_LIVE,
    },
  );

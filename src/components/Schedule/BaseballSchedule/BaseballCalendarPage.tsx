import { FC } from "react";
import routes from "../../../_constants/routes";
import { SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import { PageContainer } from "../../../_design/Container";
import { useBaseballCalendarSource } from "../../../_hooks/useLeagueCalendar";
import {
  LeagueCalendarAgenda,
  LeagueCalendarComingUp,
  LeagueCalendarCountdown,
} from "../../Common/LeagueCalendar";

type BaseballLeague = typeof SimMLB | typeof SimCollegeBaseball;

const baseballCalendarPath = (league: BaseballLeague) =>
  league === SimMLB ? routes.MLB_CALENDAR : routes.COLLEGE_BASEBALL_CALENDAR;

/**
 * The next event of some categories on the page's banner. It renders into
 * the banner, so a route puts it beside its page inside BaseballRouteFrame.
 */
export const BaseballCalendarCountdown: FC<{
  league: BaseballLeague;
  categories: readonly string[];
}> = ({ league, categories }) => {
  const source = useBaseballCalendarSource(league);
  return (
    <LeagueCalendarCountdown
      source={source}
      categories={categories}
      calendarPath={baseballCalendarPath(league)}
    />
  );
};

/** The home page's panel: the next game day and the next other steps. */
export const BaseballCalendarComingUp: FC<{ league: BaseballLeague }> = ({
  league,
}) => {
  const source = useBaseballCalendarSource(league);
  return (
    <LeagueCalendarComingUp
      source={source}
      gameCategories={["games", "postseason"]}
      calendarPath={baseballCalendarPath(league)}
    />
  );
};

/**
 * Everything baseball will do next, by day. Baseball has one calendar for
 * every level; the college page shows only the college categories.
 */
export const BaseballCalendarPage: FC<{ league: BaseballLeague }> = ({
  league,
}) => {
  const source = useBaseballCalendarSource(league);
  return (
    <PageContainer direction="col">
      <LeagueCalendarAgenda source={source} />
    </PageContainer>
  );
};

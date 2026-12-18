import { FC } from "react";
import { VbLeagueKind } from "../../_services/volleyballService";
import { useVolleyballCalendarSource } from "../../_hooks/useLeagueCalendar";
import {
  LeagueCalendarAgenda,
  LeagueCalendarCountdown,
} from "../Common/LeagueCalendar";
import { VbPageShell } from "./VbPageShell";
import { vbPaths } from "./vbFormatting";

/**
 * The next event of some categories (and kinds of step) on the page's
 * banner. Put it inside a VbPageShell; it renders into the banner.
 */
export const VbCalendarCountdown: FC<{
  kind: VbLeagueKind;
  categories: readonly string[];
  kinds?: readonly string[];
}> = ({ kind, categories, kinds }) => {
  const source = useVolleyballCalendarSource(kind);
  return (
    <LeagueCalendarCountdown
      source={source}
      categories={categories}
      kinds={kinds}
      calendarPath={vbPaths(kind).calendar}
    />
  );
};

/** Everything the league will do next, by day: /cvb/calendar and /pvb/calendar. */
export const VolleyballCalendarPage: FC<{ kind: VbLeagueKind }> = ({ kind }) => {
  const source = useVolleyballCalendarSource(kind);
  return (
    <VbPageShell kind={kind} title="Calendar">
      {() => <LeagueCalendarAgenda source={source} />}
    </VbPageShell>
  );
};

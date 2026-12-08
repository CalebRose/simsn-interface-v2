/**
 * The baseball postseason in one place. MLB: the playoffs (and each minor
 * league's), the All-Star Game and the World Baseball Classic. College: the
 * conference tournaments and the national tournament they feed.
 */
import { FC, useState } from "react";
import { League, SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import { PageContainer } from "../../../_design/Container";
import { SelectOption } from "../../../_hooks/useSelectStyles";
import {
  useBaseballBracket,
  useBaseballSpecialEvents,
} from "../../../_hooks/useBaseballPostseason";
import {
  getPrimaryBaseballTeam,
  getResultsSeason,
  knownSeasons,
} from "../../../_utility/baseballHelpers";
import { eventOf, seasonWithEvent } from "../../../_utility/baseballPostseason";
import { getLogo } from "../../../_utility/getLogo";
import { useAuthStore } from "../../../context/AuthContext";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { SpecialEventType } from "../../../models/baseball/baseballEventModels";
import {
  SportBannerAside,
  SportBannerPicker,
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../Common/SportTable";
import { baseballGamePath } from "../../Schedule/BaseballSchedule/BaseballGamePage";
import { AllStarSection } from "./postseason/AllStarSection";
import { CollegeTournamentSection } from "./postseason/CollegeTournamentSection";
import { ConferenceTournamentsSection } from "./postseason/ConferenceTournamentsSection";
import { PlayoffsSection } from "./postseason/PlayoffsSection";
import { WbcSection } from "./postseason/WbcSection";

type PostseasonSection = "playoffs" | "allstar" | "wbc" | "tournaments";

const MLB_SECTIONS: ReadonlyArray<readonly [PostseasonSection, string]> = [
  ["playoffs", "Playoffs"],
  ["allstar", "All-Star Game"],
  ["wbc", "World Baseball Classic"],
];
const COLLEGE_SECTIONS: ReadonlyArray<readonly [PostseasonSection, string]> = [
  ["tournaments", "Conference tournaments"],
  ["playoffs", "National tournament"],
];

const COLLEGE_LEVEL = 3;
const MLB_LEVEL = 9;

/** The kind of event each section shows, for choosing the season to open on. */
const SECTION_EVENT: Record<PostseasonSection, SpecialEventType> = {
  playoffs: "playoff",
  tournaments: "playoff",
  allstar: "allstar",
  wbc: "wbc",
};

export const BaseballPostseasonPage: FC<{
  league: typeof SimMLB | typeof SimCollegeBaseball;
}> = ({ league }) => {
  const { currentUser } = useAuthStore();
  const { seasonContext, mlbOrganization, collegeOrganization, allTeams } =
    useSimBaseballStore();
  const college = league === SimCollegeBaseball;
  const sections = college ? COLLEGE_SECTIONS : MLB_SECTIONS;
  const [section, setSection] = useSportSectionTab(sections, "playoffs");
  const [askedSeason, setAskedSeason] = useState<number | null>(null);

  const seasons = knownSeasons(seasonContext);
  const events = useBaseballSpecialEvents(seasons.map((season) => season.id));
  const resultsId = getResultsSeason(seasonContext).leagueYearId;

  // Each section opens on the newest season that has its event: a WBC is
  // played before a season, the playoffs after one.
  const level = college ? COLLEGE_LEVEL : MLB_LEVEL;
  const defaultId = seasonWithEvent(
    seasons,
    events.data ?? {},
    SECTION_EVENT[section],
    resultsId,
    SECTION_EVENT[section] === "playoff" ? level : undefined,
  );
  const leagueYearId =
    askedSeason !== null && seasons.some((season) => season.id === askedSeason)
      ? askedSeason
      : defaultId;
  const seasonYear =
    seasons.find((season) => season.id === leagueYearId)?.year ?? seasonContext?.league_year ?? 0;
  const seasonEvents = events.data?.[leagueYearId];

  // Both college sections read the one college bracket.
  const collegeBracket = useBaseballBracket(
    college && !events.loading && leagueYearId ? leagueYearId : null,
    COLLEGE_LEVEL,
  );

  const organization = college ? collegeOrganization : mlbOrganization;
  const ownTeam = organization ? getPrimaryBaseballTeam(organization) : undefined;
  const ownConference =
    ownTeam?.conference ??
    (allTeams ?? []).find((team) => team.team_id === ownTeam?.team_id)?.conference ??
    null;
  const logo = (teamId: number) => getLogo(league as League, teamId, currentUser?.IsRetro);
  // Every postseason game opens on its own page: box score, plays, replay.
  const gameLink = (gameId: number) => baseballGamePath(league, gameId);

  const seasonOptions: SelectOption[] = seasons.map((season) => ({
    value: String(season.id),
    label: String(season.year),
  }));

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

  const needsEvent = section === "allstar" || section === "wbc";

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        {seasonOptions.length > 1 && (
          <SportBannerAside>
            <SportBannerPicker
              compact
              aria-label="Season"
              options={seasonOptions}
              value={seasonOptions.find((option) => option.value === String(leagueYearId)) ?? null}
              onChange={(option) => {
                if (option) setAskedSeason(Number((option as SelectOption).value));
              }}
            />
          </SportBannerAside>
        )}
        <SportBannerSections tabs={sections} value={section} onChange={setSection} />

        <SportLoad loading={events.loading} rows={8}>
          {needsEvent && events.error ? (
            <SportPanel>
              <SportEmpty tone="error">{events.error}</SportEmpty>
            </SportPanel>
          ) : (
            <>
              {section === "playoffs" && !college && (
                <PlayoffsSection
                  leagueYearId={leagueYearId}
                  seasonYear={seasonYear}
                  logo={logo}
                  gameLink={gameLink}
                />
              )}
              {section === "playoffs" && college && (
                <CollegeTournamentSection
                  bracket={collegeBracket}
                  seasonYear={seasonYear}
                  logo={logo}
                  gameLink={gameLink}
                />
              )}
              {section === "tournaments" && (
                <ConferenceTournamentsSection
                  bracket={collegeBracket}
                  seasonYear={seasonYear}
                  ownConference={ownConference}
                  logo={logo}
                  gameLink={gameLink}
                />
              )}
              {section === "allstar" && (
                <AllStarSection
                  eventId={eventOf(seasonEvents, "allstar")?.id ?? null}
                  seasonYear={seasonYear}
                />
              )}
              {section === "wbc" && (
                <WbcSection
                  eventId={eventOf(seasonEvents, "wbc")?.id ?? null}
                  leagueYearId={leagueYearId}
                  seasonYear={seasonYear}
                />
              )}
            </>
          )}
        </SportLoad>
      </div>
    </PageContainer>
  );
};

/**
 * A baseball player's page: everything about one player in one place, at an
 * address that can be shared (`/mlb/player/<id>`). The link names the
 * player, not a view of him: whoever opens it sees him as their own club's
 * scouts do, and a scouting action here spends their own points.
 */
import { FC, useCallback, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { useNavigate, useParams } from "react-router-dom";
import { SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import { PageContainer } from "../../../_design/Container";
import {
  useBaseballPlayerAwards,
  useBaseballPlayerInjuries,
} from "../../../_hooks/useBaseballPlayer";
import { useKeyedLoad } from "../../../_hooks/useKeyedLoad";
import { BaseballService } from "../../../_services/baseballService";
import { ratingScaleNote } from "../../../_utility/baseballFreeAgency";
import { knownSeasons } from "../../../_utility/baseballHelpers";
import { headerFromScouting, playerIdFromParam } from "../../../_utility/baseballPlayer";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import {
  SportBannerSections,
  useSportBannerContent,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportButton, SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../Common/SportTable";
import { baseballGamePath } from "../../Schedule/BaseballSchedule/BaseballGamePage";
import { HSScoutingContent } from "./BaseballScouting/HSScoutingContent";
import { PlayerHeader } from "./PlayerModal/PlayerHeader";
import { PlayerStatistics } from "./PlayerModal/PlayerStatistics";
import { FamiliaritySection } from "./PlayerModal/sections/FamiliaritySection";
import { PlayerNote } from "./PlayerModal/sections/playerPanels";
import { ScoutingActions } from "./PlayerModal/sections/ScoutingActions";
import { AttributesTab } from "./PlayerModal/tabs/AttributesTab";
import { AwardsTab } from "./PlayerModal/tabs/AwardsTab";
import { ContractTab } from "./PlayerModal/tabs/ContractTab";
import { InjuriesTab } from "./PlayerModal/tabs/InjuriesTab";
import { PotentialsTab } from "./PlayerModal/tabs/PotentialsTab";
import { usePlayerModalData } from "./PlayerModal/usePlayerModalData";

type PlayerSection = "ratings" | "statistics" | "injuries" | "awards" | "contract";

const MLB_SECTIONS: ReadonlyArray<readonly [PlayerSection, string]> = [
  ["ratings", "Ratings"],
  ["statistics", "Statistics"],
  ["injuries", "Injuries"],
  ["awards", "Awards"],
  ["contract", "Contract"],
];
const COLLEGE_SECTIONS: ReadonlyArray<readonly [PlayerSection, string]> = [
  ["ratings", "Ratings"],
  ["statistics", "Statistics"],
  ["injuries", "Injuries"],
  ["contract", "Eligibility"],
];

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    enqueueSnackbar("Link to this player copied.", { variant: "success", autoHideDuration: 2000 });
  } catch (cause: unknown) {
    console.error("Baseball player page: copying the link failed", cause);
    enqueueSnackbar("The link could not be copied. Copy it from the address bar.", {
      variant: "error",
      autoHideDuration: 4000,
    });
  }
};

/** The page once it knows whose view to show. */
const PlayerPageBody: FC<{
  league: typeof SimMLB | typeof SimCollegeBaseball;
  playerId: number;
  orgId: number;
  leagueYearId: number;
}> = ({ league, playerId, orgId, leagueYearId }) => {
  const navigate = useNavigate();
  const { seasonContext } = useSimBaseballStore();
  const college = league === SimCollegeBaseball;
  const sections = college ? COLLEGE_SECTIONS : MLB_SECTIONS;
  const [section, setSection] = useSportSectionTab(sections, "ratings");

  // The viewer's scouting points, read again after an action spends some.
  const [spent, setSpent] = useState(0);
  const budget = useKeyedLoad(
    `${orgId}:${leagueYearId}:${spent}`,
    () => BaseballService.GetScoutingBudget(orgId, leagueYearId),
    {
      what: "Baseball player page: scouting budget",
      failed: "Your scouting points could not be loaded.",
    },
  );
  const onBudgetChanged = useCallback(() => setSpent((count) => count + 1), []);
  const { player, isLoading, loadError, isUnlocking, handleUnlock } = usePlayerModalData({
    playerId,
    orgId,
    leagueYearId,
    isOpen: true,
    context: "scouting",
    scoutingBudget: budget.data,
    onBudgetChanged,
  });
  const injuries = useBaseballPlayerInjuries(playerId);
  const awards = useBaseballPlayerAwards(section === "awards" ? playerId : null);

  const info = player ? headerFromScouting(playerId, player) : null;
  useSportBannerContent(
    info ? { title: info.name, subtitle: `Player ${playerId}` } : null,
  );

  if (!player || !info) {
    return (
      <SportPanel>
        {loadError ? (
          <SportEmpty tone="error">
            {loadError} Check the id in the address: {playerId}.
          </SportEmpty>
        ) : (
          <SportLoad loading={isLoading || !player} rows={10}>
            {null}
          </SportLoad>
        )}
      </SportPanel>
    );
  }

  const bio = player.bio;
  const vis = player.visibility;
  const recruit = vis?.pool === "hs";

  return (
    <>
      <SportBannerSections tabs={sections} value={section} onChange={setSection} />
      <SportPanel
        actions={
          <SportButton size="xs" variant="secondary" onClick={copyLink}>
            Copy link to this page
          </SportButton>
        }
      >
        <div className="px-3 pb-3">
          <PlayerHeader
            info={info}
            league={league}
            showName
            contract={player.contract}
            injuries={injuries.data}
          />
        </div>
      </SportPanel>

      {section === "ratings" &&
        (recruit ? (
          <SportPanel>
            <div className="p-3">
              <HSScoutingContent
                player={player}
                orgId={orgId}
                leagueYearId={leagueYearId}
                scoutingBudget={budget.data}
                isUnlocking={isUnlocking}
                onUnlock={handleUnlock}
              />
            </div>
          </SportPanel>
        ) : (
          <div className="flex flex-col gap-2">
            <ScoutingActions
              visibility={vis}
              scoutingBudget={budget.data}
              isUnlocking={isUnlocking}
              onUnlock={handleUnlock}
            />
            {budget.error && <PlayerNote tone="error">{budget.error}</PlayerNote>}
            <PlayerNote>
              {ratingScaleNote(player.contract?.current_level)} You see him as your own
              scouts do; another club opening this page sees its own scouts&apos; view.
            </PlayerNote>
            <FamiliaritySection
              playerId={playerId}
              orgId={orgId}
              attributes={player.attributes}
              letterGrades={player.letter_grades}
            />
            <div className="grid gap-3 xl:grid-cols-2">
              <AttributesTab
                pool={vis?.pool}
                letterGrades={player.letter_grades}
                attributes={player.attributes}
                ptype={bio.ptype ?? "Position"}
                bio={bio}
                visibilityContext={player.visibility_context}
                displayFormat={player.display_format}
                unlocked={vis?.unlocked}
              />
              <PotentialsTab
                potentials={player.potentials}
                ptype={bio.ptype ?? "Position"}
                bio={bio}
                visibilityContext={player.visibility_context}
                displayFormat={player.display_format}
                unlocked={vis?.unlocked}
              />
            </div>
          </div>
        ))}
      {section === "statistics" && (
        <PlayerStatistics
          player={player}
          seasons={knownSeasons(seasonContext)}
          openGame={(gameId) => navigate(baseballGamePath(league, gameId))}
        />
      )}
      {section === "injuries" && <InjuriesTab injuries={injuries} />}
      {section === "awards" && !college && <AwardsTab awards={awards} />}
      {section === "contract" && (
        <ContractTab contract={player.contract} isCollege={college} playerId={playerId} />
      )}
    </>
  );
};

export const BaseballPlayerPage: FC<{
  league: typeof SimMLB | typeof SimCollegeBaseball;
}> = ({ league }) => {
  const params = useParams();
  const { mlbOrganization, collegeOrganization, seasonContext } = useSimBaseballStore();
  const playerId = playerIdFromParam(params.playerId);
  const organization = league === SimMLB ? mlbOrganization : collegeOrganization;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;

  return (
    <PageContainer>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2 md:mb-6 md:px-0">
        {playerId === null ? (
          <SportPanel>
            <SportEmpty>That is not a player&apos;s address: the id should be a number.</SportEmpty>
          </SportPanel>
        ) : !organization ? (
          <SportPanel>
            <SportEmpty>
              Players are shown as a club&apos;s scouts see them, so you need a club in this
              league to open a player&apos;s page.
            </SportEmpty>
          </SportPanel>
        ) : !leagueYearId ? (
          <SportPanel>
            <SportLoad loading rows={10}>
              {null}
            </SportLoad>
          </SportPanel>
        ) : (
          <PlayerPageBody
            key={playerId}
            league={league}
            playerId={playerId}
            orgId={organization.id}
            leagueYearId={leagueYearId}
          />
        )}
      </div>
    </PageContainer>
  );
};

import { useMemo, useState } from "react";
import { PageContainer } from "../../../_design/Container";
import { SimMLB } from "../../../_constants/constants";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { getResultsSeason } from "../../../_utility/baseballHelpers";
import { toggleCompare } from "../../../_utility/baseballScoutingBoard";
import {
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportPanel } from "../../Common/SportKit";
import { SportEmpty } from "../../Common/SportTable";
import { useBaseballOrg } from "../../LandingPage/baseballNav";
import { MyScouting } from "./BaseballScouting/board/MyScouting";
import { ProBoard } from "./BaseballScouting/board/ProBoard";
import { ProCompare } from "./BaseballScouting/board/ProCompare";
import { ProLeagueContext } from "./BaseballScouting/board/ProLeagueContext";

type ScoutingSection = "players" | "compare" | "context" | "mine";

/**
 * Pro scouting: every professional player as this club's scouts see him,
 * a side-by-side comparison, what is typical at each level and position,
 * and where the club's scouting points have gone.
 */
export const BaseballProScoutingPage = () => {
  const { organizations, seasonContext } = useSimBaseballStore();
  const { org } = useBaseballOrg(SimMLB);
  const orgId = org?.id ?? null;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;
  // Stat lines come from the last season with results.
  const results = getResultsSeason(seasonContext);

  const [compareIds, setCompareIds] = useState<number[]>([]);
  const sections: ReadonlyArray<readonly [ScoutingSection, string]> = [
    ["players", "Players"],
    ["compare", compareIds.length > 0 ? `Compare (${compareIds.length})` : "Compare"],
    ["context", "League context"],
    ["mine", "My scouting"],
  ];
  const [section, setSection] = useSportSectionTab(sections, "players");
  const clubs = useMemo(
    () => (organizations ?? []).filter((club) => club.league === "mlb"),
    [organizations],
  );

  if (!org || orgId === null) {
    return (
      <PageContainer>
        <SportPanel>
          <SportEmpty>Pro scouting is for MLB clubs. You do not run one.</SportEmpty>
        </SportPanel>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerSections tabs={sections} value={section} onChange={setSection} />

        {section === "players" && (
          <ProBoard
            orgId={orgId}
            clubs={clubs}
            statsLeagueYearId={results.leagueYearId}
            statsYear={results.leagueYear}
            compareIds={compareIds}
            onToggleCompare={(playerId) =>
              setCompareIds((ids) => toggleCompare(ids, playerId))
            }
          />
        )}
        {section === "compare" && (
          <ProCompare
            orgId={orgId}
            playerIds={compareIds}
            statsLeagueYearId={results.leagueYearId}
            statsYear={results.leagueYear}
            onRemove={(playerId) =>
              setCompareIds((ids) => ids.filter((id) => id !== playerId))
            }
            onBrowse={() => setSection("players")}
          />
        )}
        {section === "context" && (
          <ProLeagueContext
            orgId={orgId}
            statsLeagueYearId={results.leagueYearId}
            statsYear={results.leagueYear}
          />
        )}
        {section === "mine" && (
          <MyScouting
            orgId={orgId}
            leagueYearId={leagueYearId}
            year={seasonContext?.league_year ?? 0}
          />
        )}
      </div>
    </PageContainer>
  );
};

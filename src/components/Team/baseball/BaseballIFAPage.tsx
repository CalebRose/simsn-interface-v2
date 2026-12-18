import { useCallback, useEffect, useState } from "react";
import { PageContainer } from "../../../_design/Container";
import { SimMLB } from "../../../_constants/constants";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { useAuthStore } from "../../../context/AuthContext";
import {
  useBaseballIFABoard,
  useBaseballIFALeague,
} from "../../../_hooks/useBaseballIFA";
import { BaseballService } from "../../../_services/baseballService";
import { ifaWindowNote } from "../../../_utility/baseballIFA";
import { ScoutingBudget } from "../../../models/baseball/baseballScoutingModels";
import {
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportFact, SportLoad } from "../../Common/SportTable";
import { useBaseballOrg } from "../../LandingPage/baseballNav";
import { useBaseballScoutingChange } from "./BaseballPlayerCard";
import { IFAAuctions, IFAMyOffers } from "./IFA/IFAAuctions";
import { IFAPools, IFASignings } from "./IFA/IFALeague";
import { IFAOfferModal, IFAOfferTarget } from "./IFA/IFAOfferModal";
import { IFAProspects } from "./IFA/IFAProspects";
import { IFAPoolSummary } from "./IFA/ifaDisplay";

export type IFASection = "prospects" | "auctions" | "offers" | "pools" | "signings";

const SECTIONS: ReadonlyArray<readonly [IFASection, string]> = [
  ["prospects", "Prospects"],
  ["auctions", "Auctions"],
  ["offers", "My offers"],
  ["pools", "Bonus pools"],
  ["signings", "Signings"],
];

interface BaseballIFAPageProps {
  league: string;
  /** The section a route opens on; the scouting route opens on Prospects. */
  initialSection?: IFASection;
}

/**
 * International signing, from first look to contract: scout the amateur
 * pool and keep a shortlist, bid a signing bonus from the club's pool in
 * each player's auction, and follow what every club has left and has signed.
 */
export const BaseballIFAPage = ({
  initialSection = "prospects",
}: BaseballIFAPageProps) => {
  const { currentUser } = useAuthStore();
  const { seasonContext } = useSimBaseballStore();
  const { org } = useBaseballOrg(SimMLB);
  const orgId = org?.id ?? null;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;

  const [section, setSection] = useSportSectionTab(SECTIONS, initialSection);
  const ifa = useBaseballIFABoard(orgId, leagueYearId);
  const league = useBaseballIFALeague(
    leagueYearId,
    section === "pools" || section === "signings",
  );

  // Scouting points are spent in the player window, opened from any list here.
  const [points, setPoints] = useState<ScoutingBudget | null>(null);
  const loadPoints = useCallback(() => {
    if (!orgId || !leagueYearId) return;
    BaseballService.GetScoutingBudget(orgId, leagueYearId)
      .then(setPoints)
      .catch((cause: unknown) => {
        console.error(`Baseball IFA: scouting points for org ${orgId} failed`, cause);
      });
  }, [orgId, leagueYearId]);
  useEffect(loadPoints, [loadPoints]);

  const [offerTarget, setOfferTarget] = useState<IFAOfferTarget | null>(null);
  const [offersMade, setOffersMade] = useState(0);
  const reloadBoard = ifa.reload;
  // Scouting changes what this club may see of a prospect: the auctions
  // and offers come from the board, so it is fetched again with the points.
  // (The prospects list listens for itself.)
  useBaseballScoutingChange(
    useCallback(() => {
      loadPoints();
      reloadBoard();
    }, [loadPoints, reloadBoard]),
  );
  const afterOffer = useCallback(() => {
    reloadBoard();
    setOffersMade((count) => count + 1);
  }, [reloadBoard]);

  if (!org || orgId === null) {
    return (
      <PageContainer>
        <SportPanel>
          <SportEmpty>
            International signing is for MLB clubs. You do not run one.
          </SportEmpty>
        </SportPanel>
      </PageContainer>
    );
  }

  const board = ifa.board;
  const windowStatus = board?.state.status ?? "pending";
  const standing = board && (
    <SportPanel title="International signing">
      <p className="px-3 pb-2 text-left text-sm">{ifaWindowNote(board.state)}</p>
      {board.pool ? (
        <IFAPoolSummary pool={board.pool} clubs={30} />
      ) : (
        <p className="px-3 pb-3 text-left text-sm text-(--text-muted)">
          The league has not set this window&apos;s bonus pools yet.
        </p>
      )}
      {points && (
        <div className="grid grid-cols-2 gap-3 border-t border-(--sport-divider) px-3 py-2 text-left sm:grid-cols-4">
          <SportFact label="Scouting points left">
            <span title="Shared with all your other scouting this season">
              {points.remaining_points.toLocaleString("en-US")}
              <span className="ml-1 text-xs font-normal text-(--text-muted)">
                of {points.total_points.toLocaleString("en-US")}
              </span>
            </span>
          </SportFact>
        </div>
      )}
    </SportPanel>
  );

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerSections tabs={SECTIONS} value={section} onChange={setSection} />

        <SportLoad loading={ifa.loading && !board} error={board ? null : ifa.error} rows={8}>
          {board && (
            <>
              {section === "prospects" && (
                <IFAProspects
                  orgId={orgId}
                  leagueYearId={leagueYearId}
                  windowStatus={windowStatus}
                  refreshKey={offersMade}
                  onOffer={setOfferTarget}
                >
                  {standing}
                </IFAProspects>
              )}
              {section === "auctions" && (
                <>
                  {standing}
                  <IFAAuctions
                    state={board.state}
                    rules={board.rules}
                    auctions={board.auctions}
                    onOffer={setOfferTarget}
                  />
                </>
              )}
              {section === "offers" && (
                <>
                  {standing}
                  <IFAMyOffers
                    state={board.state}
                    rules={board.rules}
                    offers={ifa.offers}
                    onOffer={setOfferTarget}
                  />
                </>
              )}
              {(section === "pools" || section === "signings") && (
                <SportLoad loading={league.loading} error={league.error} rows={10}>
                  {section === "pools" ? (
                    <IFAPools pools={league.pools} orgId={orgId} rules={board.rules} />
                  ) : (
                    <IFASignings history={league.history} orgId={orgId} />
                  )}
                </SportLoad>
              )}
            </>
          )}
        </SportLoad>
      </div>

      {offerTarget && board && (
        <IFAOfferModal
          target={offerTarget}
          orgId={orgId}
          leagueYearId={leagueYearId}
          poolRemaining={board.pool?.remaining ?? 0}
          rules={board.rules}
          username={currentUser?.username}
          onClose={() => setOfferTarget(null)}
          onDone={afterOffer}
        />
      )}
    </PageContainer>
  );
};

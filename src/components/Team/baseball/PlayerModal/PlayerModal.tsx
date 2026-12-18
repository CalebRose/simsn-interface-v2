/**
 * The baseball player window: a quick check of one player, opened from his
 * name anywhere. Who he is and his id, his ratings as the viewer's scouts
 * have them, his latest season, his injuries, his awards and his contract.
 * Everything else about him is on his player page, one press away.
 *
 * The same window serves free agency (with what he is asking and an offer
 * button), international signings (the auction) and recruiting (the high
 * school scouting steps).
 */
import { FC } from "react";
import { useNavigate } from "react-router-dom";
import { SimCollegeBaseball } from "../../../../_constants/constants";
import { Modal } from "../../../../_design/Modal";
import { UnderlineTabs } from "../../../../_design/UnderlineTabs";
import {
  useBaseballPlayerAwards,
  useBaseballPlayerInjuries,
} from "../../../../_hooks/useBaseballPlayer";
import { ratingScaleNote } from "../../../../_utility/baseballFreeAgency";
import { knownSeasons } from "../../../../_utility/baseballHelpers";
import {
  baseballPlayerPath,
  headerFromFreeAgent,
  headerFromProspect,
  headerFromScouting,
} from "../../../../_utility/baseballPlayer";
import { useSimBaseballStore } from "../../../../context/SimBaseballContext";
import type { FAPlayerDetailResponse } from "../../../../models/baseball/baseballFreeAgencyModels";
import type { IFAAuctionDetail } from "../../../../models/baseball/baseballIFAModels";
import type { ScoutingBudget } from "../../../../models/baseball/baseballScoutingModels";
import { SportButton } from "../../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../../Common/SportTable";
import { HSScoutingContent } from "../BaseballScouting/HSScoutingContent";
import { PlayerHeader } from "./PlayerHeader";
import { FamiliaritySection } from "./sections/FamiliaritySection";
import { FreeAgencyInfo } from "./sections/FreeAgencyInfo";
import { PlayerNote } from "./sections/playerPanels";
import { ScoutingActions } from "./sections/ScoutingActions";
import { AttributesTab } from "./tabs/AttributesTab";
import { AuctionTab } from "./tabs/AuctionTab";
import { AwardsTab } from "./tabs/AwardsTab";
import { ContractTab } from "./tabs/ContractTab";
import { InjuriesTab } from "./tabs/InjuriesTab";
import { PotentialsTab } from "./tabs/PotentialsTab";
import { SeasonTab } from "./tabs/SeasonTab";
import { usePlayerModalData, type PlayerModalContext } from "./usePlayerModalData";

export interface PlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerId: number;
  orgId: number;
  leagueYearId: number;
  league: string;
  context: PlayerModalContext;
  // Scouting-specific
  scoutingBudget?: ScoutingBudget | null;
  onBudgetChanged?: () => void;
  // FA-specific
  faDetail?: FAPlayerDetailResponse | null;
  onMakeOffer?: (detail: FAPlayerDetailResponse) => void;
  onScouted?: (detail: FAPlayerDetailResponse) => void;
  gameWeekId?: number;
  availableBudget?: number | null;
  // IFA-specific
  auctionId?: number;
  ifaStatus?: "active" | "pending" | "complete";
  onMakeOfferIFA?: (detail: IFAAuctionDetail) => void;
  onWithdraw?: (auctionId: number) => void;
  /** Tab to show each time the modal opens, e.g. "Awards". */
  initialTab?: string;
}

type WindowTab = "Attributes" | "Potentials" | "Season" | "Injuries" | "Awards" | "Contract";

export const PlayerModal: FC<PlayerModalProps> = ({
  isOpen,
  onClose,
  playerId,
  orgId,
  leagueYearId,
  league,
  context,
  scoutingBudget,
  onBudgetChanged,
  faDetail: faDetailProp,
  onMakeOffer,
  onScouted,
  auctionId,
  ifaStatus,
  onMakeOfferIFA,
  onWithdraw,
  initialTab,
}) => {
  const navigate = useNavigate();
  const { seasonContext } = useSimBaseballStore();
  const data = usePlayerModalData({
    initialTab,
    playerId,
    orgId,
    leagueYearId,
    isOpen,
    context,
    auctionId,
    scoutingBudget: scoutingBudget ?? null,
    onBudgetChanged,
    onScouted,
  });
  const {
    player,
    faDetail: faDetailFetched,
    ifaDetail,
    isLoading,
    loadError,
    isUnlocking,
    scoutingAction,
    selectedTab,
    setSelectedTab,
    handleUnlock,
    handleScoutFA,
  } = data;

  // His injuries are asked for with the window: the header says if he is
  // hurt now. His awards wait for their tab.
  const shownId = isOpen ? ifaDetail?.player_id || playerId || null : null;
  const injuries = useBaseballPlayerInjuries(shownId);
  const awards = useBaseballPlayerAwards(selectedTab === "Awards" ? shownId : null);

  if (!isOpen) return null;

  // Use prop-provided faDetail when available, fall back to fetched
  const faDetail = faDetailProp ?? faDetailFetched;
  const isCollege = league === SimCollegeBaseball;
  const bio = player?.bio;
  const vis = player?.visibility;
  // A free agent's ratings and what the club has unlocked on him come from
  // his free agency record: the scouting view does not track unlocks for a
  // player without a club, so it would keep showing estimates.
  const faView = context === "freeAgency" && faDetail ? faDetail : null;

  const title =
    context === "ifa" && ifaDetail
      ? ifaDetail.player_name
      : bio
        ? `${bio.firstname} ${bio.lastname}`
        : faDetail
          ? `${faDetail.bio.firstname} ${faDetail.bio.lastname}`
          : "Player";

  const visit = shownId ? (
    <SportButton
      variant="secondary"
      onClick={() => {
        onClose();
        navigate(baseballPlayerPath(league, shownId));
      }}
    >
      Visit player page
    </SportButton>
  ) : null;

  const ifaOffer = ifaDetail?.offers.find((offer) => offer.is_mine);
  const actions = (
    <>
      {visit}
      {context === "ifa" && ifaDetail ? (
        <>
          {ifaStatus === "active" &&
            ifaDetail.phase === "open" &&
            ifaOffer?.status === "active" &&
            onWithdraw && (
              <SportButton variant="danger" onClick={() => onWithdraw(ifaDetail.auction_id)}>
                Withdraw offer
              </SportButton>
            )}
          {ifaStatus === "active" && ifaDetail.phase !== "completed" && onMakeOfferIFA && (
            <SportButton variant="success" onClick={() => onMakeOfferIFA(ifaDetail)}>
              {ifaOffer ? "Change offer" : "Make an offer"}
            </SportButton>
          )}
        </>
      ) : (
        onMakeOffer &&
        faDetail?.auction && (
          <SportButton variant="success" onClick={() => onMakeOffer(faDetail)}>
            {faDetail.auction.my_offer ? "Change offer" : "Make an offer"}
          </SportButton>
        )
      )}
      <SportButton variant="secondary" onClick={onClose}>
        Close
      </SportButton>
    </>
  );

  const tabs: ReadonlyArray<readonly [WindowTab, string]> = [
    ["Attributes", "Ratings"],
    ["Potentials", "Potential"],
    ["Season", "Season"],
    ["Injuries", "Injuries"],
    ...(isCollege ? [] : ([["Awards", "Awards"]] as const)),
    ["Contract", isCollege ? "Eligibility" : "Contract"],
  ];
  const tab: WindowTab = tabs.some(([key]) => key === selectedTab)
    ? (selectedTab as WindowTab)
    : "Attributes";
  const nothing = !player && !ifaDetail && !faDetail;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-3xl" actions={actions}>
      {nothing && loadError ? (
        <SportEmpty tone="error">{loadError}</SportEmpty>
      ) : (
        <SportLoad loading={isLoading || nothing} rows={8}>
          {context === "ifa" && ifaDetail ? (
            <div className="flex flex-col gap-3">
              <PlayerHeader
                info={headerFromProspect(ifaDetail)}
                league={league}
                injuries={injuries.data}
              />
              <AuctionTab detail={ifaDetail} />
            </div>
          ) : context === "freeAgency" && faDetail && !player ? (
            <div className="flex flex-col gap-3">
              <PlayerHeader
                info={headerFromFreeAgent(playerId, faDetail.bio, faDetail.demand?.war)}
                league={league}
                injuries={injuries.data}
              />
              <FreeAgencyInfo
                faDetail={faDetail}
                scoutingAction={scoutingAction}
                onScoutFA={handleScoutFA}
              />
            </div>
          ) : player && vis?.pool === "hs" ? (
            <HSScoutingContent
              player={player}
              orgId={orgId}
              leagueYearId={leagueYearId}
              scoutingBudget={scoutingBudget ?? null}
              isUnlocking={isUnlocking}
              onUnlock={handleUnlock}
            />
          ) : player && bio ? (
            <div className="flex flex-col gap-3">
              <PlayerHeader
                info={headerFromScouting(
                  playerId,
                  player,
                  context === "freeAgency" ? "Free agent" : undefined,
                )}
                league={league}
                contract={player.contract}
                injuries={injuries.data}
              />

              {/* A free agent has no club, and the scouting view offers no
                  actions for a player without one; his free agency record
                  carries them. */}
              {context === "freeAgency" && faDetail?.scouting ? (
                <ScoutingActions
                  visibility={{
                    pool: "pro",
                    unlocked: faDetail.scouting.unlocked ?? [],
                    available_actions: faDetail.scouting.available_actions ?? [],
                  }}
                  scoutingBudget={scoutingBudget ?? null}
                  isUnlocking={scoutingAction !== null}
                  onUnlock={(action) =>
                    handleScoutFA(action as "pro_attrs_precise" | "pro_potential_precise")
                  }
                />
              ) : (
                <ScoutingActions
                  visibility={vis!}
                  scoutingBudget={scoutingBudget ?? null}
                  isUnlocking={isUnlocking}
                  onUnlock={handleUnlock}
                />
              )}

              <UnderlineTabs
                tabs={tabs}
                value={tab}
                onChange={(key) => setSelectedTab(key)}
              />

              {tab === "Attributes" && (
                <>
                  <PlayerNote>{ratingScaleNote(player.contract?.current_level)}</PlayerNote>
                  <FamiliaritySection
                    playerId={playerId}
                    orgId={orgId}
                    attributes={faView?.ratings ?? player.attributes}
                    letterGrades={player.letter_grades}
                  />
                  <AttributesTab
                    pool={vis?.pool}
                    letterGrades={player.letter_grades}
                    attributes={faView?.ratings ?? player.attributes}
                    ptype={bio.ptype ?? "Position"}
                    bio={bio}
                    visibilityContext={player.visibility_context}
                    displayFormat={player.display_format}
                    unlocked={faView?.scouting?.unlocked ?? vis?.unlocked}
                    crossRole="folded"
                  />
                </>
              )}
              {tab === "Potentials" && (
                <PotentialsTab
                  potentials={faView?.potentials ?? player.potentials}
                  ptype={bio.ptype ?? "Position"}
                  bio={bio}
                  visibilityContext={player.visibility_context}
                  displayFormat={player.display_format}
                  unlocked={faView?.scouting?.unlocked ?? vis?.unlocked}
                  crossRole="folded"
                />
              )}
              {tab === "Season" && (
                <SeasonTab player={player} seasons={knownSeasons(seasonContext)} />
              )}
              {tab === "Injuries" && <InjuriesTab injuries={injuries} />}
              {tab === "Awards" && <AwardsTab awards={awards} />}
              {tab === "Contract" && (
                <ContractTab
                  contract={player.contract}
                  isCollege={isCollege}
                  faDetail={faDetail}
                  playerId={playerId || undefined}
                />
              )}
            </div>
          ) : null}
        </SportLoad>
      )}
    </Modal>
  );
};

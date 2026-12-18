import { useCallback, useEffect, useState } from "react";
import { useSnackbar } from "notistack";
import { PageContainer } from "../../../_design/Container";
import { useModal } from "../../../_hooks/useModal";
import { BaseballService } from "../../../_services/baseballService";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import {
  AuctionBoardEntry,
  FABudget,
  FAMyOffer,
  FAPlayerDetailResponse,
  FAPoolPlayer,
} from "../../../models/baseball/baseballFreeAgencyModels";
import type { ScoutingBudget } from "../../../models/baseball/baseballScoutingModels";
import {
  cashForOffer,
  faClock,
  isLiveStage,
} from "../../../_utility/baseballFreeAgency";
import { formatMoney } from "../../../_utility/baseballMoney";
import {
  SportBannerSections,
  useSportSectionTab,
} from "../../Common/SportBanner";
import { SportPanel } from "../../Common/SportKit";
import { SportFact } from "../../Common/SportTable";
import { SkeletonRows } from "../../../_design/SkeletonRows";
import { PlayerModal } from "./PlayerModal";
import { useBaseballScoutingChange } from "./BaseballPlayerCard";
import { FAMarketBoard } from "./FreeAgency/FAAuctionBoard";
import { FAMarketDashboard } from "./FreeAgency/FAMarketDashboard";
import { FAMyOffers } from "./FreeAgency/FAMyOffers";
import { FAOfferModal } from "./FreeAgency/FAOfferModal";
import { FASignModal } from "./FreeAgency/FASignModal";
import { FASignNowList } from "./FreeAgency/FASignNowList";
import { FAWaiverWire } from "./FreeAgency/FAWaiverWire";
import { adaptFAPoolPlayer, type FAPlayer } from "./FreeAgency/faPlayerAdapter";

type FASection = "offers" | "market" | "sign" | "waivers" | "signings";

const LOAD_ERROR =
  "Free agency could not be loaded. Try again in a moment.";

interface BaseballFreeAgencyPageProps {
  league: string;
}

/**
 * Free agency for an MLB club. The page answers, in order: what round it
 * is, how much the club can commit, where its offers stand, and who it can
 * act on now.
 */
export const BaseballFreeAgencyPage = ({ league }: BaseballFreeAgencyPageProps) => {
  const { mlbOrganization, seasonContext, baseball_Timestamp } =
    useSimBaseballStore();
  const { enqueueSnackbar } = useSnackbar();
  const orgId = mlbOrganization?.id ?? 0;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;
  // The ledger wants the game week's id; the offseason has none.
  const gameWeekId =
    baseball_Timestamp?.WeekID ?? seasonContext?.current_week_index ?? 0;
  const clock = faClock(baseball_Timestamp);

  // ── The club's offers and cash, and the auction board ──
  const [offers, setOffers] = useState<FAMyOffer[]>([]);
  const [budget, setBudget] = useState<FABudget | null>(null);
  const [offersLoading, setOffersLoading] = useState(true);
  const [offersError, setOffersError] = useState<string | null>(null);
  const [board, setBoard] = useState<AuctionBoardEntry[]>([]);
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [scouting, setScouting] = useState<ScoutingBudget | null>(null);
  // Bumped after anything that changes the market: an offer, a signing, a
  // new round.
  const [refreshKey, setRefreshKey] = useState(0);
  const [scoutingKey, setScoutingKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);
  // Scouting changes what this club may see of a player, so every list is
  // fetched again, not only the points left.
  const afterScouting = useCallback(() => {
    setScoutingKey((key) => key + 1);
    refresh();
  }, [refresh]);
  // The Waivers and Signings lists open the shared player window.
  useBaseballScoutingChange(afterScouting);

  // Rounds move when the commissioner advances them (in season, with the
  // game week), and the timestamp says so.
  const roundKey = `${clock.unit}-${clock.now}`;
  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    setOffersError(null);
    setBoardError(null);
    BaseballService.GetFAMyOffers(orgId, leagueYearId)
      .then((response) => {
        if (!current) return;
        setOffers(response.offers ?? []);
        setBudget(response.budget);
      })
      .catch((cause: unknown) => {
        console.error(`Free agency: offers for org ${orgId} failed to load`, cause);
        if (current) setOffersError(LOAD_ERROR);
      })
      .finally(() => {
        if (current) setOffersLoading(false);
      });
    BaseballService.GetAuctionBoard(leagueYearId, orgId)
      .then((response) => {
        if (current) setBoard(response ?? []);
      })
      .catch((cause: unknown) => {
        console.error("Free agency: auction board failed to load", cause);
        if (current) setBoardError(LOAD_ERROR);
      })
      .finally(() => {
        if (current) setBoardLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, refreshKey, roundKey]);

  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    BaseballService.GetScoutingBudget(orgId, leagueYearId)
      .then((response) => {
        if (current) setScouting(response);
      })
      .catch((cause: unknown) => {
        console.error(`Free agency: scouting budget for org ${orgId} failed`, cause);
        if (current) {
          enqueueSnackbar("Could not load your scouting points.", {
            variant: "error",
          });
        }
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, scoutingKey, enqueueSnackbar]);

  // ── Sections, on the banner. The page opens on the club's offers once it
  // has live ones, and on the market until then. ──
  const liveOffers = offers.filter(
    (offer) => offer.status === "active" && isLiveStage(offer.auction.phase),
  );
  const sections: ReadonlyArray<readonly [FASection, string]> = [
    ["offers", liveOffers.length ? `My offers (${liveOffers.length})` : "My offers"],
    ["market", "Auctions"],
    ["sign", "Sign now"],
    ["waivers", "Waivers"],
    ["signings", "Signings"],
  ];
  // Decided once, when the offers first arrive: a first offer made from the
  // market must not move the user off it.
  const [landing, setLanding] = useState<FASection | null>(null);
  const hasLiveOffers = liveOffers.length > 0;
  useEffect(() => {
    if (!offersLoading && landing === null) {
      setLanding(hasLiveOffers ? "offers" : "market");
    }
  }, [offersLoading, hasLiveOffers, landing]);
  const [section, setSection] = useSportSectionTab(sections, landing ?? "market");

  // ── Player window (free agency context, so it can lead to an offer) ──
  const playerModal = useModal();
  const [playerId, setPlayerId] = useState(0);
  const openPlayer = (id: number) => {
    setPlayerId(id);
    playerModal.handleOpenModal();
  };

  // ── Offer form ──
  const offerModal = useModal();
  const [offerEntry, setOfferEntry] = useState<AuctionBoardEntry | null>(null);
  const openOffer = (entry: AuctionBoardEntry) => {
    setOfferEntry(entry);
    offerModal.handleOpenModal();
  };
  const openOfferForAuction = (auctionId: number) => {
    const entry = board.find((candidate) => candidate.auction_id === auctionId);
    if (!entry) {
      enqueueSnackbar(
        "That auction is no longer open. The list has been refreshed.",
        { variant: "info" },
      );
      refresh();
      return;
    }
    openOffer(entry);
  };
  const openOfferFromDetail = (detail: FAPlayerDetailResponse) => {
    playerModal.handleCloseModal();
    if (detail.auction) openOfferForAuction(detail.auction.auction_id);
  };
  // Changing an offer releases what it already holds, so that counts as
  // cash the new version may use.
  const ownHold = offerEntry
    ? (offers.find(
        (offer) =>
          offer.auction_id === offerEntry.auction_id &&
          offer.status === "active",
      )?.commitment ?? 0)
    : 0;

  // ── Sign form, for players who sign at a set price ──
  const signModal = useModal();
  const [signTarget, setSignTarget] = useState<FAPlayer | null>(null);
  const openSign = (player: FAPoolPlayer) => {
    setSignTarget(adaptFAPoolPlayer(player));
    signModal.handleOpenModal();
  };

  const noClub = !mlbOrganization;

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportBannerSections
          tabs={sections}
          value={section}
          onChange={setSection}
        />

        {/* Where free agency stands, and what the club can commit */}
        <SportPanel title={clock.label}>
          {clock.advances && (
            <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
              {clock.advances}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
            <SportFact label="Cash for signings">
              {budget ? formatMoney(budget.available) : "–"}
            </SportFact>
            <SportFact label="Held by your offers">
              <span
                title={
                  budget?.holds_first_salary
                    ? "Each active offer holds its bonus plus its first-season salary."
                    : "Each active offer holds its bonus."
                }
              >
                {budget ? formatMoney(budget.held) : "–"}
              </span>
            </SportFact>
            <SportFact label="Free to commit">
              <span
                className={
                  budget && budget.free < 0 ? "text-(--accent-error)" : ""
                }
              >
                {budget ? formatMoney(budget.free) : "–"}
              </span>
            </SportFact>
            <SportFact label="Scouting points">
              {scouting ? scouting.remaining_points : "–"}
            </SportFact>
          </div>
        </SportPanel>

        {noClub ? (
          <SportPanel>
            <p className="p-6 text-center text-sm text-(--text-muted)">
              Free agency is for MLB clubs. You do not run one.
            </p>
          </SportPanel>
        ) : landing === null && section === "market" && !offersError ? (
          // Which section the page opens on depends on the club's offers.
          <SportPanel>
            <SkeletonRows count={6} classes="p-2" />
          </SportPanel>
        ) : (
          <>
            {section === "offers" && (
              <FAMyOffers
                offers={offers}
                loading={offersLoading}
                error={offersError}
                clock={clock}
                onEdit={(offer) => openOfferForAuction(offer.auction_id)}
                onOpenPlayer={openPlayer}
                onBrowse={() => setSection("market")}
              />
            )}
            {section === "market" && (
              <FAMarketBoard
                entries={board}
                loading={boardLoading}
                error={boardError}
                clock={clock}
                onOffer={openOffer}
                onOpenPlayer={openPlayer}
              />
            )}
            {section === "sign" && (
              <FASignNowList
                orgId={orgId}
                leagueYearId={leagueYearId}
                refreshKey={refreshKey}
                onSign={openSign}
                onOpenPlayer={openPlayer}
              />
            )}
            {section === "waivers" && (
              <FAWaiverWire
                orgId={orgId}
                leagueYearId={leagueYearId}
                currentWeek={baseball_Timestamp?.Week ?? 0}
                refreshKey={refreshKey}
              />
            )}
            {section === "signings" && (
              <FAMarketDashboard
                leagueYearId={leagueYearId}
                refreshKey={refreshKey}
              />
            )}
          </>
        )}
      </div>

      {playerId > 0 && (
        <PlayerModal
          isOpen={playerModal.isModalOpen}
          onClose={playerModal.handleCloseModal}
          playerId={playerId}
          orgId={orgId}
          leagueYearId={leagueYearId}
          scoutingBudget={scouting}
          onBudgetChanged={afterScouting}
          league={league}
          onMakeOffer={openOfferFromDetail}
          context="freeAgency"
        />
      )}

      {offerEntry && (
        <FAOfferModal
          isOpen={offerModal.isModalOpen}
          onClose={offerModal.handleCloseModal}
          playerName={offerEntry.player_name}
          age={offerEntry.age}
          auctionId={offerEntry.auction_id}
          phase={offerEntry.phase}
          demand={{
            min_aav: String(offerEntry.min_aav),
            min_years: offerEntry.min_years,
            max_years: offerEntry.max_years,
            min_total_value: offerEntry.min_total_value,
            war: offerEntry.war,
            bonus_value_premium: offerEntry.bonus_value_premium,
            veteran_min_salary: offerEntry.veteran_min_salary,
          }}
          existingOffer={offerEntry.my_offer}
          orgId={orgId}
          leagueYearId={leagueYearId}
          gameWeekId={gameWeekId}
          currentWeek={clock.now}
          availableBudget={budget ? cashForOffer(budget.free, ownHold) : null}
          holdsFirstSalary={budget?.holds_first_salary ?? true}
          onSuccess={refresh}
        />
      )}

      {signTarget && (
        <FASignModal
          isOpen={signModal.isModalOpen}
          onClose={signModal.handleCloseModal}
          player={signTarget}
          orgId={orgId}
          leagueYearId={leagueYearId}
          gameWeekId={gameWeekId}
          availableBudget={budget?.available ?? null}
          onSuccess={refresh}
        />
      )}
    </PageContainer>
  );
};

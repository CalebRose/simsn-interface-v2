import { FC } from "react";
import {
  ifaOfferBlock,
  ifaPhaseNote,
  ifaPhaseWeeksLeft,
} from "../../../../_utility/baseballIFA";
import {
  IFAAuctionEntry,
  IFAOrgOffer,
  IFARules,
  IFAState,
} from "../../../../models/baseball/baseballIFAModels";
import { Rating } from "../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { SportButton, SportChip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";
import { IFAMoney, IFAPhaseChip, IFAStars } from "./ifaDisplay";
import { IFAOfferTarget } from "./IFAOfferModal";

const DEFAULT_PHASE_WEEKS = 3;

/** Weeks left in a phase, or null when the API did not say when it began. */
const weeksLeft = (
  phaseStartedWeek: number | undefined,
  state: IFAState,
  rules: IFARules | undefined,
): number | null =>
  phaseStartedWeek === undefined
    ? null
    : ifaPhaseWeeksLeft(
        phaseStartedWeek,
        state.current_week,
        rules?.phase_duration_weeks ?? DEFAULT_PHASE_WEEKS,
      );

interface IFAAuctionsProps {
  state: IFAState;
  rules: IFARules | undefined;
  auctions: IFAAuctionEntry[];
  onOffer: (target: IFAOfferTarget) => void;
}

/** Every prospect clubs are bidding on now, and where each auction stands. */
export const IFAAuctions: FC<IFAAuctionsProps> = ({
  state,
  rules,
  auctions,
  onOffer,
}) => (
  <SportPanel title={`Live auctions · ${auctions.length}`}>
    {auctions.length === 0 ? (
      <SportEmpty>
        {state.status === "active"
          ? "No auctions are running. An auction opens when a club makes the first offer on a prospect."
          : state.status === "pending"
            ? "Auctions start when the signing window opens."
            : "The signing window has closed."}
      </SportEmpty>
    ) : (
      <>
        <div className="overflow-x-auto">
          <table data-keep-table className={`${sportTableClass} min-w-[860px]`}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
                <th scope="col" className={sportCell}>Stars</th>
                <th scope="col" className={sportCell}>Pos</th>
                <th scope="col" className={`${sportCell} text-right`}>Age</th>
                <th scope="col" className={`${sportCell} text-right`} title="Overall, as your scouts see it">Ovr</th>
                <th scope="col" className={`${sportCell} text-right`}>Slot value</th>
                <th scope="col" className={sportCell}>Stage</th>
                <th scope="col" className={sportCell} title="Clubs bidding. Their offers are never shown.">
                  Bidding
                </th>
                <th scope="col" className={sportCell}>Your offer</th>
              </tr>
            </thead>
            <tbody>
              {auctions.map((auction) => {
                const name = `${auction.bio.firstname} ${auction.bio.lastname}`;
                const left = weeksLeft(auction.phase_started_week, state, rules);
                const myStatus = auction.my_offer_status ?? auction.my_offer?.status ?? null;
                const block = ifaOfferBlock(state.status, auction.phase, myStatus);
                const others = auction.competitors.length;
                return (
                  <tr key={auction.auction_id} className={sportRowClass}>
                    <td className={`${sportCell} ${sportStickyCell}`}>
                      <BaseballPlayerLink playerId={auction.player_id} name={name} />
                    </td>
                    <td className={sportCell}>
                      <IFAStars stars={auction.star_rating} />
                    </td>
                    <td className={sportCell}>
                      {auction.listed_position ?? (auction.bio.ptype === "Pitcher" ? "P" : "–")}
                    </td>
                    <td className={sportNum}>{auction.bio.age}</td>
                    <td className={sportNum}>
                      <Rating
                        value={auction.displayovr ?? null}
                        estimated={!auction.visibility_context?.attributes_precise}
                      />
                    </td>
                    <td className={sportNum}>
                      <IFAMoney amount={auction.slot_value} />
                    </td>
                    <td className={sportCell}>
                      <span className="inline-flex items-center gap-1.5">
                        <IFAPhaseChip
                          phase={auction.phase}
                          title={
                            left === null
                              ? undefined
                              : ifaPhaseNote(auction.phase, left, auction.active_offers)
                          }
                        />
                        {left !== null &&
                          !(auction.phase === "open" && auction.active_offers === 0) && (
                            <span className="text-xs text-(--text-muted)">
                              {left} wk left
                            </span>
                          )}
                      </span>
                    </td>
                    <td className={`${sportCell} text-(--text-muted)`}>
                      {others === 0 ? (auction.my_offer ? "Only you" : "Nobody yet") : auction.competitors.join(", ")}
                    </td>
                    <td className={sportCell}>
                      <span className="inline-flex items-center gap-2">
                        {auction.my_offer ? (
                          <IFAMoney amount={auction.my_offer.bonus} />
                        ) : myStatus === "outbid" ? (
                          <SportChip>Out</SportChip>
                        ) : null}
                        {block === null ? (
                          <SportButton
                            size="xs"
                            variant={auction.my_offer ? "secondary" : "primary"}
                            onClick={() =>
                              onOffer({
                                playerId: auction.player_id,
                                playerName: name,
                                starRating: auction.star_rating,
                                slotValue: auction.slot_value,
                                auctionId: auction.auction_id,
                                phase: auction.phase,
                                myBonus: auction.my_offer?.bonus ?? null,
                              })
                            }
                          >
                            {auction.my_offer ? "Change" : "Offer"}
                          </SportButton>
                        ) : (
                          !auction.my_offer &&
                          myStatus !== "outbid" && (
                            <span className="text-xs text-(--text-muted)" title={block}>
                              Closed to new clubs
                            </span>
                          )
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
          An auction is Open to every club for{" "}
          {rules?.phase_duration_weeks ?? DEFAULT_PHASE_WEEKS} weeks from its
          first offer, then Listening (clubs already in can raise), then Final
          offers (top three only). The best offer at the end signs him.
        </p>
      </>
    )}
  </SportPanel>
);

const OFFER_STANDING: Record<string, string> = {
  active: "In the running",
  outbid: "Out: not in the top three",
  withdrawn: "Withdrawn",
  won: "Signed with you",
  lost: "Signed elsewhere",
  failed: "Won, but the signing could not be completed",
};

interface IFAMyOffersProps {
  state: IFAState;
  rules: IFARules | undefined;
  offers: IFAOrgOffer[];
  onOffer: (target: IFAOfferTarget) => void;
}

/** Every offer the club has made this window: live ones first, then how the rest ended. */
export const IFAMyOffers: FC<IFAMyOffersProps> = ({ state, rules, offers, onOffer }) => {
  const live = (offer: IFAOrgOffer) =>
    offer.status === "active" &&
    offer.auction_phase !== "completed" &&
    offer.auction_phase !== "expired";
  const sorted = [...offers].sort(
    (a, b) => Number(live(b)) - Number(live(a)) || b.bonus - a.bonus,
  );
  const liveCount = offers.filter(live).length;
  return (
    <SportPanel title={`Your offers · ${liveCount} live`}>
      {sorted.length === 0 ? (
        <SportEmpty>
          {state.status === "pending"
            ? "You can make offers once the signing window opens."
            : "You have made no offers this window. Find players under Prospects."}
        </SportEmpty>
      ) : (
        <div className="overflow-x-auto">
          <table data-keep-table className={`${sportTableClass} min-w-[760px]`}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
                <th scope="col" className={sportCell}>Stars</th>
                <th scope="col" className={`${sportCell} text-right`}>Age</th>
                <th scope="col" className={`${sportCell} text-right`}>Your bonus</th>
                <th scope="col" className={`${sportCell} text-right`}>Slot value</th>
                <th scope="col" className={sportCell}>Stage</th>
                <th scope="col" className={sportCell}>Rivals</th>
                <th scope="col" className={sportCell}>Standing</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((offer) => {
                const isLive = live(offer);
                const left = weeksLeft(offer.phase_started_week, state, rules);
                const block = isLive
                  ? ifaOfferBlock(state.status, offer.auction_phase, offer.status)
                  : "over";
                return (
                  <tr key={offer.offer_id} className={sportRowClass}>
                    <td className={`${sportCell} ${sportStickyCell}`}>
                      <BaseballPlayerLink playerId={offer.player_id} name={offer.player_name} />
                    </td>
                    <td className={sportCell}>
                      <IFAStars stars={offer.star_rating} />
                    </td>
                    <td className={sportNum}>{offer.age}</td>
                    <td className={`${sportNum} font-semibold`}>
                      <IFAMoney amount={offer.bonus} />
                    </td>
                    <td className={sportNum}>
                      <IFAMoney amount={offer.slot_value} />
                    </td>
                    <td className={sportCell}>
                      <span className="inline-flex items-center gap-1.5">
                        <IFAPhaseChip phase={offer.auction_phase} />
                        {isLive && left !== null && (
                          <span className="text-xs text-(--text-muted)">{left} wk left</span>
                        )}
                      </span>
                    </td>
                    <td className={`${sportCell} text-(--text-muted)`}>
                      {offer.competitors?.length ? offer.competitors.join(", ") : "–"}
                    </td>
                    <td className={sportCell}>
                      <span className="inline-flex items-center gap-2">
                        <span className={isLive ? "" : "text-(--text-muted)"}>
                          {offer.status === "lost" && offer.signed_with
                            ? `Signed with ${offer.signed_with}`
                            : (OFFER_STANDING[offer.status] ?? offer.status)}
                        </span>
                        {block === null && (
                          <SportButton
                            size="xs"
                            variant="secondary"
                            onClick={() =>
                              onOffer({
                                playerId: offer.player_id,
                                playerName: offer.player_name,
                                starRating: offer.star_rating,
                                slotValue: offer.slot_value,
                                auctionId: offer.auction_id,
                                phase: offer.auction_phase,
                                myBonus: offer.bonus,
                              })
                            }
                          >
                            Change
                          </SportButton>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SportPanel>
  );
};

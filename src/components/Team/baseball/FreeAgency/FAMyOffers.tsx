import { FC } from "react";
import { FAMyOffer } from "../../../../models/baseball/baseballFreeAgencyModels";
import {
  FAClock,
  FAOfferGroup,
  FA_LEVEL_LABELS,
  FA_OFFER_GROUPS,
  marketAction,
  nextAdvanceNote,
  offerGroup,
  offerOutcomeNote,
} from "../../../../_utility/baseballFreeAgency";
import {
  formatMoney,
  formatMoneyCompact,
} from "../../../../_utility/baseballMoney";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";
import { FAOfferStatusChip, FAStageStepper } from "./FAStage";

interface FAMyOffersProps {
  offers: FAMyOffer[];
  loading: boolean;
  error: string | null;
  clock: FAClock;
  /** Opens the offer form to change or raise an offer. */
  onEdit: (offer: FAMyOffer) => void;
  onOpenPlayer: (playerId: number) => void;
  /** Takes the user to the auction market. */
  onBrowse: () => void;
}

const valuePerYear = (offer: FAMyOffer) =>
  offer.offer_value / Math.max(offer.years, 1);

const OfferRows: FC<{
  offers: FAMyOffer[];
  live: boolean;
  clock: FAClock;
  onEdit: (offer: FAMyOffer) => void;
  onOpenPlayer: (playerId: number) => void;
}> = ({ offers, live, clock, onEdit, onOpenPlayer }) => (
  <div className="overflow-x-auto">
    <table data-keep-table className={`${sportTableClass} min-w-[820px]`}>
      <thead className={sportHeadClass}>
        <tr>
          <th scope="col" className={sportCell}>
            Player
          </th>
          <th scope="col" className={`${sportCell} text-right`}>
            Age
          </th>
          <th
            scope="col"
            className={`${sportCell} text-right`}
            title="Your offer as he values it, per year: salaries plus the bonus at its premium"
          >
            Your value / yr
          </th>
          <th
            scope="col"
            className={`${sportCell} text-right`}
            title="The value per year he will accept"
          >
            His ask / yr
          </th>
          <th scope="col" className={sportCell}>
            Terms
          </th>
          {live ? (
            <>
              <th scope="col" className={sportCell}>
                Stage
              </th>
              <th
                scope="col"
                className={sportCell}
                title="Rival clubs still bidding. Amounts are never shown."
              >
                Rivals
              </th>
              <th
                scope="col"
                className={`${sportCell} text-right`}
                title="Cash this offer holds while it is active"
              >
                Holds
              </th>
              <th scope="col" className={`${sportCell} text-right`}>
                Action
              </th>
            </>
          ) : (
            <th scope="col" className={sportCell}>
              Outcome
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {offers.map((offer) => {
          const action = marketAction(
            offer.auction.phase,
            offer.status,
            offer.auction.competing_teams.length + 1,
          );
          const perYear = valuePerYear(offer);
          const meetsAsk = perYear >= offer.auction.min_aav;
          return (
            <tr key={offer.offer_id} className={sportRowClass}>
              <td className={`${sportCell} ${sportStickyCell}`}>
                <BaseballPlayerLink
                  playerId={offer.player_id}
                  name={offer.player_name}
                  onOpen={onOpenPlayer}
                />
              </td>
              <td className={sportNum}>{offer.age}</td>
              <td
                className={`${sportNum} font-semibold`}
                title={formatMoney(Math.round(perYear))}
              >
                {formatMoneyCompact(perYear)}
              </td>
              <td
                className={`${sportNum} ${live && !meetsAsk ? "text-(--accent-error)" : "text-(--text-muted)"}`}
                title={
                  live && !meetsAsk
                    ? "His ask has moved above your offer."
                    : formatMoney(offer.auction.min_aav)
                }
              >
                {formatMoneyCompact(offer.auction.min_aav)}
              </td>
              <td className={sportCell}>
                {offer.years} yr · {formatMoneyCompact(offer.total_value)} cash
                {offer.bonus > 0 && (
                  <span className="text-(--text-muted)">
                    {" "}
                    ({formatMoneyCompact(offer.bonus)} bonus)
                  </span>
                )}
                <span className="text-(--text-muted)">
                  {" "}
                  · {FA_LEVEL_LABELS[offer.level_id] ?? `Level ${offer.level_id}`}
                </span>
              </td>
              {live ? (
                <>
                  <td className={sportCell}>
                    <FAStageStepper phase={offer.auction.phase} />
                    <div className="mt-0.5 text-[0.7rem] text-(--text-muted)">
                      {nextAdvanceNote(
                        {
                          phase: offer.auction.phase,
                          offerCount: offer.auction.competing_teams.length + 1,
                          phaseStartedWeek: offer.auction.phase_started_week,
                        },
                        clock,
                      )}
                    </div>
                  </td>
                  <td className={sportCell}>
                    {offer.auction.competing_teams.length === 0 ? (
                      <span className="text-(--text-muted)">Only you</span>
                    ) : (
                      <>
                        <span className="font-semibold tabular-nums">
                          {offer.auction.competing_teams.length}
                        </span>{" "}
                        <span className="text-xs text-(--text-muted)">
                          {offer.auction.competing_teams.join(", ")}
                        </span>
                      </>
                    )}
                  </td>
                  <td
                    className={sportNum}
                    title={formatMoney(offer.commitment)}
                  >
                    {formatMoneyCompact(offer.commitment)}
                  </td>
                  <td className={`${sportCell} text-right`}>
                    {action.kind !== "none" && (
                      <SportButton
                        size="xs"
                        variant={action.kind === "raise" ? "primary" : "secondary"}
                        title={action.note}
                        onClick={() => onEdit(offer)}
                      >
                        {action.label}
                      </SportButton>
                    )}
                  </td>
                </>
              ) : (
                <td className={`${sportCell} whitespace-normal`}>
                  <span className="mr-1.5">
                    <FAOfferStatusChip status={offer.status} />
                  </span>
                  <span className="text-(--text-muted)">
                    {offerOutcomeNote(
                      offer.status,
                      offer.auction.signed_with,
                      offer.fail_reason,
                    )}
                  </span>
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

/**
 * The club's offers, grouped by what it has to do about them: the final
 * three first, then listening, then open, then what was signed or lost.
 */
export const FAMyOffers: FC<FAMyOffersProps> = ({
  offers,
  loading,
  error,
  clock,
  onEdit,
  onOpenPlayer,
  onBrowse,
}) => {
  const grouped = new Map<FAOfferGroup, FAMyOffer[]>();
  for (const offer of offers) {
    const group = offerGroup(offer.status, offer.auction.phase);
    grouped.set(group, [...(grouped.get(group) ?? []), offer]);
  }
  return (
    <SportLoad loading={loading} error={error} rows={5}>
      {offers.length === 0 ? (
        <SportPanel title="My offers">
          <SportEmpty>
            You have not made an offer yet.
            <div className="mt-3">
              <SportButton size="sm" onClick={onBrowse}>
                Browse the auction market
              </SportButton>
            </div>
          </SportEmpty>
        </SportPanel>
      ) : (
        <div className="flex flex-col gap-2">
          {FA_OFFER_GROUPS.map(([group, title, note]) => {
            const rows = grouped.get(group);
            if (!rows?.length) return null;
            const live = group !== "out" && group !== "signed";
            return (
              <SportPanel key={group} title={`${title} · ${rows.length}`}>
                {note && (
                  <p className="px-3 pb-1 text-left text-xs text-(--text-muted)">
                    {note}
                  </p>
                )}
                <OfferRows
                  offers={rows}
                  live={live}
                  clock={clock}
                  onEdit={onEdit}
                  onOpenPlayer={onOpenPlayer}
                />
              </SportPanel>
            );
          })}
        </div>
      )}
    </SportLoad>
  );
};

import { FC } from "react";
import { COLLEGE_SEASONS, seasonsLeft } from "../../../../../_utility/baseballClass";
import { getClassYear } from "../../../../../_utility/baseballHelpers";
import { formatMoney } from "../../../../../_utility/baseballMoney";
import type { FAPlayerDetailResponse } from "../../../../../models/baseball/baseballFreeAgencyModels";
import type { PlayerContract } from "../../../../../models/baseball/baseballModels";
import { SportChip } from "../../../../Common/SportKit";
import { SportFact } from "../../../../Common/SportTable";
import { ContractShares } from "../../Trades/ContractShares";
import { PlayerNote, PlayerPanel } from "../sections/playerPanels";

interface ContractTabProps {
  contract?: PlayerContract | null;
  isCollege: boolean;
  faDetail?: FAPlayerDetailResponse | null;
  /** Given for a pro player under contract, to show who pays his salary. */
  playerId?: number;
}

const factGrid = "grid grid-cols-2 gap-3 sm:grid-cols-4";

const CurrentContract: FC<{ contract: PlayerContract }> = ({ contract }) => {
  const salary = contract.current_year_detail?.base_salary;
  return (
    <PlayerPanel title="Current contract">
      <div className={factGrid}>
        <SportFact label="Term">
          Year {contract.current_year} of {contract.years}
        </SportFact>
        <SportFact label="Salary this year">
          {salary != null ? formatMoney(salary) : "–"}
        </SportFact>
        {contract.bonus > 0 && (
          <SportFact label="Signing bonus">{formatMoney(contract.bonus)}</SportFact>
        )}
        {contract.is_extension && <SportFact label="Kind">Extension</SportFact>}
        {contract.on_ir && <SportFact label="Roster">On the injured list</SportFact>}
      </div>
    </PlayerPanel>
  );
};

/**
 * What a player is signed for. A college player has eligibility instead; a
 * free agent also shows what he is asking, his past deals and his auction.
 */
export const ContractTab: FC<ContractTabProps> = ({ contract, isCollege, faDetail, playerId }) => {
  const market =
    faDetail && (faDetail.demand || faDetail.contract_history?.length || faDetail.auction)
      ? faDetail
      : null;

  if (isCollege) {
    if (!contract) {
      return (
        <PlayerPanel>
          <PlayerNote>He is not on a college roster.</PlayerNote>
        </PlayerPanel>
      );
    }
    return (
      <PlayerPanel title="Eligibility">
        <div className={factGrid}>
          <SportFact label="Class">{getClassYear(contract).label || "–"}</SportFact>
          <SportFact label="Seasons left">
            {seasonsLeft(contract.years, contract.current_year)} of {COLLEGE_SEASONS}, this one
            included
          </SportFact>
        </div>
      </PlayerPanel>
    );
  }

  if (!contract && !market) {
    return (
      <PlayerPanel>
        <PlayerNote>He is not under contract.</PlayerNote>
      </PlayerPanel>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {contract && <CurrentContract contract={contract} />}
      {/* Draws itself only when more than one club pays his salary. */}
      {contract && !market && playerId ? <ContractShares playerId={playerId} /> : null}

      {market?.demand && (
        <PlayerPanel title="What he is asking">
          <div className={factGrid}>
            <SportFact label="At least, a year">{formatMoney(Number(market.demand.min_aav))}</SportFact>
            <SportFact label="Years">
              {market.demand.min_years} to {market.demand.max_years ?? 5}
            </SportFact>
            <SportFact label="WAR last season">{market.demand.war}</SportFact>
          </div>
        </PlayerPanel>
      )}

      {market && market.contract_history?.length > 0 && (
        <PlayerPanel title="Past contracts">
          <ul className="flex flex-col gap-1 text-sm">
            {market.contract_history.map((deal, index) => (
              <li key={index}>
                <span className="font-semibold">{deal.org}</span>, signed {deal.signed_year}:{" "}
                {deal.years} {deal.years === 1 ? "year" : "years"} at {formatMoney(deal.salary)} a year
                {deal.bonus > 0 ? `, ${formatMoney(deal.bonus)} bonus` : ""}
                {deal.is_extension ? " (extension)" : ""}
                {deal.is_buyout ? " (bought out)" : ""}
              </li>
            ))}
          </ul>
        </PlayerPanel>
      )}

      {market?.auction && (
        <PlayerPanel title="Auction" aside={<SportChip>{market.auction.phase}</SportChip>}>
          <div className={factGrid}>
            <SportFact label="Offers">{market.auction.offer_count}</SportFact>
            <SportFact label="Clubs bidding">
              {market.auction.competing_teams.join(", ") || "–"}
            </SportFact>
            <SportFact label="Your offer">
              {market.auction.my_offer
                ? `${market.auction.my_offer.years} yr, ${formatMoney(market.auction.my_offer.aav)} a year`
                : "None"}
            </SportFact>
          </div>
        </PlayerPanel>
      )}
    </div>
  );
};

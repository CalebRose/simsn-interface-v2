import { FC } from "react";
import { formatMoney } from "../../../../../_utility/baseballMoney";
import { statText } from "../../../../../_utility/baseballStats";
import type { FAPlayerDetailResponse } from "../../../../../models/baseball/baseballFreeAgencyModels";
import { SportButton, SportChip } from "../../../../Common/SportKit";
import { SportFact } from "../../../../Common/SportTable";
import { SCOUTING_ACTION_COSTS } from "../../../../../_utility/baseballHelpers";
import { PlayerNote, PlayerPanel, PrecisionNote } from "./playerPanels";

type ScoutAction = "pro_attrs_precise" | "pro_potential_precise";

interface FreeAgencyInfoProps {
  faDetail: FAPlayerDetailResponse;
  scoutingAction: string | null;
  onScoutFA: (actionType: ScoutAction) => void;
}

const wordsOf = (key: string): string =>
  key.replace(/_(display|pot)$/, "").replace(/_/g, " ");

/**
 * A free agent from his free agency record alone, shown while (or if) his
 * scouting view has not arrived: ratings, last season, what he is asking.
 */
export const FreeAgencyInfo: FC<FreeAgencyInfoProps> = ({ faDetail, scoutingAction, onScoutFA }) => {
  const { ratings, potentials, scouting, stats_summary, demand, contract_history, auction } = faDetail;
  const block = (
    title: string,
    values: Record<string, string | number | null>,
    precise: boolean,
    action: ScoutAction,
  ) => (
    <PlayerPanel title={title} aside={<PrecisionNote precise={precise} />}>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
        {Object.entries(values).map(([key, value]) => (
          <div key={key} className="flex justify-between">
            <dt className="capitalize text-(--text-muted)">{wordsOf(key)}</dt>
            <dd className="font-semibold tabular-nums">{value ?? "?"}</dd>
          </div>
        ))}
      </dl>
      {scouting.available_actions.includes(action) && (
        <div className="mt-2">
          <SportButton
            size="xs"
            variant="secondary"
            disabled={scoutingAction !== null}
            onClick={() => onScoutFA(action)}
          >
            {scoutingAction === action
              ? "Scouting…"
              : `Scout for precise values · ${SCOUTING_ACTION_COSTS[action] ?? "?"} points`}
          </SportButton>
        </div>
      )}
    </PlayerPanel>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {block("Ratings", ratings, scouting.attrs_precise, "pro_attrs_precise")}
        {block("Potential", potentials, scouting.pots_precise, "pro_potential_precise")}
      </div>

      {(stats_summary.batting || stats_summary.pitching) && (
        <PlayerPanel title="Last season">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {stats_summary.batting && (
              <>
                <SportFact label="AVG">{statText(stats_summary.batting.avg)}</SportFact>
                <SportFact label="HR">{stats_summary.batting.hr}</SportFact>
                <SportFact label="H">{stats_summary.batting.hits}</SportFact>
                <SportFact label="BB">{stats_summary.batting.walks}</SportFact>
                <SportFact label="AB">{stats_summary.batting.ab}</SportFact>
                <SportFact label="SB">{stats_summary.batting.sb}</SportFact>
              </>
            )}
            {stats_summary.pitching && (
              <>
                <SportFact label="ERA">{stats_summary.pitching.era}</SportFact>
                <SportFact label="W-L">
                  {stats_summary.pitching.wins}-{stats_summary.pitching.losses}
                </SportFact>
                <SportFact label="IP">{stats_summary.pitching.ip}</SportFact>
                <SportFact label="SO">{stats_summary.pitching.so}</SportFact>
                <SportFact label="BB">{stats_summary.pitching.bb}</SportFact>
                <SportFact label="WHIP">{stats_summary.pitching.whip}</SportFact>
              </>
            )}
          </div>
        </PlayerPanel>
      )}

      {demand && (
        <PlayerPanel title="What he is asking">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <SportFact label="At least, a year">{formatMoney(Number(demand.min_aav))}</SportFact>
            <SportFact label="Years">
              {demand.min_years} to {demand.max_years ?? 5}
            </SportFact>
            <SportFact label="WAR last season">{demand.war}</SportFact>
          </div>
        </PlayerPanel>
      )}

      {contract_history.length > 0 && (
        <PlayerPanel title="Past contracts">
          <ul className="flex flex-col gap-1 text-sm">
            {contract_history.map((deal, index) => (
              <li key={index}>
                <span className="font-semibold">{deal.org}</span>, signed {deal.signed_year}:{" "}
                {deal.years} {deal.years === 1 ? "year" : "years"} at {formatMoney(deal.salary)} a
                year{deal.is_extension ? " (extension)" : ""}
              </li>
            ))}
          </ul>
        </PlayerPanel>
      )}

      {auction && (
        <PlayerPanel title="Auction" aside={<SportChip>{auction.phase}</SportChip>}>
          {auction.my_offer ? (
            <PlayerNote>
              {auction.offer_count} {auction.offer_count === 1 ? "offer" : "offers"}. Yours:{" "}
              {auction.my_offer.years} yr, {formatMoney(auction.my_offer.aav)} a year.
            </PlayerNote>
          ) : (
            <PlayerNote>
              {auction.offer_count} {auction.offer_count === 1 ? "offer" : "offers"}. You have not
              made one.
            </PlayerNote>
          )}
        </PlayerPanel>
      )}
    </div>
  );
};

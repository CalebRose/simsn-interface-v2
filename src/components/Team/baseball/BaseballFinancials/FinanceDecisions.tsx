import { FC, useState } from "react";
import { ContractOverviewWithDemand } from "../../../../models/baseball/baseballFreeAgencyModels";
import { OutlookPlayer } from "../../../../models/baseball/baseballFinanceOutlookModels";
import {
  CONTRACT_DECISIONS,
  ContractDecision,
  contractDecision,
} from "../../../../_utility/baseballFinances";
import { RATING_LEVEL_NAMES } from "../../../../_utility/baseballFreeAgency";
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

// Groups a coach has nothing to do about start closed.
const CLOSED_BY_DEFAULT: ContractDecision[] = ["minor_renewal", "under_contract"];

interface FinanceDecisionsProps {
  contracts: ContractOverviewWithDemand[];
  loading: boolean;
  error: string | null;
  /** The season these contracts are in. */
  currentYear: number;
  /** Each player's projected costs, when the outlook is available. */
  outlookPlayers: Map<number, OutlookPlayer> | null;
  /** Opens the extension form; absent when viewing another club. */
  onExtend?: (contract: ContractOverviewWithDemand) => void;
}

/**
 * Every contract by what happens to it when the season ends, the ones that
 * need a decision first.
 */
export const FinanceDecisions: FC<FinanceDecisionsProps> = ({
  contracts,
  loading,
  error,
  currentYear,
  outlookPlayers,
  onExtend,
}) => {
  const [open, setOpen] = useState<Set<ContractDecision>>(
    () =>
      new Set(
        CONTRACT_DECISIONS.map(([key]) => key).filter(
          (key) => !CLOSED_BY_DEFAULT.includes(key),
        ),
      ),
  );
  const grouped = new Map<ContractDecision, ContractOverviewWithDemand[]>();
  for (const contract of contracts) {
    const decision = contractDecision(contract);
    grouped.set(decision, [...(grouped.get(decision) ?? []), contract]);
  }
  const toggle = (key: ContractDecision) => {
    const next = new Set(open);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setOpen(next);
  };

  return (
    <SportLoad loading={loading} error={error} rows={8}>
      {contracts.length === 0 ? (
        <SportPanel>
          <SportEmpty>This club has no players under contract.</SportEmpty>
        </SportPanel>
      ) : (
        <div className="flex flex-col gap-2">
          <SportPanel>
            <p className="px-3 py-3 text-left text-sm text-(--text-muted)">
              What happens to each contract when the {currentYear} season
              ends. A player&apos;s stage depends on his MLB service time: he
              earns a year for each season he finishes on the MLB roster,
              reaches arbitration at three and free agency at six.
            </p>
          </SportPanel>
          {CONTRACT_DECISIONS.map(([key, title, note]) => {
            const rows = (grouped.get(key) ?? []).sort(
              (a, b) => b.salary - a.salary || a.player_name.localeCompare(b.player_name),
            );
            if (rows.length === 0) return null;
            const shown = open.has(key);
            return (
              <SportPanel
                key={key}
                title={`${title} · ${rows.length}`}
                actions={
                  <SportButton
                    size="xs"
                    variant="secondary"
                    aria-expanded={shown}
                    onClick={() => toggle(key)}
                  >
                    {shown ? "Hide" : "Show"}
                  </SportButton>
                }
              >
                <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
                  {note}
                </p>
                {shown && (
                  <div className="max-h-[32rem] overflow-auto">
                    <table data-keep-table className={`${sportTableClass} min-w-[680px]`}>
                      <thead className={`${sportHeadClass} sticky top-0 z-[2] bg-(--sport-surface)`}>
                        <tr>
                          <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
                          <th scope="col" className={`${sportCell} text-right`}>Age</th>
                          <th scope="col" className={sportCell}>Level</th>
                          <th scope="col" className={`${sportCell} text-right`} title="MLB service years">Svc</th>
                          <th scope="col" className={`${sportCell} text-right`}>{currentYear} salary</th>
                          <th scope="col" className={sportCell}>Contract</th>
                          <th scope="col" className={`${sportCell} text-right`} title={`What he is projected to cost in ${currentYear + 1}`}>
                            {currentYear + 1}
                          </th>
                          <th scope="col" className={sportCell} title="The last season he is the club's before free agency">
                            Free agent after
                          </th>
                          {key === "extend" && onExtend && (
                            <th scope="col" className={`${sportCell} text-right`}>Action</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((contract) => {
                          const projected = outlookPlayers?.get(contract.player_id);
                          const next = projected?.seasons.find(
                            (season) => season.league_year === currentYear + 1,
                          );
                          return (
                            <tr key={contract.contract_id} className={sportRowClass}>
                              <td className={`${sportCell} ${sportStickyCell}`}>
                                <BaseballPlayerLink
                                  playerId={contract.player_id}
                                  name={contract.player_name}
                                />
                                {contract.on_ir && (
                                  <span className="ml-1.5 text-xs font-semibold text-(--accent-error)">
                                    IL
                                  </span>
                                )}
                              </td>
                              <td className={sportNum}>{contract.age}</td>
                              <td className={`${sportCell} text-(--text-muted)`}>
                                {RATING_LEVEL_NAMES[contract.current_level] ?? contract.current_level}
                              </td>
                              <td className={sportNum}>{contract.mlb_service_years}</td>
                              <td className={sportNum} title={formatMoney(contract.salary)}>
                                {formatMoneyCompact(contract.salary)}
                              </td>
                              <td className={`${sportCell} text-(--text-muted)`}>
                                Year {contract.current_year} of {contract.years}
                              </td>
                              <td className={`${sportNum} text-(--text-muted)`}>
                                {!projected
                                  ? "–"
                                  : !next
                                    ? projected.free_agent_after !== null &&
                                      projected.free_agent_after <= currentYear
                                      ? "Free agent"
                                      : "–"
                                    : next.amount === null
                                      ? "?"
                                      : `${next.kind === "committed" ? "" : "~"}${formatMoneyCompact(next.amount)}`}
                              </td>
                              <td className={`${sportCell} text-(--text-muted)`}>
                                {projected?.free_agent_after ?? "–"}
                              </td>
                              {key === "extend" && onExtend && (
                                <td className={`${sportCell} text-right`}>
                                  <SportButton
                                    size="xs"
                                    onClick={() => onExtend(contract)}
                                    title={
                                      contract.demand?.min_aav
                                        ? `He asks about ${formatMoney(Number(contract.demand.min_aav))} a year for at least ${contract.demand.min_years} years`
                                        : "Open his ask and make an offer"
                                    }
                                  >
                                    Extend
                                  </SportButton>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </SportPanel>
            );
          })}
        </div>
      )}
    </SportLoad>
  );
};

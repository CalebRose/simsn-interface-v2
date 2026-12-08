import { FC, useEffect, useState } from "react";
import { BaseballService } from "../../../../_services/baseballService";
import { MarketSummary } from "../../../../models/baseball/baseballFreeAgencyModels";
import { signingDate } from "../../../../_utility/baseballFreeAgency";
import {
  formatMoney,
  formatMoneyCompact,
} from "../../../../_utility/baseballMoney";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";

interface FAMarketDashboardProps {
  leagueYearId: number;
  /** Changes when the figures should be fetched again. */
  refreshKey: number;
}

const SOURCE_LABELS: Record<string, string> = {
  fa_auction: "Auction",
  direct_signing: "Signed at price",
  extension: "Extension",
  arb_renewal: "Arbitration renewal",
};

const money = (value: string | number): string => {
  const amount = Number(value);
  return Number.isFinite(amount) ? formatMoney(amount) : "–";
};

/** What players have been signing for: the going rate and the latest deals. */
export const FAMarketDashboard: FC<FAMarketDashboardProps> = ({
  leagueYearId,
  refreshKey,
}) => {
  const [summary, setSummary] = useState<MarketSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!leagueYearId) return;
    let current = true;
    setLoading(true);
    setError(null);
    BaseballService.GetMarketSummary(leagueYearId)
      .then((response) => {
        if (current) setSummary(response);
      })
      .catch((cause: unknown) => {
        console.error("Free agency: market summary failed to load", cause);
        if (current) setError("The market figures could not be loaded. Try again in a moment.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [leagueYearId, refreshKey]);

  return (
    <SportLoad loading={loading} error={error} rows={6}>
      {summary && (
        <div className="flex flex-col gap-2">
          <SportPanel title="Going rate">
            <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-3 md:grid-cols-5">
              <SportFact label="Dollars per WAR">
                <span title="Asks are built from this: a player's WAR times the rate, adjusted for age.">
                  {money(summary.dollar_per_war)}
                </span>
              </SportFact>
              <SportFact label="Signings">{summary.total_signings}</SportFact>
              <SportFact label="Average length">
                {summary.avg_years.toFixed(1)} yr
              </SportFact>
              <SportFact label="Average per year">
                {money(summary.avg_aav)}
              </SportFact>
              <SportFact label="Average total">
                {money(summary.avg_total_value)}
              </SportFact>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-(--sport-divider) px-3 py-2 text-left text-sm">
              <span className="text-xs uppercase text-(--text-muted)">
                Signings by WAR
              </span>
              {Object.entries(summary.war_tiers).map(([tier, count]) => (
                <span key={tier} className="tabular-nums">
                  <span className="text-(--text-muted)">{tier}</span>{" "}
                  <span className="font-semibold">{count}</span>
                </span>
              ))}
            </div>
          </SportPanel>
          <SportPanel title="Latest signings">
            {summary.recent_signings.length === 0 ? (
              <SportEmpty>No signings yet this season.</SportEmpty>
            ) : (
              <div className="overflow-x-auto">
                <table data-keep-table className={`${sportTableClass} min-w-[720px]`}>
                  <thead className={sportHeadClass}>
                    <tr>
                      <th scope="col" className={sportCell} title="The real date the deal was signed">
                        Signed
                      </th>
                      <th scope="col" className={sportCell}>
                        Player
                      </th>
                      <th scope="col" className={`${sportCell} text-right`}>
                        Age
                      </th>
                      <th scope="col" className={`${sportCell} text-right`}>
                        WAR
                      </th>
                      <th scope="col" className={`${sportCell} text-right`}>
                        Years
                      </th>
                      <th scope="col" className={`${sportCell} text-right`}>
                        Per year
                      </th>
                      <th scope="col" className={`${sportCell} text-right`}>
                        Total
                      </th>
                      <th scope="col" className={sportCell}>
                        How
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.recent_signings.map((signing, index) => (
                      // A player can sign twice in a season, so his id alone
                      // is not a unique key.
                      <tr
                        key={`${signing.player_id}-${index}`}
                        className={sportRowClass}
                      >
                        <td
                          className={`${sportCell} whitespace-nowrap text-(--text-muted)`}
                          title={signingDate(signing.signed_at).full || undefined}
                        >
                          {signingDate(signing.signed_at).date || "–"}
                        </td>
                        <td className={sportCell}>
                          <BaseballPlayerLink
                            playerId={signing.player_id}
                            name={signing.name}
                          />
                        </td>
                        <td className={sportNum}>{signing.age}</td>
                        <td className={sportNum}>{signing.war.toFixed(1)}</td>
                        <td className={sportNum}>{signing.years}</td>
                        <td
                          className={sportNum}
                          title={money(signing.aav)}
                        >
                          {formatMoneyCompact(Number(signing.aav))}
                        </td>
                        <td
                          className={sportNum}
                          title={money(signing.total_value)}
                        >
                          {formatMoneyCompact(Number(signing.total_value))}
                        </td>
                        <td className={`${sportCell} text-(--text-muted)`}>
                          {SOURCE_LABELS[signing.source] ?? signing.source}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SportPanel>
        </div>
      )}
    </SportLoad>
  );
};

import { FC, useEffect, useState } from "react";
import { ApiError } from "../../../../_helper/fetchHelper";
import { BaseballService } from "../../../../_services/baseballService";
import { formatMoney, formatMoneyCompact } from "../../../../_utility/baseballMoney";
import { ContractShareReport } from "../../../../models/baseball/baseballTradeModels";
import { SportChip } from "../../../Common/SportKit";
import {
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";

/**
 * Who pays what of a player's contract, season by season. Shown only when
 * more than one club pays: a player traded with salary retained, perhaps
 * several times, or released with money still owed.
 */
export const ContractShares: FC<{ playerId: number }> = ({ playerId }) => {
  const [report, setReport] = useState<ContractShareReport | null>(null);

  useEffect(() => {
    let current = true;
    setReport(null);
    BaseballService.GetContractShares(playerId)
      .then((answer) => {
        if (current) setReport(answer);
      })
      .catch((cause: unknown) => {
        // An API without this report yet answers 404: there is nothing to show.
        if (!(cause instanceof ApiError && cause.status === 404)) {
          console.error(`Baseball contract shares: player ${playerId} failed`, cause);
        }
      });
    return () => {
      current = false;
    };
  }, [playerId]);

  const seasons = (report?.contracts ?? []).flatMap((contract) =>
    contract.seasons
      .filter((season) => !season.past)
      .map((season) => ({ ...season, contractId: contract.contract_id, extension: contract.is_extension })),
  );
  const split = seasons.some(
    (season) => season.shares.filter((share) => share.share > 0).length > 1 || !season.balanced,
  );
  if (!report || !split) return null;

  return (
    <div className="rounded-xl bg-(--sport-surface) p-3 text-left [box-shadow:var(--sport-shadow)]">
      <div className="mb-1 flex flex-wrap items-center gap-2 text-sm font-semibold">
        Who pays his salary
        {!report.balanced && (
          <SportChip tone="attention">Shares do not add up</SportChip>
        )}
      </div>
      <div className="overflow-x-auto">
        <table data-keep-table className={sportTableClass}>
          <thead className={sportHeadClass}>
            <tr>
              <th scope="col" className={sportCell}>Contract year</th>
              <th scope="col" className={`${sportCell} text-right`}>Salary</th>
              <th scope="col" className={sportCell}>Paid by</th>
            </tr>
          </thead>
          <tbody>
            {seasons.map((season) => (
              <tr key={`${season.contractId}:${season.year}`} className={sportRowClass}>
                <td className={sportCell}>
                  Year {season.year}
                  {season.extension ? " (extension)" : ""}
                </td>
                <td className={sportNum} title={formatMoney(season.salary)}>
                  {formatMoneyCompact(season.salary)}
                </td>
                <td className="px-2 py-1.5">
                  {season.shares
                    .filter((share) => share.share > 0 || share.is_holder)
                    .map((share, index) => (
                      <span key={share.org_id} title={formatMoney(share.amount)}>
                        {index > 0 ? ", " : ""}
                        <span className={share.is_holder ? "font-semibold" : ""}>
                          {share.org_abbrev ?? `Club ${share.org_id}`}
                        </span>{" "}
                        {formatMoneyCompact(share.amount)} ({Math.round(share.share * 100)}%)
                      </span>
                    ))}
                  {!season.balanced && (
                    <span className="ml-1 text-xs text-(--accent-error)">
                      adds to {Math.round(season.total_share * 100)}%
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-(--text-muted)">
        The club in bold has him now. The others kept part of his salary when
        they traded him, or still owe it after releasing him.
      </p>
    </div>
  );
};

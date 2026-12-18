import { FC } from "react";
import { ifaPoolShares } from "../../../../_utility/baseballIFA";
import { formatMoney } from "../../../../_utility/baseballMoney";
import {
  IFAHistoryEntry,
  IFAPoolRow,
  IFARules,
} from "../../../../models/baseball/baseballIFAModels";
import { SportInfoTip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";
import { IFAMoney, IFAStars } from "./ifaDisplay";

interface IFAPoolsProps {
  pools: IFAPoolRow[];
  orgId: number;
  rules: IFARules | undefined;
}

/** Every club's bonus pool: who has the most to spend, and what is left. */
export const IFAPools: FC<IFAPoolsProps> = ({ pools, orgId, rules }) => {
  const largest = pools.reduce((most, pool) => Math.max(most, pool.total_pool), 0);
  const smallest = pools.reduce(
    (least, pool) => Math.min(least, pool.total_pool),
    pools.length > 0 ? Infinity : 0,
  );
  return (
    <div className="flex flex-col gap-2">
      <SportPanel
        title={
          <span className="inline-flex items-center gap-1.5">
            Bonus pools · {pools.length} clubs
            <SportInfoTip label="Why clubs have different bonus pools">
              Pools follow the MLB standings in reverse, as the draft order
              does, so weaker clubs can rebuild through international
              signings. The club with the worst record gets the largest pool
              {pools.length > 0 ? ` (${formatMoney(largest)})` : ""}, the
              best record the smallest
              {pools.length > 0 ? ` (${formatMoney(smallest)})` : ""}, and
              every club between is spaced evenly. The # column is that
              order: 1 had the worst record. Pools are set once for the
              signing window, from the last season with results.
            </SportInfoTip>
          </span>
        }
      >
        {pools.length === 0 ? (
          <SportEmpty>The league has not set this window&apos;s pools yet.</SportEmpty>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table data-keep-table className={`${sportTableClass} min-w-[640px]`}>
                <thead className={sportHeadClass}>
                  <tr>
                    <th scope="col" className={`${sportCell} text-right`} title="1 is the largest pool">#</th>
                    <th scope="col" className={sportCell}>Club</th>
                    <th scope="col" className={`${sportCell} text-right`}>Pool</th>
                    <th scope="col" className={`${sportCell} text-right`}>Spent</th>
                    <th scope="col" className={`${sportCell} text-right`}>Held by offers</th>
                    <th scope="col" className={`${sportCell} text-right`}>Free</th>
                    <th scope="col" className={sportCell}>
                      <span className="sr-only">Share of the largest pool</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pools.map((pool) => {
                    const shares = ifaPoolShares(pool);
                    const width = largest > 0 ? pool.total_pool / largest : 0;
                    const mine = pool.org_id === orgId;
                    return (
                      <tr
                        key={pool.org_id}
                        className={`${sportRowClass} ${mine ? "bg-(--accent-primary)/10 font-semibold" : ""}`}
                      >
                        <td className={sportNum}>{pool.standing_rank}</td>
                        <td className={sportCell}>
                          {pool.team_abbrev}
                          {mine && <span className="sr-only"> (your club)</span>}
                        </td>
                        <td className={sportNum}>
                          <IFAMoney amount={pool.total_pool} />
                        </td>
                        <td className={sportNum}>
                          {pool.spent > 0 ? <IFAMoney amount={pool.spent} /> : "–"}
                        </td>
                        <td className={sportNum}>
                          {pool.committed > 0 ? <IFAMoney amount={pool.committed} /> : "–"}
                        </td>
                        <td className={sportNum}>
                          <IFAMoney amount={pool.remaining} />
                        </td>
                        <td className="w-40 px-2 py-1.5">
                          {/* Length is the pool's size; the filled part is what is still free. */}
                          <div
                            aria-hidden
                            className="h-1.5 overflow-hidden rounded-full bg-(--text-muted)/40"
                            style={{ width: `${Math.max(4, width * 100)}%` }}
                          >
                            <span
                              className="block h-full bg-(--accent-primary)"
                              style={{ width: `${shares.free * 100}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
              Pools are set by last season&apos;s standings: the worst record
              gets the largest. A pool cannot be traded or carried over.
            </p>
          </>
        )}
      </SportPanel>

      {rules && (
        <SportPanel title="Slot values">
          <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-5">
            {[5, 4, 3, 2, 1].map((stars) => (
              <div key={stars}>
                <IFAStars stars={stars} />
                <div className="text-sm font-semibold tabular-nums">
                  {formatMoney(rules.slot_values[String(stars)] ?? 0)}
                </div>
              </div>
            ))}
          </div>
          <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
            A prospect will not sign for less than his slot value. Players
            must be {rules.min_age} or older to sign.
          </p>
        </SportPanel>
      )}
    </div>
  );
};

/** The window's finished auctions: who signed where and for how much. */
export const IFASignings: FC<{ history: IFAHistoryEntry[]; orgId: number }> = ({
  history,
  orgId,
}) => {
  const signed = history.filter((entry) => entry.phase === "completed" && entry.winner_abbrev);
  const expired = history.length - signed.length;
  const total = signed.reduce((sum, entry) => sum + (entry.winning_bonus ?? 0), 0);
  return (
    <SportPanel
      title={`Signings · ${signed.length}${signed.length > 0 ? ` · ${formatMoney(total)} in bonuses` : ""}`}
    >
      {signed.length === 0 ? (
        <SportEmpty>Nobody has signed this window yet.</SportEmpty>
      ) : (
        <div className="overflow-x-auto">
          <table data-keep-table className={`${sportTableClass} min-w-[600px]`}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={sportCell}>Player</th>
                <th scope="col" className={sportCell}>Stars</th>
                <th scope="col" className={sportCell}>Type</th>
                <th scope="col" className={`${sportCell} text-right`}>Age</th>
                <th scope="col" className={sportCell}>From</th>
                <th scope="col" className={sportCell}>Signed with</th>
                <th scope="col" className={`${sportCell} text-right`}>Bonus</th>
                <th scope="col" className={`${sportCell} text-right`} title="Bonus as a multiple of slot value">
                  × slot
                </th>
              </tr>
            </thead>
            <tbody>
              {signed.map((entry) => (
                <tr
                  key={entry.auction_id}
                  className={`${sportRowClass} ${entry.winner_org_id === orgId ? "bg-(--accent-primary)/10" : ""}`}
                >
                  <td className={sportCell}>
                    <BaseballPlayerLink
                      playerId={entry.player_id}
                      name={entry.player_name ?? `${entry.firstName} ${entry.lastName}`}
                    />
                  </td>
                  <td className={sportCell}>
                    <IFAStars stars={entry.star_rating} />
                  </td>
                  <td className={`${sportCell} text-(--text-muted)`}>
                    {entry.ptype === "Pitcher" ? "Pitcher" : "Position"}
                  </td>
                  <td className={sportNum}>{entry.age}</td>
                  <td className={`${sportCell} text-(--text-muted)`}>{entry.area ?? "–"}</td>
                  <td className={`${sportCell} font-semibold`}>{entry.winner_abbrev}</td>
                  <td className={sportNum}>
                    <IFAMoney amount={entry.winning_bonus ?? 0} />
                  </td>
                  <td className={`${sportNum} text-(--text-muted)`}>
                    {entry.slot_value > 0 && entry.winning_bonus
                      ? `${(entry.winning_bonus / entry.slot_value).toFixed(2)}×`
                      : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {expired > 0 && (
        <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
          {expired} auction{expired === 1 ? "" : "s"} ended without a signing;
          those players are back in the pool.
        </p>
      )}
    </SportPanel>
  );
};

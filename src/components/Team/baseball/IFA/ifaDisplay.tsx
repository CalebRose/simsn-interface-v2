import { FC } from "react";
import {
  IFAPhase,
  IFA_PHASE_LABELS,
  ifaPoolShares,
} from "../../../../_utility/baseballIFA";
import { formatMoney, formatMoneyCompact } from "../../../../_utility/baseballMoney";
import { IFABonusPool } from "../../../../models/baseball/baseballIFAModels";
import { SportChip } from "../../../Common/SportKit";
import { SportFact } from "../../../Common/SportTable";

// Small pieces every part of the international signing page draws the same.

/** A prospect's star rating, one to five. */
export const IFAStars: FC<{ stars: number }> = ({ stars }) => (
  <span
    className="whitespace-nowrap tracking-tight"
    title={`${stars} of 5 stars`}
  >
    <span aria-hidden className="text-(--accent-warning)">
      {"★".repeat(stars)}
    </span>
    <span aria-hidden className="text-(--text-muted) opacity-40">
      {"★".repeat(Math.max(0, 5 - stars))}
    </span>
    <span className="sr-only">{stars} of 5 stars</span>
  </span>
);

/** An auction's stage. The last stage before a signing is marked. */
export const IFAPhaseChip: FC<{ phase: IFAPhase; title?: string }> = ({
  phase,
  title,
}) => (
  <span title={title}>
    <SportChip tone={phase === "finalize" ? "attention" : "neutral"}>
      {IFA_PHASE_LABELS[phase] ?? phase}
    </SportChip>
  </span>
);

/** Money in a table cell: compact, with the exact figure on hover. */
export const IFAMoney: FC<{ amount: number }> = ({ amount }) => (
  <span title={formatMoney(amount)}>{formatMoneyCompact(amount)}</span>
);

/**
 * A club's bonus pool: what is free, what its live offers hold and what its
 * signings have used, as figures and one bar.
 */
export const IFAPoolSummary: FC<{ pool: IFABonusPool; clubs?: number }> = ({
  pool,
  clubs,
}) => {
  const shares = ifaPoolShares(pool);
  return (
    <div className="px-3 pb-3 text-left">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SportFact label="Free to offer">
          <span className="text-base">{formatMoney(pool.remaining)}</span>
        </SportFact>
        <SportFact label="Held by your offers">{formatMoney(pool.committed)}</SportFact>
        <SportFact label="Spent on signings">{formatMoney(pool.spent)}</SportFact>
        <SportFact label="Pool this window">
          <span
            title={`Pools are sized by last season's standings, largest to the worst record. Yours ranks ${pool.standing_rank}${clubs ? ` of ${clubs}` : ""} in size.`}
          >
            {formatMoney(pool.total_pool)}
            <span className="ml-1.5 text-xs font-normal text-(--text-muted)">
              #{pool.standing_rank}
              {clubs ? ` of ${clubs}` : ""}
            </span>
          </span>
        </SportFact>
      </div>
      <div
        role="img"
        aria-label={`${Math.round(shares.spent * 100)}% of the pool spent, ${Math.round(shares.committed * 100)}% held by offers, ${Math.round(shares.free * 100)}% free`}
        className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-(--sport-surface-2)"
      >
        {shares.spent > 0 && (
          <span
            className="h-full bg-(--text-muted)"
            style={{ width: `${shares.spent * 100}%` }}
            title={`Spent: ${formatMoney(pool.spent)}`}
          />
        )}
        {shares.committed > 0 && (
          <span
            className="h-full bg-(--accent-warning)"
            style={{ width: `${shares.committed * 100}%` }}
            title={`Held by offers: ${formatMoney(pool.committed)}`}
          />
        )}
        {shares.free > 0 && (
          <span
            className="h-full bg-(--accent-primary)"
            style={{ width: `${shares.free * 100}%` }}
            title={`Free: ${formatMoney(pool.remaining)}`}
          />
        )}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-(--text-muted)">
        <span>
          <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-sm bg-(--text-muted)" />
          Spent
        </span>
        <span>
          <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-sm bg-(--accent-warning)" />
          Held by offers
        </span>
        <span>
          <span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-sm bg-(--accent-primary)" />
          Free
        </span>
      </div>
    </div>
  );
};

import { FC } from "react";
import {
  AUCTION_PHASE_LABELS,
  AUCTION_STAGES,
  AuctionPhase,
  FA_ASK_FLOOR,
  FAOfferStatus,
  OFFER_STATUS_INFO,
} from "../../../../models/baseball/baseballFreeAgencyModels";
import {
  formatMoney,
  formatMoneyCompact,
} from "../../../../_utility/baseballMoney";

// The small pieces every free agency list shares: where an auction stands,
// what a club's offer came to, and a player's ask.

/** Open › Listening › Final three › Signed, with the current stage marked. */
export const FAStageStepper: FC<{ phase: AuctionPhase }> = ({ phase }) => {
  const current = AUCTION_STAGES.indexOf(phase);
  if (current < 0) {
    // Expired and withdrawn auctions sit outside the normal path.
    return (
      <span className="rounded bg-(--sport-surface-2) px-1.5 py-0.5 text-xs font-semibold text-(--text-muted)">
        {AUCTION_PHASE_LABELS[phase] ?? phase}
      </span>
    );
  }
  return (
    <ol
      className="flex items-center gap-1 whitespace-nowrap text-[0.7rem]"
      aria-label={`Stage: ${AUCTION_PHASE_LABELS[phase]}`}
    >
      {AUCTION_STAGES.map((stage, index) => (
        <li key={stage} className="flex items-center gap-1">
          {index > 0 && (
            <span className="text-(--text-muted)" aria-hidden>
              ›
            </span>
          )}
          <span
            aria-current={index === current ? "step" : undefined}
            className={
              index === current
                ? "rounded bg-(--accent-primary)/20 px-1.5 py-0.5 font-semibold text-(--accent-primary)"
                : index < current
                  ? "text-(--text-muted) line-through decoration-(--text-muted)/50"
                  : "text-(--text-muted)"
            }
          >
            {AUCTION_PHASE_LABELS[stage]}
          </span>
        </li>
      ))}
    </ol>
  );
};

const STATUS_TONE: Record<string, string> = {
  green: "bg-(--accent-success)/15 text-(--accent-success)",
  red: "bg-(--accent-error)/15 text-(--accent-error)",
  gray: "bg-(--sport-surface-2) text-(--text-muted)",
};

/** A club's offer status as a chip; the tooltip says what it means. */
export const FAOfferStatusChip: FC<{ status: FAOfferStatus }> = ({ status }) => {
  const info = OFFER_STATUS_INFO[status];
  if (!info) return null;
  return (
    <span
      title={info.meaning}
      className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[0.7rem] font-semibold ${STATUS_TONE[info.color] ?? STATUS_TONE.gray}`}
    >
      {info.label}
    </span>
  );
};

interface FAAskProps {
  /** The live ask: value per year. */
  minAav: number;
  /** The ask when he entered free agency, if it has fallen since. */
  initialMinAav?: number;
  /** Rounds in a row without an offer; counts toward the next fall. */
  quietRounds?: number;
}

/** A player's ask per year, with the starting ask struck through once it has fallen. */
export const FAAsk: FC<FAAskProps> = ({
  minAav,
  initialMinAav,
  quietRounds = 0,
}) => {
  const fell = initialMinAav != null && initialMinAav > minAav;
  const title = [
    `${formatMoney(minAav)} a year`,
    fell ? `down from ${formatMoney(initialMinAav)}` : "",
    quietRounds > 0
      ? `${quietRounds} round${quietRounds === 1 ? "" : "s"} without an offer. After two, his ask falls 10% a round, never below ${formatMoney(FA_ASK_FLOOR)}.`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <span className="tabular-nums" title={title}>
      {fell && (
        <s className="mr-1 text-(--text-muted)">
          {formatMoneyCompact(initialMinAav)}
        </s>
      )}
      {formatMoneyCompact(minAav)}
      {quietRounds > 0 && (
        <span className="ml-1 text-[0.7rem] text-(--text-muted)">
          {quietRounds} quiet
        </span>
      )}
    </span>
  );
};

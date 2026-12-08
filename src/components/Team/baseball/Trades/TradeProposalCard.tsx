import { FC, ReactNode } from "react";
import { displayLevelFromId } from "../../../../_utility/baseballHelpers";
import { formatMoney, formatMoneyCompact } from "../../../../_utility/baseballMoney";
import {
  TradePlayerSummary,
  TradeProposal,
} from "../../../../models/baseball/baseballTradeModels";
import { SportChip } from "../../../Common/SportKit";
import { BaseballPlayerLink } from "../BaseballPlayerCard";

/** A proposal's date as "Apr 29"; empty when the API sent none. */
export const tradeDate = (value: string | null | undefined): string => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

interface TradePlayersProps {
  heading: string;
  playerIds: number[];
  players: Record<string, TradePlayerSummary> | undefined;
  /** Share of salary the sending club keeps paying, by player id. */
  retained: Record<number, number>;
  /** Who keeps paying a retained share: "you" or a club. */
  retainer: string;
  /** Cash that goes with these players, if this side pays any. */
  cash: number;
}

/** One side of a trade: the players leaving a club, and any cash with them. */
export const TradePlayers: FC<TradePlayersProps> = ({
  heading,
  playerIds,
  players,
  retained,
  retainer,
  cash,
}) => (
  <div className="min-w-0 text-left">
    <div className="text-xs uppercase text-(--text-muted)">{heading}</div>
    {playerIds.length === 0 && cash <= 0 ? (
      <div className="text-sm text-(--text-muted)">Nothing</div>
    ) : (
      <ul className="flex flex-col gap-1">
        {playerIds.map((playerId) => {
          const player = players?.[String(playerId)];
          const share = retained[playerId];
          return (
            <li key={playerId} className="text-sm">
              <BaseballPlayerLink
                playerId={playerId}
                name={player?.name ?? `Player ${playerId}`}
              />
              {player && (
                <div className="pl-[2.125rem] text-xs text-(--text-muted)">
                  {[
                    player.listed_position ?? (player.ptype === "Pitcher" ? "P" : null),
                    player.age !== null ? `age ${player.age}` : null,
                    player.level !== null ? displayLevelFromId(player.level) : null,
                    player.salary !== null ? (
                      <span
                        key="salary"
                        title={
                          player.holder_salary != null && player.holder_salary < player.salary
                            ? `${player.holder_abbrev ?? "His club"} pays ${formatMoney(player.holder_salary)} of his ${formatMoney(player.salary)}; clubs that traded him before pay the rest`
                            : formatMoney(player.salary)
                        }
                      >
                        {player.holder_salary != null && player.holder_salary < player.salary
                          ? `${formatMoneyCompact(player.holder_salary)} of ${formatMoneyCompact(player.salary)}`
                          : formatMoneyCompact(player.salary)}
                        {player.years_remaining !== null
                          ? ` × ${player.years_remaining} yr`
                          : ""}
                      </span>
                    ) : null,
                  ]
                    .filter((part): part is string | JSX.Element => part !== null && part !== "")
                    .map((part, index) => (
                      <span key={index}>
                        {index > 0 ? " · " : ""}
                        {part}
                      </span>
                    ))}
                </div>
              )}
              {share !== undefined && (
                <div className="pl-[2.125rem] text-xs">
                  {retainer} {retainer === "You" ? "keep" : "keeps"} paying{" "}
                  {Math.round(share * 100)}% of what {retainer === "You" ? "you pay" : "it pays"} him now
                </div>
              )}
            </li>
          );
        })}
        {cash > 0 && <li className="text-sm font-semibold">{formatMoney(cash)} cash</li>}
      </ul>
    )}
  </div>
);

interface TradeCardProps {
  title: ReactNode;
  status: string;
  /** Marks a proposal the viewer has to act on. */
  attention?: boolean;
  proposal: TradeProposal;
  /** The two sides, already worked out for whoever is looking. */
  children: ReactNode;
  actions?: ReactNode;
}

/** One trade: who, where it stands, both sides, and anything said about it. */
export const TradeCard: FC<TradeCardProps> = ({
  title,
  status,
  attention = false,
  proposal,
  children,
  actions,
}) => {
  const when = tradeDate(proposal.executed_at ?? proposal.proposed_at ?? proposal.created_at);
  const message = proposal.proposal.message;
  return (
    <li className="rounded-xl bg-(--sport-surface) p-3 [box-shadow:var(--sport-shadow)]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-left">
        <span className="text-sm font-semibold">{title}</span>
        <span className="inline-flex items-center gap-2 text-xs text-(--text-muted)">
          {when}
          <SportChip tone={attention ? "attention" : "neutral"}>{status}</SportChip>
        </span>
      </div>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">{children}</div>
      {(proposal.problems?.length ?? 0) > 0 && (
        <p role="alert" className="mt-2 text-left text-xs text-(--accent-error)">
          This trade can no longer go through as written:{" "}
          {proposal.problems?.join("; ")}.
        </p>
      )}
      {message && (
        <p className="mt-2 text-left text-xs">
          <span className="text-(--text-muted)">Message: </span>
          {message}
        </p>
      )}
      {proposal.counterparty_note && (
        <p className="mt-1 text-left text-xs">
          <span className="text-(--text-muted)">Reply: </span>
          {proposal.counterparty_note}
        </p>
      )}
      {proposal.admin_note && (
        <p className="mt-1 text-left text-xs">
          <span className="text-(--text-muted)">Commissioner: </span>
          {proposal.admin_note}
        </p>
      )}
      {actions && <div className="mt-2 flex flex-wrap justify-end gap-1.5">{actions}</div>}
    </li>
  );
};

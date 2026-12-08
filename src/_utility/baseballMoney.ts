// The one way baseball pages print money. Bids, asks and inputs show exact
// dollars; only dense tables use the compact form, with the exact figure in
// a tooltip.

/** Exact dollars: $1,250,000. */
export const formatMoney = (amount: number): string =>
  `${amount < 0 ? "-" : ""}$${Math.abs(amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

/** A change in money, always signed: +$40,000 or -$1,250,000. */
export const signedMoney = (amount: number): string =>
  amount >= 0 ? `+${formatMoney(amount)}` : formatMoney(amount);

const trimmed = (value: number, digits: number): string =>
  value.toFixed(digits).replace(/\.?0+$/, "");

/**
 * Compact dollars for a table cell: $1.25M, $800K, $40K, $950. Millions keep
 * two decimals so a $10,000 raise on a seven-figure bid still shows.
 */
export const formatMoneyCompact = (amount: number): string => {
  const sign = amount < 0 ? "-" : "";
  const size = Math.abs(amount);
  if (size >= 1_000_000_000) {
    return `${sign}$${trimmed(size / 1_000_000_000, 2)}B`;
  }
  if (size >= 1_000_000) return `${sign}$${trimmed(size / 1_000_000, 2)}M`;
  if (size >= 1_000) return `${sign}$${trimmed(size / 1_000, 1)}K`;
  return `${sign}$${Math.round(size)}`;
};

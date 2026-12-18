import { FC, KeyboardEvent, ReactNode, useState } from "react";
import { SkeletonRows } from "../../_design/SkeletonRows";

// The table, list and state pieces every baseball and volleyball page shares.
// They take plain values, never a sport's own types.

// Spans rather than buttons for inline links: the global button styles add
// padding, a hover border and a focus ring.
export const sportLinkProps = (onActivate: () => void) => ({
  role: "link",
  tabIndex: 0,
  onClick: onActivate,
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Enter") onActivate();
  },
});

export const sportLinkClass =
  "cursor-pointer font-semibold transition-colors hover:text-(--accent-primary)";

export const SportEmpty: FC<{
  children: ReactNode;
  tone?: "muted" | "error";
}> = ({ children, tone = "muted" }) => (
  <div
    className={`p-6 text-center text-sm ${tone === "error" ? "text-(--accent-error)" : "text-(--text-muted)"}`}
  >
    {children}
  </div>
);

interface SportLoadProps {
  loading: boolean;
  /** A failed load's message; shown in place of the content. */
  error?: string | null;
  rows?: number;
  children: ReactNode;
}

/** Skeleton while loading, a plain message on failure, else the content. */
export const SportLoad: FC<SportLoadProps> = ({
  loading,
  error,
  rows = 6,
  children,
}) => {
  if (error) return <SportEmpty tone="error">{error}</SportEmpty>;
  if (loading) return <SkeletonRows count={rows} classes="p-2" />;
  return <>{children}</>;
};

// Every table built from these carries data-keep-table: without it a global
// rule turns tables into stacked cards below 900px.
export const sportTableClass = "w-full text-left text-sm";
export const sportHeadClass =
  "border-b border-(--sport-divider) text-[0.7rem] uppercase tracking-wider text-(--text-muted)";
export const sportRowClass =
  "border-b border-(--sport-divider) last:border-0 hover:bg-(--text-primary)/5";
export const sportCell = "px-2 py-1.5 whitespace-nowrap";
export const sportNum = `${sportCell} text-right tabular-nums`;
/** The name column, held in place while a wide table scrolls sideways. */
export const sportStickyCell =
  "sticky left-0 z-[1] bg-(--sport-surface) shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]";
/** The upper row of a two-row header: a heading over a group of columns. */
export const sportGroupHead =
  "px-2 py-1 text-center text-[10px] font-bold tracking-wider border-l border-(--sport-divider)";

/** Previous and next for a list the API serves a page at a time. */
export const SportPager: FC<{
  offset: number;
  pageSize: number;
  total: number;
  onChange: (offset: number) => void;
}> = ({ offset, pageSize, total, onChange }) =>
  total > pageSize ? (
    <div className="flex items-center justify-end gap-3 px-3 py-2 text-sm">
      <span className="tabular-nums text-(--text-muted)">
        {offset + 1}–{Math.min(offset + pageSize, total)} of{" "}
        {total.toLocaleString("en-US")}
      </span>
      {offset > 0 && (
        <span
          {...sportLinkProps(() => onChange(Math.max(0, offset - pageSize)))}
          className={sportLinkClass}
        >
          Previous
        </span>
      )}
      {offset + pageSize < total && (
        <span
          {...sportLinkProps(() => onChange(offset + pageSize))}
          className={sportLinkClass}
        >
          Next
        </span>
      )}
    </div>
  ) : null;

export type SportSortDirection = "asc" | "desc";

export interface SportSortState<Key extends string> {
  sortKey: Key;
  direction: SportSortDirection;
  sortBy: (key: Key, first?: SportSortDirection) => void;
}

/** Local sort state for a table: click a header to sort, again to reverse. */
export const useSportSort = <Row, Key extends string>(
  rows: Row[],
  valueFor: (row: Row, key: Key) => string | number | null,
  initialKey: Key,
  initialDirection: SportSortDirection = "asc",
) => {
  const [sortKey, setSortKey] = useState<Key>(initialKey);
  const [direction, setDirection] =
    useState<SportSortDirection>(initialDirection);
  const sortBy = (key: Key, firstDirection: SportSortDirection = "asc") => {
    if (key === sortKey) {
      setDirection((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setDirection(firstDirection);
    }
  };
  const sorted = [...rows].sort((left, right) => {
    const a = valueFor(left, sortKey);
    const b = valueFor(right, sortKey);
    // Missing values sink to the bottom whichever way the column is sorted.
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
    const order =
      typeof a === "number" && typeof b === "number"
        ? a - b
        : String(a).localeCompare(String(b), undefined, { numeric: true });
    return direction === "asc" ? order : -order;
  });
  return { sorted, sortKey, direction, sortBy };
};

interface SportSortHeaderProps<Key extends string> {
  label: string;
  column: Key;
  sort: SportSortState<Key>;
  numeric?: boolean;
  title?: string;
}

export const SportSortHeader = <Key extends string>({
  label,
  column,
  sort,
  numeric = false,
  title,
}: SportSortHeaderProps<Key>) => (
  <th
    scope="col"
    className={`${sportCell} cursor-pointer select-none ${numeric ? "text-right" : "text-left"}`}
    title={title}
    tabIndex={0}
    aria-sort={
      sort.sortKey === column
        ? sort.direction === "asc"
          ? "ascending"
          : "descending"
        : undefined
    }
    onClick={() => sort.sortBy(column, numeric ? "desc" : "asc")}
    onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        sort.sortBy(column, numeric ? "desc" : "asc");
      }
    }}
  >
    {label}
    {sort.sortKey === column ? (sort.direction === "asc" ? " ↑" : " ↓") : ""}
  </th>
);

/** A label over its value: the cell of a facts grid on a card or window. */
export const SportFact: FC<{ label: string; children: ReactNode }> = ({
  label,
  children,
}) => (
  <div className="min-w-0">
    <div className="text-xs uppercase text-(--text-muted)">{label}</div>
    <div className="truncate text-sm font-semibold">{children}</div>
  </div>
);

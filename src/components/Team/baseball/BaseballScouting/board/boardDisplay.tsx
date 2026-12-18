import { FC } from "react";
import { sportCell, sportStickyCell } from "../../../../Common/SportTable";

// Pieces the pro scouting sections share.

/** A potential grade; "?" where the club's scouts have nothing yet. */
export const PotentialGrade: FC<{
  grade: string | null | undefined;
  estimated: boolean;
}> = ({ grade, estimated }) => {
  if (!grade || grade === "?") {
    return (
      <span className="text-(--text-muted)" title="Unknown until scouted">
        ?
      </span>
    );
  }
  return (
    <span
      className={`font-semibold ${estimated ? "underline decoration-dotted decoration-(--text-muted) underline-offset-2" : ""}`}
      title={estimated ? "Your scouts' estimate" : undefined}
    >
      {grade}
      {estimated && <span className="sr-only"> (estimate)</span>}
    </span>
  );
};

interface BoardSortHeadProps {
  label: string;
  /** The key the API sorts by. */
  column: string;
  sort: string;
  direction: "asc" | "desc";
  onSort: (column: string) => void;
  numeric?: boolean;
  sticky?: boolean;
  title?: string;
}

/** A header that orders the whole list on the server, not just this page. */
export const BoardSortHead: FC<BoardSortHeadProps> = ({
  label,
  column,
  sort,
  direction,
  onSort,
  numeric = false,
  sticky = false,
  title,
}) => (
  <th
    scope="col"
    tabIndex={0}
    title={title}
    aria-sort={
      sort === column ? (direction === "asc" ? "ascending" : "descending") : undefined
    }
    className={`${sportCell} cursor-pointer select-none ${numeric ? "text-right" : "text-left"} ${sticky ? sportStickyCell : ""}`}
    onClick={() => onSort(column)}
    onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSort(column);
      }
    }}
  >
    {label}
    {sort === column ? (direction === "asc" ? " ↑" : " ↓") : ""}
  </th>
);

export const boardSelectClass =
  "h-9 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)";

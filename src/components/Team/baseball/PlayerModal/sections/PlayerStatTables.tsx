import { ReactNode } from "react";
import { statText } from "../../../../../_utility/baseballStats";
import {
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../../Common/SportTable";

// The stat tables of a player view: a season's lines, a career, a game log,
// a split. One table shape, told its columns.

export interface LineColumn<Row> {
  label: string;
  /** What the abbreviation stands for. */
  title?: string;
  value: (row: Row) => ReactNode;
  /** Text columns (a year, a team) sit left; numbers sit right. */
  text?: boolean;
}

type Cell = string | number | null | undefined;

/** Columns that read a field each: `[key, label, title]`. */
export const fieldColumns = <Row,>(
  fields: ReadonlyArray<readonly [key: string, label: string, title?: string]>,
): LineColumn<Row>[] =>
  fields.map(([key, label, title]) => ({
    label,
    title,
    // A position is a word, not a number.
    text: key === "pos",
    value: (row: Row) => statText((row as Record<string, Cell>)[key]),
  }));

export const LineTable = <Row,>({
  columns,
  rows,
  rowKey,
  strong,
  caption,
}: {
  columns: LineColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row, index: number) => string | number;
  /** Rows written heavier: a career's totals. */
  strong?: (row: Row) => boolean;
  /** Read by screen readers. */
  caption: string;
}) => (
  <div className="overflow-x-auto">
    <table data-keep-table className={`${sportTableClass} text-xs sm:text-sm`}>
      <caption className="sr-only">{caption}</caption>
      <thead className={sportHeadClass}>
        <tr>
          {columns.map((column) => (
            <th
              key={column.label}
              scope="col"
              title={column.title}
              className={`${sportCell} ${column.text ? "text-left" : "text-right"}`}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr
            key={rowKey(row, index)}
            className={`${sportRowClass} ${strong?.(row) ? "font-semibold" : ""}`}
          >
            {columns.map((column) => (
              <td key={column.label} className={column.text ? sportCell : sportNum}>
                {column.value(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// ─── The columns each table has ─────────────────────────────────────────────

export const BATTING_FIELDS = [
  ["g", "G", "Games"],
  ["pa", "PA", "Plate appearances"],
  ["ab", "AB", "At bats"],
  ["r", "R", "Runs"],
  ["h", "H", "Hits"],
  ["2b", "2B", "Doubles"],
  ["3b", "3B", "Triples"],
  ["hr", "HR", "Home runs"],
  ["rbi", "RBI", "Runs batted in"],
  ["bb", "BB", "Walks"],
  ["so", "SO", "Strikeouts"],
  ["sb", "SB", "Stolen bases"],
  ["avg", "AVG", "Batting average"],
  ["obp", "OBP", "On-base percentage"],
] as const;

/** A career and a split also carry slugging and OPS. */
export const BATTING_RATE_FIELDS = [
  ...BATTING_FIELDS,
  ["slg", "SLG", "Slugging percentage"],
  ["ops", "OPS", "On-base plus slugging"],
] as const;

export const PITCHING_FIELDS = [
  ["g", "G", "Games pitched"],
  ["gs", "GS", "Games started"],
  ["w", "W", "Wins"],
  ["l", "L", "Losses"],
  ["sv", "SV", "Saves"],
  ["ip", "IP", "Innings pitched"],
  ["h", "H", "Hits allowed"],
  ["er", "ER", "Earned runs"],
  ["bb", "BB", "Walks allowed"],
  ["so", "SO", "Strikeouts"],
  ["hr", "HR", "Home runs allowed"],
  ["era", "ERA", "Earned run average"],
  ["whip", "WHIP", "Walks and hits for each inning"],
] as const;

/** A split's pitching line has no decisions. */
export const PITCHING_SPLIT_FIELDS = [
  ["g", "G", "Games pitched"],
  ["ip", "IP", "Innings pitched"],
  ["h", "H", "Hits allowed"],
  ["er", "ER", "Earned runs"],
  ["bb", "BB", "Walks allowed"],
  ["so", "SO", "Strikeouts"],
  ["hr", "HR", "Home runs allowed"],
  ["era", "ERA", "Earned run average"],
] as const;

export const FIELDING_FIELDS = [
  ["pos", "Pos", "Position"],
  ["g", "G", "Games"],
  ["inn", "Inn", "Innings"],
  ["po", "PO", "Putouts"],
  ["a", "A", "Assists"],
  ["e", "E", "Errors"],
] as const;

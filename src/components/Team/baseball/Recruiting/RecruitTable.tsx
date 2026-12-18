/**
 * The finder's results: one recruit a row, with what the program does about
 * him first (board, pass, compare), then who he is, where his recruitment
 * stands, and either his potentials or his high-school numbers.
 */
import { FC, ReactNode } from "react";
import {
  COMPARE_LIMIT,
  FinderColumn,
  FinderFilters,
  finderColumns,
  statCellText,
} from "../../../../_utility/baseballRecruitFinder";
import { FinderRecruit } from "../../../../models/baseball/baseballRecruitFinderModels";
import {
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportLinkProps,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { PotentialCell } from "../BaseballRosterTable";
import {
  RecruitInterestGauge,
  RecruitPositions,
  RecruitSchools,
  RecruitStars,
  RecruitStatusChip,
} from "./recruitDisplay";

/** A column heading that sorts the whole pool on the server. */
const SortHead: FC<{
  sortKey: string;
  filters: FinderFilters;
  onSort: (key: string) => void;
  title?: string;
  right?: boolean;
  /** Stays in view while the table scrolls sideways. */
  sticky?: boolean;
  children: ReactNode;
}> = ({ sortKey, filters, onSort, title, right = false, sticky = false, children }) => {
  const active = filters.sort === sortKey;
  return (
    <th
      scope="col"
      title={title}
      aria-sort={active ? (filters.dir === "asc" ? "ascending" : "descending") : undefined}
      className={`${sportCell} ${right ? "text-right" : "text-left"} ${sticky ? sportStickyCell : ""}`}
    >
      <span
        {...sportLinkProps(() => onSort(sortKey))}
        className={`cursor-pointer whitespace-nowrap hover:text-(--text-primary) ${active ? "text-(--text-primary)" : ""}`}
      >
        {children}
        {active && <span aria-hidden>{filters.dir === "asc" ? " ↑" : " ↓"}</span>}
      </span>
    </th>
  );
};

const action =
  "h-7 min-w-7 rounded-md border-0 px-1.5 text-xs font-bold transition-colors hover:border-0 disabled:cursor-not-allowed disabled:opacity-40";

const statValue = (recruit: FinderRecruit, column: FinderColumn): string => {
  if (!column.stat) return "–";
  const [section, field, decimals] = column.stat;
  const stats = recruit.generated_stats?.[section] as Record<string, unknown> | undefined;
  return statCellText(stats?.[field], decimals);
};

export const RecruitTable: FC<{
  recruits: FinderRecruit[];
  filters: FinderFilters;
  ownTeamId?: number;
  /** The recruits being compared. */
  comparedIds: number[];
  busy: boolean;
  /** False until the league has the pass action turned on. */
  passInstalled: boolean;
  onSort: (key: string) => void;
  onOpen: (recruit: FinderRecruit) => void;
  onBoard: (recruit: FinderRecruit) => void;
  onPass: (recruit: FinderRecruit) => void;
  onCompare: (recruit: FinderRecruit) => void;
}> = ({
  recruits,
  filters,
  ownTeamId,
  comparedIds,
  busy,
  passInstalled,
  onSort,
  onOpen,
  onBoard,
  onPass,
  onCompare,
}) => {
  const columns = finderColumns(filters.type, filters.columns);
  const head = { filters, onSort };
  const pitchers = filters.type === "Pitcher";
  return (
    <table className={sportTableClass} data-keep-table>
      <thead>
        <tr className={sportHeadClass}>
          <SortHead sortKey="lastname" sticky {...head}>
            Recruit
          </SortHead>
          <th scope="col" className={sportCell}>
            <span title="Add to your board, pass on him, or compare him side by side">
              Actions
            </span>
          </th>
          <SortHead sortKey="star_rating" {...head}>
            Stars
          </SortHead>
          <SortHead
            sortKey="familiarity"
            title={
              filters.position
                ? `How familiar he is with ${filters.position}`
                : "How familiar he is with his best position"
            }
            {...head}
          >
            {filters.position ? `Positions (${filters.position})` : "Positions"}
          </SortHead>
          <th scope="col" className={sportCell}>
            {pitchers ? "Throws" : "B/T"}
          </th>
          <SortHead sortKey="area" {...head}>
            From
          </SortHead>
          <th scope="col" className={sportCell}>
            Status
          </th>
          <SortHead sortKey="interest" title="All schools' interest in him together" {...head}>
            Interest
          </SortHead>
          <SortHead
            sortKey="competitors"
            title="The schools leading on him: yours first when you have points on him"
            {...head}
          >
            Schools
          </SortHead>
          {columns.map((column) => (
            <SortHead
              key={column.key}
              sortKey={column.key}
              title={column.title}
              right={column.kind === "stat"}
              {...head}
            >
              {column.label}
            </SortHead>
          ))}
        </tr>
      </thead>
      <tbody>
        {recruits.map((recruit) => {
          const rec = recruit.recruiting;
          const name = `${recruit.firstname} ${recruit.lastname}`;
          const compared = comparedIds.includes(recruit.id);
          const compareFull = !compared && comparedIds.length >= COMPARE_LIMIT;
          return (
            <tr key={recruit.id} className={`${sportRowClass} ${rec.passed ? "opacity-60" : ""}`}>
              <th scope="row" className={`${sportCell} ${sportStickyCell} font-normal`}>
                <span {...sportLinkProps(() => onOpen(recruit))} className={sportLinkClass}>
                  {name}
                </span>
                {rec.scouted && (
                  <span
                    className="ml-1.5 text-xs text-(--text-muted)"
                    title="You have scouted him"
                  >
                    scouted
                  </span>
                )}
              </th>
              <td className={sportCell}>
                <span className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={busy || rec.passed}
                    onClick={() => onBoard(recruit)}
                    aria-pressed={rec.on_board}
                    aria-label={rec.on_board ? `Take ${name} off your board` : `Add ${name} to your board`}
                    title={rec.on_board ? "On your board: press to take him off" : "Add to your board"}
                    className={`${action} ${
                      rec.on_board
                        ? "bg-(--accent-success)/20 text-(--accent-success)"
                        : "bg-(--sport-surface-2) text-(--text-primary) hover:bg-(--accent-primary)/25"
                    }`}
                  >
                    {rec.on_board ? "★ Board" : "+ Board"}
                  </button>
                  {passInstalled && (
                    <button
                      type="button"
                      disabled={busy || (rec.on_board && !rec.passed)}
                      onClick={() => onPass(recruit)}
                      aria-label={rec.passed ? `Bring ${name} back` : `Pass on ${name}`}
                      title={
                        rec.passed
                          ? "Bring him back into your searches"
                          : rec.on_board
                            ? "Take him off your board before passing on him"
                            : "Pass: hide him from your searches"
                      }
                      className={`${action} bg-(--sport-surface-2) text-(--text-muted) hover:bg-(--accent-error)/20 hover:text-(--accent-error)`}
                    >
                      {rec.passed ? "Bring back" : "Pass"}
                    </button>
                  )}
                  {/* Set apart from Board and Pass: comparing changes nothing about him. */}
                  <span aria-hidden className="mx-0.5 h-4 w-px bg-(--sport-divider)" />
                  <button
                    type="button"
                    disabled={compareFull}
                    onClick={() => onCompare(recruit)}
                    aria-pressed={compared}
                    aria-label={compared ? `Stop comparing ${name}` : `Compare ${name}`}
                    title={
                      compareFull
                        ? `You can compare up to ${COMPARE_LIMIT} at a time`
                        : compared
                          ? "In the comparison: press to take him out"
                          : "Add to the side-by-side comparison"
                    }
                    className={`${action} ${
                      compared
                        ? "bg-(--accent-primary)/20 text-(--accent-primary)"
                        : "bg-transparent text-(--text-muted) ring-1 ring-inset ring-(--sport-divider) hover:bg-(--accent-primary)/15 hover:text-(--text-primary)"
                    }`}
                  >
                    {compared ? "✓ Comparing" : "Compare"}
                  </button>
                </span>
              </td>
              <td className={sportCell}>
                <RecruitStars rating={recruit.star_rating} />
              </td>
              <td className={sportCell}>
                <RecruitPositions rows={recruit.familiarity} />
              </td>
              <td className={sportCell}>
                {pitchers
                  ? (recruit.pitch_hand ?? "–")
                  : `${recruit.bat_hand ?? "–"}/${recruit.pitch_hand ?? "–"}`}
              </td>
              <td className={`${sportCell} text-(--text-muted)`}>{recruit.area || "–"}</td>
              <td className={sportCell}>
                <RecruitStatusChip status={rec.status} />
              </td>
              <td className={sportCell}>
                {rec.committed_to ? (
                  <span className="text-(--text-muted)">–</span>
                ) : (
                  <RecruitInterestGauge gauge={rec.interest_gauge} />
                )}
              </td>
              <td className={sportCell}>
                <RecruitSchools recruiting={rec} ownTeamId={ownTeamId} />
              </td>
              {columns.map((column) =>
                column.kind === "potential" ? (
                  <PotentialCell
                    key={column.key}
                    pot={(recruit[column.key] as string | null | undefined) ?? null}
                  />
                ) : (
                  <td key={column.key} className={sportNum}>
                    {statValue(recruit, column)}
                  </td>
                ),
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

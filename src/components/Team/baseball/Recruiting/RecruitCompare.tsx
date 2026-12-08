/**
 * Up to four recruits side by side: the same facts the table shows, turned
 * so each recruit is a column and each fact a row.
 */
import { FC, ReactNode } from "react";
import {
  COMPARE_LIMIT,
  RecruitType,
  finderColumns,
  statCellText,
} from "../../../../_utility/baseballRecruitFinder";
import { FinderRecruit } from "../../../../models/baseball/baseballRecruitFinderModels";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import {
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportLinkProps,
  sportRowClass,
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

const Line: FC<{ label: string; title?: string; children: ReactNode }> = ({
  label,
  title,
  children,
}) => (
  <tr className={sportRowClass}>
    <th
      scope="row"
      title={title}
      className={`${sportCell} text-left text-xs font-semibold uppercase tracking-wide text-(--text-muted)`}
    >
      {label}
    </th>
    {children}
  </tr>
);

export const RecruitCompare: FC<{
  recruits: FinderRecruit[];
  ownTeamId?: number;
  onOpen: (recruit: FinderRecruit) => void;
  onRemove: (recruit: FinderRecruit) => void;
  onClear: () => void;
}> = ({ recruits, ownTeamId, onOpen, onRemove, onClear }) => {
  if (recruits.length === 0) return null;
  const types = new Set(recruits.map((recruit) => recruit.ptype as RecruitType));
  const cell = `${sportCell} text-center`;
  const each = (render: (recruit: FinderRecruit) => ReactNode) =>
    recruits.map((recruit) => (
      <td key={recruit.id} className={cell}>
        {render(recruit)}
      </td>
    ));
  return (
    <SportPanel
      title={`Comparing ${recruits.length} of up to ${COMPARE_LIMIT}`}
      actions={
        <SportButton size="xs" variant="secondary" onClick={onClear}>
          Stop comparing
        </SportButton>
      }
    >
      {recruits.length === 1 && (
        <p className="px-3 pb-2 text-left text-sm text-(--text-muted)">
          Tick another recruit in the list to set him beside this one.
        </p>
      )}
      <table className={sportTableClass} data-keep-table>
        <thead>
          <tr className={sportHeadClass}>
            <th scope="col" className={sportCell}>
              <span className="sr-only">Fact</span>
            </th>
            {recruits.map((recruit) => (
              <th key={recruit.id} scope="col" className={`${cell} normal-case tracking-normal`}>
                <span
                  {...sportLinkProps(() => onOpen(recruit))}
                  className={`text-sm text-(--text-primary) ${sportLinkClass}`}
                >
                  {recruit.firstname} {recruit.lastname}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(recruit)}
                  aria-label={`Stop comparing ${recruit.firstname} ${recruit.lastname}`}
                  className="ml-1 rounded-md border-0 bg-transparent px-1 text-(--text-muted) hover:border-0 hover:text-(--accent-error)"
                >
                  ×
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <Line label="Stars">{each((r) => <RecruitStars rating={r.star_rating} />)}</Line>
          <Line label="Positions">
            {each((r) => (
              <RecruitPositions rows={r.familiarity} limit={5} />
            ))}
          </Line>
          <Line label="Bats / throws">
            {each((r) => `${r.bat_hand ?? "–"} / ${r.pitch_hand ?? "–"}`)}
          </Line>
          <Line label="Size">
            {each((r) =>
              r.height ? `${Math.floor(r.height / 12)}'${r.height % 12}", ${r.weight} lb` : "–",
            )}
          </Line>
          <Line label="From">{each((r) => r.area || "–")}</Line>
          <Line label="Status">{each((r) => <RecruitStatusChip status={r.recruiting.status} />)}</Line>
          <Line label="Interest">
            {each((r) =>
              r.recruiting.committed_to ? "–" : <RecruitInterestGauge gauge={r.recruiting.interest_gauge} />,
            )}
          </Line>
          <Line label="Schools">
            {each((r) => (
              <RecruitSchools recruiting={r.recruiting} ownTeamId={ownTeamId} />
            ))}
          </Line>
          {[...types].flatMap((type) => [
            ...finderColumns(type, "potentials").map((column) => (
              <Line key={column.key} label={column.title.replace(/ potential.*$/, "")} title={column.title}>
                {recruits.map((recruit) =>
                  recruit.ptype === type ? (
                    <PotentialCell
                      key={recruit.id}
                      pot={(recruit[column.key] as string | null | undefined) ?? null}
                    />
                  ) : (
                    <td key={recruit.id} className={`${cell} text-(--text-muted)`} />
                  ),
                )}
              </Line>
            )),
            ...finderColumns(type, "stats").map((column) => (
              <Line key={column.key} label={column.label} title={column.title}>
                {recruits.map((recruit) => {
                  const [section, field, decimals] = column.stat ?? ["batting", "", 0];
                  const stats = recruit.generated_stats?.[section] as
                    | Record<string, unknown>
                    | undefined;
                  return (
                    <td key={recruit.id} className={`${cell} tabular-nums`}>
                      {recruit.ptype === type ? statCellText(stats?.[field], decimals) : ""}
                    </td>
                  );
                })}
              </Line>
            )),
          ])}
        </tbody>
      </table>
      <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
        A &ldquo;?&rdquo; is a potential you have not scouted. Numbers are his high-school
        season.
      </p>
    </SportPanel>
  );
};

import { FC, useState } from "react";
import { OrgFinancialSummaryResponse } from "../../../../models/baseball/baseballModels";
import { LeaguePayrolls } from "../../../../models/baseball/baseballTeamPageModels";
import { KeyedLoad } from "../../../../_hooks/useKeyedLoad";
import { ordinal } from "../../../../_utility/baseballClub";
import { BaseballClubLink } from "../BaseballClubLink";
import { MoneyLine, seasonMoney } from "../../../../_utility/baseballFinances";
import {
  formatMoney,
  formatMoneyCompact,
  signedMoney,
} from "../../../../_utility/baseballMoney";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import { CashPoint, FinanceCashChart } from "./FinanceCashChart";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";

interface CashNow {
  now: number;
  held: number;
  free: number;
}

interface FinanceOverviewProps {
  orgId: number;
  /** Every MLB club's payroll this season, to place this one among them. */
  payrolls: KeyedLoad<LeaguePayrolls>;
  /** What the club has to spend today; null while loading or when unknown. */
  cash: CashNow | null;
  /** Projected cash at the end of the current season, when the outlook has it. */
  projectedYearEnd: number | null;
  currentYear: number;
  summary: OrgFinancialSummaryResponse | null;
  summaryYear: number;
  loading: boolean;
  error: string | null;
}

const MoneyList: FC<{ title: string; lines: MoneyLine[]; total: number }> = ({
  title,
  lines,
  total,
}) => (
  <div className="min-w-0">
    <div className="flex items-baseline justify-between border-b border-(--sport-divider) px-3 pb-1">
      <span className="text-sm font-semibold">{title}</span>
      <span className="text-sm font-semibold tabular-nums">
        {formatMoney(Math.abs(total))}
      </span>
    </div>
    {lines.length === 0 ? (
      <p className="px-3 py-2 text-left text-sm text-(--text-muted)">Nothing yet.</p>
    ) : (
      <ul>
        {lines.map((line) => {
          const share = total !== 0 ? Math.abs(line.amount / total) : 0;
          return (
            <li key={line.entryType} className="px-3 py-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span>{line.label}</span>
                <span className="tabular-nums" title={formatMoney(Math.abs(line.amount))}>
                  {formatMoneyCompact(Math.abs(line.amount))}
                  <span className="ml-1.5 text-xs text-(--text-muted)">
                    {Math.round(share * 100)}%
                  </span>
                </span>
              </div>
              {/* How much of the total this kind of money is. */}
              <div
                aria-hidden
                className="mt-1 h-1 overflow-hidden rounded-full bg-(--sport-surface-2)"
              >
                <div
                  className={`h-full rounded-full ${line.amount > 0 ? "bg-(--accent-success)" : "bg-(--accent-error)"}`}
                  style={{ width: `${Math.max(2, share * 100)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    )}
  </div>
);

/**
 * This season's payroll against the league's: the club's place, the
 * league's middle and ends, and (on request) every club in order.
 */
const PayrollRank: FC<{ orgId: number; payrolls: KeyedLoad<LeaguePayrolls> }> = ({
  orgId,
  payrolls,
}) => {
  const [showLeague, setShowLeague] = useState(false);
  const clubs = payrolls.data?.clubs ?? [];
  const own = clubs.find((club) => club.org_id === orgId);
  const highest = clubs[0]?.payroll ?? 0;
  const total = clubs.reduce((sum, club) => sum + club.payroll, 0);
  const average = clubs.length > 0 ? total / clubs.length : 0;
  const middle = clubs.length > 0 ? clubs[Math.floor((clubs.length - 1) / 2)].payroll : 0;
  const tied = own ? clubs.filter((club) => club.rank === own.rank).length > 1 : false;

  return (
    <SportPanel
      title={
        own
          ? `Payroll · ${ordinal(own.rank)} highest of ${clubs.length}${tied ? " (tied)" : ""}`
          : "Payroll"
      }
      actions={
        clubs.length > 0 ? (
          <SportButton
            size="xs"
            variant="secondary"
            aria-expanded={showLeague}
            onClick={() => setShowLeague((shown) => !shown)}
          >
            {showLeague ? "Hide the league" : "Show the league"}
          </SportButton>
        ) : undefined
      }
    >
      <SportLoad loading={payrolls.loading} error={payrolls.error} rows={2}>
        {!own ? (
          <SportEmpty>This club has no payroll on record this season.</SportEmpty>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
              <SportFact label="This season">
                <span className="text-base">{formatMoney(own.payroll)}</span>
              </SportFact>
              <SportFact label="League rank">
                {ordinal(own.rank)} of {clubs.length}
              </SportFact>
              <SportFact label="League average">
                <span title={`Median ${formatMoney(Math.round(middle))}`}>
                  {formatMoney(Math.round(average))}
                </span>
              </SportFact>
              <SportFact label="Against the average">
                <span
                  className={
                    own.payroll > average ? "text-(--accent-warning)" : "text-(--text-primary)"
                  }
                >
                  {signedMoney(Math.round(own.payroll - average))}
                </span>
              </SportFact>
            </div>
            {/* Where the club sits along the league, highest on the left. */}
            <div className="px-3 pb-3">
              <div
                aria-hidden
                className="flex h-6 items-end gap-px rounded bg-(--sport-surface-2) px-1 pt-1"
              >
                {clubs.map((club) => (
                  <div
                    key={club.org_id}
                    title={`${club.org_abbrev}: ${formatMoney(club.payroll)}`}
                    className={`min-w-0 flex-1 rounded-t-sm ${
                      club.org_id === orgId ? "bg-(--accent-primary)" : "bg-(--text-muted)/40"
                    }`}
                    style={{
                      height: `${highest > 0 ? Math.max(6, (club.payroll / highest) * 100) : 6}%`,
                    }}
                  />
                ))}
              </div>
              <div className="mt-1 flex justify-between text-xs text-(--text-muted)">
                <span>Highest {formatMoneyCompact(highest)}</span>
                <span>Lowest {formatMoneyCompact(clubs[clubs.length - 1].payroll)}</span>
              </div>
            </div>
            {showLeague && (
              <ol className="grid gap-x-6 px-3 pb-3 text-left text-sm sm:grid-cols-2 lg:grid-cols-3">
                {clubs.map((club) => (
                  <li
                    key={club.org_id}
                    className={`flex items-baseline gap-2 py-0.5 ${
                      club.org_id === orgId ? "font-semibold text-(--accent-primary)" : ""
                    }`}
                  >
                    <span className="w-6 text-right tabular-nums text-(--text-muted)">
                      {club.rank}
                    </span>
                    <BaseballClubLink orgId={club.org_id} classes="min-w-0 flex-1 truncate">
                      {club.org_abbrev}
                    </BaseballClubLink>
                    <span className="tabular-nums" title={formatMoney(club.payroll)}>
                      {formatMoneyCompact(club.payroll)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
              Salary this season: this club&apos;s share of every contract it
              pays on, the same figure its club page shows. Signing bonuses
              are not salary.
            </p>
          </>
        )}
      </SportLoad>
    </SportPanel>
  );
};

/**
 * Where the club stands: what it can spend today, and one season's money in
 * and out by kind, with the week-by-week cash flow behind it.
 */
export const FinanceOverview: FC<FinanceOverviewProps> = ({
  orgId,
  payrolls,
  cash,
  projectedYearEnd,
  currentYear,
  summary,
  summaryYear,
  loading,
  error,
}) => {
  const [showWeeks, setShowWeeks] = useState(false);
  const money = summary ? seasonMoney(summary) : null;
  const playedWeeks =
    summary?.weeks.filter((week) => Object.keys(week.by_type ?? {}).length > 0) ?? [];
  // The running balance: what the season opened with, every week through
  // the last one played (a week with no games still has a balance), and
  // where the books stand after the money that posts outside game weeks.
  const lastPlayedWeek = playedWeeks[playedWeeks.length - 1]?.week_index ?? 0;
  const closingLabel = summaryYear === currentYear ? "Now" : "End";
  const balancePoints: CashPoint[] =
    summary && lastPlayedWeek > 0
      ? [
          { label: "Start", cash: summary.starting_balance },
          ...summary.weeks
            .filter((week) => week.week_index <= lastPlayedWeek)
            .map((week) => ({
              label: String(week.week_index),
              cash: week.cumulative_balance,
            })),
          { label: closingLabel, cash: summary.ending_balance },
        ]
      : [];

  return (
    <div className="flex flex-col gap-2">
      <SportPanel title="Cash">
        <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
          <SportFact label="Cash now">
            <span className="text-base">{cash ? formatMoney(cash.now) : "–"}</span>
          </SportFact>
          <SportFact label="Held by free agent offers">
            <span title="Each active offer holds its bonus and first-season salary until its auction ends.">
              {cash ? formatMoney(cash.held) : "–"}
            </span>
          </SportFact>
          <SportFact label="Free to spend">
            <span className={cash && cash.free < 0 ? "text-(--accent-error)" : ""}>
              {cash ? formatMoney(cash.free) : "–"}
            </span>
          </SportFact>
          <SportFact label={`Projected end of ${currentYear}`}>
            <span title="Cash now, plus the money still expected this season, less the salaries still to pay, with year-end interest. See Outlook.">
              {projectedYearEnd !== null ? formatMoney(projectedYearEnd) : "–"}
            </span>
          </SportFact>
        </div>
        <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
          The league has no salary cap, luxury tax or payroll floor. Cash is
          the limit: a signing bonus must be covered by cash on hand, and the
          balance at the end of each year earns or is charged interest.
        </p>
      </SportPanel>

      <PayrollRank orgId={orgId} payrolls={payrolls} />

      <SportLoad loading={loading} error={error} rows={6}>
        {!summary || !money ? (
          <SportPanel>
            <SportEmpty>No figures for {summaryYear}.</SportEmpty>
          </SportPanel>
        ) : (
          <>
            <SportPanel title={`${summaryYear} season: money in and out`}>
              <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
                <SportFact label="Started with">
                  {formatMoney(summary.starting_balance)}
                </SportFact>
                <SportFact label="Money in">{formatMoney(money.totalIn)}</SportFact>
                <SportFact label="Money out">
                  {formatMoney(Math.abs(money.totalOut))}
                </SportFact>
                <SportFact label={money.net >= 0 ? "Gained" : "Lost"}>
                  <span
                    className={
                      money.net >= 0 ? "text-(--accent-success)" : "text-(--accent-error)"
                    }
                  >
                    {signedMoney(money.net)}
                  </span>
                </SportFact>
              </div>
              {money.moneyIn.length + money.moneyOut.length === 0 ? (
                <SportEmpty>
                  Nothing has been posted for {summaryYear} yet. Media money
                  arrives when the season starts; salaries and performance
                  money post each game week.
                </SportEmpty>
              ) : (
                <div className="grid gap-3 pb-3 md:grid-cols-2">
                  <MoneyList title="In" lines={money.moneyIn} total={money.totalIn} />
                  <MoneyList title="Out" lines={money.moneyOut} total={money.totalOut} />
                </div>
              )}
            </SportPanel>

            {balancePoints.length > 1 && (
              <SportPanel title={`${summaryYear} season: running balance`}>
                <FinanceCashChart
                  ariaLabel={`Cash from the start of ${summaryYear} through each of the ${lastPlayedWeek} weeks played`}
                  points={balancePoints}
                  cashLabel="Cash"
                  heading={(label) =>
                    label === "Start"
                      ? `Start of ${summaryYear}`
                      : label === "Now"
                        ? "Now"
                        : label === "End"
                          ? `End of ${summaryYear}`
                          : `After week ${label}`
                  }
                />
                <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
                  Cash after each game week. Media money and signing bonuses
                  land before week 1; playoff money and year-end interest
                  after the last week. The weekly figures are in the table
                  below.
                </p>
              </SportPanel>
            )}

            {playedWeeks.length > 0 && (
              <SportPanel
                title={`Week by week · ${playedWeeks.length} weeks`}
                actions={
                  <SportButton
                    size="xs"
                    variant="secondary"
                    aria-expanded={showWeeks}
                    onClick={() => setShowWeeks((shown) => !shown)}
                  >
                    {showWeeks ? "Hide" : "Show"}
                  </SportButton>
                }
              >
                {showWeeks ? (
                  <div className="max-h-[28rem] overflow-auto">
                    <table data-keep-table className={`${sportTableClass} min-w-[520px]`}>
                      <thead className={`${sportHeadClass} sticky top-0 bg-(--sport-surface)`}>
                        <tr>
                          <th scope="col" className={`${sportCell} text-right`}>Week</th>
                          <th scope="col" className={`${sportCell} text-right`}>Salaries</th>
                          <th scope="col" className={`${sportCell} text-right`}>Performance</th>
                          <th scope="col" className={`${sportCell} text-right`}>Other in</th>
                          <th scope="col" className={`${sportCell} text-right`}>Other out</th>
                          <th scope="col" className={`${sportCell} text-right`}>Net</th>
                        </tr>
                      </thead>
                      <tbody>
                        {playedWeeks.map((week) => (
                          <tr key={week.week_index} className={sportRowClass}>
                            <td className={sportNum}>{week.week_index}</td>
                            <td className={sportNum}>{formatMoneyCompact(week.salary_out)}</td>
                            <td className={sportNum}>{formatMoneyCompact(week.performance_in)}</td>
                            <td className={sportNum}>
                              {week.other_in ? formatMoneyCompact(week.other_in) : "–"}
                            </td>
                            <td className={sportNum}>
                              {week.other_out ? formatMoneyCompact(week.other_out) : "–"}
                            </td>
                            <td
                              className={`${sportNum} ${week.net >= 0 ? "text-(--accent-success)" : "text-(--accent-error)"}`}
                            >
                              {signedMoney(Math.round(week.net))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
                    Salaries go out and performance money comes in every game
                    week. A week with no home or away games pays nothing.
                  </p>
                )}
              </SportPanel>
            )}
          </>
        )}
      </SportLoad>
    </div>
  );
};

import { FC, ReactNode, useState } from "react";
import {
  FinancialOutlook,
  OutlookPlayer,
  OutlookSeason,
} from "../../../../models/baseball/baseballFinanceOutlookModels";
import {
  withPayrollHeld,
  withPlannedSpending,
} from "../../../../_utility/baseballFinances";
import { RATING_LEVEL_NAMES } from "../../../../_utility/baseballFreeAgency";
import {
  formatMoney,
  formatMoneyCompact,
  signedMoney,
} from "../../../../_utility/baseballMoney";
import { MoneyInput } from "../../../Common/MoneyInput";
import { SportButton, SportChip, SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";
import { CashPoint, FinanceCashChart } from "./FinanceCashChart";

const PHASE_LABELS: Record<string, string> = {
  minor: "Minors",
  pre_arb: "Pre-arbitration",
  arb_eligible: "Arbitration",
  fa_eligible: "Free agency",
};

const KIND_NOTE: Record<string, string> = {
  committed: "Under contract",
  minor_renewal: "Estimate: renews at the minor league salary",
  pre_arb: "Estimate: renews at the pre-arbitration salary",
  arbitration: "Estimate: arbitration salary from his performance to date",
};

const money = (amount: number) => (
  <span title={formatMoney(amount)}>{formatMoneyCompact(amount)}</span>
);

/** One line of the season-by-season table. */
const Line: FC<{
  label: ReactNode;
  seasons: OutlookSeason[];
  value: (season: OutlookSeason) => ReactNode;
  strong?: boolean;
  indent?: boolean;
  title?: string;
}> = ({ label, seasons, value, strong = false, indent = false, title }) => (
  <tr className={sportRowClass}>
    <th
      scope="row"
      title={title}
      className={`${sportCell} ${sportStickyCell} text-left ${strong ? "font-semibold" : "font-normal"} ${indent ? "pl-6 text-(--text-muted)" : ""}`}
    >
      {label}
    </th>
    {seasons.map((season) => (
      <td
        key={season.league_year}
        className={`${sportNum} ${strong ? "font-semibold" : ""}`}
      >
        {value(season)}
      </td>
    ))}
  </tr>
);

interface FinanceOutlookProps {
  outlook: FinancialOutlook;
}

/**
 * The seasons ahead: what should come in, what is committed and what
 * renewals are likely to cost, and where cash ends each year. The coach can
 * pencil in spending of his own to see what it does.
 */
export const FinanceOutlookSection: FC<FinanceOutlookProps> = ({ outlook }) => {
  const [planned, setPlanned] = useState<Record<number, number>>({});
  const { seasons, parameters, season_progress: progress } = outlook;
  const plan = withPlannedSpending(
    seasons,
    planned,
    parameters.interest_rate,
    progress.interest_posted,
  );
  const anyPlanned = plan.some((season) => season.planned > 0);
  const held = withPayrollHeld(
    seasons,
    parameters.interest_rate,
    progress.interest_posted,
  );
  // Only worth a line when some later season costs less than this one.
  const anyHeld = held.some((season) => season.replacement > 0);
  const anyRange = seasons.some((season) => !season.budgets_exact);
  // Where cash stands today, then where each season is projected to end.
  const cashPoints: CashPoint[] = [
    {
      label: "Now",
      cash: seasons[0]?.starting_cash ?? 0,
      plan: seasons[0]?.starting_cash ?? 0,
      held: seasons[0]?.starting_cash ?? 0,
    },
    ...seasons.map((season, index) => ({
      label: String(season.league_year),
      cash: season.projected_year_end_cash,
      plan: plan[index].yearEndCash,
      held: held[index].yearEndCash,
    })),
  ];
  const unpriced = seasons.reduce(
    (worst, season) => Math.max(worst, season.payroll.unpriced_players),
    0,
  );

  return (
    <div className="flex flex-col gap-2">
      <SportPanel title="Projected cash, year over year">
        <FinanceCashChart
          ariaLabel={`Projected cash at the end of each season from ${seasons[0]?.league_year} to ${seasons[seasons.length - 1]?.league_year}`}
          points={cashPoints}
          cashLabel="No new spending"
          heldLabel={
            anyHeld && seasons[0]
              ? `Keeping ${seasons[0].league_year} payroll`
              : undefined
          }
          planLabel={anyPlanned ? "With your plan" : undefined}
          heading={(label) => (label === "Now" ? "Cash now" : `End of ${label}`)}
        />
        <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
          Cash today, then at the end of each season if nobody new is signed:
          only what the club already owes.
          {anyHeld && seasons[0]
            ? ` The dotted line keeps spending at this season's full payroll (${formatMoneyCompact(seasons[0].payroll.total)}) every year, as if everyone who leaves were replaced at the same cost.`
            : ""}
          {anyPlanned
            ? ""
            : " Enter spending in the planner below to draw your own line against it."}
        </p>
      </SportPanel>

      <SportPanel title="Season by season">
        <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
          A projection from the league&apos;s own rules, not a promise.
          {progress.weeks_posted > 0
            ? ` For ${outlook.current_league_year}, revenue and payroll count only the ${progress.weeks_remaining} weeks still to play.`
            : ""}
        </p>
        <div className="overflow-x-auto">
          <table data-keep-table className={`${sportTableClass} min-w-[640px]`}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={`${sportCell} ${sportStickyCell}`}>
                  Season
                </th>
                {seasons.map((season) => (
                  <th
                    key={season.league_year}
                    scope="col"
                    className={`${sportCell} text-right`}
                  >
                    {season.league_year}
                    {season.is_current && (
                      <span className="ml-1 font-normal normal-case tracking-normal">
                        (now)
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Line label="Starting cash" seasons={seasons} value={(s) => money(s.starting_cash)} />
              <Line
                label="Revenue still to come"
                strong
                seasons={seasons}
                value={(s) => money(s.revenue.ahead)}
              />
              <Line
                indent
                label="Media money (full season)"
                title={`The league's media budget times this club's ${(parameters.media_share * 100).toFixed(1)}% share.`}
                seasons={seasons}
                value={(s) =>
                  s.budgets_exact ? (
                    money(s.revenue.media.expected)
                  ) : (
                    <span title={`${formatMoney(s.revenue.media.low)} to ${formatMoney(s.revenue.media.high)}`}>
                      ~{formatMoneyCompact(s.revenue.media.expected)}
                    </span>
                  )
                }
              />
              <Line
                indent
                label="Performance money (full season)"
                title={`The league's performance budget times this club's ${(parameters.win_share * 100).toFixed(1)}% share of wins over ${parameters.win_share_seasons.join(", ") || "recent seasons"}.`}
                seasons={seasons}
                value={(s) => (
                  <span title={`${formatMoney(s.revenue.performance.low)} to ${formatMoney(s.revenue.performance.high)}`}>
                    ~{formatMoneyCompact(s.revenue.performance.expected)}
                  </span>
                )}
              />
              <Line
                label="Payroll still to pay"
                strong
                seasons={seasons}
                value={(s) => money(s.payroll.ahead)}
              />
              <Line indent label="Under contract, MLB" seasons={seasons} value={(s) => money(s.payroll.committed_mlb)} />
              <Line indent label="Under contract, minors" seasons={seasons} value={(s) => money(s.payroll.committed_minors)} />
              <Line
                indent
                label="Dead money"
                title="Salary this club still pays for players it released or traded away."
                seasons={seasons}
                value={(s) => (s.payroll.retained ? money(s.payroll.retained) : "–")}
              />
              <Line
                indent
                label="Estimated: arbitration"
                seasons={seasons}
                value={(s) => (
                  <>
                    {s.payroll.arbitration ? <>~{formatMoneyCompact(s.payroll.arbitration)}</> : "–"}
                    {s.payroll.unpriced_players > 0 && (
                      <span
                        className="ml-1 text-xs text-(--accent-warning)"
                        title="Arbitration cases with no estimate yet; they are not in the totals."
                      >
                        +{s.payroll.unpriced_players}?
                      </span>
                    )}
                  </>
                )}
              />
              <Line
                indent
                label="Estimated: pre-arbitration renewals"
                seasons={seasons}
                value={(s) => (s.payroll.pre_arb ? <>~{formatMoneyCompact(s.payroll.pre_arb)}</> : "–")}
              />
              <Line
                indent
                label="Estimated: minor league renewals"
                seasons={seasons}
                value={(s) => (s.payroll.minor_renewals ? <>~{formatMoneyCompact(s.payroll.minor_renewals)}</> : "–")}
              />
              <Line
                label="Result before interest"
                strong
                seasons={seasons}
                value={(s) => (
                  <span className={s.operating_result >= 0 ? "text-(--accent-success)" : "text-(--accent-error)"}>
                    {signedMoney(Math.round(s.operating_result))}
                  </span>
                )}
              />
              <Line
                label="Year-end interest"
                title={`${(parameters.interest_rate * 100).toFixed(0)}% of the balance at the end of the year: earned on cash, charged on debt.`}
                seasons={seasons}
                value={(s) => signedMoney(Math.round(s.interest))}
              />
              <Line
                label="Projected year-end cash"
                strong
                seasons={seasons}
                value={(s) => (
                  <span className={s.projected_year_end_cash < 0 ? "text-(--accent-error)" : ""}>
                    {money(s.projected_year_end_cash)}
                  </span>
                )}
              />
              {anyHeld && (
                <>
                  <Line
                    label={`Payroll kept at ${seasons[0].league_year} level`}
                    title={`Every later season pays at least this season's full payroll, ${formatMoney(Math.round(seasons[0].payroll.total))}: whoever leaves is replaced at the same cost.`}
                    seasons={seasons}
                    value={(s) => {
                      const row = held.find((h) => h.league_year === s.league_year);
                      return row && row.replacement > 0 ? (
                        <span title={`${formatMoney(Math.round(row.replacement))} more than already owed`}>
                          ~{formatMoneyCompact(row.payroll)}
                        </span>
                      ) : (
                        "–"
                      );
                    }}
                  />
                  <Line
                    label="Year-end cash, payroll kept"
                    strong
                    seasons={seasons}
                    value={(s) => {
                      const row = held.find((h) => h.league_year === s.league_year);
                      if (!row) return "–";
                      return (
                        <span className={row.yearEndCash < 0 ? "text-(--accent-error)" : ""}>
                          {money(row.yearEndCash)}
                          {Math.round(row.change) !== 0 && (
                            <span className="ml-1 text-xs font-normal text-(--text-muted)">
                              ({signedMoney(Math.round(row.change))})
                            </span>
                          )}
                        </span>
                      );
                    }}
                  />
                </>
              )}
              <Line
                label="Open MLB roster spots"
                title="Of 26, after players who reach free agency have left. Filling them is not costed here."
                seasons={seasons}
                value={(s) => s.open_mlb_spots || "–"}
              />
            </tbody>
          </table>
        </div>
        {(anyRange || unpriced > 0) && (
          <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
            {anyRange
              ? `A figure marked ~ is an estimate; hover for its range. The league sets each year's budgets a year ahead, growing them ${(parameters.inflation.min * 100).toFixed(0)}% to ${(parameters.inflation.max * 100).toFixed(0)}% a year. `
              : ""}
            {unpriced > 0
              ? "A count marked ? is arbitration cases with no estimate yet."
              : ""}
          </p>
        )}
      </SportPanel>

      <SportPanel
        title="Plan your own spending"
        actions={
          anyPlanned ? (
            <SportButton size="xs" variant="secondary" onClick={() => setPlanned({})}>
              Clear plan
            </SportButton>
          ) : undefined
        }
      >
        <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
          The projection replaces nobody who leaves and signs nobody new.
          Pencil in what you expect to spend each season (free agents,
          bonuses, the scouting department) to see where cash would end.
          Nothing here is saved or sent.
        </p>
        <div className="overflow-x-auto">
          <table data-keep-table className={`${sportTableClass} min-w-[640px]`}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Season</th>
                {seasons.map((season) => (
                  <th key={season.league_year} scope="col" className={`${sportCell} text-right`}>
                    {season.league_year}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr className={sportRowClass}>
                <th scope="row" className={`${sportCell} ${sportStickyCell} text-left font-normal`}>
                  Planned spending
                </th>
                {seasons.map((season) => (
                  <td key={season.league_year} className={`${sportCell} text-right`}>
                    <MoneyInput
                      ariaLabel={`Planned spending in ${season.league_year}`}
                      className="ml-auto w-32"
                      value={planned[season.league_year] ?? 0}
                      onChange={(value) =>
                        setPlanned({ ...planned, [season.league_year]: value ?? 0 })
                      }
                    />
                  </td>
                ))}
              </tr>
              <tr className={sportRowClass}>
                <th scope="row" className={`${sportCell} ${sportStickyCell} text-left font-semibold`}>
                  Year-end cash with your plan
                </th>
                {plan.map((season) => (
                  <td
                    key={season.league_year}
                    className={`${sportNum} font-semibold ${season.yearEndCash < 0 ? "text-(--accent-error)" : ""}`}
                    title={formatMoney(Math.round(season.yearEndCash))}
                  >
                    {formatMoneyCompact(season.yearEndCash)}
                    {season.change !== 0 && (
                      <span className="ml-1 text-xs font-normal text-(--text-muted)">
                        ({signedMoney(Math.round(season.change))})
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </SportPanel>

      <SportPanel title="Who leaves, and when">
        <ul className="grid gap-x-6 gap-y-1 px-3 pb-3 text-left text-sm sm:grid-cols-2">
          {seasons.map((season) => (
            <li key={season.league_year}>
              <span className="font-semibold">After {season.league_year}:</span>{" "}
              {season.becoming_free_agents.length === 0 ? (
                <span className="text-(--text-muted)">nobody reaches free agency</span>
              ) : (
                season.becoming_free_agents.map((player, index) => (
                  <span key={player.player_id}>
                    {index > 0 ? ", " : ""}
                    <BaseballPlayerLink
                      playerId={player.player_id}
                      name={player.player_name}
                      face={false}
                      classes="font-normal"
                    />
                  </span>
                ))
              )}
            </li>
          ))}
        </ul>
      </SportPanel>

      <SportPanel title="What this assumes">
        <ul className="list-disc px-7 pb-3 text-left text-xs text-(--text-muted)">
          {outlook.assumptions.map((assumption) => (
            <li key={assumption}>{assumption}</li>
          ))}
        </ul>
      </SportPanel>
    </div>
  );
};

type PayrollGroup = "mlb" | "minors";

/**
 * Every player's cost season by season: what is under contract, and what
 * the rules say a renewal will cost after it, with the season he reaches
 * free agency.
 */
export const FinancePayrollSection: FC<FinanceOutlookProps> = ({ outlook }) => {
  const [group, setGroup] = useState<PayrollGroup>("mlb");
  const years = outlook.seasons.map((season) => season.league_year);
  const firstCost = (player: OutlookPlayer) =>
    player.seasons.find((row) => row.league_year === years[0])?.amount ?? 0;
  const players = outlook.players
    .filter((player) => (group === "mlb") === (player.level === 9))
    .sort((a, b) => firstCost(b) - firstCost(a) || a.player_name.localeCompare(b.player_name));
  const total = (year: number) =>
    players.reduce(
      (sum, player) =>
        sum + (player.seasons.find((row) => row.league_year === year)?.amount ?? 0),
      0,
    );
  const counts = {
    mlb: outlook.players.filter((player) => player.level === 9).length,
    minors: outlook.players.filter((player) => player.level !== 9).length,
  };

  return (
    <SportPanel
      title={`Payroll by player · ${players.length}`}
      actions={
        <SportSegmented<PayrollGroup>
          label="Players shown"
          options={[
            ["mlb", `MLB (${counts.mlb})`],
            ["minors", `Minors (${counts.minors})`],
          ]}
          value={group}
          onChange={setGroup}
        />
      }
    >
      <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
        A plain figure is under contract. A figure marked ~ is what the rules
        say his renewal will cost if he stays at this level. Signing bonuses
        are paid when a deal is signed, so they are not here.
      </p>
      {players.length === 0 ? (
        <SportEmpty>No players at this level.</SportEmpty>
      ) : (
        <div className="max-h-[70vh] overflow-auto">
          <table data-keep-table className={`${sportTableClass} min-w-[760px]`}>
            <thead className={`${sportHeadClass} sticky top-0 z-[2] bg-(--sport-surface)`}>
              <tr>
                <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Player</th>
                <th scope="col" className={`${sportCell} text-right`}>Age</th>
                <th scope="col" className={sportCell}>Level</th>
                <th scope="col" className={sportCell} title="Where his MLB service time puts him">Stage</th>
                <th scope="col" className={`${sportCell} text-right`} title="MLB service years">Svc</th>
                {years.map((year) => (
                  <th key={year} scope="col" className={`${sportCell} text-right`}>{year}</th>
                ))}
                <th scope="col" className={sportCell} title="The last season he is the club's before free agency">
                  Free agent after
                </th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => (
                <tr key={player.player_id} className={sportRowClass}>
                  <td className={`${sportCell} ${sportStickyCell}`}>
                    <BaseballPlayerLink playerId={player.player_id} name={player.player_name} />
                  </td>
                  <td className={sportNum}>{player.age}</td>
                  <td className={`${sportCell} text-(--text-muted)`}>
                    {RATING_LEVEL_NAMES[player.level] ?? player.level}
                  </td>
                  <td className={sportCell}>
                    <SportChip>{PHASE_LABELS[player.phase] ?? player.phase}</SportChip>
                  </td>
                  <td className={sportNum}>{player.service_years}</td>
                  {years.map((year) => {
                    const row = player.seasons.find((season) => season.league_year === year);
                    if (!row) {
                      return (
                        <td key={year} className={`${sportNum} text-(--text-muted)`}>
                          {player.free_agent_after !== null && year > player.free_agent_after
                            ? "FA"
                            : "–"}
                        </td>
                      );
                    }
                    const estimated = row.kind !== "committed";
                    return (
                      <td
                        key={year}
                        className={`${sportNum} ${estimated ? "text-(--text-muted)" : ""}`}
                        title={`${KIND_NOTE[row.kind]}${row.amount !== null ? `: ${formatMoney(row.amount)}` : ""}${row.arb_year ? ` (arbitration year ${row.arb_year})` : ""}`}
                      >
                        {row.amount === null
                          ? "?"
                          : `${estimated ? "~" : ""}${formatMoneyCompact(row.amount)}`}
                      </td>
                    );
                  })}
                  <td className={`${sportCell} text-(--text-muted)`}>
                    {player.free_agent_after ?? "–"}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-(--sport-divider) font-semibold">
                <th scope="row" colSpan={5} className={`${sportCell} ${sportStickyCell} text-left`}>
                  Total, {group === "mlb" ? "MLB" : "minors"}
                </th>
                {years.map((year) => (
                  <td key={year} className={sportNum} title={formatMoney(total(year))}>
                    {formatMoneyCompact(total(year))}
                  </td>
                ))}
                <td className={sportCell} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </SportPanel>
  );
};

import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import routes from "../../../../../_constants/routes";
import { BaseballService } from "../../../../../_services/baseballService";
import {
  SCOUTING_ACTION_COSTS,
  SCOUTING_ACTION_LABELS,
} from "../../../../../_utility/baseballHelpers";
import { ScoutingActionsResponse } from "../../../../../models/baseball/baseballScoutingModels";
import { SportPanel } from "../../../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  SportPager,
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../../Common/SportTable";
import {
  BaseballPlayerLink,
  useBaseballScoutingChange,
} from "../../BaseballPlayerCard";

const PAGE_SIZE = 25;
const PRO_ACTIONS = ["pro_attrs_precise", "pro_potential_precise"];

const actionLabel = (type: string) => SCOUTING_ACTION_LABELS[type] ?? type.replace(/_/g, " ");

const day = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

interface MyScoutingProps {
  orgId: number;
  leagueYearId: number;
  year: number;
}

/**
 * Where the club's scouting points have gone this season: what is left,
 * what each kind of report costs, and every report bought.
 */
export const MyScouting: FC<MyScoutingProps> = ({ orgId, leagueYearId, year }) => {
  const [data, setData] = useState<ScoutingActionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    setLoading(true);
    BaseballService.GetScoutingActions(orgId, leagueYearId)
      .then((answer) => {
        if (!current) return;
        setData(answer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball pro scouting: actions for org ${orgId} failed`, cause);
        if (current) setError("Your scouting record could not be loaded. Try again shortly.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, reloadKey]);
  useBaseballScoutingChange(useCallback(() => setReloadKey((key) => key + 1), []));

  const actions = useMemo(() => data?.actions ?? [], [data]);
  const byType = useMemo(() => {
    const totals = new Map<string, { count: number; points: number }>();
    actions.forEach((action) => {
      const total = totals.get(action.action_type) ?? { count: 0, points: 0 };
      total.count += 1;
      total.points += action.points_spent;
      totals.set(action.action_type, total);
    });
    return [...totals.entries()].sort((a, b) => b[1].points - a[1].points);
  }, [actions]);
  const playersScouted = new Set(actions.map((action) => action.player_id)).size;
  const budget = data?.budget;

  return (
    <div className="flex flex-col gap-2">
      <SportPanel title={`${year} scouting`}>
        <SportLoad loading={loading && !data} error={error} rows={3}>
          <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
            <SportFact label="Points left">
              <span className="text-base">
                {budget ? budget.remaining_points.toLocaleString("en-US") : "–"}
              </span>
            </SportFact>
            <SportFact label="Spent">
              {budget ? budget.spent_points.toLocaleString("en-US") : "–"}
              {budget && (
                <span className="ml-1 text-xs font-normal text-(--text-muted)">
                  of {budget.total_points.toLocaleString("en-US")}
                </span>
              )}
            </SportFact>
            <SportFact label="Reports bought">{actions.length}</SportFact>
            <SportFact label="Players scouted">{playersScouted}</SportFact>
          </div>
          <p className="px-3 pb-3 text-left text-xs text-(--text-muted)">
            One pool of points covers all your scouting for the season: pros,
            the draft, and international players. On a pro,{" "}
            {PRO_ACTIONS.map(
              (type, index) =>
                `${index > 0 ? " and " : ""}${actionLabel(type).toLowerCase()} cost ${SCOUTING_ACTION_COSTS[type]} points`,
            ).join("")}
            . Confirmed ratings last the season; a confirmed potential stays
            with you. A bigger scouting department, bought on{" "}
            <Link to={routes.MLB_FINANCIALS} className={sportLinkClass}>
              Finances
            </Link>
            , adds points.
          </p>
        </SportLoad>
      </SportPanel>

      {byType.length > 0 && (
        <SportPanel title="Where the points went">
          <table data-keep-table className={sportTableClass}>
            <thead className={sportHeadClass}>
              <tr>
                <th scope="col" className={sportCell}>Report</th>
                <th scope="col" className={`${sportCell} text-right`}>Bought</th>
                <th scope="col" className={`${sportCell} text-right`}>Points</th>
              </tr>
            </thead>
            <tbody>
              {byType.map(([type, total]) => (
                <tr key={type} className={sportRowClass}>
                  <td className={sportCell}>{actionLabel(type)}</td>
                  <td className={sportNum}>{total.count}</td>
                  <td className={sportNum}>{total.points.toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </SportPanel>
      )}

      <SportPanel title={`Reports · ${actions.length}`}>
        {actions.length === 0 ? (
          <SportEmpty>
            {loading ? "Loading…" : "You have bought no scouting reports this season."}
          </SportEmpty>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table data-keep-table className={`${sportTableClass} min-w-[480px]`}>
                <thead className={sportHeadClass}>
                  <tr>
                    <th scope="col" className={sportCell}>Player</th>
                    <th scope="col" className={sportCell}>Type</th>
                    <th scope="col" className={`${sportCell} text-right`}>Age</th>
                    <th scope="col" className={sportCell}>Report</th>
                    <th scope="col" className={`${sportCell} text-right`}>Points</th>
                    <th scope="col" className={sportCell}>When</th>
                  </tr>
                </thead>
                <tbody>
                  {actions.slice(offset, offset + PAGE_SIZE).map((action) => (
                    <tr key={action.id} className={sportRowClass}>
                      <td className={sportCell}>
                        <BaseballPlayerLink
                          playerId={action.player_id}
                          name={action.player_name}
                        />
                      </td>
                      <td className={`${sportCell} text-(--text-muted)`}>
                        {action.ptype === "Pitcher" ? "Pitcher" : "Position"}
                      </td>
                      <td className={sportNum}>{action.age}</td>
                      <td className={sportCell}>{actionLabel(action.action_type)}</td>
                      <td className={sportNum}>{action.points_spent}</td>
                      <td className={`${sportCell} text-(--text-muted)`}>
                        {day(action.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SportPager
              offset={offset}
              pageSize={PAGE_SIZE}
              total={actions.length}
              onChange={setOffset}
            />
          </>
        )}
      </SportPanel>
    </div>
  );
};

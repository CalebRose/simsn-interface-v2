import { FC, useState } from "react";
import { useBaseballLeagueContext } from "../../../../../_hooks/useBaseballProBoard";
import { displayLevelFromId } from "../../../../../_utility/baseballHelpers";
import {
  BOARD_BATTING,
  BOARD_PITCHING,
  BOARD_RATINGS,
  BoardType,
  ratingSort,
  statText,
} from "../../../../../_utility/baseballScoutingBoard";
import { LeagueContextRow } from "../../../../../models/baseball/baseballScoutingBoardModels";
import { SportPanel, SportSegmented } from "../../../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  sportCell,
  sportGroupHead,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../../Common/SportTable";

const LEVELS = [9, 8, 7, 6, 5, 4];
// Counting stats mean little summed over a position; the rates do.
const RATE_STATS = new Set(["avg", "obp", "slg", "era", "whip", "k9", "bb9"]);

const average = (value: number | null | undefined) =>
  value === null || value === undefined ? "–" : value.toFixed(1);

const ContextTable: FC<{
  type: BoardType;
  rows: LeagueContextRow[];
  statsYear: number;
}> = ({ type, rows, statsYear }) => {
  const ratings = BOARD_RATINGS[type];
  const stats = (type === "Pitcher" ? BOARD_PITCHING : BOARD_BATTING).filter(([stat]) =>
    RATE_STATS.has(stat),
  );
  return (
    <div className="overflow-x-auto">
      <table data-keep-table className={`${sportTableClass} min-w-[760px]`}>
        <thead className={sportHeadClass}>
          <tr>
            <th colSpan={4} />
            <th colSpan={ratings.length} scope="colgroup" className={sportGroupHead}>
              Average rating, as your scouts see it
            </th>
            <th colSpan={stats.length} scope="colgroup" className={sportGroupHead}>
              {statsYear || "Season"} line, all together
            </th>
          </tr>
          <tr>
            <th scope="col" className={`${sportCell} ${sportStickyCell}`}>Position</th>
            <th scope="col" className={`${sportCell} text-right`}>Players</th>
            <th scope="col" className={`${sportCell} text-right`}>Avg age</th>
            <th scope="col" className={`${sportCell} text-right`} title="Average overall">Avg ovr</th>
            {ratings.map(([attr, label, name]) => (
              <th key={attr} scope="col" className={`${sportCell} text-right`} title={name}>
                {label}
              </th>
            ))}
            {stats.map(([stat, label, name]) => (
              <th key={stat} scope="col" className={`${sportCell} text-right`} title={name}>
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const line = (type === "Pitcher" ? row.pitching : row.batting) as
              | Record<string, number | null>
              | null;
            return (
              <tr key={row.position} className={sportRowClass}>
                <th scope="row" className={`${sportCell} ${sportStickyCell} text-left`}>
                  {row.position}
                </th>
                <td className={sportNum}>{row.players}</td>
                <td className={sportNum}>{average(row.avg_age)}</td>
                <td className={`${sportNum} font-semibold`}>{average(row.avg_ovr)}</td>
                {ratings.map(([attr]) => (
                  <td key={attr} className={sportNum}>
                    {average(row.ratings[ratingSort(attr)])}
                  </td>
                ))}
                {stats.map(([stat, , , decimals]) => (
                  <td key={stat} className={sportNum}>
                    {statText(line?.[stat], decimals)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

interface ProLeagueContextProps {
  orgId: number;
  statsLeagueYearId: number;
  statsYear: number;
}

/**
 * What a typical player at each position looks like, level by level: the
 * yardstick for whether the man you are scouting is good for where he plays.
 */
export const ProLeagueContext: FC<ProLeagueContextProps> = ({
  orgId,
  statsLeagueYearId,
  statsYear,
}) => {
  const [level, setLevel] = useState(9);
  const league = useBaseballLeagueContext(orgId, level, statsLeagueYearId, true);
  const context = league.context;
  const hitters = context?.positions.filter((row) => row.ptype === "Position") ?? [];
  const pitchers = context?.positions.filter((row) => row.ptype === "Pitcher") ?? [];

  return (
    <div className="flex flex-col gap-2">
      <SportPanel
        title="League context"
        actions={
          <SportSegmented<number>
            label="Level"
            options={LEVELS.map((id) => [id, displayLevelFromId(id)] as const)}
            value={level}
            onChange={setLevel}
          />
        }
      >
        <p className="px-3 pb-2 text-left text-sm">
          The typical player at each position of a level. Use it to judge the
          man in front of you: a 55 means more at a position that averages 45
          than at one that averages 55.
        </p>
        {context && (
          <div className="grid grid-cols-2 gap-3 px-3 pb-3 text-left sm:grid-cols-4">
            <SportFact label="Level">{displayLevelFromId(context.level)}</SportFact>
            <SportFact label="Players">{context.players.toLocaleString("en-US")}</SportFact>
            <SportFact label="Average age">{average(context.avg_age)}</SportFact>
          </div>
        )}
      </SportPanel>

      <SportLoad loading={league.loading && !context} error={league.error} rows={10}>
        {!context || context.positions.length === 0 ? (
          <SportPanel>
            <SportEmpty>Nobody is at this level.</SportEmpty>
          </SportPanel>
        ) : (
          <>
            {hitters.length > 0 && (
              <SportPanel title="Position players">
                <ContextTable type="Position" rows={hitters} statsYear={statsYear} />
              </SportPanel>
            )}
            {pitchers.length > 0 && (
              <SportPanel title="Pitchers">
                <ContextTable type="Pitcher" rows={pitchers} statsYear={statsYear} />
              </SportPanel>
            )}
            <SportPanel>
              <p className="px-3 py-3 text-left text-xs text-(--text-muted)">
                Ratings here are averages of what your scouts show you for
                every player at the level, scouted or not. One estimate can
                be a grade or two off; across a whole position the misses
                even out, so the averages are sound. The season line is the
                position&apos;s combined real results, which everyone can
                see.
              </p>
            </SportPanel>
          </>
        )}
      </SportLoad>
    </div>
  );
};

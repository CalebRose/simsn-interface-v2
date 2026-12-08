import { FC, useMemo, useState } from "react";
import { displayLevelFromId } from "../../../../_utility/baseballHelpers";
import { formatMoney, formatMoneyCompact } from "../../../../_utility/baseballMoney";
import { Player } from "../../../../models/baseball/baseballModels";
import { Rating, isEstimated } from "../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { SportButton, SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  SportSortHeader,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
  useSportSort,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../BaseballPlayerCard";

const RETENTION_STEPS = Array.from({ length: 21 }, (_, index) => index * 5);

/** This season's salary, as the club holding the player pays it. */
export const tradeSalary = (player: Player): number =>
  player.contract?.current_year_detail?.salary_for_org ??
  player.contract?.current_year_detail?.base_salary ??
  0;

/** Seasons left on a player's contract, this one included. */
export const yearsLeft = (player: Player): number | null =>
  player.contract ? player.contract.years - player.contract.current_year + 1 : null;

type PickerType = "all" | "Position" | "Pitcher";
type PickerSort = "name" | "age" | "level" | "ovr" | "salary" | "years";

interface TradeSideProps {
  /** "You send" or "You get". */
  title: string;
  clubAbbrev: string;
  /** Whose salary share the retention is: "You keep paying" or "They keep paying". */
  retainLabel: string;
  players: Player[];
  loading: boolean;
  error: string | null;
  chosenIds: number[];
  retainedPercent: Record<number, number>;
  onAdd: (playerId: number) => void;
  onRemove: (playerId: number) => void;
  onRetain: (playerId: number, percent: number) => void;
}

/**
 * One club's half of a trade: the players it gives up, with how much of
 * each salary it keeps paying, above the roster they are picked from.
 */
export const TradeSide: FC<TradeSideProps> = ({
  title,
  clubAbbrev,
  retainLabel,
  players,
  loading,
  error,
  chosenIds,
  retainedPercent,
  onAdd,
  onRemove,
  onRetain,
}) => {
  const [level, setLevel] = useState<number>(9);
  const [type, setType] = useState<PickerType>("all");
  const [search, setSearch] = useState("");

  const byId = useMemo(() => new Map(players.map((player) => [player.id, player])), [players]);
  const chosen = chosenIds
    .map((id) => byId.get(id))
    .filter((player): player is Player => player !== undefined);
  const levels = useMemo(
    () =>
      Array.from(new Set(players.map((player) => player.current_level)))
        .filter((id) => id >= 4 && id <= 9)
        .sort((a, b) => b - a),
    [players],
  );
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return players.filter(
      (player) =>
        player.contract !== null &&
        // A search looks through the whole organisation.
        (term !== "" || level === 0 || player.current_level === level) &&
        (type === "all" || player.ptype === type) &&
        (term === "" ||
          `${player.firstname} ${player.lastname}`.toLowerCase().includes(term)),
    );
  }, [players, level, type, search]);
  const sort = useSportSort<Player, PickerSort>(
    shown,
    (player, key) => {
      switch (key) {
        case "age":
          return player.age;
        case "level":
          return player.current_level;
        case "ovr":
          return player.displayovr === null ? null : Number(player.displayovr) || player.displayovr;
        case "salary":
          return tradeSalary(player);
        case "years":
          return yearsLeft(player);
        default:
          return player.lastname;
      }
    },
    "salary",
    "desc",
  );

  return (
    <SportPanel title={`${title} · ${chosen.length}`}>
      {chosen.length === 0 ? (
        <p className="px-3 pb-3 text-left text-sm text-(--text-muted)">
          No {clubAbbrev} players in the trade yet. Add them from the roster below.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5 px-3 pb-3">
          {chosen.map((player) => {
            const salary = tradeSalary(player);
            const percent = retainedPercent[player.id] ?? 0;
            const left = yearsLeft(player);
            return (
              <li
                key={player.id}
                className="rounded-lg bg-(--sport-surface-2) px-2.5 py-2 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <BaseballPlayerLink
                    playerId={player.id}
                    name={`${player.firstname} ${player.lastname}`}
                  />
                  <SportButton
                    size="xs"
                    variant="secondary"
                    aria-label={`Remove ${player.firstname} ${player.lastname} from the trade`}
                    onClick={() => onRemove(player.id)}
                  >
                    Remove
                  </SportButton>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--text-muted)">
                  <span>
                    {player.listed_position ?? (player.ptype === "Pitcher" ? "P" : "–")} · age{" "}
                    {player.age} · {displayLevelFromId(player.current_level)}
                  </span>
                  <span>
                    {formatMoney(salary)} a season
                    {left !== null ? ` · ${left} season${left === 1 ? "" : "s"} left` : ""}
                  </span>
                  {salary > 0 && (
                    <label
                      className="inline-flex items-center gap-1.5"
                      title="A share of what this club pays him now. Anything an earlier club still pays stays with that club."
                    >
                      {retainLabel}
                      <select
                        className="h-7 rounded-md border-0 bg-(--sport-surface) px-1.5 text-xs text-(--text-primary)"
                        value={percent}
                        onChange={(event) => onRetain(player.id, Number(event.target.value))}
                      >
                        {RETENTION_STEPS.map((step) => (
                          <option key={step} value={step}>
                            {step}%
                          </option>
                        ))}
                      </select>
                      {percent > 0 && (
                        <span className="text-(--text-primary)">
                          {formatMoney(Math.round((salary * percent) / 100))} a season
                        </span>
                      )}
                    </label>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="border-t border-(--sport-divider) pt-2">
        <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
          <SportSegmented<number>
            label={`${clubAbbrev} level`}
            options={[
              ...levels.map((id) => [id, displayLevelFromId(id)] as const),
              [0, "All"] as const,
            ]}
            value={level}
            onChange={setLevel}
          />
          <SportSegmented<PickerType>
            label={`${clubAbbrev} player type`}
            options={[
              ["all", "All"],
              ["Position", "Position"],
              ["Pitcher", "Pitcher"],
            ]}
            value={type}
            onChange={setType}
          />
          <input
            type="search"
            aria-label={`Search ${clubAbbrev} players`}
            placeholder="Search the organization"
            className="h-9 w-full rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary) sm:w-48"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <SportLoad loading={loading} error={error} rows={8}>
          {sort.sorted.length === 0 ? (
            <SportEmpty>No players match.</SportEmpty>
          ) : (
            <div className="max-h-[26rem] overflow-auto">
              <table data-keep-table className={`${sportTableClass} min-w-[540px]`}>
                <thead className={`${sportHeadClass} sticky top-0 z-[2] bg-(--sport-surface)`}>
                  <tr>
                    <SportSortHeader label="Player" column="name" sort={sort} />
                    <th scope="col" className={sportCell}>Pos</th>
                    <SportSortHeader label="Age" column="age" sort={sort} numeric />
                    <SportSortHeader label="Lvl" column="level" sort={sort} numeric />
                    <SportSortHeader
                      label="Ovr"
                      column="ovr"
                      sort={sort}
                      numeric
                      title="Overall, as your scouts see it"
                    />
                    <SportSortHeader label="Salary" column="salary" sort={sort} numeric />
                    <SportSortHeader
                      label="Yrs"
                      column="years"
                      sort={sort}
                      numeric
                      title="Seasons left on his contract, this one included"
                    />
                    <th scope="col" className={sportCell}>
                      <span className="sr-only">Add to the trade</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sort.sorted.map((player) => {
                    const inTrade = chosenIds.includes(player.id);
                    const name = `${player.firstname} ${player.lastname}`;
                    return (
                      <tr
                        key={player.id}
                        className={`${sportRowClass} ${inTrade ? "bg-(--accent-primary)/10" : ""}`}
                      >
                        <td className={`${sportCell} ${sportStickyCell}`}>
                          <BaseballPlayerLink playerId={player.id} name={name} />
                        </td>
                        <td className={sportCell}>
                          {player.listed_position ?? (player.ptype === "Pitcher" ? "P" : "–")}
                        </td>
                        <td className={sportNum}>{player.age}</td>
                        <td className={`${sportNum} text-(--text-muted)`}>
                          {displayLevelFromId(player.current_level)}
                        </td>
                        <td className={sportNum}>
                          <Rating value={player.displayovr} estimated={isEstimated(player)} />
                        </td>
                        <td className={sportNum} title={formatMoney(tradeSalary(player))}>
                          {formatMoneyCompact(tradeSalary(player))}
                        </td>
                        <td className={sportNum}>{yearsLeft(player) ?? "–"}</td>
                        <td className={sportCell}>
                          <SportButton
                            size="xs"
                            variant={inTrade ? "secondary" : "primary"}
                            aria-label={`${inTrade ? "Remove" : "Add"} ${name} ${inTrade ? "from" : "to"} the trade`}
                            onClick={() => (inTrade ? onRemove(player.id) : onAdd(player.id))}
                          >
                            {inTrade ? "Remove" : "Add"}
                          </SportButton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SportLoad>
      </div>
    </SportPanel>
  );
};

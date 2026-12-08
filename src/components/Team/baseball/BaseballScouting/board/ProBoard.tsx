import { FC, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { useBaseballProBoard } from "../../../../../_hooks/useBaseballProBoard";
import { BaseballService } from "../../../../../_services/baseballService";
import { displayLevelFromId } from "../../../../../_utility/baseballHelpers";
import { formatMoney, formatMoneyCompact } from "../../../../../_utility/baseballMoney";
import {
  BOARD_BATTING,
  BOARD_PITCHING,
  BOARD_RATINGS,
  BoardType,
  COMPARE_LIMIT,
  firstDirection,
  potentialSort,
  ratingSort,
  statSort,
  statText,
} from "../../../../../_utility/baseballScoutingBoard";
import { BaseballOrganization } from "../../../../../models/baseball/baseballModels";
import {
  ProBoardPlayer,
  ProBoardQuery,
  ProBoardStatus,
} from "../../../../../models/baseball/baseballScoutingBoardModels";
import { Rating } from "../../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { gameplanError } from "../../../../Gameplan/BaseballGameplan/gameplanControls";
import {
  SportButton,
  SportChip,
  SportPanel,
  SportSegmented,
} from "../../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  SportPager,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportStickyCell,
  sportTableClass,
} from "../../../../Common/SportTable";
import {
  BaseballPlayerLink,
  useBaseballScoutingChange,
} from "../../BaseballPlayerCard";
import { BoardSortHead, PotentialGrade, boardSelectClass } from "./boardDisplay";

const PAGE_SIZE = 50;
const SEARCH_DELAY_MS = 350;
const LEVELS = [9, 8, 7, 6, 5, 4];
const AGE_CAPS = [23, 26, 29];

type BoardView = "summary" | "ratings" | "potentials" | "stats" | "contract";
type BoardShow = "all" | ProBoardStatus;
type TypeFilter = "all" | BoardType;

interface ProBoardProps {
  orgId: number;
  /** The clubs to filter by. */
  clubs: BaseballOrganization[];
  /** The season the stat lines come from. */
  statsLeagueYearId: number;
  statsYear: number;
  compareIds: number[];
  onToggleCompare: (playerId: number) => void;
}

/**
 * Every pro player in the league as this club's scouts see him. The whole
 * list is ordered by what is shown here, so an unscouted player ranks by his
 * estimate. Selecting a name opens the player, where scouting is done.
 */
export const ProBoard: FC<ProBoardProps> = ({
  orgId,
  clubs,
  statsLeagueYearId,
  statsYear,
  compareIds,
  onToggleCompare,
}) => {
  const [level, setLevel] = useState(9);
  const [clubId, setClubId] = useState(0);
  const [type, setType] = useState<TypeFilter>("all");
  const [position, setPosition] = useState("");
  const [maxAge, setMaxAge] = useState(0);
  const [show, setShow] = useState<BoardShow>("all");
  const [view, setView] = useState<BoardView>("summary");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("ovr");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [offset, setOffset] = useState(0);

  // The search waits for a pause in typing before it asks the server.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);
  useEffect(() => {
    setOffset(0);
  }, [level, clubId, type, position, maxAge, show, search, sort, direction]);

  const query: ProBoardQuery = {
    viewing_org_id: orgId,
    page: offset / PAGE_SIZE + 1,
    per_page: PAGE_SIZE,
    level: level || undefined,
    org_id: clubId || undefined,
    ptype: type === "all" ? undefined : type,
    position: position || undefined,
    max_age: maxAge || undefined,
    search: search || undefined,
    status: show === "all" ? undefined : show,
    sort,
    direction,
    stats_league_year_id: statsLeagueYearId || undefined,
  };
  const board = useBaseballProBoard(orgId ? query : null, JSON.stringify(query));
  // Scouting in the player window changes what this list may show.
  useBaseballScoutingChange(board.reload);

  const response = board.response;
  const players = response?.players ?? [];
  const watchReady = response?.watchlist_installed ?? true;

  // A watchlist change shows at once and is put back if the save fails.
  const [watchEdits, setWatchEdits] = useState<Record<number, boolean>>({});
  useEffect(() => {
    setWatchEdits({});
  }, [response]);
  const isWatching = (player: ProBoardPlayer) =>
    watchEdits[player.player_id] ?? player.watching;
  const toggleWatch = async (player: ProBoardPlayer) => {
    const on = !isWatching(player);
    setWatchEdits((edits) => ({ ...edits, [player.player_id]: on }));
    try {
      await BaseballService.SetScoutingWatchlist(orgId, player.player_id, on);
    } catch (cause: unknown) {
      console.error(
        `Baseball pro scouting: watchlist change for player ${player.player_id} failed`,
        cause,
      );
      setWatchEdits((edits) => ({ ...edits, [player.player_id]: !on }));
      enqueueSnackbar(gameplanError(cause, "The watchlist could not be changed."), {
        variant: "error",
        autoHideDuration: 5000,
      });
    }
  };

  // Ratings, potentials and stats are compared within one kind of player.
  const needsType = view === "ratings" || view === "potentials" || view === "stats";
  const pickView = (next: BoardView) => {
    setView(next);
    if (next !== "summary" && next !== "contract" && type === "all") setType("Position");
  };
  const pickType = (next: TypeFilter) => {
    setType(next);
    setPosition("");
    // A column of the other kind of player has nothing to sort by.
    if (sort.includes("_") || sort.includes(":")) {
      setSort("ovr");
      setDirection("desc");
    }
  };
  const sortBy = (column: string) => {
    if (column === sort) {
      setDirection(direction === "asc" ? "desc" : "asc");
    } else {
      setSort(column);
      setDirection(firstDirection(column));
    }
  };
  const head = { sort, direction, onSort: sortBy };
  const boardType: BoardType = type === "Pitcher" ? "Pitcher" : "Position";
  const statColumns = boardType === "Pitcher" ? BOARD_PITCHING : BOARD_BATTING;

  return (
    <SportPanel
      title={`Players${response ? ` · ${response.total.toLocaleString("en-US")}` : ""}`}
      actions={
        <SportSegmented<BoardView>
          label="Columns"
          options={[
            ["summary", "Summary"],
            ["ratings", "Ratings"],
            ["potentials", "Potentials"],
            ["stats", `${statsYear || "Season"} stats`],
            ["contract", "Contract"],
          ]}
          value={view}
          onChange={pickView}
        />
      }
    >
      <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
        <SportSegmented<number>
          label="Level"
          options={[
            ...LEVELS.map(
              (id) =>
                [
                  id,
                  `${displayLevelFromId(id)}${response?.level_counts[String(id)] ? ` ${response.level_counts[String(id)]}` : ""}`,
                ] as const,
            ),
            [0, "All levels"] as const,
          ]}
          value={level}
          onChange={setLevel}
        />
        <SportSegmented<TypeFilter>
          label="Player type"
          options={[
            ["all", "All", needsType ? "Pick a type to compare these columns" : undefined],
            ["Position", "Position"],
            ["Pitcher", "Pitcher"],
          ]}
          value={type}
          onChange={pickType}
        />
        <SportSegmented<BoardShow>
          label="Players shown"
          options={[
            ["all", "Everyone"],
            [
              "watchlist",
              `Watchlist${response?.watchlist_count ? ` ${response.watchlist_count}` : ""}`,
              watchReady ? undefined : "Watchlists are not turned on for the league yet",
            ],
            ["scouted", "Scouted"],
            ["unscouted", "Not scouted"],
          ]}
          value={show}
          onChange={setShow}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
        <select
          aria-label="Club"
          className={boardSelectClass}
          value={clubId}
          onChange={(event) => setClubId(Number(event.target.value))}
        >
          <option value={0}>Every club</option>
          {[...clubs]
            .sort((a, b) => a.org_abbrev.localeCompare(b.org_abbrev))
            .map((club) => (
              <option key={club.id} value={club.id}>
                {club.org_abbrev}
              </option>
            ))}
        </select>
        <select
          aria-label="Position"
          className={boardSelectClass}
          value={position}
          onChange={(event) => setPosition(event.target.value)}
        >
          <option value="">Any position</option>
          {(response?.positions ?? (position ? [position] : [])).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Age"
          className={boardSelectClass}
          value={maxAge}
          onChange={(event) => setMaxAge(Number(event.target.value))}
        >
          <option value={0}>Any age</option>
          {AGE_CAPS.map((cap) => (
            <option key={cap} value={cap}>
              {cap} or younger
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search by name"
          placeholder="Search by name"
          className={`${boardSelectClass} w-full sm:w-52`}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
      </div>

      <SportLoad loading={board.loading && !response} error={board.error} rows={12}>
        {players.length === 0 ? (
          <SportEmpty>
            {show === "watchlist"
              ? "Nobody on your watchlist matches. Add players with the star beside their name."
              : "No players match."}
          </SportEmpty>
        ) : (
          <div className={`overflow-x-auto ${board.loading ? "opacity-60" : ""}`}>
            <table data-keep-table className={`${sportTableClass} min-w-[920px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <BoardSortHead label="Player" column="name" sticky {...head} />
                  <BoardSortHead label="Club" column="club" {...head} />
                  <BoardSortHead label="Lvl" column="level" {...head} />
                  <th scope="col" className={sportCell}>Pos</th>
                  <BoardSortHead label="Age" column="age" numeric {...head} />
                  <BoardSortHead
                    label="Ovr"
                    column="ovr"
                    numeric
                    title="Overall, as your scouts see it"
                    {...head}
                  />
                  {view === "summary" && (
                    <>
                      <th scope="col" className={sportCell} title="Bats / throws">B/T</th>
                      <th scope="col" className={sportCell} title="What your scouts have confirmed">
                        Scouted
                      </th>
                      <BoardSortHead label="Salary" column="salary" numeric {...head} />
                    </>
                  )}
                  {view === "ratings" &&
                    BOARD_RATINGS[boardType].map(([attr, label, name]) => (
                      <BoardSortHead
                        key={attr}
                        label={label}
                        column={ratingSort(attr)}
                        numeric
                        title={name}
                        {...head}
                      />
                    ))}
                  {view === "potentials" &&
                    BOARD_RATINGS[boardType].map(([attr, label, name]) => (
                      <BoardSortHead
                        key={attr}
                        label={label}
                        column={potentialSort(attr)}
                        numeric
                        title={`${name} potential`}
                        {...head}
                      />
                    ))}
                  {view === "stats" &&
                    statColumns.map(([stat, label, name]) => (
                      <BoardSortHead
                        key={stat}
                        label={label}
                        column={statSort(boardType, stat)}
                        numeric
                        title={name}
                        {...head}
                      />
                    ))}
                  {view === "contract" && (
                    <>
                      <BoardSortHead label="Salary" column="salary" numeric {...head} />
                      <BoardSortHead
                        label="Yrs left"
                        column="years"
                        numeric
                        title="Seasons left on his contract, this one included"
                        {...head}
                      />
                      <th scope="col" className={`${sportCell} text-right`} title="What his own club pays of the salary">
                        Club pays
                      </th>
                    </>
                  )}
                  <th scope="col" className={sportCell}>
                    <span className="sr-only">Compare</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {players.map((player) => {
                  const name = `${player.bio.firstname} ${player.bio.lastname}`;
                  const watching = isWatching(player);
                  const comparing = compareIds.includes(player.player_id);
                  const line = boardType === "Pitcher" ? player.pitching : player.batting;
                  return (
                    <tr key={player.player_id} className={sportRowClass}>
                      <td className={`${sportCell} ${sportStickyCell}`}>
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-pressed={watching}
                            aria-label={`${watching ? "Remove" : "Add"} ${name} ${watching ? "from" : "to"} your watchlist`}
                            title={
                              watchReady
                                ? watching
                                  ? "On your watchlist"
                                  : "Add to your watchlist"
                                : "Watchlists are not turned on for the league yet"
                            }
                            disabled={!watchReady}
                            onClick={() => toggleWatch(player)}
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 p-0 text-base leading-none hover:border-0 disabled:opacity-30 ${
                              watching
                                ? "bg-(--accent-primary)/15 text-(--accent-primary)"
                                : "bg-transparent text-(--text-muted) hover:bg-(--sport-surface-2)"
                            }`}
                          >
                            {watching ? "★" : "☆"}
                          </button>
                          <BaseballPlayerLink
                            playerId={player.player_id}
                            name={name}
                            teamId={player.team_id}
                          />
                          {player.on_ir && <SportChip>IR</SportChip>}
                        </span>
                      </td>
                      <td className={sportCell}>{player.org_abbrev}</td>
                      <td className={`${sportCell} text-(--text-muted)`}>
                        {displayLevelFromId(player.level)}
                      </td>
                      <td className={sportCell}>
                        {player.listed_position ?? (player.bio.ptype === "Pitcher" ? "P" : "–")}
                      </td>
                      <td className={sportNum}>{player.bio.age}</td>
                      <td className={sportNum}>
                        <Rating value={player.displayovr} estimated={!player.scouted.ratings} />
                      </td>
                      {view === "summary" && (
                        <>
                          <td className={`${sportCell} text-(--text-muted)`}>
                            {player.bio.bat_hand}/{player.bio.pitch_hand}
                          </td>
                          <td className={sportCell}>
                            {player.scouted.ratings || player.scouted.potentials ? (
                              <span className="inline-flex gap-1">
                                {player.scouted.ratings && <SportChip>Ratings</SportChip>}
                                {player.scouted.potentials && <SportChip>Potential</SportChip>}
                              </span>
                            ) : (
                              <span className="text-(--text-muted)">Not yet</span>
                            )}
                          </td>
                          <td className={sportNum} title={formatMoney(player.contract.salary)}>
                            {formatMoneyCompact(player.contract.salary)}
                          </td>
                        </>
                      )}
                      {view === "ratings" &&
                        BOARD_RATINGS[boardType].map(([attr]) => (
                          <td key={attr} className={sportNum}>
                            <Rating
                              value={player.ratings[ratingSort(attr)] ?? null}
                              estimated={!player.scouted.ratings}
                            />
                          </td>
                        ))}
                      {view === "potentials" &&
                        BOARD_RATINGS[boardType].map(([attr]) => (
                          <td key={attr} className={sportNum}>
                            <PotentialGrade
                              grade={player.potentials[potentialSort(attr)]}
                              estimated={!player.scouted.potentials}
                            />
                          </td>
                        ))}
                      {view === "stats" &&
                        statColumns.map(([stat, , , decimals]) => (
                          <td key={stat} className={sportNum}>
                            {statText(
                              (line as Record<string, number | null> | null)?.[stat],
                              decimals,
                            )}
                          </td>
                        ))}
                      {view === "contract" && (
                        <>
                          <td className={sportNum} title={formatMoney(player.contract.salary)}>
                            {formatMoneyCompact(player.contract.salary)}
                          </td>
                          <td className={sportNum}>{player.contract.years_remaining ?? "–"}</td>
                          <td
                            className={`${sportNum} ${player.contract.holder_salary < player.contract.salary ? "" : "text-(--text-muted)"}`}
                            title={
                              player.contract.holder_salary < player.contract.salary
                                ? "Clubs that traded him before pay the rest"
                                : undefined
                            }
                          >
                            {formatMoneyCompact(player.contract.holder_salary)}
                          </td>
                        </>
                      )}
                      <td className={`${sportCell} text-right`}>
                        <SportButton
                          size="xs"
                          variant="secondary"
                          isSelected={comparing}
                          aria-pressed={comparing}
                          disabled={!comparing && compareIds.length >= COMPARE_LIMIT}
                          title={
                            !comparing && compareIds.length >= COMPARE_LIMIT
                              ? `Compare holds ${COMPARE_LIMIT} players`
                              : undefined
                          }
                          onClick={() => onToggleCompare(player.player_id)}
                        >
                          {comparing ? "Comparing" : "Compare"}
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
      <SportPager
        offset={offset}
        pageSize={PAGE_SIZE}
        total={response?.total ?? 0}
        onChange={setOffset}
      />
      <p className="px-3 py-2 text-left text-xs text-(--text-muted)">
        A dotted underline is your scouts&apos; estimate, and the list is
        ordered by what you see here: an unscouted player ranks by his
        estimate, which can be a grade or two off. Select a player to see
        everything about him and to spend scouting points on him.
      </p>
    </SportPanel>
  );
};

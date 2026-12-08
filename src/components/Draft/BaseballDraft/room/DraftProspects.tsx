import { FC, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { useBaseballDraftProspects } from "../../../../_hooks/useBaseballDraftRoom";
import {
  DRAFT_NEEDS,
  addToBoard,
  needLabel,
  prospectOrigin,
  prospectSpot,
  removeFromBoard,
} from "../../../../_utility/baseballDraft";
import {
  DraftNeedGroup,
  DraftNeedOption,
  DraftProspect,
  DraftProspectQuery,
  DraftProspectStatus,
} from "../../../../models/baseball/baseballDraftModels";
import { Rating } from "../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { SportChip, SportPanel, SportSegmented } from "../../../Common/SportKit";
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
} from "../../../Common/SportTable";
import {
  BaseballPlayerLink,
  useBaseballScoutingChange,
} from "../../../Team/baseball/BaseballPlayerCard";
import { DraftButton, DraftRoomView, prospectName } from "./draftDisplay";

const PAGE_SIZE = 50;
const SEARCH_DELAY_MS = 350;

type ProspectType = "all" | "Position" | "Pitcher";
type ProspectView = "summary" | "ratings" | "potentials";
type ProspectShow = "all" | DraftProspectStatus;
type ProspectSource = "all" | "college" | "hs";

const selectClass =
  "h-9 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)";

// The ratings a club compares prospects on, by the kind of player.
const KEY_SKILLS: Record<"Position" | "Pitcher", [string, string, string][]> = {
  Position: [
    ["contact", "Con", "Contact"],
    ["power", "Pow", "Power"],
    ["eye", "Eye", "Eye"],
    ["discipline", "Disc", "Discipline"],
    ["speed", "Spd", "Speed"],
    ["fieldreact", "Fld", "Fielding reaction"],
    ["throwpower", "Arm", "Arm strength"],
  ],
  Pitcher: [
    ["pthrowpower", "Velo", "Velocity"],
    ["pgencontrol", "Ctrl", "Control"],
    ["pendurance", "End", "Endurance"],
    ["psequencing", "Seq", "Sequencing"],
    ["pickoff", "Pick", "Pickoff"],
  ],
};

const SPOT_NAMES: Record<string, string> = {
  c: "C", fb: "1B", sb: "2B", tb: "3B", ss: "SS", lf: "LF", cf: "CF", rf: "RF",
};

interface SortHeadProps {
  label: string;
  column: string;
  sort: string;
  direction: "asc" | "desc";
  onSort: (column: string) => void;
  numeric?: boolean;
  sticky?: boolean;
  title?: string;
}

/** A header that orders the whole list on the server, by what scouts see. */
const SortHead: FC<SortHeadProps> = ({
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
    aria-sort={sort === column ? (direction === "asc" ? "ascending" : "descending") : undefined}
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

/** A potential grade; "?" where the club's scouts have nothing yet. */
const PotentialGrade: FC<{ grade: string | null; estimated: boolean }> = ({ grade, estimated }) => {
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

interface DraftProspectsProps {
  room: DraftRoomView;
  /** The club's board as saved, and whether boards are turned on. */
  board: number[];
  boardReady: boolean;
  /** Resolves to an error message, or null when the board saved. */
  onBoard: (next: number[]) => Promise<string | null>;
  needs?: DraftNeedOption[];
}

/**
 * The draft pool as the club's scouts see it. Every order is by what they
 * see; selecting a name opens the player, where scouting points are spent.
 * The star puts a player on the club's board.
 */
export const DraftProspects: FC<DraftProspectsProps> = ({
  room,
  board,
  boardReady,
  onBoard,
  needs = DRAFT_NEEDS,
}) => {
  const { orgId, leagueYearId } = room;
  const [show, setShow] = useState<ProspectShow>("all");
  const [type, setType] = useState<ProspectType>("all");
  const [view, setView] = useState<ProspectView>("summary");
  const [source, setSource] = useState<ProspectSource>("all");
  const [need, setNeed] = useState<DraftNeedGroup | "">("");
  const [ready, setReady] = useState(false);
  const [drafted, setDrafted] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("rank");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [offset, setOffset] = useState(0);

  // The search waits for a pause in typing before it asks the server.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);
  useEffect(() => {
    setOffset(0);
  }, [show, type, source, need, ready, drafted, search, sort, direction]);

  const picksMade = room.picks.filter((pick) => pick.player_id !== null).length;
  const query: DraftProspectQuery | null =
    orgId && leagueYearId
      ? {
          league_year_id: leagueYearId,
          viewing_org_id: orgId,
          page: offset / PAGE_SIZE + 1,
          per_page: PAGE_SIZE,
          sort,
          dir: direction,
          search: search || undefined,
          source: source === "all" ? undefined : source,
          ptype: type === "all" ? undefined : type,
          need: need || undefined,
          ready: need && ready ? true : undefined,
          status: show === "all" ? undefined : show,
          available_only: !drafted,
        }
      : null;
  // A pick anywhere takes a player off the list.
  const prospects = useBaseballDraftProspects(query, picksMade);
  // Scouting in the player window changes what this list may show.
  useBaseballScoutingChange(prospects.reload);

  // A board change shows at once and is put back if the save fails.
  const [pending, setPending] = useState<number[] | null>(null);
  const shownBoard = pending ?? board;
  const toggleBoard = async (prospect: DraftProspect) => {
    const on = !shownBoard.includes(prospect.player_id);
    const next = on
      ? addToBoard(shownBoard, prospect.player_id)
      : removeFromBoard(shownBoard, prospect.player_id);
    setPending(next);
    const problem = await onBoard(next);
    setPending(null);
    if (problem) enqueueSnackbar(problem, { variant: "error", autoHideDuration: 5000 });
  };

  const sortBy = (column: string) => {
    if (column === sort) {
      setDirection(direction === "asc" ? "desc" : "asc");
    } else {
      setSort(column);
      setDirection(column === "rank" || column === "name" || column === "age" ? "asc" : "desc");
    }
  };
  const pickView = (next: ProspectView) => {
    setView(next);
    // Ratings are compared within one kind of player.
    if (next !== "summary" && type === "all") setType("Position");
  };
  const pickNeed = (group: DraftNeedGroup | "") => {
    setNeed(group);
    if (group) {
      setSort(`need:${group}`);
      setDirection("desc");
    } else if (sort.startsWith("need:")) {
      setSort("rank");
      setDirection("asc");
    }
  };
  const sortProps = { sort, direction, onSort: sortBy };

  const response = prospects.data;
  const players = response?.players ?? [];
  const skills = type === "all" ? [] : KEY_SKILLS[type];
  const needIsPitching = need ? needs.find((option) => option.group === need)?.pitching : false;

  if (orgId === null) {
    return (
      <SportPanel>
        <SportEmpty>
          The prospects list shows what your own scouts see, so it needs a
          club. You do not run an MLB club.
        </SportEmpty>
      </SportPanel>
    );
  }

  return (
    <SportPanel title={`Prospects${response ? ` · ${response.total.toLocaleString("en-US")}` : ""}`}>
      <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
        <SportSegmented<ProspectShow>
          label="Prospects shown"
          options={[
            ["all", "Everyone"],
            ["board", "My board", boardReady ? undefined : "Boards are not turned on for the league yet"],
            ["scouted", "Scouted"],
            ["unscouted", "Not scouted"],
          ]}
          value={show}
          onChange={setShow}
        />
        <SportSegmented<ProspectType>
          label="Player type"
          options={[
            ["all", "All", view === "summary" ? undefined : "Pick a type to compare ratings"],
            ["Position", "Position"],
            ["Pitcher", "Pitcher"],
          ]}
          value={type}
          onChange={(next) => {
            setType(next);
            if (need && next !== "all" && (next === "Pitcher") !== Boolean(needIsPitching)) pickNeed("");
          }}
        />
        <SportSegmented<ProspectView>
          label="Columns"
          options={[
            ["summary", "Summary"],
            ["ratings", "Ratings"],
            ["potentials", "Potentials"],
          ]}
          value={view}
          onChange={pickView}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
        <select
          aria-label="Fills the need"
          className={`${selectClass} max-w-48`}
          value={need}
          onChange={(event) => pickNeed(event.target.value as DraftNeedGroup | "")}
        >
          <option value="">Any need</option>
          {needs
            .filter((option) => type === "all" || option.pitching === (type === "Pitcher"))
            .map((option) => (
              <option key={option.group} value={option.group}>
                {option.label}
              </option>
            ))}
        </select>
        {need && !needIsPitching && (
          <label className="inline-flex items-center gap-1.5 text-sm">
            <input
              type="checkbox"
              checked={ready}
              onChange={(event) => setReady(event.target.checked)}
            />
            Can play there now
          </label>
        )}
        <select
          aria-label="Comes from"
          className={selectClass}
          value={source}
          onChange={(event) => setSource(event.target.value as ProspectSource)}
        >
          <option value="all">College and high school</option>
          <option value="college">College</option>
          <option value="hs">High school</option>
        </select>
        <input
          type="search"
          aria-label="Search by name"
          placeholder="Search by name"
          className={`${selectClass} w-full sm:w-52`}
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <label className="inline-flex items-center gap-1.5 text-sm">
          <input
            type="checkbox"
            checked={drafted}
            onChange={(event) => setDrafted(event.target.checked)}
          />
          Show drafted players
        </label>
      </div>

      <SportLoad loading={prospects.loading && !response} error={prospects.error} rows={12}>
        {players.length === 0 ? (
          <SportEmpty>
            {show === "board"
              ? "Nobody on your board matches. Add prospects with the star beside their name."
              : "No prospects match."}
          </SportEmpty>
        ) : (
          <div className={`overflow-x-auto ${prospects.loading ? "opacity-60" : ""}`}>
            <table data-keep-table className={`${sportTableClass} min-w-[920px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <SortHead label="Player" column="name" sticky {...sortProps} />
                  <SortHead
                    label="Rank"
                    column="rank"
                    numeric
                    title="The public consensus ranking, not your scouts' view"
                    {...sortProps}
                  />
                  <th scope="col" className={sportCell} title="Where your scouts rate him best">
                    Pos
                  </th>
                  <SortHead label="Age" column="age" numeric {...sortProps} />
                  <th scope="col" className={sportCell}>From</th>
                  {need && (
                    <SortHead
                      label={need}
                      column={`need:${need}`}
                      numeric
                      title={`${needLabel(need, needs)} rating, as your scouts see it`}
                      {...sortProps}
                    />
                  )}
                  {view === "summary" ? (
                    <>
                      <SortHead
                        label="Best"
                        column="best"
                        numeric
                        title="His best position rating, as your scouts see it"
                        {...sortProps}
                      />
                      <SortHead
                        label="Pot"
                        column="potential"
                        numeric
                        title="The average of the potentials your scouts see"
                        {...sortProps}
                      />
                      <th scope="col" className={sportCell} title="Positions he has the experience to play at once">
                        Plays now
                      </th>
                      <th scope="col" className={sportCell} title="What your scouts have confirmed">
                        Scouted
                      </th>
                    </>
                  ) : (
                    skills.map(([attr, short, long]) => (
                      <SortHead
                        key={attr}
                        label={short}
                        column={view === "ratings" ? `${attr}_display` : `${attr}_pot`}
                        numeric
                        title={long}
                        {...sortProps}
                      />
                    ))
                  )}
                  <th scope="col" className={sportCell}>
                    <span className="sr-only">Draft</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {players.map((player) => {
                  const name = prospectName(player);
                  const place = shownBoard.indexOf(player.player_id);
                  const listed = place !== -1;
                  const precise = player.scouted.ratings;
                  return (
                    <tr key={player.player_id} className={sportRowClass}>
                      <td className={`${sportCell} ${sportStickyCell}`}>
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-pressed={listed}
                            aria-label={`${listed ? "Remove" : "Add"} ${name} ${listed ? "from" : "to"} your board`}
                            title={
                              !boardReady
                                ? "Boards are not turned on for the league yet"
                                : listed
                                  ? `On your board at ${place + 1}`
                                  : "Add to the end of your board"
                            }
                            disabled={!boardReady || pending !== null || player.drafted !== null}
                            onClick={() => toggleBoard(player)}
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-0 p-0 text-base leading-none hover:border-0 disabled:opacity-30 ${
                              listed
                                ? "bg-(--accent-primary)/15 text-(--accent-primary)"
                                : "bg-transparent text-(--text-muted) hover:bg-(--sport-surface-2)"
                            }`}
                          >
                            {listed ? "★" : "☆"}
                          </button>
                          <BaseballPlayerLink playerId={player.player_id} name={name} />
                        </span>
                      </td>
                      <td className={`${sportNum} text-(--text-muted)`}>
                        {player.draft_rank ?? "–"}
                      </td>
                      <td className={sportCell}>{prospectSpot(player)}</td>
                      <td className={sportNum}>{player.age ?? "–"}</td>
                      <td className={`${sportCell} text-(--text-muted)`}>{prospectOrigin(player)}</td>
                      {need && (
                        <td className={sportNum}>
                          <Rating value={player.needs[need] ?? null} estimated={!precise} />
                        </td>
                      )}
                      {view === "summary" ? (
                        <>
                          <td className={sportNum}>
                            <Rating value={player.best} estimated={!precise} />
                          </td>
                          <td className={sportNum}>
                            <Rating
                              value={player.potential === null ? null : Math.round(player.potential)}
                              estimated={!player.scouted.potentials}
                            />
                          </td>
                          <td className={`${sportCell} text-(--text-muted)`}>
                            {player.bio.ptype === "Pitcher"
                              ? "Pitcher"
                              : player.ready.length > 0
                                ? player.ready.map((spot) => SPOT_NAMES[spot] ?? spot).join(", ")
                                : "Needs time"}
                          </td>
                          <td className={sportCell}>
                            {precise || player.scouted.potentials ? (
                              <span className="inline-flex gap-1">
                                {precise && <SportChip>Ratings</SportChip>}
                                {player.scouted.potentials && <SportChip>Potential</SportChip>}
                              </span>
                            ) : (
                              <span className="text-(--text-muted)">Not yet</span>
                            )}
                          </td>
                        </>
                      ) : (
                        skills.map(([attr]) => (
                          <td key={attr} className={sportNum}>
                            {view === "ratings" ? (
                              <Rating
                                value={player.ratings[`${attr}_display`] ?? null}
                                estimated={!precise}
                              />
                            ) : (
                              <PotentialGrade
                                grade={player.potentials[`${attr}_pot`] ?? null}
                                estimated={!player.scouted.potentials}
                              />
                            )}
                          </td>
                        ))
                      )}
                      <td className={sportCell}>
                        {player.drafted ? (
                          <span className="text-xs text-(--text-muted)">
                            {room.abbrev(player.drafted.org_id)} · #{player.drafted.overall_pick}
                          </span>
                        ) : (
                          <DraftButton playerId={player.player_id} name={name} room={room} />
                        )}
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
        Every rating here is what your own scouts see, and every order is by
        what they see. A dotted underline is an estimate: select a player to
        spend scouting points on him. Rank is the public consensus.{" "}
        {response && !response.searched
          ? `The list covers the top ${response.pool_limit.toLocaleString("en-US")} by consensus plus your board and everyone you have scouted; a name search reaches the whole pool.`
          : ""}
      </p>
    </SportPanel>
  );
};

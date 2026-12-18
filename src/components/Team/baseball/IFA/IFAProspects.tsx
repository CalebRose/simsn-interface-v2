import { FC, ReactNode, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { useBaseballIFAProspects } from "../../../../_hooks/useBaseballIFA";
import { BaseballService } from "../../../../_services/baseballService";
import {
  IFAWindowStatus,
  heightText,
  ifaOfferBlock,
} from "../../../../_utility/baseballIFA";
import {
  IFAProspect,
  IFAProspectQuery,
  IFAProspectSort,
  IFAProspectStatus,
} from "../../../../models/baseball/baseballIFAModels";
import { Rating } from "../../../Gameplan/BaseballGameplan/lineup/lineupDisplay";
import { gameplanError } from "../../../Gameplan/BaseballGameplan/gameplanControls";
import {
  SportButton,
  SportChip,
  SportPanel,
  SportSegmented,
} from "../../../Common/SportKit";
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
} from "../BaseballPlayerCard";
import { IFAMoney, IFAPhaseChip, IFAStars } from "./ifaDisplay";
import { IFAOfferTarget } from "./IFAOfferModal";

const PAGE_SIZE = 50;
const SEARCH_DELAY_MS = 350;

type ProspectType = "all" | "Position" | "Pitcher";
type ProspectView = "summary" | "ratings" | "potentials";
type ProspectShow = "all" | IFAProspectStatus;

const selectClass =
  "h-9 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)";

// The ratings a club compares prospects on, by the kind of player.
const KEY_SKILLS: Record<"Position" | "Pitcher", [string, string][]> = {
  Position: [
    ["contact", "Con"],
    ["power", "Pow"],
    ["eye", "Eye"],
    ["discipline", "Disc"],
    ["speed", "Spd"],
    ["fieldreact", "Fld"],
    ["throwpower", "Arm"],
  ],
  Pitcher: [
    ["pthrowpower", "Velo"],
    ["pgencontrol", "Ctrl"],
    ["pendurance", "End"],
    ["psequencing", "Seq"],
    ["pickoff", "Pick"],
  ],
};

const SKILL_NAMES: Record<string, string> = {
  Con: "Contact",
  Pow: "Power",
  Disc: "Discipline",
  Spd: "Speed",
  Fld: "Fielding reaction",
  Arm: "Arm strength",
  Velo: "Velocity",
  Ctrl: "Control",
  End: "Endurance",
  Seq: "Sequencing",
  Pick: "Pickoff",
};

interface SortHeadProps {
  label: string;
  column: IFAProspectSort;
  sort: IFAProspectSort;
  direction: "asc" | "desc";
  onSort: (column: IFAProspectSort) => void;
  numeric?: boolean;
  sticky?: boolean;
}

/** A header that orders the whole list on the server, not just this page. */
const SortHead: FC<SortHeadProps> = ({
  label,
  column,
  sort,
  direction,
  onSort,
  numeric = false,
  sticky = false,
}) => (
  <th
    scope="col"
    tabIndex={0}
    aria-sort={
      sort === column ? (direction === "asc" ? "ascending" : "descending") : undefined
    }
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

interface IFAProspectsProps {
  orgId: number;
  leagueYearId: number;
  windowStatus: IFAWindowStatus;
  /** Changes whenever an offer is made elsewhere on the page. */
  refreshKey: number;
  onOffer: (target: IFAOfferTarget) => void;
  /** Above the table: the window's state, or the club's pool. */
  children?: ReactNode;
}

/**
 * Every international amateur a club can sign, a page at a time: who they
 * are, what the club's scouts know, who is on its shortlist and who already
 * has an auction. Selecting a name opens the player, where scouting is done.
 */
export const IFAProspects: FC<IFAProspectsProps> = ({
  orgId,
  leagueYearId,
  windowStatus,
  refreshKey,
  onOffer,
  children,
}) => {
  const [type, setType] = useState<ProspectType>("all");
  const [view, setView] = useState<ProspectView>("summary");
  const [show, setShow] = useState<ProspectShow>("all");
  const [stars, setStars] = useState(0);
  const [area, setArea] = useState("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<IFAProspectSort>("stars");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [offset, setOffset] = useState(0);

  // The search waits for a pause in typing before it asks the server.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);
  useEffect(() => {
    setOffset(0);
  }, [type, show, stars, area, search, sort, direction]);

  const query: IFAProspectQuery = {
    league_year_id: leagueYearId,
    viewing_org_id: orgId,
    page: offset / PAGE_SIZE + 1,
    per_page: PAGE_SIZE,
    ptype: type === "all" ? undefined : type,
    stars: stars || undefined,
    area: area || undefined,
    search: search || undefined,
    status: show === "all" ? undefined : show,
    sort,
    direction,
  };
  const prospects = useBaseballIFAProspects(
    orgId && leagueYearId ? query : null,
    JSON.stringify(query),
  );
  const reload = prospects.reload;
  useEffect(() => {
    if (refreshKey > 0) reload();
  }, [refreshKey, reload]);
  // Scouting in the player window changes what this list may show.
  useBaseballScoutingChange(reload);

  // A shortlist change shows at once and is put back if the save fails.
  const [shortlistEdits, setShortlistEdits] = useState<Record<number, boolean>>({});
  useEffect(() => {
    setShortlistEdits({});
  }, [prospects.response]);
  const isShortlisted = (player: IFAProspect) =>
    shortlistEdits[player.player_id] ?? player.shortlisted;
  const toggleShortlist = async (player: IFAProspect) => {
    const on = !isShortlisted(player);
    setShortlistEdits((edits) => ({ ...edits, [player.player_id]: on }));
    try {
      await BaseballService.SetIFAShortlist({
        org_id: orgId,
        player_id: player.player_id,
        on,
      });
    } catch (cause: unknown) {
      console.error(
        `Baseball IFA: shortlist change for player ${player.player_id} failed`,
        cause,
      );
      setShortlistEdits((edits) => ({ ...edits, [player.player_id]: !on }));
      enqueueSnackbar(gameplanError(cause, "The shortlist could not be changed."), {
        variant: "error",
        autoHideDuration: 5000,
      });
    }
  };

  const pickView = (next: ProspectView) => {
    setView(next);
    // Ratings are compared within one kind of player.
    if (next !== "summary" && type === "all") setType("Position");
  };
  const sortBy = (column: IFAProspectSort) => {
    if (column === sort) {
      setDirection(direction === "asc" ? "desc" : "asc");
    } else {
      setSort(column);
      setDirection(column === "stars" ? "desc" : "asc");
    }
  };
  const sortProps = { sort, direction, onSort: sortBy };

  const response = prospects.response;
  const players = response?.players ?? [];
  const shortlistReady = response?.shortlist_installed ?? true;
  const skills = type === "all" ? [] : KEY_SKILLS[type];

  return (
    <div className="flex flex-col gap-2">
      {children}
      <SportPanel
        title={`Prospects${response ? ` · ${response.total.toLocaleString("en-US")}` : ""}`}
      >
        <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
          <SportSegmented<ProspectShow>
            label="Prospects shown"
            options={[
              ["all", "Everyone"],
              [
                "shortlist",
                "Shortlist",
                shortlistReady ? undefined : "Shortlists are not turned on for the league yet",
              ],
              ["auction", "In an auction"],
              ["available", "No auction yet"],
            ]}
            value={show}
            onChange={setShow}
          />
          <SportSegmented<ProspectType>
            label="Player type"
            options={[
              [
                "all",
                "All",
                view === "summary" ? undefined : "Pick a type to compare ratings",
              ],
              ["Position", "Position"],
              ["Pitcher", "Pitcher"],
            ]}
            value={type}
            onChange={setType}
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
            aria-label="Stars"
            className={selectClass}
            value={stars}
            onChange={(event) => setStars(Number(event.target.value))}
          >
            <option value={0}>Any stars</option>
            {[5, 4, 3, 2, 1].map((count) => (
              <option key={count} value={count}>
                {count} star{count === 1 ? "" : "s"}
              </option>
            ))}
          </select>
          <select
            aria-label="Country"
            className={`${selectClass} max-w-44`}
            value={area}
            onChange={(event) => setArea(event.target.value)}
          >
            <option value="">Any country</option>
            {(response?.areas ?? (area ? [area] : [])).map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <input
            type="search"
            aria-label="Search by name"
            placeholder="Search by name"
            className={`${selectClass} w-full sm:w-52`}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
          />
        </div>

        <SportLoad loading={prospects.loading && !response} error={prospects.error} rows={12}>
          {players.length === 0 ? (
            <SportEmpty>
              {show === "shortlist"
                ? "Nobody on your shortlist matches. Add prospects with the star beside their name."
                : "No prospects match."}
            </SportEmpty>
          ) : (
            <div className={`overflow-x-auto ${prospects.loading ? "opacity-60" : ""}`}>
              <table data-keep-table className={`${sportTableClass} min-w-[900px]`}>
                <thead className={sportHeadClass}>
                  <tr>
                    <SortHead label="Player" column="name" sticky {...sortProps} />
                    <SortHead label="Stars" column="stars" {...sortProps} />
                    <th scope="col" className={sportCell}>Pos</th>
                    <SortHead label="Age" column="age" numeric {...sortProps} />
                    <SortHead label="From" column="area" {...sortProps} />
                    {view === "summary" ? (
                      <>
                        <th scope="col" className={sportCell} title="Bats / throws">B/T</th>
                        <th scope="col" className={sportCell}>Ht</th>
                        <th scope="col" className={`${sportCell} text-right`} title="Overall, as your scouts see it">
                          Ovr
                        </th>
                        <th scope="col" className={sportCell} title="What your scouts have confirmed">
                          Scouted
                        </th>
                      </>
                    ) : (
                      skills.map(([, short]) => (
                        <th
                          key={short}
                          scope="col"
                          className={`${sportCell} text-right`}
                          title={SKILL_NAMES[short] ?? short}
                        >
                          {short}
                        </th>
                      ))
                    )}
                    <th scope="col" className={`${sportCell} text-right`} title="The least he will sign for">
                      Slot value
                    </th>
                    <th scope="col" className={sportCell}>Auction</th>
                    <th scope="col" className={sportCell}>
                      <span className="sr-only">Offer</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((player) => {
                    const name = `${player.bio.firstname} ${player.bio.lastname}`;
                    const listed = isShortlisted(player);
                    const precise = Boolean(player.visibility_context?.attributes_precise);
                    const potentialsKnown = Boolean(
                      player.visibility_context?.potentials_precise,
                    );
                    const auction = player.auction;
                    const myOffer =
                      auction?.my_offer?.status === "active" ? auction.my_offer : null;
                    const block = ifaOfferBlock(
                      windowStatus,
                      auction?.phase ?? null,
                      auction?.my_offer?.status,
                    );
                    return (
                      <tr key={player.player_id} className={sportRowClass}>
                        <td className={`${sportCell} ${sportStickyCell}`}>
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-pressed={listed}
                              aria-label={`${listed ? "Remove" : "Add"} ${name} ${listed ? "from" : "to"} your shortlist`}
                              title={
                                shortlistReady
                                  ? listed
                                    ? "On your shortlist"
                                    : "Add to your shortlist"
                                  : "Shortlists are not turned on for the league yet"
                              }
                              disabled={!shortlistReady}
                              onClick={() => toggleShortlist(player)}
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
                        <td className={sportCell}>
                          <IFAStars stars={player.star_rating} />
                        </td>
                        <td className={sportCell}>
                          {player.listed_position ??
                            (player.bio.ptype === "Pitcher" ? "P" : "–")}
                        </td>
                        <td className={sportNum}>{player.bio.age}</td>
                        <td className={`${sportCell} text-(--text-muted)`}>{player.bio.area}</td>
                        {view === "summary" ? (
                          <>
                            <td className={`${sportCell} text-(--text-muted)`}>
                              {player.bio.bat_hand}/{player.bio.pitch_hand}
                            </td>
                            <td className={`${sportCell} text-(--text-muted)`}>
                              {heightText(player.bio.height)}
                            </td>
                            <td className={sportNum}>
                              <Rating value={player.displayovr} estimated={!precise} />
                            </td>
                            <td className={sportCell}>
                              {precise || potentialsKnown ? (
                                <span className="inline-flex gap-1">
                                  {precise && <SportChip>Ratings</SportChip>}
                                  {potentialsKnown && <SportChip>Potential</SportChip>}
                                </span>
                              ) : (
                                <span className="text-(--text-muted)">Not yet</span>
                              )}
                            </td>
                          </>
                        ) : (
                          skills.map(([attr, short]) => (
                            <td key={short} className={sportNum}>
                              {view === "ratings" ? (
                                <Rating
                                  value={player.ratings[`${attr}_display`] ?? null}
                                  estimated={!precise}
                                />
                              ) : (
                                <PotentialGrade
                                  grade={player.potentials[`${attr}_pot`] ?? null}
                                  estimated={!potentialsKnown}
                                />
                              )}
                            </td>
                          ))
                        )}
                        <td className={sportNum}>
                          <IFAMoney amount={player.slot_value} />
                        </td>
                        <td className={sportCell}>
                          {auction ? (
                            <span className="inline-flex items-center gap-1.5">
                              <IFAPhaseChip phase={auction.phase} />
                              <span className="text-xs text-(--text-muted)">
                                {auction.active_offers} offer
                                {auction.active_offers === 1 ? "" : "s"}
                              </span>
                            </span>
                          ) : (
                            <span className="text-(--text-muted)">–</span>
                          )}
                        </td>
                        <td className={sportCell}>
                          {myOffer && (
                            <span className="mr-2 text-xs">
                              Yours: <IFAMoney amount={myOffer.bonus} />
                            </span>
                          )}
                          {block === null ? (
                            <SportButton
                              size="xs"
                              variant={myOffer ? "secondary" : "primary"}
                              onClick={() =>
                                onOffer({
                                  playerId: player.player_id,
                                  playerName: name,
                                  starRating: player.star_rating,
                                  slotValue: player.slot_value,
                                  auctionId: auction?.auction_id ?? null,
                                  phase: auction?.phase ?? null,
                                  myBonus: myOffer?.bonus ?? null,
                                })
                              }
                            >
                              {myOffer ? "Change" : "Offer"}
                            </SportButton>
                          ) : windowStatus === "active" && auction ? (
                            <span className="text-xs text-(--text-muted)" title={block}>
                              {auction.my_offer?.status === "outbid"
                                ? "You are out"
                                : "Closed to new clubs"}
                            </span>
                          ) : null}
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
          A dotted underline is your scouts&apos; estimate. Select a player to
          see everything about him and to spend scouting points on him. The
          list can be ordered by stars, name, age or country, never by a
          rating your scouts have not confirmed.
        </p>
      </SportPanel>
    </div>
  );
};

/** A potential grade; "?" where the club's scouts have nothing yet. */
const PotentialGrade: FC<{ grade: string | null; estimated: boolean }> = ({
  grade,
  estimated,
}) => {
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

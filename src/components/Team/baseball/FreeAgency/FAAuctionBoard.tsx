import { FC, useState } from "react";
import {
  AuctionBoardEntry,
  AuctionPhase,
} from "../../../../models/baseball/baseballFreeAgencyModels";
import {
  FAClock,
  marketAction,
  nextAdvanceNote,
} from "../../../../_utility/baseballFreeAgency";
import { formatMoneyCompact } from "../../../../_utility/baseballMoney";
import {
  SportButton,
  SportChip,
  SportPanel,
  SportSegmented,
} from "../../../Common/SportKit";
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
import { ratingColor } from "../baseballColorConfig";
import { FAAsk, FAOfferStatusChip, FAStageStepper } from "./FAStage";

type MarketView = "market" | "ratings";
type TypeFilter = "all" | "Pitcher" | "Position";
type StageFilter = "all" | AuctionPhase;
type BidFilter = "all" | "mine" | "contested" | "quiet";

type MarketKey =
  | "name"
  | "pos"
  | "age"
  | "ovr"
  | "war"
  | "ask"
  | "years"
  | "stage"
  | "clubs"
  | RatingKey;

// The ratings that say most about a free agent at a glance: the bat for a
// position player, the arm for a pitcher. The player window has the rest.
const HITTING = [
  ["contact_display", "Con", "Contact"],
  ["power_display", "Pow", "Power"],
  ["eye_display", "Eye", "Eye"],
  ["discipline_display", "Disc", "Discipline"],
  ["speed_display", "Spd", "Speed"],
] as const;
const PITCHING = [
  ["sp_rating", "SP", "Starter rating"],
  ["rp_rating", "RP", "Reliever rating"],
  ["pendurance_display", "End", "Endurance"],
  ["pgencontrol_display", "Ctrl", "Control"],
  ["pthrowpower_display", "Velo", "Velocity"],
] as const;
type RatingKey =
  | (typeof HITTING)[number][0]
  | (typeof PITCHING)[number][0];

const STAGE_ORDER: Record<string, number> = {
  finalize: 0,
  listening: 1,
  open: 2,
};

const overall = (entry: AuctionBoardEntry): number | null => {
  const value = Number(entry.bio?.displayovr);
  return Number.isFinite(value) && value > 0 ? value : null;
};

const PITCHING_KEYS = new Set<string>(PITCHING.map(([key]) => key));

/**
 * A rating as the table shows it: a pitcher's hitting ratings and a
 * position player's pitching ratings are left out (the API sends both for
 * everyone). Sorting uses this too, so a player shown as "–" in a column
 * sinks to the bottom instead of being ranked by a value nobody can see.
 */
const rating = (entry: AuctionBoardEntry, key: RatingKey): number | null => {
  if ((entry.player_type === "Pitcher") !== PITCHING_KEYS.has(key)) return null;
  const value = entry.ratings?.[key];
  return typeof value === "number" ? value : null;
};

const RatingCell: FC<{ value: number | null }> = ({ value }) => (
  <td className={`${sportNum} ${value === null ? "text-(--text-muted)" : ratingColor(value)}`}>
    {value ?? "–"}
  </td>
);

interface FAMarketBoardProps {
  entries: AuctionBoardEntry[];
  loading: boolean;
  error: string | null;
  clock: FAClock;
  /** Opens the offer form for an auction. */
  onOffer: (entry: AuctionBoardEntry) => void;
  /** Opens the player's window. */
  onOpenPlayer: (playerId: number) => void;
}

/**
 * Every free agent who signs through an auction: what he asks, where his
 * auction stands, who is bidding, and the one thing this club can do.
 */
export const FAMarketBoard: FC<FAMarketBoardProps> = ({
  entries,
  loading,
  error,
  clock,
  onOffer,
  onOpenPlayer,
}) => {
  const [view, setView] = useState<MarketView>("market");
  const [type, setType] = useState<TypeFilter>("all");
  const [stage, setStage] = useState<StageFilter>("all");
  const [bids, setBids] = useState<BidFilter>("all");
  const [search, setSearch] = useState("");

  const needle = search.trim().toLowerCase();
  const shown = entries.filter((entry) => {
    if (type !== "all" && entry.player_type !== type) return false;
    if (stage !== "all" && entry.phase !== stage) return false;
    if (bids === "mine" && !entry.my_offer) return false;
    if (bids === "contested" && (entry.offer_count === 0 || entry.my_offer)) {
      return false;
    }
    if (bids === "quiet" && entry.offer_count > 0) return false;
    return !needle || entry.player_name.toLowerCase().includes(needle);
  });

  const sort = useSportSort<AuctionBoardEntry, MarketKey>(
    shown,
    (entry, key) => {
      switch (key) {
        case "name":
          return entry.player_name;
        case "pos":
          return entry.listed_position ?? entry.player_type;
        case "age":
          return entry.age;
        case "ovr":
          return overall(entry);
        case "war":
          return entry.war;
        case "ask":
          return entry.min_aav;
        case "years":
          return entry.max_years;
        case "stage":
          return STAGE_ORDER[entry.phase] ?? 9;
        case "clubs":
          return entry.offer_count;
        default:
          return rating(entry, key);
      }
    },
    "war",
    "desc",
  );

  const showHitting = type !== "Pitcher";
  const showPitching = type !== "Position";

  return (
    <SportPanel
      title={`Auction market · ${shown.length} of ${entries.length}`}
      actions={
        <SportSegmented<MarketView>
          label="Columns"
          options={[
            ["market", "Market"],
            ["ratings", "Ratings"],
          ]}
          value={view}
          onChange={setView}
        />
      }
    >
      <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
        <SportSegmented<TypeFilter>
          label="Player type"
          options={[
            ["all", "All"],
            ["Pitcher", "Pitchers"],
            ["Position", "Position"],
          ]}
          value={type}
          onChange={setType}
        />
        <SportSegmented<StageFilter>
          label="Stage"
          options={[
            ["all", "Any stage"],
            ["open", "Open"],
            ["listening", "Listening"],
            ["finalize", "Final three"],
          ]}
          value={stage}
          onChange={setStage}
        />
        <SportSegmented<BidFilter>
          label="Bidding"
          options={[
            ["all", "All"],
            ["mine", "My offers"],
            ["contested", "Others bidding, not me"],
            ["quiet", "No offers"],
          ]}
          value={bids}
          onChange={setBids}
        />
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search player"
          aria-label="Search player"
          className="h-8 w-full rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary) placeholder:text-(--text-muted) sm:w-48"
        />
      </div>
      <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
        Ratings in this list compare each player with MLB players.
      </p>
      <SportLoad loading={loading} error={error} rows={8}>
        {entries.length === 0 ? (
          <SportEmpty>
            No free agents are in an auction right now. Players with six or
            more service years enter one when their contract ends.
          </SportEmpty>
        ) : shown.length === 0 ? (
          <SportEmpty>No auctions match these filters.</SportEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table data-keep-table className={`${sportTableClass} min-w-[900px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <SportSortHeader label="Player" column="name" sort={sort} />
                  <SportSortHeader label="Pos" column="pos" sort={sort} />
                  <SportSortHeader label="Age" column="age" sort={sort} numeric />
                  <SportSortHeader
                    label="OVR"
                    column="ovr"
                    sort={sort}
                    numeric
                    title="Overall, as your scouts see it"
                  />
                  {view === "market" ? (
                    <>
                      <SportSortHeader
                        label="WAR"
                        column="war"
                        sort={sort}
                        numeric
                        title="Blended over his last three seasons; it sets his ask"
                      />
                      <SportSortHeader
                        label="Ask / yr"
                        column="ask"
                        sort={sort}
                        numeric
                        title="The value per year he will accept. A bonus dollar counts extra."
                      />
                      <SportSortHeader
                        label="Years"
                        column="years"
                        sort={sort}
                        numeric
                        title="Contract lengths he will accept"
                      />
                      <SportSortHeader label="Stage" column="stage" sort={sort} />
                      <SportSortHeader
                        label="Clubs bidding"
                        column="clubs"
                        sort={sort}
                        title="Alphabetical. Amounts are never shown."
                      />
                      <th scope="col" className={sportCell}>
                        My offer
                      </th>
                    </>
                  ) : (
                    <>
                      {showHitting &&
                        HITTING.map(([key, label, title]) => (
                          <SportSortHeader
                            key={key}
                            label={label}
                            column={key}
                            sort={sort}
                            numeric
                            title={title}
                          />
                        ))}
                      {showPitching &&
                        PITCHING.map(([key, label, title]) => (
                          <SportSortHeader
                            key={key}
                            label={label}
                            column={key}
                            sort={sort}
                            numeric
                            title={title}
                          />
                        ))}
                      <SportSortHeader
                        label="Ask / yr"
                        column="ask"
                        sort={sort}
                        numeric
                      />
                    </>
                  )}
                  <th scope="col" className={`${sportCell} text-right`}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {sort.sorted.map((entry) => {
                  const myStatus = entry.my_offer
                    ? (entry.my_offer.status ?? "active")
                    : null;
                  const action = marketAction(
                    entry.phase,
                    myStatus,
                    entry.offer_count,
                  );
                  const pitcher = entry.player_type === "Pitcher";
                  const ovr = overall(entry);
                  return (
                    <tr key={entry.auction_id} className={sportRowClass}>
                      <td className={`${sportCell} ${sportStickyCell}`}>
                        <BaseballPlayerLink
                          playerId={entry.player_id}
                          name={entry.player_name}
                          onOpen={onOpenPlayer}
                        />
                      </td>
                      <td className={sportCell}>
                        {entry.listed_position ?? (pitcher ? "P" : "–")}
                      </td>
                      <td className={sportNum}>{entry.age}</td>
                      <td
                        className={`${sportNum} ${ovr === null ? "" : ratingColor(ovr)}`}
                      >
                        {ovr ?? "–"}
                      </td>
                      {view === "market" ? (
                        <>
                          <td className={sportNum}>{entry.war.toFixed(1)}</td>
                          <td className={sportNum}>
                            <FAAsk
                              minAav={entry.min_aav}
                              initialMinAav={entry.initial_min_aav}
                              quietRounds={
                                entry.offer_count === 0
                                  ? (entry.rounds_without_offer ?? 0)
                                  : 0
                              }
                            />
                          </td>
                          <td className={sportNum}>
                            {entry.min_years === entry.max_years
                              ? entry.min_years
                              : `${entry.min_years}–${entry.max_years}`}
                          </td>
                          <td className={sportCell}>
                            <FAStageStepper phase={entry.phase} />
                            <div className="mt-0.5 text-[0.7rem] text-(--text-muted)">
                              {nextAdvanceNote(
                                {
                                  phase: entry.phase,
                                  offerCount: entry.offer_count,
                                  phaseStartedWeek: entry.phase_started_week,
                                },
                                clock,
                              )}
                            </div>
                          </td>
                          <td className={sportCell}>
                            {entry.offer_count === 0 ? (
                              <span className="text-(--text-muted)">None yet</span>
                            ) : (
                              <span title={`${entry.offer_count} active offers`}>
                                <span className="font-semibold tabular-nums">
                                  {entry.offer_count}
                                </span>{" "}
                                <span className="text-xs text-(--text-muted)">
                                  {entry.competing_teams.join(", ")}
                                </span>
                              </span>
                            )}
                          </td>
                          <td className={sportCell}>
                            {entry.my_offer && myStatus ? (
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="tabular-nums"
                                  title="Your offer as he values it, per year. Compare with his ask."
                                >
                                  {formatMoneyCompact(
                                    (entry.my_offer.offer_value ??
                                      entry.my_offer.total_value) /
                                      Math.max(entry.my_offer.years, 1),
                                  )}
                                  <span className="text-xs text-(--text-muted)">
                                    {" "}
                                    × {entry.my_offer.years}
                                  </span>
                                </span>
                                <FAOfferStatusChip status={myStatus} />
                              </span>
                            ) : (
                              <span className="text-(--text-muted)">–</span>
                            )}
                          </td>
                        </>
                      ) : (
                        <>
                          {showHitting &&
                            HITTING.map(([key]) => (
                              <RatingCell key={key} value={rating(entry, key)} />
                            ))}
                          {showPitching &&
                            PITCHING.map(([key]) => (
                              <RatingCell key={key} value={rating(entry, key)} />
                            ))}
                          <td className={sportNum}>
                            <FAAsk minAav={entry.min_aav} />
                          </td>
                        </>
                      )}
                      <td className={`${sportCell} text-right`}>
                        {action.kind === "none" ? (
                          <span title={action.note}>
                            <SportChip>{action.label}</SportChip>
                          </span>
                        ) : (
                          <SportButton
                            size="xs"
                            variant={action.kind === "offer" ? "primary" : "secondary"}
                            title={action.note}
                            onClick={() => onOffer(entry)}
                          >
                            {action.label}
                          </SportButton>
                        )}
                        {action.kind === "offer" && action.note && (
                          <div className="mt-0.5 text-[0.7rem] font-semibold text-(--accent-warning)">
                            Last round to join
                          </div>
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
    </SportPanel>
  );
};

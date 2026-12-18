import { FC, useEffect, useRef, useState } from "react";
import { BaseballService } from "../../../../_services/baseballService";
import {
  FAPoolPlayer,
  FAPoolResponse,
  FAType,
  FA_TYPE_LABELS,
} from "../../../../models/baseball/baseballFreeAgencyModels";
import {
  FA_TIER_NOTES,
  RATING_LEVEL_NAMES,
} from "../../../../_utility/baseballFreeAgency";
import { formatMoney } from "../../../../_utility/baseballMoney";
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
import { BaseballPlayerLink } from "../BaseballPlayerCard";
import { ratingColor } from "../baseballColorConfig";

const PAGE_SIZE = 50;
const SEARCH_WAIT_MS = 400;

type TierFilter = "all" | Exclude<FAType, "mlb_fa">;
type TypeFilter = "all" | "Pitcher" | "Position";
// The orders the API can sort the whole pool by, not just the page shown.
type SignSort = "ovr" | "age" | "name";

const SORTS: Record<SignSort, { sort: string; dir: "asc" | "desc" }> = {
  ovr: { sort: "ovr", dir: "desc" },
  age: { sort: "age", dir: "asc" },
  name: { sort: "name", dir: "asc" },
};

interface FASignNowListProps {
  orgId: number;
  leagueYearId: number;
  /** Changes when the list should be fetched again (a signing, a new round). */
  refreshKey: number;
  onSign: (player: FAPoolPlayer) => void;
  onOpenPlayer: (playerId: number) => void;
}

/**
 * Free agents who sign at a set price instead of through an auction: the
 * first club to meet the price gets the player.
 */
export const FASignNowList: FC<FASignNowListProps> = ({
  orgId,
  leagueYearId,
  refreshKey,
  onSign,
  onOpenPlayer,
}) => {
  const [tier, setTier] = useState<TierFilter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [order, setOrder] = useState<SignSort>("ovr");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [pool, setPool] = useState<FAPoolResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // The search waits for typing to stop before it asks the API.
  const searchTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(searchTimer.current), []);
  const onSearchInput = (value: string) => {
    setSearchInput(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      setSearch(value.trim());
      setOffset(0);
    }, SEARCH_WAIT_MS);
  };

  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    setLoading(true);
    setError(null);
    BaseballService.GetFreeAgentPool({
      viewing_org_id: orgId,
      league_year_id: leagueYearId,
      page: offset / PAGE_SIZE + 1,
      per_page: PAGE_SIZE,
      sort: SORTS[order].sort,
      dir: SORTS[order].dir,
      ptype: type === "all" ? undefined : type,
      search: search.length >= 2 ? search : undefined,
      path: tier === "all" ? "sign" : undefined,
      fa_type: tier === "all" ? undefined : tier,
    })
      .then((response) => {
        if (current) setPool(response);
      })
      .catch((cause: unknown) => {
        console.error("Free agency: sign-now list failed to load", cause);
        if (current) setError("The free agent list could not be loaded. Try again in a moment.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, offset, order, type, tier, search, refreshKey]);

  const players = pool?.players ?? [];

  return (
    <SportPanel title={`Sign now · ${(pool?.total ?? 0).toLocaleString("en-US")} players`}>
      <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
        These players sign at a set one-year price. There is no auction: the
        first club to sign a player gets him. A rating here compares a player
        with others at the level he last played, shown beside it, so a 70
        against college players is not a 70 against MLB players.
      </p>
      <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
        <SportSegmented<TierFilter>
          label="Tier"
          options={[
            ["all", "All tiers"],
            ["arb", FA_TYPE_LABELS.arb],
            ["pre_arb", FA_TYPE_LABELS.pre_arb],
            ["milb_fa", FA_TYPE_LABELS.milb_fa],
          ]}
          value={tier}
          onChange={(value) => {
            setTier(value);
            setOffset(0);
          }}
        />
        <SportSegmented<TypeFilter>
          label="Player type"
          options={[
            ["all", "All"],
            ["Pitcher", "Pitchers"],
            ["Position", "Position"],
          ]}
          value={type}
          onChange={(value) => {
            setType(value);
            setOffset(0);
          }}
        />
        <SportSegmented<SignSort>
          label="Order"
          options={[
            ["ovr", "Best overall"],
            ["age", "Youngest"],
            ["name", "Name"],
          ]}
          value={order}
          onChange={(value) => {
            setOrder(value);
            setOffset(0);
          }}
        />
        <input
          type="search"
          value={searchInput}
          onChange={(event) => onSearchInput(event.target.value)}
          placeholder="Search player"
          aria-label="Search player"
          className="h-8 w-full rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary) placeholder:text-(--text-muted) sm:w-48"
        />
      </div>
      <SportLoad loading={loading} error={error} rows={10}>
        {players.length === 0 ? (
          <SportEmpty>No free agents match these filters.</SportEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table data-keep-table className={`${sportTableClass} min-w-[760px]`}>
              <thead className={sportHeadClass}>
                <tr>
                  <th scope="col" className={sportCell}>
                    Player
                  </th>
                  <th scope="col" className={sportCell}>
                    Pos
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    Age
                  </th>
                  <th
                    scope="col"
                    className={`${sportCell} text-right`}
                    title="Overall, as your scouts see it, against players at the level beside it"
                  >
                    OVR
                  </th>
                  <th
                    scope="col"
                    className={sportCell}
                    title="The level his ratings are measured against: the last one he played at"
                  >
                    Rated vs
                  </th>
                  <th scope="col" className={sportCell}>
                    Tier
                  </th>
                  <th scope="col" className={sportCell}>
                    Last with
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    Price / yr
                  </th>
                  <th scope="col" className={`${sportCell} text-right`}>
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {players.map((player) => {
                  const price = player.demand
                    ? Number(player.demand.min_aav)
                    : null;
                  const ovr = Number(player.displayovr);
                  return (
                    <tr key={player.id} className={sportRowClass}>
                      <td className={`${sportCell} ${sportStickyCell}`}>
                        <BaseballPlayerLink
                          playerId={player.id}
                          name={`${player.bio.firstname} ${player.bio.lastname}`}
                          onOpen={onOpenPlayer}
                        />
                      </td>
                      <td className={sportCell}>
                        {player.listed_position ??
                          (player.bio.ptype === "Pitcher" ? "P" : "–")}
                      </td>
                      <td className={sportNum}>{player.bio.age}</td>
                      <td
                        className={`${sportNum} ${Number.isFinite(ovr) && ovr > 0 ? ratingColor(ovr) : ""}`}
                      >
                        {Number.isFinite(ovr) && ovr > 0 ? ovr : "–"}
                      </td>
                      <td className={`${sportCell} text-(--text-muted)`}>
                        {RATING_LEVEL_NAMES[player.last_level || 9] ?? "MLB"}
                      </td>
                      <td className={sportCell}>
                        <span title={FA_TIER_NOTES[player.fa_type]}>
                          <SportChip>
                            {FA_TYPE_LABELS[player.fa_type] ?? player.fa_type}
                          </SportChip>
                        </span>
                      </td>
                      <td className={`${sportCell} text-(--text-muted)`}>
                        {player.last_org_abbrev ?? "–"}
                      </td>
                      <td className={sportNum}>
                        {price !== null && Number.isFinite(price)
                          ? formatMoney(price)
                          : "–"}
                      </td>
                      <td className={`${sportCell} text-right`}>
                        {player.demand ? (
                          <SportButton
                            size="xs"
                            variant="success"
                            onClick={() => onSign(player)}
                          >
                            Sign
                          </SportButton>
                        ) : (
                          <span title="His price has not been set yet. Open his window to see him.">
                            <SportChip>No price yet</SportChip>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <SportPager
          offset={offset}
          pageSize={PAGE_SIZE}
          total={pool?.total ?? 0}
          onChange={setOffset}
        />
      </SportLoad>
    </SportPanel>
  );
};

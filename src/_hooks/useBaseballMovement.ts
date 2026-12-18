import { useCallback, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { ApiError } from "../_helper/fetchHelper";
import { BaseballService } from "../_services/baseballService";
import { seasonLines } from "../_utility/baseballMovement";
import {
  MovementView,
  TradeBlockView,
} from "../models/baseball/baseballMovementModels";
import { KeyedLoad, useKeyedLoad } from "./useKeyedLoad";

const NOT_LIVE =
  "This page needs the latest league server update, which is not live yet.";

/** What the league server said about a refused request, or a fallback. */
const refusal = (cause: unknown, fallback: string): string =>
  cause instanceof ApiError && cause.status === 400 && cause.message ? cause.message : fallback;

export interface BaseballMovement {
  view: KeyedLoad<MovementView>;
  /** True while a move is being made: every control waits. */
  busy: boolean;
  reload: () => void;
  /**
   * Does one thing to the organization (a move, a trade block change), says
   * how it went, and reads the organization again. Resolves to whether it
   * worked.
   */
  act: (work: () => Promise<unknown>, done: string, failed: string) => Promise<boolean>;
}

/** A club's players at every level, and the means to change them. */
export const useBaseballMovement = (
  orgId: number | null,
  leagueYearId: number,
): BaseballMovement => {
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const view = useKeyedLoad(
    orgId && leagueYearId ? `${orgId}:${leagueYearId}:${version}` : null,
    () => BaseballService.GetMovementView(orgId as number, leagueYearId),
    {
      what: "Baseball movement: organization",
      failed: "Your organization could not be loaded. Try again shortly.",
      notLive: NOT_LIVE,
    },
  );
  const reload = useCallback(() => setVersion((count) => count + 1), []);
  const act = useCallback(
    async (work: () => Promise<unknown>, done: string, failed: string) => {
      setBusy(true);
      try {
        await work();
        enqueueSnackbar(done, { variant: "success", autoHideDuration: 3000 });
        return true;
      } catch (cause: unknown) {
        console.error(`Baseball movement: "${failed}" for org ${orgId}`, cause);
        enqueueSnackbar(refusal(cause, failed), { variant: "error", autoHideDuration: 7000 });
        return false;
      } finally {
        setBusy(false);
        // Whatever happened, show the organization as the server has it.
        reload();
      }
    },
    [orgId, reload],
  );
  return { view, busy, reload, act };
};

/** The league's trade block as the viewer's scouts see it. Null org waits. */
export const useBaseballTradeBlock = (
  viewingOrgId: number | null,
  version = 0,
): KeyedLoad<TradeBlockView> =>
  useKeyedLoad(
    viewingOrgId ? `${viewingOrgId}:${version}` : null,
    () => BaseballService.GetTradeBlock(viewingOrgId as number),
    {
      what: "Baseball trade block",
      failed: "The trade block could not be loaded. Try again shortly.",
      notLive: "The trade block needs the latest league server update, which is not live yet.",
    },
  );

/**
 * What each of a club's players has done this season, at whatever level, as
 * a short line. Context for a move, so a failure only leaves the lines out.
 */
export const useBaseballOrgSeasonLines = (
  orgId: number | null,
  leagueYearId: number,
): Map<number, { batting?: string; pitching?: string }> => {
  const lines = useKeyedLoad(
    orgId && leagueYearId ? `${orgId}:${leagueYearId}` : null,
    async () => {
      const shared = { league_year_id: leagueYearId, org_id: orgId as number, page_size: 0 };
      const [batting, pitching] = await Promise.all([
        BaseballService.GetBattingLeaders({ ...shared, sort: "pa" }),
        BaseballService.GetPitchingLeaders({ ...shared, sort: "ip" }),
      ]);
      return seasonLines(batting.leaders, pitching.leaders);
    },
    {
      what: "Baseball movement: season lines",
      failed: "This season's lines could not be loaded.",
    },
  );
  return lines.data ?? new Map();
};

// ─── Who is on the block, for a chip beside a name ──────────────────────────

/** A player's listing: the club offering him and what it said. */
export interface BaseballBlockListing {
  orgAbbrev: string;
  note: string | null;
}

type Listings = Map<number, BaseballBlockListing>;

// One read of the block serves every row and window on a page. It is asked
// for again after a minute, or at once when the user changes the block.
const LISTINGS_FRESH_MS = 60_000;
const NO_LISTINGS: Listings = new Map();
let listingsCache: { orgId: number; at: number; request: Promise<Listings> } | null = null;
const listingsListeners = new Set<() => void>();

const loadListings = (viewingOrgId: number): Promise<Listings> => {
  const now = Date.now();
  if (
    listingsCache &&
    listingsCache.orgId === viewingOrgId &&
    now - listingsCache.at < LISTINGS_FRESH_MS
  ) {
    return listingsCache.request;
  }
  const request = BaseballService.GetTradeBlock(viewingOrgId)
    .then(
      (block): Listings =>
        new Map(
          block.players.map((player) => [
            player.player_id,
            { orgAbbrev: player.org_abbrev, note: player.note },
          ]),
        ),
    )
    .catch((cause: unknown) => {
      // A chip is context: without the block, names are shown without one.
      // A server that does not have the block yet answers 404, every time.
      if (!(cause instanceof ApiError && cause.status === 404)) {
        console.error(`Baseball trade block: listings for org ${viewingOrgId} failed`, cause);
      }
      return NO_LISTINGS;
    });
  listingsCache = { orgId: viewingOrgId, at: now, request };
  return request;
};

/** Forget the block as last read: call after listing or unlisting a player. */
export const refreshBaseballBlockListings = (): void => {
  listingsCache = null;
  listingsListeners.forEach((listener) => listener());
};

/**
 * Every player on the league's trade block, by id, for marking names. Pass
 * null (college, or no club) to mark nobody.
 */
export const useBaseballBlockListings = (viewingOrgId: number | null): Listings => {
  const [listings, setListings] = useState<Listings>(NO_LISTINGS);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const listener = () => setVersion((count) => count + 1);
    listingsListeners.add(listener);
    return () => {
      listingsListeners.delete(listener);
    };
  }, []);
  useEffect(() => {
    if (viewingOrgId === null) {
      setListings(NO_LISTINGS);
      return;
    }
    let current = true;
    loadListings(viewingOrgId).then((loaded) => {
      if (current) setListings(loaded);
    });
    return () => {
      current = false;
    };
  }, [viewingOrgId, version]);
  return listings;
};

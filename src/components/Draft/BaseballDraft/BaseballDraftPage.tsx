/**
 * The baseball draft, in one place: the live room, the pool as the club's
 * scouts see it, the club's board and plan (what its picks are when nobody
 * is at the desk), every pick and pick trade, and signing the class.
 *
 * Twenty rounds is too long to sit through, so the page is built around
 * automation: a club sets a board and a plan, flips autopilot on whenever it
 * likes, and can still step in and pick for itself when it is on the clock.
 */
import { FC, useCallback, useMemo } from "react";
import { enqueueSnackbar } from "notistack";
import { League, SimMLB } from "../../../_constants/constants";
import { useAuthStore } from "../../../context/AuthContext";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { useBaseballDraftPlan } from "../../../_hooks/useBaseballDraftRoom";
import { BaseballService } from "../../../_services/baseballService";
import { SportBannerSections, useSportSectionTab } from "../../Common/SportBanner";
import { SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../Common/SportTable";
import { gameplanError } from "../../Gameplan/BaseballGameplan/gameplanControls";
import { useBaseballOrg } from "../../LandingPage/baseballNav";
import { DraftAdmin } from "./room/DraftAdmin";
import { DraftBoardPlan } from "./room/DraftBoardPlan";
import { DraftProspects } from "./room/DraftProspects";
import { DraftResults } from "./room/DraftResults";
import { DraftRoom } from "./room/DraftRoom";
import { DraftSigning } from "./room/DraftSigning";
import { DraftStatusBar } from "./room/DraftStatusBar";
import { DraftRoomView } from "./room/draftDisplay";
import { useBaseballDraftState } from "./useBaseballDraftState";

type DraftSection = "room" | "prospects" | "plan" | "picks" | "signing" | "admin";

const SECTIONS: ReadonlyArray<readonly [DraftSection, string]> = [
  ["room", "Draft room"],
  ["prospects", "Prospects"],
  ["plan", "Board and plan"],
  ["picks", "Picks"],
  ["signing", "Signing"],
];
const ADMIN_SECTIONS: ReadonlyArray<readonly [DraftSection, string]> = [
  ...SECTIONS,
  ["admin", "Run the draft"],
];

interface BaseballDraftPageProps {
  league: League;
}

export const BaseballDraftPage: FC<BaseballDraftPageProps> = () => {
  const { currentUser } = useAuthStore();
  const { seasonContext, organizations } = useSimBaseballStore();
  const { org, accent } = useBaseballOrg(SimMLB);
  const orgId = org?.id ?? null;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;
  const isAdmin = currentUser?.roleID === "Admin";

  const tabs = isAdmin ? ADMIN_SECTIONS : SECTIONS;
  const [section, setSection] = useSportSectionTab(tabs, "room");

  const draft = useBaseballDraftState(leagueYearId || null);
  const plan = useBaseballDraftPlan(orgId, leagueYearId);
  const { draftState, boardPicks, currentOverall, refetchState, refetchBoard } = draft;
  const state = draft.notSetUp ? null : draftState;

  const clubs = useMemo(
    () =>
      (organizations ?? [])
        .filter((entry) => entry.league === "mlb")
        .map((entry) => ({ id: entry.id, abbrev: entry.org_abbrev }))
        .sort((a, b) => a.abbrev.localeCompare(b.abbrev)),
    [organizations],
  );
  const abbrev = useCallback(
    (id: number | null | undefined) =>
      clubs.find((club) => club.id === id)?.abbrev ?? (id ? `Org ${id}` : "–"),
    [clubs],
  );

  const myTurn =
    orgId !== null &&
    state?.phase === "IN_PROGRESS" &&
    draft.currentPick?.current_org_id === orgId &&
    draft.currentPick.player_id === null;

  const draftPlayer = useCallback(
    async (playerId: number, name: string) => {
      if (!orgId || !leagueYearId) return;
      try {
        await BaseballService.MakeDraftPick({
          league_year_id: leagueYearId,
          org_id: orgId,
          player_id: playerId,
        });
        enqueueSnackbar(`You drafted ${name}.`, { variant: "success", autoHideDuration: 4000 });
      } catch (cause: unknown) {
        console.error(`Baseball draft: org ${orgId} drafting player ${playerId} failed`, cause);
        enqueueSnackbar(gameplanError(cause, `${name} could not be drafted.`), {
          variant: "error",
          autoHideDuration: 6000,
        });
      }
      // The socket carries the pick; this covers a missed event.
      await Promise.all([refetchState(), refetchBoard()]);
    },
    [orgId, leagueYearId, refetchState, refetchBoard],
  );

  const room: DraftRoomView = {
    leagueYearId,
    orgId,
    state,
    picks: boardPicks,
    currentOverall,
    abbrev,
    myTurn: Boolean(myTurn),
    draft: draftPlayer,
  };

  // Before the league sets the draft up, plans can still be read and saved.
  const plansReady = plan.response?.installed ?? state?.plans_installed ?? false;
  const savePlan = plan.save;
  const setAutopilot = useCallback(
    async (on: boolean) => {
      const problem = await savePlan({
        autopilot: on,
        updated_by: currentUser?.username,
      });
      if (!problem) await refetchState();
      return problem;
    },
    [savePlan, currentUser?.username, refetchState],
  );
  const saveBoard = useCallback(
    (board: number[]) => savePlan({ board, updated_by: currentUser?.username }),
    [savePlan, currentUser?.username],
  );
  const refetchAll = useCallback(() => {
    refetchState();
    refetchBoard();
  }, [refetchState, refetchBoard]);

  if (!leagueYearId) {
    return (
      <SportPanel>
        <SportEmpty>The season could not be read, so the draft cannot be shown.</SportEmpty>
      </SportPanel>
    );
  }

  return (
    <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
      <SportBannerSections tabs={tabs} value={section} onChange={setSection} />

      <SportLoad loading={draft.isLoading} error={draft.error} rows={8}>
        <DraftStatusBar
          room={room}
          secondsRemaining={draft.secondsRemaining}
          autopilot={plan.response ? plan.response.autopilot : null}
          plansReady={plansReady}
          onAutopilot={setAutopilot}
          accent={accent}
        />

        {section === "room" && (
          <DraftRoom
            room={room}
            plansReady={plansReady}
            planVersion={plan.version}
            onOpenProspects={() => setSection("prospects")}
            onOpenPlan={() => setSection("plan")}
          />
        )}
        {section === "prospects" && (
          <DraftProspects
            room={room}
            board={plan.response?.board ?? []}
            boardReady={plansReady}
            onBoard={saveBoard}
            needs={plan.response?.needs}
          />
        )}
        {section === "plan" && (
          <DraftBoardPlan
            room={room}
            plan={plan}
            onOpenProspects={() => setSection("prospects")}
          />
        )}
        {section === "picks" && (
          <DraftResults
            room={room}
            tradeVersion={draft.tradeVersion}
            clubs={clubs}
            onTraded={refetchAll}
          />
        )}
        {section === "signing" && <DraftSigning room={room} />}
        {section === "admin" && isAdmin && (
          <DraftAdmin room={room} clubs={clubs} onChanged={refetchAll} />
        )}
      </SportLoad>
    </div>
  );
};

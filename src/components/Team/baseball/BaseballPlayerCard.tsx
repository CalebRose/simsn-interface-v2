import {
  FC,
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSnackbar } from "notistack";
import { SimMLB } from "../../../_constants/constants";
import { useBaseballFace } from "../../../_hooks/useBaseballFaces";
import { BaseballService } from "../../../_services/baseballService";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import { ScoutingBudget } from "../../../models/baseball/baseballScoutingModels";
import { SportFaceColors, SportPlayerFace } from "../../Common/SportPlayerFace";
import { sportLinkClass, sportLinkProps } from "../../Common/SportTable";
import { PlayerModal } from "./PlayerModal";

// One player window for the whole of baseball: wherever a player's name
// appears, selecting it opens this window. BaseballRouteFrame wraps every
// baseball page in the provider, so a page needs no modal of its own.

const OpenPlayer = createContext<(playerId: number) => void>(() => {});

/** Opens the player window for a player id. Works on any baseball page. */
export const useBaseballOpenPlayer = () => useContext(OpenPlayer);

type ScoutingListener = () => void;
const ScoutingListeners = createContext<Set<ScoutingListener> | null>(null);

/**
 * Runs `listener` whenever a scouting action in the shared player window
 * spends points, so a page listing players can show what was learned.
 */
export const useBaseballScoutingChange = (listener: ScoutingListener) => {
  const listeners = useContext(ScoutingListeners);
  const latest = useRef(listener);
  latest.current = listener;
  useEffect(() => {
    if (!listeners) return;
    const call = () => latest.current();
    listeners.add(call);
    return () => {
      listeners.delete(call);
    };
  }, [listeners]);
};

/**
 * A player's name, with their face beside it, that opens their window. The
 * faces of a whole table are fetched together (useBaseballFace).
 */
export const BaseballPlayerLink: FC<{
  playerId: number;
  name: ReactNode;
  classes?: string;
  /** The face beside the name. Off where the row already draws one. */
  face?: boolean;
  /** The player's team, for the ring round the face and the jersey colours. */
  teamId?: number | null;
  /** Called instead of opening the shared window, for a page with its own. */
  onOpen?: (playerId: number) => void;
}> = ({ playerId, name, classes = "", face = true, teamId, onOpen }) => {
  const openShared = useBaseballOpenPlayer();
  const faceData = useBaseballFace(playerId, face);
  const { allTeams } = useSimBaseballStore();
  const team = teamId
    ? allTeams.find((candidate) => candidate.team_id === teamId)
    : undefined;
  const colors: SportFaceColors | null = team
    ? { one: team.color_one, two: team.color_two, three: team.color_three }
    : null;
  const link = (
    <span
      {...sportLinkProps(() => (onOpen ?? openShared)(playerId))}
      className={`${sportLinkClass} ${classes}`}
    >
      {name}
    </span>
  );
  if (!face) return link;
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 align-middle">
      <SportPlayerFace
        face={faceData}
        colors={colors}
        variant="avatar"
        classes="h-7 w-7"
      />
      {link}
    </span>
  );
};

/**
 * Holds the one player window for a baseball page, opened in the viewer's
 * organisation for the page's league.
 */
export const BaseballPlayerCardProvider: FC<{
  league: string;
  children: ReactNode;
}> = ({ league, children }) => {
  const { mlbOrganization, collegeOrganization, seasonContext } =
    useSimBaseballStore();
  const { enqueueSnackbar } = useSnackbar();
  const orgId =
    (league === SimMLB ? mlbOrganization : collegeOrganization)?.id ?? null;
  const leagueYearId = seasonContext?.current_league_year_id ?? null;
  const [playerId, setPlayerId] = useState<number | null>(null);
  const [scoutingBudget, setScoutingBudget] = useState<ScoutingBudget | null>(
    null,
  );
  const open = useCallback((id: number) => setPlayerId(id), []);
  const close = useCallback(() => setPlayerId(null), []);
  // A window left open would follow the user to the next page.
  useEffect(() => close, [close]);

  // The window shows scouting actions, so it needs the points left. Asked
  // for only once a window is open, and again after an action spends some.
  const isOpen = playerId !== null;
  const loadBudget = useCallback(() => {
    if (orgId === null || leagueYearId === null) return;
    BaseballService.GetScoutingBudget(orgId, leagueYearId)
      .then(setScoutingBudget)
      .catch((error: unknown) => {
        console.error(
          `Baseball player window: scouting budget for org ${orgId} failed`,
          error,
        );
        enqueueSnackbar("Could not load your scouting points.", {
          variant: "error",
        });
      });
  }, [orgId, leagueYearId, enqueueSnackbar]);
  useEffect(() => {
    if (isOpen) loadBudget();
  }, [isOpen, loadBudget]);

  // Pages that list players hear about each scouting action.
  const [listeners] = useState(() => new Set<ScoutingListener>());
  const onScouted = useCallback(() => {
    loadBudget();
    listeners.forEach((listener) => listener());
  }, [loadBudget, listeners]);

  return (
    <OpenPlayer.Provider value={open}>
      <ScoutingListeners.Provider value={listeners}>
      {children}
      {playerId !== null && orgId !== null && leagueYearId !== null && (
        <PlayerModal
          key={playerId}
          isOpen
          onClose={close}
          playerId={playerId}
          orgId={orgId}
          leagueYearId={leagueYearId}
          league={league}
          context="scouting"
          scoutingBudget={scoutingBudget}
          onBudgetChanged={onScouted}
        />
      )}
      </ScoutingListeners.Provider>
    </OpenPlayer.Provider>
  );
};

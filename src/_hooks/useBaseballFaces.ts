import { useEffect, useSyncExternalStore } from "react";
import { BaseballService } from "../_services/baseballService";
import { useSimBaseballStore } from "../context/SimBaseballContext";
import { FaceDataResponse } from "../models/footballModels";

// Faces for baseball player rows. The bootstrap already carries the faces of
// rostered MLB-organisation players; anyone else (free agents, prospects,
// recruits, college players, a box score's visitors) is fetched by id. A
// table of fifty players asks for fifty faces: they are gathered for a moment
// and fetched together, a hundred per call, and kept for the visit (a face
// does not change). Null is a player the API has no face for, so they are
// not asked about again.

const BATCH_WAIT_MS = 25;
const BATCH_SIZE = 100;

const faces = new Map<number, FaceDataResponse | null>();
const queued = new Set<number>();
const asking = new Set<number>();
const listeners = new Set<() => void>();
let timer = 0;

const notify = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const flush = () => {
  timer = 0;
  const ids = [...queued];
  queued.clear();
  for (let start = 0; start < ids.length; start += BATCH_SIZE) {
    const batch = ids.slice(start, start + BATCH_SIZE);
    batch.forEach((id) => asking.add(id));
    BaseballService.GetFacesByIds(batch)
      .then((found) => {
        for (const id of batch) faces.set(id, found[id] ?? null);
      })
      .catch((error: unknown) => {
        // Left unknown, so the next row to show the player asks again. A
        // missing face is cosmetic, so this is logged and not shown.
        console.error(
          `Baseball faces: could not load ${batch.length} faces`,
          error,
        );
      })
      .finally(() => {
        batch.forEach((id) => asking.delete(id));
        notify();
      });
  }
};

const request = (playerId: number) => {
  if (faces.has(playerId) || queued.has(playerId) || asking.has(playerId)) {
    return;
  }
  queued.add(playerId);
  if (!timer) timer = window.setTimeout(flush, BATCH_WAIT_MS);
};

/**
 * A baseball player's face: undefined while it is being fetched, null when
 * there is none. Pass `enabled: false` to skip asking.
 */
export const useBaseballFace = (
  playerId: number | null | undefined,
  enabled = true,
): FaceDataResponse | null | undefined => {
  const { playerFaces } = useSimBaseballStore();
  const known = playerId ? playerFaces[playerId] : undefined;
  const needed = enabled && Boolean(playerId) && !known;
  useEffect(() => {
    if (needed && playerId) request(playerId);
  }, [playerId, needed]);
  const fetched = useSyncExternalStore(subscribe, () =>
    needed && playerId ? faces.get(playerId) : undefined,
  );
  return known ?? fetched;
};

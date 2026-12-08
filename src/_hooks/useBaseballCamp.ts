import { useCallback, useEffect, useState } from "react";
import { BaseballService } from "../_services/baseballService";
import { PracticeOptions } from "../models/baseball/baseballPracticeModels";
import {
  TrainingCampFocusResponse,
  TrainingCampOptionsResponse,
} from "../models/baseball/baseballTrainingCampModels";

export interface BaseballCamp {
  /** The skills and intensities a camp offers; null until loaded. */
  options: TrainingCampOptionsResponse | null;
  /** The organisation's players with their camp focus; null until loaded. */
  focus: TrainingCampFocusResponse | null;
  /** Practice positions and attributes; null when practice is unavailable. */
  practiceOptions: PracticeOptions | null;
  loading: boolean;
  error: string | null;
  /** Fetches the players and their focus again, after a save. */
  reload: () => void;
}

/**
 * An organisation's training camp: what a camp offers and each player's
 * focus for the season about to be played.
 */
export const useBaseballCamp = (orgId: number | null): BaseballCamp => {
  const [options, setOptions] = useState<TrainingCampOptionsResponse | null>(null);
  const [focus, setFocus] = useState<TrainingCampFocusResponse | null>(null);
  const [practiceOptions, setPracticeOptions] = useState<PracticeOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let current = true;
    BaseballService.GetTrainingCampOptions()
      .then((answer) => {
        if (current) setOptions(answer);
      })
      .catch((cause: unknown) => {
        console.error("Baseball training camp: options failed to load", cause);
        if (current) setError("Training camp could not be loaded. Try again shortly.");
      });
    // Practice is a separate system: without it the camp still works.
    BaseballService.GetPracticeOptions()
      .then((answer) => {
        if (current) setPracticeOptions(answer);
      })
      .catch((cause: unknown) => {
        console.error("Baseball training camp: practice options failed to load", cause);
      });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (!orgId) return;
    let current = true;
    setLoading(true);
    // League year left out: the API uses the season about to be played.
    BaseballService.GetTrainingCampFocus(orgId)
      .then((answer) => {
        if (!current) return;
        setFocus(answer);
        setError(null);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball training camp: roster for org ${orgId} failed to load`, cause);
        if (current) setError("Training camp could not be loaded. Try again shortly.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [orgId, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  return { options, focus, practiceOptions, loading, error, reload };
};

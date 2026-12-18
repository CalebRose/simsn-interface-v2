import { useEffect, useState } from "react";
import { baseballUrl } from "../_constants/urls";
import { BaseballService } from "../_services/baseballService";
import { GameContext } from "../models/baseball/baseballGameModels";
import {
  BoxScoreResponse,
  PbpV2AtBat,
} from "../models/baseball/baseballStatsModels";

export interface BaseballGame {
  boxScore: BoxScoreResponse | null;
  loading: boolean;
  /** Why the box score could not be loaded; the page has nothing without it. */
  error: string | null;
  /** The game in its season; null while loading or when the API has none. */
  context: GameContext | null;
  /** Every at-bat with its pitches; null until loaded, empty when not kept. */
  atBats: PbpV2AtBat[] | null;
  /** Whether a replay is kept for the game; null until known. */
  hasReplay: boolean | null;
}

/**
 * Everything the game page shows for one game. The box score is the page;
 * the rest arrives beside it and the page copes without any of it, since
 * older and minor league games keep no play-by-play or replay.
 */
export const useBaseballGame = (gameId: number): BaseballGame => {
  const [boxScore, setBoxScore] = useState<BoxScoreResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [context, setContext] = useState<GameContext | null>(null);
  const [atBats, setAtBats] = useState<PbpV2AtBat[] | null>(null);
  const [hasReplay, setHasReplay] = useState<boolean | null>(null);

  useEffect(() => {
    if (!Number.isInteger(gameId) || gameId <= 0) return;
    let current = true;
    setBoxScore(null);
    setContext(null);
    setAtBats(null);
    setHasReplay(null);
    setError(null);
    setLoading(true);

    BaseballService.GetBoxScore(gameId, false)
      .then((answer) => {
        if (current) setBoxScore(answer);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball game ${gameId}: box score failed to load`, cause);
        if (current) setError("This game's box score could not be loaded.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });

    BaseballService.GetGameContext(gameId)
      .then((answer) => {
        if (current) setContext(answer);
      })
      .catch((cause: unknown) => {
        // An older league server has no such route; the page shows less.
        console.error(`Baseball game ${gameId}: season context failed to load`, cause);
      });

    BaseballService.GetPlayByPlayV2(gameId, { includeEvents: true })
      .then((answer) => {
        if (current) setAtBats(answer.at_bats ?? []);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball game ${gameId}: play-by-play failed to load`, cause);
        if (current) setAtBats([]);
      });

    // The replay routes are public: no Authorization header. A game with no
    // stored replay answers 404, and then nothing about replays is shown.
    fetch(`${baseballUrl}games/${gameId}/replay-manifest`)
      .then((response) => {
        if (current) setHasReplay(response.ok);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball game ${gameId}: replay check failed`, cause);
        if (current) setHasReplay(false);
      });

    return () => {
      current = false;
    };
  }, [gameId]);

  return { boxScore, loading, error, context, atBats, hasReplay };
};

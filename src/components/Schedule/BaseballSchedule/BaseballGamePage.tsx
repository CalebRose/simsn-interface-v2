/**
 * The page for one baseball game.
 *
 *   /mlb/game/:gameId                      the story of the game
 *   /mlb/game/:gameId/box                  the box score
 *   /mlb/game/:gameId/plays                every play
 *   /mlb/game/:gameId/replay               every play, with the highlight reel playing
 *   /mlb/game/:gameId/replay/:matchup      every play, with the replay at one matchup
 *
 * and the same under /collegebaseball. The section lives in the URL so that
 * a link (a Discord post, for one) can open the replay directly.
 */
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PageContainer } from "../../../_design/Container";
import { SimCollegeBaseball, SimMLB } from "../../../_constants/constants";
import routes from "../../../_constants/routes";
import { useBaseballGame } from "../../../_hooks/useBaseballGame";
import { SportBannerSections } from "../../Common/SportBanner";
import { SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportLoad, sportLinkClass } from "../../Common/SportTable";
import { GameBoxScore } from "./game/GameBoxScore";
import { GamePlays } from "./game/GamePlays";
import { GameScoreboard } from "./game/GameScoreboard";
import { GameStory } from "./game/GameStory";

type GameLeague = typeof SimMLB | typeof SimCollegeBaseball;

/** The places a link can open the page at. */
export type BaseballGameTab = "Summary" | "Box Score" | "Play-by-Play" | "Replay";

const TAB_SLUG: Record<BaseballGameTab, string> = {
  Summary: "",
  "Box Score": "box",
  "Play-by-Play": "plays",
  Replay: "replay",
};

/** The URL of a game's page, for links from schedules and anywhere else. */
export const baseballGamePath = (
  league: string,
  gameId: number,
  tab: BaseballGameTab = "Summary",
  matchup?: number | null,
): string => {
  const base = league === SimMLB ? "/mlb/game" : "/collegebaseball/game";
  const slug = TAB_SLUG[tab];
  const tail =
    tab === "Replay" && matchup != null ? `/${slug}/${matchup}` : slug ? `/${slug}` : "";
  return `${base}/${gameId}${tail}`;
};

type GameSection = "summary" | "box" | "plays";

const SECTIONS: ReadonlyArray<readonly [GameSection, string]> = [
  ["summary", "Summary"],
  ["box", "Box score"],
  ["plays", "Plays"],
];
const SECTION_TAB: Record<GameSection, BaseballGameTab> = {
  summary: "Summary",
  box: "Box Score",
  plays: "Play-by-Play",
};

export const BaseballGamePage = ({ league }: { league: GameLeague }) => {
  const params = useParams();
  const navigate = useNavigate();
  const gameId = Number(params.gameId);
  const matchup = params.matchup != null ? Number(params.matchup) : null;
  const onReplay = params.tab === "replay" || matchup != null;
  const section: GameSection =
    onReplay || params.tab === "plays" ? "plays" : params.tab === "box" ? "box" : "summary";

  const game = useBaseballGame(gameId);
  // A play picked with Watch on the summary: the Plays section opens on it.
  const [watchSeq, setWatchSeq] = useState<number | null>(null);

  const scheduleRoute =
    league === SimMLB ? routes.MLB_SCHEDULE : routes.COLLEGE_BASEBALL_SCHEDULE;
  const go = (tab: BaseballGameTab) =>
    navigate(baseballGamePath(league, gameId, tab), { replace: true });

  if (!Number.isInteger(gameId) || gameId <= 0) {
    return (
      <PageContainer>
        <SportPanel>
          <SportEmpty>That game could not be found.</SportEmpty>
        </SportPanel>
      </PageContainer>
    );
  }

  const { boxScore } = game;
  const hasReplay = game.hasReplay === true;

  return (
    <PageContainer direction="col">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2 py-2 md:px-0">
        <Link to={scheduleRoute} className={`${sportLinkClass} self-start text-sm`}>
          ← Schedule
        </Link>

        <SportLoad loading={game.loading && !boxScore} error={game.error} rows={8}>
          {boxScore && (
            <>
              <GameScoreboard
                league={league}
                boxScore={boxScore}
                context={game.context}
                pathFor={(id) => baseballGamePath(league, id)}
                onWatchHighlights={
                  hasReplay
                    ? () => {
                        setWatchSeq(null);
                        go("Replay");
                      }
                    : undefined
                }
              />
              <SportBannerSections
                tabs={SECTIONS}
                value={section}
                onChange={(next) => {
                  setWatchSeq(null);
                  go(SECTION_TAB[next]);
                }}
              />

              {section === "summary" && (
                <GameStory
                  boxScore={boxScore}
                  atBats={game.atBats}
                  onWatch={
                    hasReplay
                      ? (seq) => {
                          setWatchSeq(seq);
                          go("Play-by-Play");
                        }
                      : undefined
                  }
                  onSeeAllPlays={() => go("Play-by-Play")}
                />
              )}
              {section === "box" && (
                <GameBoxScore boxScore={boxScore} atBats={game.atBats} />
              )}
              {section === "plays" && (
                <GamePlays
                  // A new game, or a new play to watch, starts the section afresh.
                  key={`${gameId}:${watchSeq ?? "none"}:${onReplay ? (matchup ?? "reel") : "list"}`}
                  gameId={gameId}
                  boxScore={boxScore}
                  atBats={game.atBats}
                  hasReplay={hasReplay}
                  watchSeq={watchSeq}
                  replay={
                    matchup != null
                      ? { kind: "matchup", matchup }
                      : onReplay
                        ? { kind: "highlights" }
                        : null
                  }
                />
              )}
            </>
          )}
        </SportLoad>
      </div>
    </PageContainer>
  );
};

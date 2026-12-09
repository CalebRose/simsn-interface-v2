import { getLogo } from "../../_utility/getLogo";
import { Text } from "../../_design/Typography";
import { Logo } from "../../_design/Logo";
import React, { FC, useEffect, useMemo, useRef, useState } from "react";
import {
  RevealBBAResults,
  RevealHCKResults,
  RevealFBResults,
} from "../../_helper/teamHelper";
import { StandingsTable } from "../Common/Tables";
import { ChatDrawer } from "../PublicChat/ChatDrawer";
import { SectionCards } from "../../_design/SectionCards";
import { Button, ButtonGrid, ButtonGroup } from "../../_design/Buttons";
import {
  League,
  SimCBB,
  SimCHL,
  SimNBA,
  SimPHL,
} from "../../_constants/constants";
import PlayerPicture from "../../_utility/usePlayerFaces";
import { getLandingBoxStats } from "./TeamLandingPageHelper";
import { SimCFB, SimNFL } from "../../_constants/constants";
import { useNavigate } from "react-router-dom";
import routes from "../../_constants/routes";
import { useDeepLink } from "../../context/DeepLinkContext";
import {
  ClickableGameLabel,
  ClickableTeamLabel,
  ClickableUserLabel,
} from "../Common/Labels";
import { CheckCircle, Medic, TrashCan } from "../../_design/Icons";
import { useModal } from "../../_hooks/useModal";
import { SchedulePageGameModal } from "../Schedule/Common/GameModal";
import { Modal } from "../../_design/Modal";
import { useSimFBAStore } from "../../context/SimFBAContext";
import { Border } from "../../_design/Borders";
import { HeightToFeetAndInches } from "../../_utility/getHeightByFeetAndInches";
import { usePagination } from "../../_hooks/usePagination";
import {
  getNotificationStyles,
  getButtonStyles,
} from "../../_utility/themeHelpers";
import { useAuthStore } from "../../context/AuthContext";
import { ForumService } from "../../_services/forumService";
import { Thread } from "../../models/forumModels";
import { Timestamp as BKTimestamp } from "../../models/basketballModels";
import { Timestamp as FBTimestamp } from "../../models/footballModels";
import { Timestamp as HCKTimestamp } from "../../models/hockeyModels";
import { useSimBBAStore } from "../../context/SimBBAContext";
import { useSimHCKStore } from "../../context/SimHockeyContext";
import { useSnackbar } from "notistack";

interface GamesBarProps {
  games: any[];
  league: League;
  team: any;
  ts: any;
  currentUser: any;
  backgroundColor: string;
  borderColor: string;
  headerColor: string;
}

export const GamesBar = ({
  games,
  league,
  team,
  ts,
  currentUser,
  backgroundColor,
  borderColor,
  headerColor,
}: GamesBarProps) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isHockey = league === SimCHL || league === SimPHL ? true : false;
  const { cfbStandingsMap, proStandingsMap, allProStandings } =
    useSimFBAStore();
  const proStandingsLookup = useMemo(() => {
    if (proStandingsMap && Object.keys(proStandingsMap).length > 0) {
      return proStandingsMap as Record<number, any>;
    }
    if (allProStandings && allProStandings.length > 0) {
      return Object.fromEntries(allProStandings.map((s: any) => [s.TeamID, s]));
    }
    return {} as Record<number, any>;
  }, [proStandingsMap, allProStandings]);

  const PAST_GAMES_VISIBLE = 3;
  const firstUpcomingIdx = games.findIndex((game) => !game.GameComplete);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || games.length === 0) return;
    requestAnimationFrame(() => {
      const firstCard = el.firstElementChild as HTMLElement | null;
      if (!firstCard) return;
      const cardWidth = firstCard.offsetWidth;
      const gap = parseFloat(getComputedStyle(el).gap) || 8;
      const step = cardWidth + gap;
      const targetIdx = Math.max(0, firstUpcomingIdx - PAST_GAMES_VISIBLE);
      el.scrollTo({ left: targetIdx * step, behavior: "auto" });
    });
  }, [games, firstUpcomingIdx]);

  if (!games || games.length === 0) {
    return <div></div>;
  }

  const scrollLeft = () => {
    scrollContainerRef.current?.scrollBy({ left: -240, behavior: "smooth" });
  };

  const scrollRight = () => {
    scrollContainerRef.current?.scrollBy({ left: 240, behavior: "smooth" });
  };

  return (
    <div className="flex pb-1 mb-2">
      <div className="flex w-[95vw] sm:w-full justify-center">
        <div className="relative flex items-center w-[95vw] sm:w-full pb-1">
          <button
            onClick={scrollLeft}
            className="absolute left-0 z-10 w-7 h-7 flex items-center justify-center rounded-full bg-gray-800 text-white border border-gray-600 hover:bg-gray-700 transition-colors"
          >
            &lt;
          </button>
          <div
            ref={scrollContainerRef}
            className="flex flex-row gap-2 overflow-x-auto w-full px-1 sm:px-8 py-1"
          >
            {games.map((game, index) => {
              const isHomeGame = game.HomeTeamID === team.ID;
              const opponentAbbr = isHomeGame
                ? game.AwayTeamAbbr
                : game.HomeTeamAbbr;
              const opponentLogoUrl = getLogo(
                league,
                isHomeGame ? game.AwayTeamID : game.HomeTeamID,
                currentUser.IsRetro,
              );
              const prefix = game.isNeutral ? "vs" : isHomeGame ? "vs" : "@";

              // Opponent record (football only)
              let opponentRecord = "";
              if (league === SimCFB || league === SimNFL) {
                const opponentID = isHomeGame
                  ? game.AwayTeamID
                  : game.HomeTeamID;
                const standings =
                  league === SimCFB
                    ? cfbStandingsMap && (cfbStandingsMap as any)[opponentID]
                    : proStandingsLookup[opponentID];
                if (standings) {
                  const wins = standings.TotalWins ?? 0;
                  const losses = standings.TotalLosses ?? 0;
                  const ties = standings.TotalTies ?? 0;
                  opponentRecord =
                    ties > 0
                      ? `${wins}-${losses}-${ties}`
                      : `${wins}-${losses}`;
                }
              }

              let revealResult = false;
              if (league === SimCHL || league === SimPHL) {
                revealResult = RevealHCKResults(game, ts, false, league);
              } else if (league === SimCBB || league === SimNBA) {
                revealResult = RevealBBAResults(game, ts, false);
              } else {
                revealResult = RevealFBResults(game, ts, league, false);
              }

              const isComplete = revealResult;
              const userWon = isComplete
                ? isHomeGame
                  ? game.HomeTeamWin
                  : game.AwayTeamWin
                : false;
              const userLost =
                isComplete &&
                !userWon &&
                (game.HomeTeamWin || game.AwayTeamWin);
              const isTie =
                isComplete && !game.HomeTeamWin && !game.AwayTeamWin;

              const teamScore = isHomeGame
                ? game.HomeTeamScore
                : game.AwayTeamScore;
              const oppScore = isHomeGame
                ? game.AwayTeamScore
                : game.HomeTeamScore;

              let cardBg = isHomeGame
                ? "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-600"
                : "bg-white dark:bg-gray-800/60 border-gray-200 dark:border-gray-600/60";
              if (isComplete) {
                if (userWon)
                  cardBg = "bg-green-50 dark:bg-green-900/20 border-green-500";
                else if (userLost)
                  cardBg = "bg-red-50 dark:bg-red-900/20 border-red-500";
                else cardBg = "bg-gray-100 dark:bg-gray-700 border-gray-400";
              }

              const isNextGame = index === firstUpcomingIdx;
              const gameDay =
                league === SimCBB || league === SimNBA
                  ? game.MatchOfWeek
                  : game.GameDay;

              return (
                <div
                  key={index}
                  className={`flex flex-col items-center shrink-0 w-28 md:w-32 lg:w-36 rounded-lg border-2 px-2 py-1.5 ${cardBg}`}
                  style={
                    isNextGame
                      ? {
                          boxShadow: `0 0 0 2px ${headerColor}`,
                          outline: "1px solid transparent",
                          outlineOffset: "1px",
                        }
                      : undefined
                  }
                >
                  {/* Week */}
                  <span className="text-[0.6rem] text-gray-500 dark:text-gray-400">
                    Wk {game.Week}
                    {gameDay ? String(gameDay).toUpperCase() : ""}
                  </span>

                  {/* Opponent logo */}
                  <img
                    src={opponentLogoUrl}
                    className="w-7 h-7 md:w-8 md:h-8 object-contain my-0.5"
                    alt={opponentAbbr}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />

                  {/* Matchup */}
                  <span className="text-xs font-semibold">
                    {prefix} {opponentAbbr}
                  </span>
                  {opponentRecord && (
                    <span className="text-[0.6rem] text-gray-500 dark:text-gray-400">
                      ({opponentRecord})
                    </span>
                  )}

                  {/* Result */}
                  {isComplete ? (
                    <div className="flex flex-col items-center mt-0.5">
                      <span
                        className={`text-sm font-bold ${userWon ? "text-green-600 dark:text-green-400" : userLost ? "text-red-600 dark:text-red-400" : ""}`}
                      >
                        {teamScore} - {oppScore}
                      </span>
                      <span
                        className={`text-[0.55rem] font-bold uppercase tracking-wider px-1.5 py-px rounded-sm mt-0.5 ${
                          userWon
                            ? "bg-green-600 text-white"
                            : userLost
                              ? "bg-red-600 text-white"
                              : "bg-gray-500 text-white"
                        }`}
                      >
                        {isTie ? "T" : userWon ? "W" : "L"}
                      </span>
                    </div>
                  ) : (
                    <span
                      className={`text-[0.65rem] mt-1 ${isNextGame ? "font-bold text-blue-500" : "text-gray-400 dark:text-gray-500"}`}
                    >
                      {isNextGame ? "NEXT" : "—"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <button
            onClick={scrollRight}
            className="absolute right-0 z-10 w-7 h-7 flex items-center justify-center rounded-full bg-gray-800 text-white border border-gray-600 hover:bg-gray-700 transition-colors"
          >
            &gt;
          </button>
        </div>
      </div>
    </div>
  );
};

interface TeamStandingsProps {
  standings: any[];
  team: any;
  league: League;
  currentUser: any;
  isLoading: boolean;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
}

export const TeamStandings = ({
  standings,
  team,
  league,
  currentUser,
  isLoading: isLoading,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
}: TeamStandingsProps) => {
  return (
    <SectionCards
      team={team}
      header={`${team.Conference} Standings`}
      classes={`${textColorClass}, h-full`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      darkerBackgroundColor={darkerBackgroundColor}
      textColorClass={textColorClass}
    >
      {isLoading ? (
        <div className="flex justify-center items-center">
          <Text variant="small" classes={`${textColorClass}`}>
            Loading...
          </Text>
        </div>
      ) : (
        <StandingsTable
          standings={standings}
          league={league}
          team={team}
          currentUser={currentUser}
          rowBgColor={backgroundColor}
          darkerRowBgColor={darkerBackgroundColor}
          textColorClass={textColorClass}
        />
      )}
    </SectionCards>
  );
};

interface TeamMatchUpProps {
  team: any;
  week: any;
  league: League;
  ts: any;
  matchUp: any[];
  homeLogo: string;
  awayLogo: string;
  homeLabel: string;
  awayLabel: string;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  isLoading: boolean;
  playerMap: any;
  teamMap: any;
}

export const TeamMatchUp = ({
  team,
  week,
  league,
  ts,
  matchUp,
  homeLogo,
  awayLogo,
  homeLabel,
  awayLabel,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  isLoading: isLoading,
  playerMap,
  teamMap,
}: TeamMatchUpProps) => {
  const [selectedGame, setSelectedGame] = useState<any>(null);
  const { collegeStandingsMapBySeason, proStandingsMapBySeason } =
    useSimFBAStore();

  const seasonCFBStandings = useMemo(() => {
    const seasonID = ts?.CollegeSeasonID || -1;
    if (!seasonID || seasonID <= 0) return [];
    return collegeStandingsMapBySeason?.[seasonID] ?? [];
  }, [collegeStandingsMapBySeason, ts]);

  const seasonNFLStandings = useMemo(() => {
    const seasonID = ts?.NFLSeasonID || -1;
    if (!seasonID || seasonID <= 0) return [];
    return proStandingsMapBySeason?.[seasonID] ?? [];
  }, [proStandingsMapBySeason, ts]);

  const cfbStandingsLookup = useMemo(() => {
    if (seasonCFBStandings && seasonCFBStandings.length > 0) {
      return Object.fromEntries(
        seasonCFBStandings.map((s: any) => [s.TeamID, s]),
      );
    }
    return {} as Record<number, any>;
  }, [seasonCFBStandings]);

  const proStandingsLookup = useMemo(() => {
    if (seasonNFLStandings && seasonNFLStandings.length > 0) {
      return Object.fromEntries(
        seasonNFLStandings.map((s: any) => [s.TeamID, s]),
      );
    }
    return {} as Record<number, any>;
  }, [seasonNFLStandings]);

  let revealResult = false;
  if (matchUp.length > 0) {
    if (league === SimCFB || league === SimNFL) {
      revealResult = RevealFBResults(matchUp[0], ts, league, false);
    } else if (league === SimCBB || league === SimNBA) {
      revealResult = RevealBBAResults(matchUp[0], ts, false);
    } else if (league === SimCHL || league === SimPHL) {
      revealResult = RevealHCKResults(matchUp[0], ts, false, league);
    }
  }
  let resultColor = "";
  let gameScore = "";
  let gameLocation = "";
  let coaches: string[] = [];
  let isHomeGame = false;
  const navigate = useNavigate();
  let homeID = 0;
  let awayID = 0;
  let opponentRecord = "";
  let userRecord = "";
  if (matchUp?.length > 0) {
    const userGame = matchUp[0];
    isHomeGame = matchUp[0].HomeTeamID === team.ID;
    coaches = isHomeGame
      ? [userGame.HomeTeamCoach, userGame.AwayTeamCoach]
      : [userGame.AwayTeamCoach, userGame.HomeTeamCoach];
    homeID = isHomeGame ? userGame.HomeTeamID : userGame.AwayTeamID;
    awayID = isHomeGame ? userGame.AwayTeamID : userGame.HomeTeamID;
    gameLocation = isHomeGame ? "VS" : "AT";

    if (league === SimCFB || league === SimNFL) {
      const opponentID = isHomeGame ? userGame.AwayTeamID : userGame.HomeTeamID;
      const standings =
        league === SimCFB
          ? cfbStandingsLookup[opponentID]
          : proStandingsLookup[opponentID];
      if (standings) {
        const wins = standings.TotalWins ?? 0;
        const losses = standings.TotalLosses ?? 0;
        const ties = standings.TotalTies ?? 0;
        opponentRecord =
          ties && ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
      }

      const myStandings =
        league === SimCFB
          ? cfbStandingsLookup[team.ID]
          : proStandingsLookup[team.ID];
      if (myStandings) {
        const wins = myStandings.TotalWins ?? 0;
        const losses = myStandings.TotalLosses ?? 0;
        const ties = myStandings.TotalTies ?? 0;
        userRecord =
          ties && ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
      }
    }

    if (revealResult) {
      const userTeamScore = isHomeGame
        ? matchUp[0].HomeTeamScore
        : matchUp[0].AwayTeamScore;
      const opponentScore = isHomeGame
        ? matchUp[0].AwayTeamScore
        : matchUp[0].HomeTeamScore;
      resultColor =
        userTeamScore > opponentScore ? "text-green-500" : "text-red-500";
      gameScore = `${userTeamScore} - ${opponentScore}`;
    }
  }

  const navigateToFBGameplan = () => {
    if (league === SimCFB) {
      navigate(routes.CFB_GAMEPLAN);
    } else {
      navigate(routes.NFL_GAMEPLAN);
    }
  };

  const navigateToBBGameplan = () => {
    if (league === SimCBB) {
      navigate(routes.CBB_GAMEPLAN);
    } else {
      navigate(routes.NBA_GAMEPLAN);
    }
  };

  const navigateToHCKGameplan = () => {
    if (league === SimCHL) {
      navigate(routes.CHL_GAMEPLAN);
    } else {
      navigate(routes.PHL_GAMEPLAN);
    }
  };

  const gameModal = useModal();

  return (
    <SectionCards
      team={team}
      header={`Next Game`}
      classes={`${textColorClass}`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
    >
      <SchedulePageGameModal
        isOpen={gameModal.isModalOpen}
        onClose={gameModal.handleCloseModal}
        league={league}
        game={{ ...matchUp[0], HomeTeamLogo: homeLogo, AwayTeamLogo: awayLogo }}
        title={`${selectedGame?.HomeTeam} vs ${selectedGame?.AwayTeam}`}
        playerMap={playerMap}
        teamMap={teamMap}
      />
      {isLoading ? (
        <div className="flex justify-center items-center pb-2">
          <Text variant="small" classes={`${textColorClass}`}>
            Loading...
          </Text>
        </div>
      ) : matchUp.length > 0 ? (
        <>
          <div className="grid grid-cols-7 items-center text-center pb-4">
            <div className="flex justify-end col-span-3">
              <div className="flex flex-col items-center">
                <Logo
                  variant="large"
                  containerClass="max-w-24 w-24 p-4"
                  url={homeLogo}
                />
                <div className="flex items-center">
                  <ClickableTeamLabel
                    label={homeLabel}
                    teamID={homeID}
                    textColorClass={textColorClass}
                    league={league}
                  />
                  {userRecord && (
                    <Text variant="small" classes="opacity-70">
                      ({userRecord})
                    </Text>
                  )}
                </div>
                <ClickableUserLabel
                  textVariant="xs"
                  label={`HC ${coaches[0]}`}
                  additionalClasses="opacity-70"
                  coach={coaches[0]}
                />
              </div>
            </div>
            <div className="flex flex-col col-span-1 items-center">
              <Text variant="small" classes={`${textColorClass} font-semibold`}>
                {gameLocation}
              </Text>
            </div>
            <div className="flex justify-start col-span-3">
              <div className="flex flex-col items-center">
                <Logo
                  variant="large"
                  containerClass="max-w-24 w-24 p-4"
                  url={awayLogo}
                />
                <div className="flex items-center">
                  <ClickableTeamLabel
                    label={awayLabel}
                    teamID={awayID}
                    textColorClass={textColorClass}
                    league={league}
                  />
                  {opponentRecord && (
                    <Text variant="small" classes="opacity-70">
                      ({opponentRecord})
                    </Text>
                  )}
                </div>
                <ClickableUserLabel
                  textVariant="xs"
                  label={`HC ${coaches[1]}`}
                  additionalClasses="opacity-70"
                  coach={coaches[1]}
                />
              </div>
            </div>
          </div>
          <div className="flex-col items-center">
            {revealResult && (
              <ClickableGameLabel
                variant="h6"
                textColorClass={resultColor}
                disable={!revealResult}
                openModal={() => {
                  setSelectedGame(matchUp[0]);
                  gameModal.handleOpenModal();
                }}
                label={gameScore}
                borderColor={borderColor}
              />
            )}
            <Text variant="small">{`Week ${week}`}</Text>
            <Text variant="small" classes="pb-2">
              {matchUp[0].IsConference
                ? matchUp[0].IsDivisional
                  ? "Conference Divisional Game"
                  : "Conference Game"
                : "Non-Conference Game"}
            </Text>
            {(league === SimCFB || league === SimNFL) && (
              <div className="flex justify-center gap-2 py-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={navigateToFBGameplan}
                >
                  Gameplan
                </Button>
              </div>
            )}
            {(league === SimCHL || league === SimPHL) && (
              <div className="flex justify-center gap-2 py-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={navigateToHCKGameplan}
                >
                  Set Lineup
                </Button>
              </div>
            )}
            {(league === SimCBB || league === SimNBA) && (
              <div className="flex justify-center gap-2 py-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={navigateToBBGameplan}
                >
                  Set Gameplan
                </Button>
              </div>
            )}
          </div>
        </>
      ) : (
        <Text variant="small" classes={`${textColorClass} pt-2`}>
          You don't have a game coming up.
        </Text>
      )}
    </SectionCards>
  );
};

interface TeamOverviewProps {
  team: any;
  league: League;
  ts: any;
  currentUser: any;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  isLoading: boolean;
}

export const TeamOverview = ({
  team,
  league,
  ts,
  currentUser,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  isLoading: isLoading,
}: TeamOverviewProps) => {
  return (
    <SectionCards
      team={team}
      header="Team Grades"
      classes={`${textColorClass} h-full`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
    >
      {isLoading ? (
        <div className="flex justify-center items-center">
          <Text variant="small" classes={`${textColorClass}`}>
            Loading...
          </Text>
        </div>
      ) : (
        <div className="flex-col p-1 md:p-3">
          <div className="flex flex-col sm:flex-row justify-center sm:items-end sm:gap-4">
            <div className="flex flex-col py-1 pb-4 sm:pb-1 items-center">
              <div
                className={`flex items-center justify-center 
                              size-12 md:size-16 rounded-full border-2`}
                style={{
                  borderColor: headerColor,
                  backgroundColor: darkerBackgroundColor,
                }}
              >
                <Text
                  variant="body"
                  classes={`${textColorClass} font-semibold`}
                >
                  {team.OverallGrade ? team.OverallGrade : "-"}
                </Text>
              </div>
              <Text
                variant="alternate"
                classes={`${textColorClass} font-semibold 
                        whitespace-nowrap`}
              >
                OVR
              </Text>
            </div>
            <div className="flex md:flex-row flex-col py-1 gap-4 justify-center">
              <div className="flex flex-col py-1 items-center">
                <div
                  className={`flex items-center justify-center size-8 md:size-12
                               rounded-full border-2`}
                  style={{
                    borderColor: headerColor,
                    backgroundColor: darkerBackgroundColor,
                  }}
                >
                  <Text
                    variant="small"
                    classes={`${textColorClass} font-semibold`}
                  >
                    {team.OffenseGrade ? team.OffenseGrade : "-"}
                  </Text>
                </div>
                <Text
                  variant="small"
                  classes={`${textColorClass} font-semibold whitespace-nowrap`}
                >
                  OFF
                </Text>
              </div>
              <div className="flex flex-col py-1 items-center">
                <div
                  className={`flex items-center justify-center 
                                size-8 md:size-12 rounded-full border-2`}
                  style={{
                    borderColor: headerColor,
                    backgroundColor: darkerBackgroundColor,
                  }}
                >
                  <Text
                    variant="small"
                    classes={`${textColorClass} font-semibold`}
                  >
                    {team.DefenseGrade ? team.DefenseGrade : "-"}
                  </Text>
                </div>
                <Text
                  variant="small"
                  classes={`${textColorClass} 
                          font-semibold whitespace-nowrap`}
                >
                  DEF
                </Text>
              </div>
              {team.SpecialTeamsGrade && (
                <div className="flex flex-col py-1 items-center">
                  <div
                    className={`flex items-center justify-center 
                                size-8 md:size-12 rounded-full border-2`}
                    style={{
                      borderColor: headerColor,
                      backgroundColor: darkerBackgroundColor,
                    }}
                  >
                    <Text
                      variant="small"
                      classes={`${textColorClass} font-semibold`}
                    >
                      {team.SpecialTeamsGrade ? team.SpecialTeamsGrade : "-"}
                    </Text>
                  </div>
                  <Text
                    variant="small"
                    classes={`${textColorClass} font-semibold 
                          whitespace-nowrap`}
                  >
                    STU
                  </Text>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </SectionCards>
  );
};

interface TeamMailboxProps {
  team: any;
  notifications: any[];
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  isLoading: boolean;
  toggleNotificationAsRead: (league: League, notificationID: number) => void;
  deleteNotification: (league: League, notificationID: number) => void;
  league: League;
}

export const TeamMailbox = ({
  team,
  notifications,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  isLoading: isLoading,
  toggleNotificationAsRead,
  deleteNotification,
  league,
}: TeamMailboxProps) => {
  const { isDarkMode } = useAuthStore();

  return (
    <SectionCards
      team={team}
      header="Team Inbox"
      classes={`${textColorClass} h-full`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
    >
      <div className="grid grid-cols-8">
        <Text
          variant="small"
          classes={`${textColorClass} col-span-6 font-semibold text-start`}
        >
          Message
        </Text>
        <Text
          variant="small"
          classes={`${textColorClass} col-span-2 font-semibold text-start`}
        >
          Actions
        </Text>
      </div>
      <div className="grid grid-cols-8 gap-y-1">
        {isLoading ? (
          <div className="col-span-8 flex justify-center items-center">
            <Text variant="xs" classes={`${textColorClass} text-center`}>
              Loading...
            </Text>
          </div>
        ) : notifications.length > 0 ? (
          notifications.map((notification, index) => (
            <div
              key={`notification-${index}`}
              className={getNotificationStyles(
                isDarkMode,
                !notification.IsRead,
              )}
              style={{ borderColor: headerColor }}
            >
              <Text
                variant="xs"
                classes={`${textColorClass} text-start col-span-6 p-1`}
              >
                {notification.Message}
              </Text>
              <div className="col-span-2 flex items-start justify-start gap-x-2 py-1">
                <Button
                  size="xs"
                  onClick={() =>
                    toggleNotificationAsRead(league, notification.ID)
                  }
                  classes={getButtonStyles(isDarkMode, "primary")}
                  title="Mark as read"
                  disabled={notification.IsRead}
                >
                  <CheckCircle textColorClass="text-white" />
                </Button>
                <Button
                  size="xs"
                  onClick={() => deleteNotification(league, notification.ID)}
                  classes={getButtonStyles(isDarkMode, "error")}
                  title="Delete"
                >
                  <TrashCan textColorClass="text-white" />
                </Button>
              </div>
            </div>
          ))
        ) : (
          <Text
            variant="xs"
            classes={`${textColorClass} col-span-8 pt-2 pb-2 text-center`}
          >
            Your Inbox is Empty
          </Text>
        )}
      </div>
    </SectionCards>
  );
};

interface TeamStatsProps {
  team: any;
  league: League;
  header: string;
  teamStats: any;
  titles: any;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  isLoading: boolean;
}

export const TeamStats = ({
  team,
  league,
  header,
  teamStats,
  titles,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  isLoading: isLoading,
}: TeamStatsProps) => {
  const { boxOne, boxTwo, boxThree } = getLandingBoxStats(league, teamStats);
  return (
    <SectionCards
      team={team}
      header={header}
      classes={`${textColorClass}`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
    >
      {isLoading ? (
        <div className="flex justify-center min-h-[10em]">
          <Text variant="small" classes={`${textColorClass} h-full`}>
            Loading...
          </Text>
        </div>
      ) : Object.keys(teamStats).length > 0 ? (
        <div className="flex-col items-center justify-center py-3 space-y-2 md:space-y-4">
          {boxOne.id !== undefined && (
            <TopPlayer
              box={boxOne}
              team={team}
              league={league}
              title={titles[0]}
              stat1={titles[3]}
              stat2={titles[4]}
              headerColor={headerColor}
              darkerBackgroundColor={darkerBackgroundColor}
              backgroundColor={backgroundColor}
              textColorClass={textColorClass}
              borderColor={borderColor}
            />
          )}
          {boxTwo.id !== undefined && (
            <TopPlayer
              box={boxTwo}
              team={team}
              league={league}
              title={titles[1]}
              stat1={titles[5]}
              stat2={titles[6]}
              headerColor={headerColor}
              darkerBackgroundColor={darkerBackgroundColor}
              backgroundColor={backgroundColor}
              textColorClass={textColorClass}
              borderColor={borderColor}
            />
          )}
          {boxThree.id !== undefined && (
            <TopPlayer
              box={boxThree}
              team={team}
              league={league}
              title={titles[2]}
              stat1={titles[7]}
              stat2={titles[8]}
              headerColor={headerColor}
              darkerBackgroundColor={darkerBackgroundColor}
              backgroundColor={backgroundColor}
              textColorClass={textColorClass}
              borderColor={borderColor}
            />
          )}
        </div>
      ) : (
        <Text variant="small" classes={`${textColorClass} pt-2`}>
          No stats to show
        </Text>
      )}
    </SectionCards>
  );
};

interface TopPlayerProps {
  box: any;
  team: any;
  title: string;
  stat1: string;
  stat2: string;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  league: League;
}

const TopPlayer: FC<TopPlayerProps> = ({
  box,
  team,
  title,
  stat1,
  stat2,
  headerColor,
  darkerBackgroundColor,
  textColorClass,
  borderColor,
  league,
}) => {
  return (
    <div
      className={`flex-col items-center p-2 rounded-lg border-2`}
      style={{
        borderColor: headerColor,
        backgroundColor: darkerBackgroundColor,
      }}
    >
      <div className="flex">
        <div
          className={`flex my-1 items-center justify-center 
      px-3 h-12 min-h-12 max-w-12 md:h-28 md:max-h-32 md:max-w-32 rounded-lg border-2`}
          style={{ borderColor: borderColor, backgroundColor: "white" }}
        >
          <PlayerPicture team={team} playerID={box.id} league={league} />
        </div>
        <div className="flex-col w-3/4">
          <Text variant="body" classes={`${textColorClass} font-semibold`}>
            {title}
          </Text>
          <div
            className="flex w-3/4 py-0.5 border-b mx-auto"
            style={{ borderColor }}
          />
          <div className="flex space-x-1 justify-center">
            <Text variant="small" classes={`${textColorClass} opacity-85`}>
              {`${box.position}`}
            </Text>
            <Text
              variant="small"
              classes={`${textColorClass} font-semibold text-center`}
            >
              {`${box.firstName}`}
            </Text>
            <Text
              variant="small"
              classes={`${textColorClass} font-semibold text-center`}
            >
              {`${box.lastName}`}
            </Text>
          </div>
          <Text variant="alternate" classes={`${textColorClass}`}>
            {`${box.topStat} ${stat1}`}
          </Text>
          <Text variant="alternate" classes={`${textColorClass}`}>
            {`${box.bottomStat} ${stat2}`}
          </Text>
        </div>
      </div>
    </div>
  );
};

interface TeamNewsProps {
  team: any;
  teamNews: any[];
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  isLoading: boolean;
}

export const TeamNews = ({
  team,
  teamNews,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  isLoading: isLoading,
}: TeamNewsProps) => {
  return (
    <SectionCards
      team={team}
      header="Team News"
      classes={`${textColorClass} h-full`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
    >
      {isLoading ? (
        <div className="flex justify-center items-center">
          <Text variant="small" classes={`${textColorClass}`}>
            Loading...
          </Text>
        </div>
      ) : Object.keys(teamNews).length > 0 ? (
        teamNews.map((news, index) => (
          <div key={index} className="flex-col py-1">
            <Text variant="small" classes={`${textColorClass} pr-1`}>
              {news.Message}
            </Text>
            <Text
              variant="small"
              classes={`${textColorClass} text-right opacity-70 pr-2`}
            >
              {`Week ${news.Week} | ${news.MessageType} news`}
            </Text>
          </div>
        ))
      ) : (
        <Text variant="small" classes={`${textColorClass} pt-2`}>
          No News to Show
        </Text>
      )}
    </SectionCards>
  );
};

interface TeamQuickLinksProps {
  league: League;
  team: any;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  ts?: any;
}

export const TeamQuickLinks: FC<TeamQuickLinksProps> = ({
  team,
  league,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  ts,
}) => {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [showNumber, setShowNumber] = useState(() => {
    const num = Math.floor(Math.random() * 1000) + 1;
    return num === 1;
  });
  const { goToTeamPage } = useDeepLink();
  const draftListModal = useModal();
  const leagueCols = useMemo(() => {
    if (league === SimCHL || league === SimPHL) {
      return "grid-cols-4 md:grid-cols-4";
    }
    return "grid-cols-4 md:grid-cols-6";
  }, [league]);

  const clickTheButton = () => {
    enqueueSnackbar("I'm sorry, we're not ready yet.", { variant: "info" });
    setShowNumber(false);
  };

  return (
    <>
      <SectionCards
        team={team}
        header="Quick Links"
        classes={`${textColorClass} h-full`}
        backgroundColor={backgroundColor}
        headerColor={headerColor}
        borderColor={borderColor}
        textColorClass={textColorClass}
        darkerBackgroundColor={darkerBackgroundColor}
      >
        <ButtonGrid
          classes={`flex justify-around p-1 md:py-3 mt-4 ${leagueCols}`}
        >
          {league === SimCFB && (
            <>
              <Button size="xs" onClick={() => goToTeamPage(league)}>
                Roster
              </Button>
              {ts && !ts.IsOffSeason && (
                <Button
                  size="xs"
                  onClick={() => navigate(routes.CFB_RECRUITING)}
                >
                  Recruit
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.CFB_SCHEDULE)}>
                Schedule
              </Button>
              <Button size="xs" onClick={() => navigate(routes.CFB_STATS)}>
                Stats
              </Button>
              {ts && !ts.IsOffSeason && (
                <Button size="xs" onClick={() => navigate(routes.LIVEFIELD)}>
                  Live
                </Button>
              )}
              {ts && ts.IsOffSeason && (
                <Button size="xs" onClick={() => navigate(routes.CFB_TRANSFER)}>
                  Portal
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.NEWS)}>
                News
              </Button>
            </>
          )}
          {league === SimNFL && (
            <>
              <Button size="xs" onClick={() => goToTeamPage(league)}>
                Roster
              </Button>
              <Button
                size="xs"
                onClick={() => navigate(routes.NFL_FREE_AGENCY)}
              >
                Free Agency
              </Button>
              <Button size="xs" onClick={() => navigate(routes.NFL_SCHEDULE)}>
                Schedule
              </Button>
              <Button size="xs" onClick={() => navigate(routes.NFL_STATS)}>
                Stats
              </Button>
              {ts && !ts.IsOffSeason && (
                <Button size="xs" onClick={() => navigate(routes.LIVEFIELD)}>
                  Live
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.NEWS)}>
                News
              </Button>
              {ts && ts.IsDraftTime && (
                <Button
                  size="xs"
                  onClick={() => navigate(routes.NFL_DRAFT_ROOM)}
                >
                  Draft
                </Button>
              )}
            </>
          )}
          {league === SimCBB && (
            <>
              <Button size="xs" onClick={() => goToTeamPage(league)}>
                Roster
              </Button>
              {ts && (!ts.IsOffSeason || ts.Phase > 5) && (
                <Button
                  size="xs"
                  onClick={() => navigate(routes.CBB_RECRUITING)}
                >
                  Recruit
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.CBB_GAMEPLAN)}>
                Gameplan
              </Button>
              <Button size="xs" onClick={() => navigate(routes.CBB_SCHEDULE)}>
                Schedule
              </Button>
              <Button size="xs" onClick={() => navigate(routes.CBB_STATS)}>
                Stats
              </Button>
              {ts && ts.IsOffSeason && (
                <Button size="xs" onClick={() => navigate(routes.CBB_TRANSFER)}>
                  Portal
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.HELP)}>
                Help
              </Button>
            </>
          )}
          {league === SimNBA && (
            <>
              <Button size="xs" onClick={() => goToTeamPage(league)}>
                Roster
              </Button>
              {ts && !ts.IsDraftTime && (
                <Button
                  size="xs"
                  onClick={() => navigate(routes.NBA_FREE_AGENCY)}
                >
                  Free Agency
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.NBA_GAMEPLAN)}>
                Gameplan
              </Button>
              <Button size="xs" onClick={() => navigate(routes.NBA_SCHEDULE)}>
                Schedule
              </Button>
              <Button size="xs" onClick={() => navigate(routes.NBA_STATS)}>
                Stats
              </Button>
              {ts && ts.IsDraftTime && (
                <Button
                  size="xs"
                  onClick={() => navigate(routes.NBA_DRAFT_ROOM)}
                >
                  Draft
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.HELP)}>
                Help
              </Button>
            </>
          )}
          {league === SimCHL && (
            <>
              <Button size="xs" onClick={() => goToTeamPage(league)}>
                Roster
              </Button>
              {ts && !ts.IsOffSeason && (
                <Button
                  size="xs"
                  onClick={() => navigate(routes.CHL_RECRUITING)}
                >
                  Recruit
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.CHL_GAMEPLAN)}>
                Lineup
              </Button>
              <Button size="xs" onClick={() => navigate(routes.CHL_SCHEDULE)}>
                Schedule
              </Button>
              <Button size="xs" onClick={() => navigate(routes.CHL_STATS)}>
                Stats
              </Button>
              {ts && !ts.IsOffSeason && (
                <Button size="xs" onClick={() => navigate(routes.LIVERINK)}>
                  Live Rink
                </Button>
              )}
              {ts && ts.IsOffSeason && (
                <Button size="xs" onClick={() => navigate(routes.CHL_TRANSFER)}>
                  Portal
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.HELP)}>
                Help
              </Button>
            </>
          )}
          {league === SimPHL && (
            <>
              <Button size="xs" onClick={() => goToTeamPage(league)}>
                Roster
              </Button>
              <Button size="xs" onClick={() => navigate(routes.PHL_GAMEPLAN)}>
                Lineup
              </Button>
              {ts && !ts.IsDraftTime && (
                <Button
                  size="xs"
                  onClick={() => navigate(routes.PHL_FREE_AGENCY)}
                >
                  Free Agency
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.PHL_SCHEDULE)}>
                Schedule
              </Button>
              <Button size="xs" onClick={() => navigate(routes.PHL_STATS)}>
                Stats
              </Button>
              {ts && !ts.IsOffSeason && (
                <Button size="xs" onClick={() => navigate(routes.LIVERINK)}>
                  Live Rink
                </Button>
              )}
              {ts && ts.IsDraftTime && (
                <Button
                  size="xs"
                  onClick={() => navigate(routes.PHL_DRAFT_ROOM)}
                >
                  Draft
                </Button>
              )}
              <Button size="xs" onClick={() => navigate(routes.HELP)}>
                Help
              </Button>
            </>
          )}
          {showNumber && (
            <Button size="xs" onClick={clickTheButton}>
              Ready?
            </Button>
          )}
        </ButtonGrid>
      </SectionCards>
    </>
  );
};

interface SeasonPhaseSectionProps {
  ts?: any;
  team: any;
  league: League;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
}

export const SeasonPhaseSection: FC<SeasonPhaseSectionProps> = ({
  ts,
  league,
  team,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
}) => {
  return (
    <SectionCards
      team={team}
      header="Season Info"
      classes={`${textColorClass} h-full`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
    >
      {league === SimCFB ? (
        <SimCFBPhaseSection phase={ts?.Phase ?? 0} ts={ts as FBTimestamp} />
      ) : null}
      {league === SimNFL ? (
        <SimNFLPhaseSection phase={ts?.Phase ?? 0} ts={ts as FBTimestamp} />
      ) : null}
      {league === SimCBB ? (
        <SimCBBPhaseSection phase={ts?.Phase ?? 0} ts={ts as BKTimestamp} />
      ) : null}
      {league === SimNBA ? (
        <SimNBAPhaseSection phase={ts?.Phase ?? 0} ts={ts as BKTimestamp} />
      ) : null}
      {league === SimCHL ? (
        <SimCHLPhaseSection phase={ts?.Phase ?? 0} ts={ts as HCKTimestamp} />
      ) : null}
      {league === SimPHL ? (
        <SimPHLPhaseSection phase={ts?.Phase ?? 0} ts={ts as HCKTimestamp} />
      ) : null}
    </SectionCards>
  );
};

const SimCFBPhaseSection = ({
  phase,
  ts,
}: {
  phase: number;
  ts?: FBTimestamp;
}) => {
  const { collegeTeamsGames } = useSimFBAStore();
  if (!ts) return <></>;

  const hasUpcomingMatchup = useMemo(() => {
    const index = collegeTeamsGames.findIndex(
      (game) =>
        game.WeekID === ts?.CollegeWeekID &&
        game.IsSpringGame === ts.CFBSpringGames,
    );
    return index !== -1;
  }, [ts, collegeTeamsGames]);

  const weeksUntilRedshirtsClose = useMemo(() => {
    const regularSeasonGames = collegeTeamsGames.filter(
      (game) => !game.IsSpringGame,
    );
    const index = regularSeasonGames.findIndex(
      (game) => game.WeekID === ts?.CollegeWeekID,
    );
    return 4 - index;
  }, [ts, collegeTeamsGames]);

  const seasonPhase = useMemo(() => {
    if (phase < 7) return "Offseason";
    if (phase < 10) return "Preseason";
    if (phase < 25) return "Regular Season";
    if (phase === 25) return "Conference Championships";
    if (phase < 30) return "Bowl Season";
    if (phase === 30) return "National Championship Week";
    return "Season Over";
  }, [phase]);

  const preseasonSchedulingOpen = useMemo(() => {
    return phase < 7;
  }, [phase]);

  const schedulingPhase = useMemo(() => {
    if (phase < 4) return "Open";
    if (phase < 6)
      return `${7 - phase} weeks until Preseason Scheduling Closes`;
    return "Closed";
  }, [phase]);

  const recruitingMessage = useMemo(() => {
    return phase >= 7 && phase < 31;
  }, [phase]);

  const seasonOver = useMemo(() => phase === 31, [phase]);

  const isActiveSeason = useMemo(() => phase >= 10 && phase < 30, [phase]);
  const transferPortalPhase = useMemo(() => {
    if (ts?.TransferPortalPhase === 0) {
      return "Not Open";
    }
    if (ts?.TransferPortalPhase === 1) {
      return "Process Promises & Intentions";
    }
    if (ts?.TransferPortalPhase === 2) {
      return "Transfers Retention";
    }
    if (ts?.TransferPortalPhase === 3 && ts?.TransferPortalRound < 11) {
      return "Portal Active";
    }
  }, [ts]);
  const transferPortalRound = useMemo(() => ts?.TransferPortalRound || 0, [ts]);

  const phase31 = useMemo(() => phase === 31, [phase]);

  return (
    <>
      <div className="grid grid-cols-4 px-1">
        <div className="text-start col-span-4">
          <Text variant="small" classes="font-semibold">
            Week {ts?.CollegeWeek || 0} of the {ts?.Season} Season
          </Text>
        </div>
        <div className="text-start col-span-3">
          <Text variant="small">Which phase of the season are we in?</Text>
        </div>
        <div className="text-end col-span-1">
          <Text variant="small">{seasonPhase}</Text>
        </div>
        {preseasonSchedulingOpen && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">OOC Scheduling</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{schedulingPhase}</Text>
            </div>
          </>
        )}
        {recruitingMessage && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Is Recruiting This Week?</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">
                {ts?.CollegeWeek > 0 && ts?.CollegeWeek < 21 ? "Yes" : "No"}
              </Text>
            </div>
          </>
        )}
        {isActiveSeason && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Do you play this week?</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{hasUpcomingMatchup ? "Yes" : "No"}</Text>
            </div>
          </>
        )}
        {weeksUntilRedshirtsClose > 0 && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Games Until Redshirts Close</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{weeksUntilRedshirtsClose}</Text>
            </div>
          </>
        )}
        {phase31 && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">When Do College Progressions Run?</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">Monday Night / Tuesday Morning</Text>
            </div>
          </>
        )}
        {seasonOver && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Season Migration?</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">When SimNFL season ends.</Text>
            </div>
            <div className="text-start col-span-3">
              <Text variant="small">Transfer Portal Status</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{transferPortalPhase}</Text>
            </div>
          </>
        )}
        {transferPortalPhase === "Portal Active" && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Transfer Portal Round</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{transferPortalRound}</Text>
            </div>
          </>
        )}
      </div>
    </>
  );
};

const SimNFLPhaseSection = ({
  phase,
  ts,
}: {
  phase: number;
  ts?: FBTimestamp;
}) => {
  const { proTeamsGames } = useSimFBAStore();
  if (!ts) return <></>;

  const hasUpcomingMatchup = useMemo(() => {
    const index = proTeamsGames.findIndex(
      (game) =>
        game.WeekID === ts?.NFLWeekID &&
        game.IsPreseasonGame === ts.NFLPreseason,
    );
    return index !== -1;
  }, [ts, proTeamsGames]);

  const weeksUntilTradeDeadline = useMemo(() => {
    const regularSeasonGames = proTeamsGames.filter(
      (game) => !game.IsPreseasonGame,
    );
    const index = regularSeasonGames.findIndex(
      (game) => game.WeekID === ts?.NFLWeekID,
    );
    return 8 - index;
  }, [ts, proTeamsGames]);

  const seasonPhase = useMemo(() => {
    if (phase < 7) return "Offseason";
    if (phase < 10) return "Preseason";
    if (phase === 10) return "Please wait a week.";
    if (phase < 29) return "Regular Season";
    if (phase < 33) return "SimNFL Playoffs";
    if (phase === 33) return "Superb Owl Observation Week";
    return "Season Over";
  }, [phase]);

  const oocSchedulingOpen = useMemo(() => {
    return phase < 7;
  }, [phase]);

  const oocSchedulingPhase = useMemo(() => {
    if (phase < 4) return "Open";
    if (phase < 6) return `${7 - phase} weeks until OOC Scheduling Closes`;
    return "Closed";
  }, [phase]);

  const seasonOver = useMemo(() => phase === 34, [phase]);

  const isActiveSeason = useMemo(() => phase >= 10 && phase < 30, [phase]);
  const simNFLDraftPhase = useMemo(() => {
    if (phase === 3) return "This Weekend";
    if (phase === 4) return "UDFAs Run This Wednesday";
    if (phase === 8) return "Training Camps run this Wednesday";
    if (phase < 3) {
      return `Approx. ${3 - phase} weeks until the SimNFL Draft Weekend.`;
    }
    if (phase > 30) {
      return `Approx. ${37 - phase} weeks until the SimNFL Draft Weekend.`;
    }
    return "";
  }, [phase]);

  const extensionPhase = useMemo(() => {
    if (phase < 25 && phase > 19)
      return `${25 - phase} weeks until Extension Phase Opens`;
    if (phase > 24)
      return `Teams may now offer extensions to eligible players on their roster`;
    return "Closed";
  }, [phase]);

  return (
    <>
      <div className="grid grid-cols-6 px-1">
        <div className="text-start col-span-6">
          <Text variant="small" classes="font-semibold">
            Week {ts?.NFLWeek || 0} of the {ts?.Season} Season
          </Text>
        </div>
        <div className="text-start col-span-4">
          <Text variant="small">Which phase of the season are we in?</Text>
        </div>
        <div className="text-end col-span-2">
          <Text variant="small">{seasonPhase}</Text>
        </div>
        {(phase < 4 || phase > 31) && (
          <>
            <div className="text-start col-span-2">
              <Text variant="small">SimNFL Draft Phase</Text>
            </div>
            <div className="text-end col-span-4">
              <Text variant="small">{simNFLDraftPhase}</Text>
            </div>
          </>
        )}
        {oocSchedulingOpen && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Preseason Scheduling</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">{oocSchedulingPhase}</Text>
            </div>
          </>
        )}
        {weeksUntilTradeDeadline < 6 && weeksUntilTradeDeadline >= 0 && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Trade Deadline</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">
                Trade Deadline is until {weeksUntilTradeDeadline} weeks.
              </Text>
            </div>
          </>
        )}
        {phase > 19 && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Extension Phase</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">{extensionPhase}</Text>
            </div>
          </>
        )}
        {isActiveSeason && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Do you play this week?</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">{hasUpcomingMatchup ? "Yes" : "No"}</Text>
            </div>
          </>
        )}
        {seasonOver && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Season Migration and Progressions?</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">Monday Night / Tuesday Morning.</Text>
            </div>
          </>
        )}
      </div>
    </>
  );
};

const SimCBBPhaseSection = ({
  phase,
  ts,
}: {
  phase: number;
  ts?: BKTimestamp;
}) => {
  const { collegeTeamsGames } = useSimBBAStore();
  if (!ts) return <></>;

  const hasUpcomingMatchup = useMemo(() => {
    const index = collegeTeamsGames.findIndex(
      (game) => game.WeekID === ts?.CollegeWeekID,
    );
    return index !== -1;
  }, [ts, collegeTeamsGames]);

  const weeksUntilRedshirtsClose = useMemo(() => {
    const index = collegeTeamsGames.findIndex(
      (game) => game.WeekID === ts?.CollegeWeekID,
    );
    return 3 - index;
  }, [ts, collegeTeamsGames]);

  const seasonPhase = useMemo(() => {
    if (phase < 9) return "Offseason";
    if (phase < 11) return "Preseason";
    if (phase < 26) return "Regular Season";
    if (phase === 28) return "Conference Tournaments";
    if (phase < 31) return "Postseason";
    if (phase === 31) return "National Championship Week";
    return "Season Over";
  }, [phase]);

  const preseasonSchedulingOpen = useMemo(() => {
    return phase < 7;
  }, [phase]);

  const schedulingPhase = useMemo(() => {
    if (phase < 4) return "Open";
    if (phase < 7)
      return `${6 - phase} weeks until Preseason Scheduling Closes`;
    return "Closed";
  }, [phase]);

  const recruitingMessage = useMemo(() => {
    return phase >= 11 && phase < 26;
  }, [phase]);

  const seasonOver = useMemo(() => phase >= 31, [phase]);

  const isActiveSeason = useMemo(() => phase >= 11 && phase < 32, [phase]);

  const transferPortalPhase = useMemo(() => {
    if (ts?.TransferPortalPhase === 0) {
      return "Not Open";
    }
    if (ts?.TransferPortalPhase === 1) {
      return "Process Promises & Intentions";
    }
    if (ts?.TransferPortalPhase === 2) {
      return "Transfers Retention";
    }
    if (ts?.TransferPortalPhase === 3 && ts?.TransferPortalRound < 11) {
      return "Portal Active";
    }
    return "";
  }, [ts]);
  const transferPortalRound = useMemo(() => ts?.TransferPortalRound || 0, [ts]);

  const phase31 = useMemo(() => phase === 31, [phase]);

  return (
    <>
      <div className="grid grid-cols-4 px-1">
        <div className="text-start col-span-4">
          <Text variant="small" classes="font-semibold">
            Week {ts?.CollegeWeek || 0} of the {ts?.Season} Season
          </Text>
        </div>
        <div className="text-start col-span-3">
          <Text variant="small">Which phase of the season are we in?</Text>
        </div>
        <div className="text-end col-span-1">
          <Text variant="small">{seasonPhase}</Text>
        </div>
        {preseasonSchedulingOpen && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">OOC Scheduling</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{schedulingPhase}</Text>
            </div>
          </>
        )}
        {recruitingMessage && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Is Recruiting This Week?</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">
                {ts?.CollegeWeek > 0 && ts?.CollegeWeek < 16 ? "Yes" : "No"}
              </Text>
            </div>
          </>
        )}
        {isActiveSeason && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Do you play this week?</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{hasUpcomingMatchup ? "Yes" : "No"}</Text>
            </div>
          </>
        )}
        {weeksUntilRedshirtsClose > 0 && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Games Until Redshirts Close</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{weeksUntilRedshirtsClose}</Text>
            </div>
          </>
        )}
        {phase31 && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">When Do College Progressions Run?</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">Monday Night / Tuesday Morning</Text>
            </div>
          </>
        )}
        {seasonOver && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Season Migration?</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">When SimNBA season ends.</Text>
            </div>
            <div className="text-start col-span-3">
              <Text variant="small">Transfer Portal Status</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{transferPortalPhase}</Text>
            </div>
          </>
        )}
        {transferPortalPhase === "Portal Active" && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Transfer Portal Round</Text>
            </div>
            <div className="text-end col-span-1">
              <Text variant="small">{transferPortalRound}</Text>
            </div>
          </>
        )}
      </div>
    </>
  );
};

const SimNBAPhaseSection = ({
  phase,
  ts,
}: {
  phase: number;
  ts?: BKTimestamp;
}) => {
  const { proTeamsGames } = useSimBBAStore();
  if (!ts) return <></>;

  const hasUpcomingMatchup = useMemo(() => {
    const index = proTeamsGames.findIndex(
      (game) => game.WeekID === ts?.NBAWeekID,
    );
    return index !== -1;
  }, [ts, proTeamsGames]);

  const weeksUntilTradeDeadline = useMemo(() => {
    const index = proTeamsGames.findIndex(
      (game) => game.WeekID === ts?.NBAWeekID,
    );
    return 8 - index;
  }, [ts, proTeamsGames]);

  const seasonPhase = useMemo(() => {
    if (phase < 9) return "Offseason";
    if (phase < 11) return "Preseason";
    if (phase < 28) return "Regular Season";
    if (phase < 36) return "Postseason";
    if (phase < 38) return "The SimNBA Finals";
    return "Season Over";
  }, [phase]);

  const oocSchedulingOpen = useMemo(() => {
    return phase < 7;
  }, [phase]);

  const oocSchedulingPhase = useMemo(() => {
    if (phase < 4) return "Open";
    if (phase < 6) return `${11 - phase} weeks until OOC Scheduling Closes`;
    return "Closed";
  }, [phase]);

  const seasonOver = useMemo(() => phase === 34, [phase]);

  const isActiveSeason = useMemo(() => phase >= 10 && phase < 30, [phase]);
  const simNBADraftPhase = useMemo(() => {
    if (phase === 3) return "This Weekend";
    if (phase === 4) return "UDFAs Run This Wednesday";
    if (phase === 8) return "Training Camps run this Wednesday";
    if (phase < 3) {
      return `Approx. ${3 - phase} weeks until the SimNBA Draft Weekend.`;
    }
    if (phase > 32) {
      return `Approx. ${41 - phase} weeks until the SimNBA Draft Weekend.`;
    }
    return "";
  }, [phase]);

  return (
    <>
      <div className="grid grid-cols-6 px-1">
        <div className="text-start col-span-6">
          <Text variant="small" classes="font-semibold">
            Week {ts?.NBAWeek || 0} of the {ts?.Season} Season
          </Text>
        </div>
        <div className="text-start col-span-4">
          <Text variant="small">Which phase of the season are we in?</Text>
        </div>
        <div className="text-end col-span-2">
          <Text variant="small">{seasonPhase}</Text>
        </div>
        {(phase < 4 || phase > 31) && (
          <>
            <div className="text-start col-span-2">
              <Text variant="small">SimNBA Draft Phase</Text>
            </div>
            <div className="text-end col-span-4">
              <Text variant="small">{simNBADraftPhase}</Text>
            </div>
          </>
        )}
        {oocSchedulingOpen && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Preseason Scheduling</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">{oocSchedulingPhase}</Text>
            </div>
          </>
        )}
        {weeksUntilTradeDeadline < 6 &&
          weeksUntilTradeDeadline > -1 &&
          phase > 14 && (
            <>
              <div className="text-start col-span-3">
                <Text variant="small">Trade Deadline</Text>
              </div>
              <div className="text-end col-span-3">
                <Text variant="small">
                  Trade Deadline is until {weeksUntilTradeDeadline} weeks.
                </Text>
              </div>
            </>
          )}
        {isActiveSeason && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Do you play this week?</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">{hasUpcomingMatchup ? "Yes" : "No"}</Text>
            </div>
          </>
        )}
        {seasonOver && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Season Migration and Progressions?</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">Monday Night / Tuesday Morning.</Text>
            </div>
          </>
        )}
      </div>
    </>
  );
};

const SimCHLPhaseSection = ({
  phase,
  ts,
}: {
  phase: number;
  ts?: HCKTimestamp;
}) => {
  const { collegeTeamsGames } = useSimHCKStore();
  if (!ts) return <></>;

  const hasUpcomingMatchup = useMemo(() => {
    const index = collegeTeamsGames.findIndex(
      (game) =>
        game.WeekID === ts?.WeekID && game.IsPreseason === ts.IsPreseason,
    );
    return index !== -1;
  }, [ts, collegeTeamsGames]);

  const weeksUntilRedshirtsClose = useMemo(() => {
    if (ts.IsPreseason) return 0;
    const index = collegeTeamsGames.findIndex(
      (game) =>
        game.WeekID === ts?.WeekID && game.IsPreseason === ts.IsPreseason,
    );
    return 3 - index;
  }, [ts, collegeTeamsGames]);

  const seasonPhase = useMemo(() => {
    if (ts.IsPreseason || phase === 13) return "Preseason";
    if (ts.IsOffSeason || phase < 13) return "Offseason";
    if (ts.CollegeSeasonOver || phase >= 35) return "Season Over";
    if (phase < 31) return "Regular Season";
    if (phase < 33) return "Conference Tournaments";
    if (phase === 33) return "Postseason";
    return "National Championship Week";
  }, [phase, ts.IsPreseason, ts.IsOffSeason, ts.CollegeSeasonOver]);

  const preseasonSchedulingOpen = useMemo(() => {
    return phase < 7;
  }, [phase]);

  const schedulingPhase = useMemo(() => {
    if (phase < 4) return "Open";
    if (phase < 7)
      return `${6 - phase} weeks until Preseason Scheduling Closes`;
    return "Closed";
  }, [phase]);

  const recruitingMessage = useMemo(() => {
    return !ts.IsPreseason && phase >= 14 && phase < 34;
  }, [phase, ts.IsPreseason]);

  const seasonOver = useMemo(
    () => Boolean(ts.CollegeSeasonOver) || phase >= 35,
    [phase, ts.CollegeSeasonOver],
  );

  const isActiveSeason = useMemo(
    () =>
      (!ts.IsOffSeason && !ts.CollegeSeasonOver) ||
      (phase >= 13 && phase < 35),
    [phase, ts.IsOffSeason, ts.CollegeSeasonOver],
  );

  const transferPortalPhase = useMemo(() => {
    if (ts?.TransferPortalPhase === 0) {
      return "Not Open";
    }
    if (ts?.TransferPortalPhase === 1) {
      return "Process Promises & Intentions";
    }
    if (ts?.TransferPortalPhase === 2) {
      return "Transfers Retention";
    }
    if (ts?.TransferPortalPhase === 3 && ts?.TransferPortalRound < 11) {
      return "Portal Active";
    }
    return "";
  }, [ts]);
  const transferPortalRound = useMemo(() => ts?.TransferPortalRound || 0, [ts]);

  const phase36 = useMemo(() => phase === 36, [phase]);

  return (
    <>
      <div className="grid grid-cols-4 px-1">
        <div className="text-start col-span-4">
          <Text variant="small" classes="font-semibold">
            Week {ts?.Week || 0} of the {ts?.Season} Season
          </Text>
        </div>
        <div className="text-start col-span-3">
          <Text variant="small">Which phase of the season are we in?</Text>
        </div>
        <div className="text-end">
          <Text variant="small">{seasonPhase}</Text>
        </div>
        {preseasonSchedulingOpen && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">OOC Scheduling</Text>
            </div>
            <div className="text-end">
              <Text variant="small">{schedulingPhase}</Text>
            </div>
          </>
        )}
        {recruitingMessage && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Is Recruiting This Week?</Text>
            </div>
            <div className="text-end">
              <Text variant="small">
                {ts?.Week > 0 && ts?.Week < 18 ? "Yes" : "No"}
              </Text>
            </div>
            {ts?.Week > 0 && ts?.Week < 18 && (
              <>
                <div className="text-start col-span-2">
                  <Text variant="small">When does Recruiting run?</Text>
                </div>
                <div className="text-end col-span-2">
                  <Text variant="small">Wednesdays at Noon EST</Text>
                </div>
              </>
            )}
          </>
        )}
        {isActiveSeason && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Do you play this week?</Text>
            </div>
            <div className="text-end">
              <Text variant="small">{hasUpcomingMatchup ? "Yes" : "No"}</Text>
            </div>
          </>
        )}
        {weeksUntilRedshirtsClose > 0 && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Games Until Redshirts Close</Text>
            </div>
            <div className="text-end">
              <Text variant="small">{weeksUntilRedshirtsClose}</Text>
            </div>
          </>
        )}
        {phase36 && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">When Do College Progressions Run?</Text>
            </div>
            <div className="text-end">
              <Text variant="small">When SimPHL Season is Over</Text>
            </div>
          </>
        )}
        {seasonOver && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Season Migration?</Text>
            </div>
            <div className="text-end">
              <Text variant="small">When SimPHL season ends.</Text>
            </div>
            <div className="text-start col-span-3">
              <Text variant="small">Transfer Portal Status</Text>
            </div>
            <div className="text-end">
              <Text variant="small">{transferPortalPhase}</Text>
            </div>
          </>
        )}
        {transferPortalPhase === "Portal Active" && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Transfer Portal Round</Text>
            </div>
            <div className="text-end">
              <Text variant="small">{transferPortalRound}</Text>
            </div>
            <div className="text-start col-span-2">
              <Text variant="small">When does the Portal run?</Text>
            </div>
            <div className="text-end col-span-2">
              <Text variant="small">Wednesdays at Noon EST</Text>
            </div>
          </>
        )}
      </div>
    </>
  );
};

const SimPHLPhaseSection = ({
  phase,
  ts,
}: {
  phase: number;
  ts?: HCKTimestamp;
}) => {
  const { proTeamsGames } = useSimHCKStore();
  if (!ts) return <></>;

  const hasUpcomingMatchup = useMemo(() => {
    const index = proTeamsGames.findIndex(
      (game) =>
        game.WeekID === ts?.WeekID &&
        game.IsPreseason === ts.IsPreseason &&
        !game.GameComplete,
    );
    return index !== -1;
  }, [ts, proTeamsGames]);

  const weeksUntilTradeDeadline = useMemo(() => {
    if (ts.IsPreseason) return -1;
    const index = proTeamsGames.findIndex(
      (game) => game.WeekID === ts?.WeekID && !game.IsPreseason,
    );
    return 8 - index;
  }, [ts, proTeamsGames]);

  const seasonPhase = useMemo(() => {
    if (ts.IsPreseason || phase === 13) return "Preseason";
    if (ts.IsOffSeason || phase < 13) return "Offseason";
    if (ts.NHLSeasonOver || phase >= 38) return "Season Over";
    if (phase < 32) return "Regular Season";
    if (phase < 36) return "Postseason";
    return "The Stanley Cup Finals";
  }, [phase, ts.IsPreseason, ts.IsOffSeason, ts.NHLSeasonOver]);

  const oocSchedulingOpen = useMemo(() => {
    return phase < 7;
  }, [phase]);

  const oocSchedulingPhase = useMemo(() => {
    if (phase < 4) return "Open";
    if (phase < 6) return `${11 - phase} weeks until OOC Scheduling Closes`;
    return "Closed";
  }, [phase]);

  const seasonOver = useMemo(
    () => Boolean(ts.NHLSeasonOver) || phase >= 38,
    [phase, ts.NHLSeasonOver],
  );

  const isActiveSeason = useMemo(
    () =>
      (!ts.IsOffSeason && !ts.NHLSeasonOver) ||
      (phase >= 13 && phase < 38),
    [phase, ts.IsOffSeason, ts.NHLSeasonOver],
  );
  const simPHLDraftPhase = useMemo(() => {
    if (phase === 7) return "This Weekend";
    if (phase === 8) return "UDFAs Run This Wednesday";
    if (phase < 7) {
      return `Approx. ${7 - phase} weeks until the SimPHL Draft Weekend.`;
    }
    return "";
  }, [phase]);

  return (
    <>
      <div className="grid grid-cols-6 px-1">
        <div className="text-start col-span-6">
          <Text variant="small" classes="font-semibold">
            Week {ts?.Week || 0} of the {ts?.Season} Season
          </Text>
        </div>
        <div className="text-start col-span-4">
          <Text variant="small">Which phase of the season are we in?</Text>
        </div>
        <div className="text-end col-span-2">
          <Text variant="small">{seasonPhase}</Text>
        </div>
        {(phase < 4 || phase > 31) && (
          <div className="text-start col-span-2">
            <Text variant="small">SimPHL Draft Phase</Text>
          </div>
        )}
        {(phase < 4 || phase > 31) && (
          <div className="text-end col-span-4">
            <Text variant="small">{simPHLDraftPhase}</Text>
          </div>
        )}
        {oocSchedulingOpen && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Preseason Scheduling</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">{oocSchedulingPhase}</Text>
            </div>
          </>
        )}
        {weeksUntilTradeDeadline < 6 &&
          weeksUntilTradeDeadline > -1 &&
          phase > 18 && (
            <>
              <div className="text-start col-span-4">
                <Text variant="small">Trade Deadline</Text>
              </div>
              <div className="text-end col-span-2">
                <Text variant="small">
                  Trade Deadline is until {weeksUntilTradeDeadline} weeks.
                </Text>
              </div>
            </>
          )}
        {isActiveSeason && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Do you play this week?</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">{hasUpcomingMatchup ? "Yes" : "No"}</Text>
            </div>
          </>
        )}
        {seasonOver && (
          <>
            <div className="text-start col-span-3">
              <Text variant="small">Season Migration and Progressions?</Text>
            </div>
            <div className="text-end col-span-3">
              <Text variant="small">Monday Night / Tuesday Morning.</Text>
            </div>
          </>
        )}
      </div>
    </>
  );
};

interface TeamInjuriesProps {
  league: League;
  team: any;
  teamInjuries: any[] | null;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  isLoading: boolean;
}

export const TeamInjuries = ({
  team,
  teamInjuries,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  isLoading: isLoading,
  league,
}: TeamInjuriesProps) => {
  console.log({ teamInjuries });
  return (
    <SectionCards
      team={team}
      header="Injury Report"
      classes={`${textColorClass}`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
    >
      {isLoading ? (
        <div className="flex justify-center items-center pb-2">
          <Text variant="small" classes={`${textColorClass}`}>
            Loading...
          </Text>
        </div>
      ) : teamInjuries && teamInjuries.length > 0 ? (
        <>
          <div className="flex flex-col rounded-md p-2 overflow-x-auto">
            <div className="flex justify-center overflow-x-auto flex-wrap gap-2 pt-2">
              {teamInjuries.map((injury: any, index: number) => (
                <div
                  key={index}
                  className="flex flex-col p-2 w-[8em] h-[5em] max-h-[7em] sm:w-[12em] sm:h-[8em] border rounded-md bg-red-900 justify-center items-center"
                >
                  <Medic textColorClass="text-red-500 rounded-xl bg-white" />
                  <Text
                    variant="xs"
                    classes={`${textColorClass} font-semibold`}
                  >
                    {injury.Position} {injury.FirstName} {injury.LastName}
                  </Text>
                  <Text variant="xs" classes={`${textColorClass}`}>
                    {injury.InjuryType}
                  </Text>
                  {league !== SimCHL && league !== SimPHL && (
                    <Text variant="xs" classes={`${textColorClass}`}>
                      {injury.WeeksOfRecovery}{" "}
                      {injury.WeeksOfRecovery === 1 ? "game" : "games"}
                    </Text>
                  )}
                  {league === SimCHL ||
                    (league == SimPHL && (
                      <Text variant="xs" classes={`${textColorClass}`}>
                        {injury.DaysOfRecovery}{" "}
                        {injury.DaysOfRecovery === 1 ? "game" : "games"}
                      </Text>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <Text variant="small" classes={`${textColorClass} pt-2`}>
          You don't have any injuries.
        </Text>
      )}
    </SectionCards>
  );
};

interface DraftListModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  actions?: React.ReactNode;
}

export const DraftListModal: React.FC<DraftListModalProps> = ({
  isOpen,
  onClose,
  title,
  actions,
}) => {
  const { nflDraftees, cfbTeamMap } = useSimFBAStore();
  const pageSize = useMemo(() => {
    return 100;
  }, []);
  const { currentPage, totalPages, goToPreviousPage, goToNextPage } =
    usePagination(nflDraftees.length, pageSize);

  const pagedData = useMemo(() => {
    if (totalPages === 1) return nflDraftees;
    const start = currentPage!! * pageSize;
    return nflDraftees.slice(start, start + pageSize);
  }, [totalPages, nflDraftees, currentPage, pageSize]);
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} actions={actions}>
      <div className="flex flex-row p-4 mb-2">
        <Text variant="body" classes="text-white-500 font-semibold">
          Please use Interface 2.0 for the full draft experience.
        </Text>
      </div>
      <Border direction="col" classes="p-4 max-h-[60vh] overflow-y-auto">
        {pagedData.map((draftee, index) => {
          const { feet, inches } = HeightToFeetAndInches(draftee.Height);
          const collegeTeam = cfbTeamMap![draftee.CollegeID];
          return (
            <Border direction="row" classes="p-2">
              <div className="grid grid-cols-8">
                <div
                  className={`flex my-1 items-center justify-center 
                         px-3 h-12 min-h-12 sm:w-20 sm:max-w-20 sm:h-20 rounded-lg border-2`}
                  style={{ backgroundColor: "white" }}
                >
                  <PlayerPicture
                    player={draftee}
                    playerID={draftee.ID}
                    league={SimNFL}
                    team={collegeTeam}
                  />
                </div>
                <div className="flex flex-col text-start justify-center col-span-4 ms-8">
                  <Text variant="body-small" classes="font-semibold">
                    {draftee.FirstName} {draftee.LastName}
                  </Text>
                  <Text variant="small" classes="font-semibold">
                    {collegeTeam.TeamName} {collegeTeam.Mascot}
                  </Text>
                  <Text variant="small" classes="font-semibold">
                    {draftee.Position} {draftee.Archetype}
                  </Text>
                  {draftee.PositionTwo.length > 0 && (
                    <Text variant="body-small" classes="font-semibold">
                      {draftee.Position} {draftee.Archetype}
                    </Text>
                  )}
                </div>
                <div className="flex flex-col text-start justify-center col-span-3">
                  <Text variant="small" classes="font-semibold">
                    Height: {feet}' {inches}"
                  </Text>
                  <Text variant="small" classes="font-semibold">
                    Weight: {draftee.Weight}lbs
                  </Text>
                  <Text variant="small" classes="font-semibold">
                    Overall: {draftee.OverallGrade}
                  </Text>
                </div>
              </div>
            </Border>
          );
        })}
      </Border>
      <div className="flex flex-row justify-center py-2">
        <ButtonGroup>
          <Button onClick={goToPreviousPage} disabled={currentPage === 0}>
            Prev
          </Button>
          <Text variant="body-small" classes="flex items-center">
            {currentPage + 1}
          </Text>
          <Button
            onClick={goToNextPage}
            disabled={currentPage >= totalPages - 1}
          >
            Next
          </Button>
        </ButtonGroup>
      </div>
    </Modal>
  );
};

function formatRelativeTime(
  ts: { seconds: number } | null | undefined,
): string {
  if (!ts) return "—";
  const now = Date.now();
  const then = ts.seconds * 1000;
  const diff = Math.floor((now - then) / 1000);

  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(then).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

interface ThreadPortalProps {
  thread: Thread;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
}

const ThreadPortal: FC<ThreadPortalProps> = ({
  thread,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
}) => {
  const navigate = useNavigate();

  const handleClick = () => {
    navigate(`${routes.FORUM_THREAD}/${thread.id}`);
  };

  return (
    <div
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 px-3 border-b last:border-b-0 cursor-pointer transition-opacity rounded-sm hover:opacity-75"
      style={{ borderColor }}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && handleClick()}
    >
      <div className="flex flex-col flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
          {thread.isPinned && (
            <span className="text-xs bg-blue-600 text-white px-1.5 py-0.5 rounded-sm font-medium">
              Pinned
            </span>
          )}
          {thread.isLocked && (
            <span className="text-xs bg-yellow-600 text-white px-1.5 py-0.5 rounded-sm font-medium">
              Locked
            </span>
          )}
          {thread.threadType === "poll" && (
            <span className="text-xs bg-green-700 text-white px-1.5 py-0.5 rounded-sm font-medium">
              Poll
            </span>
          )}
        </div>
        <Text
          variant="body-small"
          classes={`font-semibold truncate text-start ${textColorClass}`}
        >
          {thread.title}
        </Text>
        <Text variant="small" classes="text-gray-400 mt-0.5 text-start">
          by {thread.author.username}
        </Text>
      </div>
      <div className="flex sm:flex-col items-end gap-4 sm:gap-0.5 shrink-0 text-right">
        <div>
          <Text variant="xs" classes="text-gray-400">
            Replies
          </Text>
          <Text variant="small" classes={textColorClass}>
            {thread.replyCount}
          </Text>
        </div>
        <div>
          <Text variant="xs" classes="text-gray-400">
            Last post
          </Text>
          <Text variant="xs" classes={textColorClass}>
            {formatRelativeTime(
              thread.latestActivityAt as unknown as { seconds: number },
            )}
          </Text>
        </div>
      </div>
    </div>
  );
};

interface ForumPortalProps {
  team: any;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  league: League;
}

export const ForumPortal = ({
  team,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  league,
}: ForumPortalProps) => {
  const [localThreads, setLocalThreads] = useState<Thread[]>([]);
  const [localLoading, setLocalLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const leagueForumKey: Record<string, string> = {
      SimCollegeBaseball: "simcbl",
    };
    const forumId = `media-${leagueForumKey[league] ?? league.toLowerCase()}`;

    const load = async () => {
      setLocalLoading(true);
      try {
        const [pinned, { threads }] = await Promise.all([
          ForumService.GetPinnedThreads(forumId),
          ForumService.GetThreadsByForum(forumId, 5),
        ]);
        if (cancelled) return;
        const combined = [...pinned, ...threads]
          .sort(
            (a, b) =>
              (b.latestActivityAt?.seconds ?? 0) -
              (a.latestActivityAt?.seconds ?? 0),
          )
          .slice(0, 5);
        setLocalThreads(combined);
      } catch {
        if (!cancelled) setLocalThreads([]);
      } finally {
        if (!cancelled) setLocalLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [league]);

  const navigate = useNavigate();

  return (
    <SectionCards
      team={team}
      header="Forums"
      classes={`${textColorClass} h-full`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
      onHeaderClick={() => navigate(routes.FORUMS)}
    >
      {localLoading && (
        <Text variant="small" classes={`${textColorClass} pt-2`}>
          Loading threads...
        </Text>
      )}
      {!localLoading &&
        localThreads.length > 0 &&
        localThreads.map((thread) => (
          <ThreadPortal
            key={thread.id}
            thread={thread}
            backgroundColor={backgroundColor}
            headerColor={headerColor}
            borderColor={borderColor}
            textColorClass={textColorClass}
            darkerBackgroundColor={darkerBackgroundColor}
          />
        ))}
      {!localLoading && localThreads.length === 0 && (
        <Text variant="small" classes={`${textColorClass} pt-2`}>
          No active threads for this league. Check back later!
        </Text>
      )}
    </SectionCards>
  );
};

interface ChatPortalProps {
  team: any;
  backgroundColor: string;
  headerColor: string;
  borderColor: string;
  textColorClass: string;
  darkerBackgroundColor: string;
  league: League;
}
export const ChatPortal = ({
  team,
  backgroundColor,
  headerColor,
  borderColor,
  textColorClass,
  darkerBackgroundColor,
  league,
}: ChatPortalProps) => {
  return (
    <SectionCards
      team={team}
      header="Chat"
      classes={`${textColorClass} h-full`}
      backgroundColor={backgroundColor}
      headerColor={headerColor}
      borderColor={borderColor}
      textColorClass={textColorClass}
      darkerBackgroundColor={darkerBackgroundColor}
    >
      <div className="h-full max-h-130 pt-1">
        <ChatDrawer isOpen variant="embedded" />
      </div>
    </SectionCards>
  );
};

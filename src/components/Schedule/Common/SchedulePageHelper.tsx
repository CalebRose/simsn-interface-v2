import { useMemo } from "react";
import {
  CollegeStandings as CFBStandings,
  NFLStandings,
  CollegeGame as CFBGame,
  NFLGame,
  CollegeTeam,
  NFLTeam,
} from "../../../models/footballModels";
import {
  CollegeStandings as CHLStandings,
  ProfessionalStandings as PHLStandings,
  CollegeGame as CHLGame,
  ProfessionalGame as PHLGame,
  CollegeTeam as CHLTeam,
  ProfessionalTeam as PHLTeam,
  CollegePlayer as CHLPlayer,
  ProfessionalPlayer as PHLPlayer,
} from "../../../models/hockeyModels";
import {
  League,
  SimCBB,
  SimNBA,
  TeamGames,
} from "../../../_constants/constants";
import {
  RevealFBResults,
  RevealHCKResults,
  RevealBBAResults,
} from "../../../_helper/teamHelper";
import { getLogo } from "../../../_utility/getLogo";
import {
  SimCHL,
  SimPHL,
  SimCFB,
  SimNFL,
  Divisions,
  CHLConferenceNames,
  PHLConferenceNames,
  PHLDivisionNames,
} from "../../../_constants/constants";
import {
  ThursdayNight,
  FridayNight,
  SaturdayMorning,
  SaturdayAfternoon,
  SaturdayEvening,
  SaturdayNight,
  ThursdayNightFootball,
  SundayNoon,
  SundayAfternoon,
  SundayNightFootball,
  MondayNightFootball,
} from "../../../_constants/constants";
import {
  CollegeStandings as CBBStandings,
  Match as CBBGame,
  Team as CBBTeam,
  NBAStandings,
  NBAMatch,
  NBATeam,
} from "../../../models/basketballModels";

export type HockeyPlayerEntry = {
  FirstName: string;
  LastName: string;
  Position: string;
  TeamID: number;
  Team: string;
};

export type HockeyPlayerMap = Record<number, Record<number, HockeyPlayerEntry>>;

/**
 * Converts a keyed roster map (teamId → player[]) into a nested lookup
 * structured as { [teamId]: { [playerId]: HockeyPlayerEntry } }.
 * Safe to call with null/undefined — returns {} in that case.
 */
export const buildHockeyPlayerMap = (
  rosterMap: Record<number, (CHLPlayer | PHLPlayer)[]> | null | undefined,
): HockeyPlayerMap => {
  if (!rosterMap) return {};
  const map: HockeyPlayerMap = {};
  for (const [teamIdStr, roster] of Object.entries(rosterMap)) {
    const teamId = Number(teamIdStr);
    map[teamId] = {};
    for (const player of roster) {
      map[teamId][player.ID] = {
        FirstName: player.FirstName,
        LastName: player.LastName,
        Position: player.Position,
        TeamID: player.TeamID,
        Team: player.Team,
      };
    }
  }
  return map;
};

export const getScheduleCFBData = (
  team: any,
  currentWeek: any,
  selectedWeek: any,
  selectedSeason: any,
  league: League,
  allCFBStandings: CFBStandings[],
  allCollegeGames: CFBGame[],
  allCollegeTeams: CollegeTeam[],
  isSpringGames: boolean,
) => {
  const seasonYear = Number(selectedSeason);
  const seasonID = seasonYear - 2020; // backend SeasonID mapping

  const teamStandingsRecordThatSeasonIdx = allCFBStandings.findIndex(
    (standings) =>
      standings.Season === seasonYear && standings.TeamID === team.ID,
  );

  if (teamStandingsRecordThatSeasonIdx === -1) {
    return {
      teamStandings: [],
      teamSchedule: [],
      groupedWeeklyGames: {},
      teamStandingsRecordThatSeason: null,
    };
  }

  const teamStandingsRecordThatSeason =
    allCFBStandings[teamStandingsRecordThatSeasonIdx];

  const teamStandings = allCFBStandings
    .filter(
      (standings) =>
        standings.Season === seasonYear &&
        standings.ConferenceID === teamStandingsRecordThatSeason.ConferenceID,
    )
    .map((standings, index) => ({ ...standings, Rank: index + 1 }));

  const teamAbbrMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.TeamAbbr]),
  );

  const teamNameMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.TeamName]),
  );

  const teamMascotMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.Mascot]),
  );

  const seasonGames = allCollegeGames.filter(
    (game) => game.SeasonID === seasonID,
  );

  // Team Schedule - Fixed sorting for mobile Safari consistency
  const teamSchedule = seasonGames
    .filter(
      (game) =>
        (game.HomeTeamID === team.ID || game.AwayTeamID === team.ID) &&
        game.IsSpringGame === isSpringGames,
    )
    .sort((a, b) => {
      // Ensure consistent ordering by week, then by ID for stability
      if (a.Week !== b.Week) {
        return a.Week - b.Week;
      }
      if (a.WeekID !== b.WeekID) {
        return a.WeekID - b.WeekID;
      }
      return a.ID - b.ID;
    })
    .map((game) => ({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    }));

  const groupedWeeklyGames = seasonGames.reduce((acc: any, game) => {
    if (game.IsSpringGame !== isSpringGames) {
      return acc;
    }
    if (!acc[game.Week]) {
      acc[game.Week] = [];
    }
    acc[game.Week].push({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    });
    return acc;
  }, {});

  return {
    teamStandings,
    teamSchedule,
    groupedWeeklyGames,
    teamStandingsRecordThatSeason,
  };
};

export const getScheduleNFLData = (
  team: any,
  currentWeek: any,
  selectedWeek: any,
  selectedSeason: any,
  league: League,
  allNFLStandings: NFLStandings[],
  allNFLGames: NFLGame[],
  allNFLTeams: NFLTeam[],
  isPreseason: boolean,
) => {
  const seasonYear = Number(selectedSeason);
  const seasonID = seasonYear - 2020; // backend SeasonID mapping

  const teamStandings = allNFLStandings
    .filter(
      (standings) =>
        standings.Season === seasonYear &&
        standings.ConferenceID === team.ConferenceID,
    )
    .map((standings, index) => ({ ...standings, Rank: index + 1 }));

  const teamAbbrMap = new Map(
    allNFLTeams.map((team) => [team.ID, team.TeamAbbr]),
  );

  const teamNameMap = new Map(
    allNFLTeams.map((team) => [team.ID, team.TeamName]),
  );

  const teamMascotMap = new Map(
    allNFLTeams.map((team) => [team.ID, team.Mascot]),
  );

  const seasonGames = allNFLGames.filter((game) => game.SeasonID === seasonID);

  // Team Schedule - Fixed sorting for mobile Safari consistency
  const teamSchedule = seasonGames
    .filter(
      (game) =>
        (game.HomeTeamID === team.ID || game.AwayTeamID === team.ID) &&
        game.IsPreseasonGame === isPreseason,
    )
    .sort((a, b) => {
      // Ensure consistent ordering by week, then by ID for stability
      if (a.Week !== b.Week) {
        return a.Week - b.Week;
      }
      if (a.WeekID !== b.WeekID) {
        return a.WeekID - b.WeekID;
      }
      return a.ID - b.ID;
    })
    .map((game) => ({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    }));

  const groupedWeeklyGames = seasonGames.reduce((acc: any, game) => {
    if (game.IsPreseasonGame !== isPreseason) {
      return acc;
    }
    if (!acc[game.Week]) {
      acc[game.Week] = [];
    }
    acc[game.Week].push({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    });
    return acc;
  }, {});

  return {
    teamStandings,
    teamSchedule,
    groupedWeeklyGames,
    teamAbbrMap,
  };
};

export const getScheduleCHLData = (
  team: any,
  currentWeek: any,
  selectedWeek: any,
  selectedSeason: any,
  league: League,
  allCHLStandings: CHLStandings[],
  allCollegeGames: CHLGame[],
  allCollegeTeams: CHLTeam[],
  isPreseason: boolean = false,
) => {
  // Team Standings
  const teamStandings = allCHLStandings
    .filter((standings) => standings.ConferenceID === team.ConferenceID)
    .map((standings, index) => ({
      ...standings,
      TeamAbbr: standings.TeamName,
      Rank: index + 1,
    }));

  const teamAbbrMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.Abbreviation]),
  );

  const teamNameMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.TeamName]),
  );

  const teamMascotMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.Mascot]),
  );

  // Team Schedule - Fixed sorting for mobile Safari consistency
  const filteredCollegeGames = allCollegeGames.filter(
    (game) => Boolean(game.IsPreseason) === isPreseason,
  );

  const teamSchedule = filteredCollegeGames
    .filter(
      (game) => game.HomeTeamID === team.ID || game.AwayTeamID === team.ID,
    )
    .sort((a, b) => {
      // Ensure consistent ordering by week, then by ID for stability
      if (a.LeagueID !== b.LeagueID) {
        return a.LeagueID - b.LeagueID;
      }
      if (a.Week !== b.Week) {
        return a.Week - b.Week;
      }
      if (a.WeekID !== b.WeekID) {
        return a.WeekID - b.WeekID;
      }
      return a.ID - b.ID;
    })
    .map((game) => ({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    }));

  // Weekly Games
  const groupedWeeklyGames = filteredCollegeGames
    .sort((a, b) => a.LeagueID - b.LeagueID)
    .reduce((acc: any, game) => {
      if (!acc[game.Week]) {
        acc[game.Week] = [];
      }
      acc[game.Week].push({
        ...game,
        HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
        AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
        HomeTeamName: teamNameMap.get(game.HomeTeamID),
        HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
        AwayTeamName: teamNameMap.get(game.AwayTeamID),
        AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
        HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
        AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
      });
      return acc;
    }, {});

  return {
    teamStandings,
    teamSchedule,
    groupedWeeklyGames,
  };
};

export const getSchedulePHLData = (
  team: any,
  currentWeek: any,
  selectedWeek: any,
  selectedSeason: any,
  league: League,
  allPHLStandings: PHLStandings[],
  allPHLGames: PHLGame[],
  allPHLTeams: PHLTeam[],
  isPreseason: boolean = false,
) => {
  // Team Standings
  const teamStandings = allPHLStandings
    .filter((standings) => standings.ConferenceID === team.ConferenceID)
    .map((standings, index) => ({
      ...standings,
      TeamAbbr: standings.TeamName,
      Rank: index + 1,
    }));

  const teamAbbrMap = new Map(
    allPHLTeams.map((team) => [team.ID, team.Abbreviation]),
  );

  const teamNameMap = new Map(
    allPHLTeams.map((team) => [team.ID, team.TeamName]),
  );

  const teamMascotMap = new Map(
    allPHLTeams.map((team) => [team.ID, team.Mascot]),
  );

  // Team Schedule - Fixed sorting for mobile Safari consistency
  const filteredPHLGames = allPHLGames.filter(
    (game) => Boolean(game.IsPreseason) === isPreseason,
  );

  const teamSchedule = filteredPHLGames
    .filter(
      (game) => game.HomeTeamID === team.ID || game.AwayTeamID === team.ID,
    )
    .sort((a, b) => {
      // Ensure consistent ordering by week, then by ID for stability
      if (a.Week !== b.Week) {
        return a.Week - b.Week;
      }
      if (a.WeekID !== b.WeekID) {
        return a.WeekID - b.WeekID;
      }
      return a.ID - b.ID;
    })
    .map((game) => ({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    }));

  // Weekly Games
  const groupedWeeklyGames = filteredPHLGames.reduce((acc: any, game) => {
    if (!acc[game.Week]) {
      acc[game.Week] = [];
    }
    acc[game.Week].push({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    });
    return acc;
  }, {});

  return {
    teamStandings,
    teamSchedule,
    groupedWeeklyGames,
  };
};

export const getScheduleCBBData = (
  team: any,
  currentWeek: any,
  selectedWeek: any,
  selectedSeason: any,
  league: League,
  allCBBStandings: CBBStandings[],
  allCollegeGames: CBBGame[],
  allCollegeTeams: CBBTeam[],
) => {
  // Team Standings
  const teamStandings = allCBBStandings
    .filter((standings) => standings.ConferenceID === team.ConferenceID)
    // Sort by conference losses THEN BY total losses, then rank
    .sort(
      (a, b) =>
        a.ConferenceLosses - b.ConferenceLosses ||
        a.TotalLosses - b.TotalLosses,
    )
    .map((standings, index) => ({
      ...standings,
      TeamAbbr: standings.TeamName,
      Rank: index + 1,
    }));

  const teamAbbrMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.Abbr]),
  );

  const teamNameMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.Team]),
  );

  const teamMascotMap = new Map(
    allCollegeTeams.map((team) => [team.ID, team.Nickname]),
  );

  // Team Schedule - Fixed sorting for mobile Safari consistency
  const teamSchedule = allCollegeGames
    .filter(
      (game) =>
        (game.HomeTeamID === team.ID || game.AwayTeamID === team.ID) &&
        game.SeasonID === selectedSeason - 2020,
    )
    .sort((a, b) => {
      // Ensure consistent ordering by week, then by ID for stability
      if (a.Week !== b.Week) {
        return a.Week - b.Week;
      }
      if (a.WeekID !== b.WeekID) {
        return a.WeekID - b.WeekID;
      }
      return a.ID - b.ID;
    })
    .map((game) => ({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    }));

  // Weekly Games
  const groupedWeeklyGames = allCollegeGames.reduce((acc: any, game) => {
    if (!acc[game.Week]) {
      acc[game.Week] = [];
    }
    acc[game.Week].push({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    });
    return acc;
  }, {});

  return {
    teamStandings,
    teamSchedule,
    groupedWeeklyGames,
  };
};

export const getScheduleNBAData = (
  team: any,
  currentWeek: any,
  selectedWeek: any,
  selectedSeason: any,
  league: League,
  allNBAStandings: NBAStandings[],
  allNBAGames: NBAMatch[],
  allNBATeams: NBATeam[],
) => {
  // Team Standings
  const teamStandings = allNBAStandings
    .filter((standings) => standings.ConferenceID === team.ConferenceID)
    .sort(
      (a, b) =>
        a.LeagueID - b.LeagueID ||
        a.ConferenceLosses - b.ConferenceLosses ||
        a.TotalLosses - b.TotalLosses,
    )
    .map((standings, index) => ({
      ...standings,
      TeamAbbr: standings.TeamName,
      Rank: index + 1,
    }));

  const teamAbbrMap = new Map(allNBATeams.map((team) => [team.ID, team.Abbr]));

  const teamNameMap = new Map(allNBATeams.map((team) => [team.ID, team.Team]));

  const teamMascotMap = new Map(
    allNBATeams.map((team) => [team.ID, team.Nickname]),
  );

  // Team Schedule - Fixed sorting for mobile Safari consistency
  const teamSchedule = allNBAGames
    .filter(
      (game) =>
        (game.HomeTeamID === team.ID || game.AwayTeamID === team.ID) &&
        game.SeasonID === selectedSeason - 2020,
    )
    .sort((a, b) => {
      // Ensure consistent ordering by week, then by ID for stability
      if (a.Week !== b.Week) {
        return a.Week - b.Week;
      }
      if (a.WeekID !== b.WeekID) {
        return a.WeekID - b.WeekID;
      }

      return a.ID - b.ID;
    })
    .map((game) => ({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    }));

  // Weekly Games
  const groupedWeeklyGames = allNBAGames.reduce((acc: any, game) => {
    if (!acc[game.Week]) {
      acc[game.Week] = [];
    }
    acc[game.Week].push({
      ...game,
      HomeTeamAbbr: teamAbbrMap.get(game.HomeTeamID),
      AwayTeamAbbr: teamAbbrMap.get(game.AwayTeamID),
      HomeTeamName: teamNameMap.get(game.HomeTeamID),
      HomeTeamMascot: teamMascotMap.get(game.HomeTeamID),
      AwayTeamName: teamNameMap.get(game.AwayTeamID),
      AwayTeamMascot: teamMascotMap.get(game.AwayTeamID),
      HomeTeamLogo: getLogo(league, game.HomeTeamID, false),
      AwayTeamLogo: getLogo(league, game.AwayTeamID, false),
    });
    return acc;
  }, {});

  return {
    teamStandings,
    teamSchedule,
    groupedWeeklyGames,
  };
};

export const processSchedule = (
  schedule: any[],
  team: any,
  ts: any,
  league: League,
  resultsOverride: boolean,
) => {
  let weekCounter: { [key: number]: number } = {};
  return schedule
    .sort((a, b) => {
      // Enhanced sort for mobile Safari consistency
      if (a.Week !== b.Week) {
        return a.Week - b.Week;
      }
      if (a.WeekID !== b.WeekID) {
        return a.WeekID - b.WeekID;
      }
      return a.ID - b.ID;
    })
    .map((game) => {
      let revealResult = false;
      if (league === SimCHL || league === SimPHL) {
        revealResult = RevealHCKResults(game, ts, resultsOverride, league);
      } else if (league === SimCFB || league === SimNFL) {
        revealResult = RevealFBResults(game, ts, league, resultsOverride);
      } else {
        revealResult = RevealBBAResults(game, ts, resultsOverride);
      }

      const isHomeGame = game.HomeTeamID === team.ID;
      const opponentLabel = isHomeGame ? game.AwayTeamAbbr : game.HomeTeamAbbr;
      const opponentLogo = getLogo(
        league,
        isHomeGame ? game.AwayTeamID : game.HomeTeamID,
        false,
      );
      const userLogo = getLogo(
        league,
        isHomeGame ? game.HomeTeamID : game.AwayTeamID,
        false,
      );

      const opponentID = isHomeGame ? game.AwayTeamID : game.HomeTeamID;

      let userWin = false;
      let userLoss = false;
      let gameScore = "TBC";
      let headerGameScore = "TBC";
      const shootoutScore =
        game.HomeTeamShootoutScore + game.AwayTeamShootoutScore;
      let isShootout = shootoutScore > 0 ? true : false;
      let userShootoutScore;
      let opponentShootoutScore;

      if (revealResult) {
        const userTeamScore = isHomeGame
          ? game.HomeTeamScore
          : game.AwayTeamScore;
        const opponentScore = isHomeGame
          ? game.AwayTeamScore
          : game.HomeTeamScore;

        if (isShootout) {
          userShootoutScore = isHomeGame
            ? game.HomeTeamShootoutScore
            : game.AwayTeamShootoutScore;
          opponentShootoutScore = isHomeGame
            ? game.AwayTeamShootoutScore
            : game.HomeTeamShootoutScore;

          userWin = userShootoutScore > opponentShootoutScore;
          userLoss = userShootoutScore < opponentShootoutScore;
        } else {
          userWin = userTeamScore > opponentScore;
          userLoss = userTeamScore < opponentScore;
        }

        if (
          game.HomeTeamScore === 0 &&
          game.AwayTeamScore === 0 &&
          game.HomeTeamShootoutScore === 0 &&
          game.AwayTeamShootoutScore === 0
        ) {
          gameScore = "TBC";
          headerGameScore = "TBC";
        } else if (
          game.HomeTeamShootoutScore > 0 ||
          game.AwayTeamShootoutScore > 0
        ) {
          gameScore = `${game.HomeTeamScore} - ${game.AwayTeamScore} (${game.HomeTeamShootoutScore} - ${game.AwayTeamShootoutScore})`;
          headerGameScore = `${userTeamScore} - ${opponentScore} (${userShootoutScore} - ${opponentShootoutScore})`;
        } else {
          gameScore = `${game.HomeTeamScore} - ${game.AwayTeamScore}`;
          headerGameScore = `${userTeamScore} - ${opponentScore}`;
        }
      }

      let weekLabel = `${game.Week}`;
      if (league === SimCHL || league === SimPHL) {
        weekLabel += game.GameDay;
      } else if (league === SimCBB || league === SimNBA) {
        weekLabel += game.MatchOfWeek;
      }

      return {
        ...game,
        opponentLabel,
        opponentLogo,
        userLogo,
        userWin,
        userLoss,
        gameScore,
        headerGameScore,
        gameLocation: isHomeGame ? "vs" : "@",
        weekLabel,
        opponentID,
      };
    });
};

export const processWeeklyGames = (
  schedule: any[],
  ts: any,
  league: League,
  resultsOverride: boolean,
) => {
  const sortGames = (games: any[]) => {
    if (league === SimCHL || league === SimPHL) {
      return games.sort((a, b) => {
        if (a.LeagueID !== b.LeagueID) {
          return a.LeagueID - b.LeagueID;
        }
        return a.GameDay > b.GameDay ? 1 : -1;
      });
    }
    if (league === SimCFB || league === SimNFL) {
      return sortFootballGames(games, league);
    }
    return games;
  };

  const processedGames = schedule.map((game) => {
    let revealResult = false;
    if (league === SimCHL || league === SimPHL) {
      revealResult = RevealHCKResults(game, ts, resultsOverride, league);
    } else if (league === SimCFB || league === SimNFL) {
      revealResult = RevealFBResults(game, ts, league, resultsOverride);
    } else {
      revealResult = RevealBBAResults(game, ts, resultsOverride);
    }

    const homeTeamLogo = getLogo(league, game.HomeTeamID, false);
    const awayTeamLogo = getLogo(league, game.AwayTeamID, false);
    let gameScore = "TBC";
    let headerGameScore = "TBC";
    if (revealResult) {
      if (
        game.HomeTeamScore === 0 &&
        game.AwayTeamScore === 0 &&
        game.HomeTeamShootoutScore === 0 &&
        game.AwayTeamShootoutScore === 0
      ) {
        gameScore = "TBC";
        headerGameScore = "TBC";
      } else if (
        game.HomeTeamShootoutScore > 0 ||
        game.AwayTeamShootoutScore > 0
      ) {
        gameScore = `${game.HomeTeamScore} - ${game.AwayTeamScore} (${game.HomeTeamShootoutScore} - ${game.AwayTeamShootoutScore})`;
        headerGameScore = `${game.HomeTeamScore} - ${game.AwayTeamScore} (${game.HomeTeamShootoutScore} - ${game.AwayTeamShootoutScore})`;
      } else {
        gameScore = `${game.HomeTeamScore} - ${game.AwayTeamScore}`;
        headerGameScore = `${game.HomeTeamScore} - ${game.AwayTeamScore}`;
      }
    }

    return {
      ...game,
      homeTeam: {
        id: game.HomeTeamID,
        abbr: game.HomeTeamAbbr,
        logo: homeTeamLogo,
      },
      awayTeam: {
        id: game.AwayTeamID,
        abbr: game.AwayTeamAbbr,
        logo: awayTeamLogo,
      },
      gameScore,
      headerGameScore,
    };
  });
  return sortGames(processedGames);
};

export const processLeagueStandings = (
  standings: any[],
  customOrder: string[],
  league: League,
  category?: string,
) => {
  if (league === SimCHL) {
    standings = standings.map((team) => {
      const conference = CHLConferenceNames.find(
        (conf) => conf.value === team.ConferenceID.toString(),
      );
      return {
        ...team,
        TeamAbbr: team.TeamName,
        ConferenceName: conference ? conference.name : "Unknown",
      };
    });
  } else if (league === SimPHL) {
    if (category === Divisions) {
      standings = standings.map((team) => {
        const division = PHLDivisionNames.find(
          (div) => div.value === team.DivisionID.toString(),
        );
        return {
          ...team,
          TeamAbbr: team.TeamName,
          DivisionName: division ? division.name : "Unknown",
        };
      });
    } else {
      standings = standings.map((team) => {
        const conference = PHLConferenceNames.find(
          (conf) => conf.value === team.ConferenceID.toString(),
        );
        return {
          ...team,
          TeamAbbr: team.TeamName,
          ConferenceName: conference ? conference.name : "Unknown",
        };
      });
    }
  } else if (league === SimNFL) {
    if (category === Divisions) {
      standings = standings.map((team) => ({
        ...team,
        GroupKey: `${team.ConferenceName} ${team.DivisionName}`,
      }));
    }
  }

  const groupedStandings = standings.reduce((acc: any, team) => {
    const groupKey =
      league === SimNFL && category === Divisions
        ? team.GroupKey
        : category === Divisions
          ? team.DivisionName
          : team.ConferenceName;

    if (!acc[groupKey]) {
      acc[groupKey] = [];
    }
    acc[groupKey].push(team);
    return acc;
  }, {});

  if (league === SimCBB || league === SimNBA) {
    for (const groupName of Object.keys(groupedStandings)) {
      groupedStandings[groupName].sort(
        (a: any, b: any) =>
          a.ConferenceLosses - b.ConferenceLosses ||
          a.TotalLosses - b.TotalLosses,
      );
    }
  }

  const sortedGroupNames = Object.keys(groupedStandings).sort((a, b) => {
    const indexA = customOrder.indexOf(a);
    const indexB = customOrder.indexOf(b);

    if (indexA !== -1 && indexB !== -1) {
      return indexA - indexB;
    }

    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;

    return a.localeCompare(b);
  });

  return { groupedStandings, sortedGroupNames };
};

const sortFootballGames = (games: any[], league: League) => {
  const cfbPriority: Record<string, number> = {
    [ThursdayNight]: 1,
    [FridayNight]: 2,
    [SaturdayMorning]: 3,
    [SaturdayAfternoon]: 4,
    [SaturdayEvening]: 5,
    [SaturdayNight]: 6,
  };

  const nflPriority: Record<string, number> = {
    [ThursdayNightFootball]: 1,
    [SundayNoon]: 2,
    [SundayAfternoon]: 3,
    [SundayNightFootball]: 4,
    [MondayNightFootball]: 5,
  };

  const priorityMap = league === SimCFB ? cfbPriority : nflPriority;

  return games.sort((a, b) => {
    const priorityA = priorityMap[a.TimeSlot as string] || 999;
    const priorityB = priorityMap[b.TimeSlot as string] || 999;

    if (priorityA === priorityB) {
      return games.indexOf(a) - games.indexOf(b);
    }

    return priorityA - priorityB;
  });
};

export const useFilteredGames = (
  games: CFBGame[] | NFLGame[] | CHLGame[] | PHLGame[] | CBBGame[] | NBAMatch[],
  week: number,
  view: string,
  league: League,
  selectedTeamIDs: number[],
  selectedTeamID: number,
  selectedConferenceIDs: number[],
  teamMap: any,
  isPreseason?: boolean,
) => {
  if (!games) return [];
  const teamsSet = useMemo(() => new Set(selectedTeamIDs), [selectedTeamIDs]);
  const conferencesSet = useMemo(
    () => new Set(selectedConferenceIDs),
    [selectedConferenceIDs],
  );

  return useMemo(() => {
    return games
      .filter((game) => {
        if (
          teamsSet.size > 0 &&
          !teamsSet.has(game.HomeTeamID) &&
          !teamsSet.has(game.AwayTeamID)
        ) {
          return false;
        }
        if (
          conferencesSet.size > 0 &&
          !conferencesSet.has(teamMap[game.HomeTeamID]?.ConferenceID) &&
          !conferencesSet.has(teamMap[game.AwayTeamID]?.ConferenceID)
        ) {
          return false;
        }
        return true;
      })
      .filter((game) => {
        if (view === TeamGames) {
          return (
            game.HomeTeamID === selectedTeamID ||
            game.AwayTeamID === selectedTeamID
          );
        }
        return game.Week === week;
      })
      .filter((game) => {
        if (league === SimCFB) {
          const g = game as CFBGame;
          if (
            (isPreseason && !g.IsSpringGame) ||
            (!isPreseason && g.IsSpringGame)
          ) {
            return false;
          }
          return true;
        }
        if (league === SimNFL) {
          const g = game as NFLGame;
          if (
            (isPreseason && !g.IsPreseasonGame) ||
            (!isPreseason && g.IsPreseasonGame)
          ) {
            return false;
          }
          return true;
        }
        if (league === SimNBA) {
          const g = game as NBAMatch;
          if (
            (isPreseason && !g.IsPreseason) ||
            (!isPreseason && g.IsPreseason)
          ) {
            return false;
          }
          return true;
        }
        if (league === SimCHL) {
          const g = game as CHLGame;
          if (
            (isPreseason && !g.IsPreseason) ||
            (!isPreseason && g.IsPreseason)
          ) {
            return false;
          }
          return true;
        }
        if (league === SimPHL) {
          const g = game as PHLGame;
          if (
            (isPreseason && !g.IsPreseason) ||
            (!isPreseason && g.IsPreseason)
          ) {
            return false;
          }
          return true;
        }
        return true;
      });
  }, [
    games,
    league,
    isPreseason,
    teamsSet,
    conferencesSet,
    week,
    teamMap,
    view,
    selectedTeamID,
  ]);
};

export const useFilteredStandings = (
  standings:
    | CFBStandings[]
    | NFLStandings[]
    | CHLStandings[]
    | PHLStandings[]
    | CBBStandings[]
    | NBAStandings[],
  view: string,
  league: League,
  selectedLeague: number,
  selectedTeamIDs: number[],
  selectedTeamID: number,
  selectedConferenceIDs: number[],
  selectedDivisionIDs: number[],
  teamMap: any,
) => {
  if (!standings) return [];
  const teamsSet = useMemo(() => new Set(selectedTeamIDs), [selectedTeamIDs]);
  const conferencesSet = useMemo(
    () => new Set(selectedConferenceIDs),
    [selectedConferenceIDs],
  );
  const divisionsSet = useMemo(
    () => new Set(selectedDivisionIDs),
    [selectedDivisionIDs],
  );

  return useMemo(() => {
    return standings
      .filter((s) => {
        if (teamsSet.size > 0 && !teamsSet.has(s.TeamID)) {
          return false;
        }
        if (conferencesSet.size > 0 && !conferencesSet.has(s.ConferenceID)) {
          return false;
        }
        if (
          divisionsSet.size > 0 &&
          !divisionsSet.has(teamMap[s.TeamID]?.DivisionID)
        ) {
          return false;
        }
        if (league === SimCHL) {
          return teamMap[s.TeamID]?.LeagueID === selectedLeague;
        }
        return true;
      })
      .sort((a, b) => a.ConferenceID - b.ConferenceID);
  }, [
    standings,
    league,
    teamsSet,
    conferencesSet,
    divisionsSet,
    teamMap,
    view,
    selectedTeamID,
    selectedLeague,
  ]);
};

export const getSimCHLConference = (conferenceID: number) => {
  const conferenceMap: Record<number, string> = {
    1: "AHA",
    2: "Big Ten",
    3: "CCHA",
    4: "ECAC",
    5: "Hockey East",
    6: "NCHC",
    7: "Independent",
    8: "OHL",
    9: "WHL",
    10: "QMJHL",
  };

  return conferenceMap[conferenceID];
};

export const getSimPHLDivision = (divisionID: number) => {
  const divisionMap: Record<number, string> = {
    1: "Atlantic",
    2: "Metropolitan",
    3: "Central",
    4: "Pacific",
  };

  return divisionMap[divisionID];
};

export const getSimPHLConference = (conferenceID: number) => {
  const conferenceMap: Record<number, string> = {
    1: "Eastern",
    2: "Western",
  };

  return conferenceMap[conferenceID];
};

export const getSimNFLDivision = (divisionID: number) => {
  const divisionMap: Record<number, string> = {
    1: "East",
    2: "North",
    3: "South",
    4: "West",
    5: "East",
    6: "North",
    7: "South",
    8: "West",
  };

  return divisionMap[divisionID];
};

export const getSimNBADivision = (divisionID: number) => {
  const divisionMap: Record<number, string> = {
    1: "Atlantic",
    2: "Central",
    3: "Northeast",
    4: "Southeast",
    5: "Southwest",
    6: "Mountain",
    7: "Pacific",
    8: "Northwest",
  };

  return divisionMap[divisionID];
};

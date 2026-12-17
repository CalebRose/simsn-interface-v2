import { useMemo } from "react";
import {
  CollegeGameplan,
  CollegeLineup,
  CollegePlayer,
  CollegeShootoutLineup,
  CollegeTeam,
  ProfessionalLineup,
  ProfessionalPlayer,
  ProfessionalShootoutLineup,
  ProfessionalTeam,
  ProGameplan,
} from "../../../models/hockeyModels";
import {
  AttackingGoalZone,
  AttackingZone,
  DefendingGoalZone,
  DefendingZone,
  Lineup,
  LineupD1,
  LineupD2,
  LineupD3,
  LineupF1,
  LineupF2,
  LineupF3,
  LineupF4,
  LineupG1,
  LineupG2,
  LineupSO,
  NeutralZone,
} from "../../../_constants/constants";
import { getLineup } from "./lineupHelper";

type HockeyPlayer = CollegePlayer | ProfessionalPlayer;
type HockeyGameplan = CollegeGameplan | ProGameplan;
type HockeyLineup = CollegeLineup | ProfessionalLineup;

const sortAttributes = [
  "Overall",
  "Overall",
  "CloseShotAccuracy",
  "LongShotAccuracy",
  "Agility",
  "PuckHandling",
  "Strength",
  "BodyChecking",
  "StickChecking",
  "Faceoffs",
  "Passing",
] as const;

type SystemFits = {
  GoodFits: { archetype: string; bonus: number }[];
  BadFits: { archetype: string; penalty: number }[];
};

const systemWeight = (
  systems: Record<number, SystemFits>,
  system: number,
  archetype: string,
  intensity: number,
) => {
  const fits = systems[system];
  if (!fits) return 0;
  const weight =
    fits.GoodFits.find((fit) => fit.archetype === archetype)?.bonus ??
    fits.BadFits.find((fit) => fit.archetype === archetype)?.penalty ??
    0;
  return Math.trunc((weight * intensity) / 5);
};

const skaterScore = (
  player: HockeyPlayer,
  preferences: number[],
  gameplan: HockeyGameplan,
) => {
  const attribute = (preference: number) =>
    player[sortAttributes[preference] ?? "Overall"];
  // The backend sums these attributes as uint8 values.
  const base =
    preferences[0] === 1
      ? player.Overall
      : preferences.reduce((sum, preference) => sum + attribute(preference), 0) %
        256;
  const offense = systemWeight(
    offensiveSystemsInformationList,
    gameplan.OffensiveSystem,
    player.Archetype,
    gameplan.OffensiveIntensity,
  );
  const defense = systemWeight(
    defensiveSystemsInformationList,
    gameplan.DefensiveSystem,
    player.Archetype,
    gameplan.DefensiveIntensity,
  );
  const compatibility = Math.max(
    0,
    Math.min(100, (Math.trunc((offense + defense) / 2) + 20) * 2),
  );
  return base * 0.9 + compatibility * 0.1;
};

export const autoSortHockeyLineups = <T extends HockeyLineup>(
  lineups: T[],
  eligiblePlayers: HockeyPlayer[],
  gameplan: HockeyGameplan,
): { lineups: T[]; emptySlots: number } => {
  const ranked = (position: string, preferences: number[]) =>
    eligiblePlayers
      .filter((player) => player.Position === position)
      .sort(
        (a, b) =>
          skaterScore(b, preferences, gameplan) -
          skaterScore(a, preferences, gameplan),
      );
  const centers = ranked("C", [
    gameplan.CenterSortPreference1,
    gameplan.CenterSortPreference2,
    gameplan.CenterSortPreference3,
  ]);
  const forwards = ranked("F", [
    gameplan.ForwardSortPreference1,
    gameplan.ForwardSortPreference2,
    gameplan.ForwardSortPreference3,
  ]);
  const defenders = ranked("D", [
    gameplan.DefenderSortPreference1,
    gameplan.DefenderSortPreference2,
    gameplan.DefenderSortPreference3,
  ]);
  const goalieAttribute =
    gameplan.GoalieSortPreference === 2
      ? "Goalkeeping"
      : gameplan.GoalieSortPreference === 3
        ? "GoalieVision"
        : "Overall";
  const goalies = eligiblePlayers
    .filter((player) => player.Position === "G")
    .sort((a, b) => b[goalieAttribute] - a[goalieAttribute]);
  const used = new Set<number>();
  let emptySlots = 0;
  const next = (players: HockeyPlayer[]) => {
    const player = players.find(
      (candidate) => candidate.ID && !used.has(candidate.ID),
    );
    if (!player) {
      emptySlots++;
      return 0;
    }
    used.add(player.ID);
    return player.ID;
  };
  const sortedLineups = lineups.map((lineup) => {
    if (lineup.LineType === 1) {
      return {
        ...lineup,
        CenterID: next(centers),
        Forward1ID: next(forwards),
        Forward2ID: next(forwards),
      };
    }
    if (lineup.LineType === 2) {
      return {
        ...lineup,
        Defender1ID: next(defenders),
        Defender2ID: next(defenders),
      };
    }
    if (lineup.LineType === 3) {
      return { ...lineup, GoalieID: next(goalies) };
    }
    return lineup;
  });
  return { lineups: sortedLineups, emptySlots };
};

export const useCHLLineupUtils = (
  chlTeam?: CollegeTeam,
  chlRosterMap?: Record<number, CollegePlayer[]>,
  currentLineups?: CollegeLineup[],
  shootoutLineup?: CollegeShootoutLineup,
  selectedTeamID?: number,
) => {
  const chlTeamRoster = useMemo(() => {
    if (chlRosterMap && selectedTeamID) {
      return chlRosterMap[selectedTeamID];
    }
    if (chlTeam && chlRosterMap) {
      return chlRosterMap[chlTeam.ID];
    }
    return null;
  }, [chlRosterMap, chlTeam, selectedTeamID]);

  const eligiblePlayers = useMemo(() => {
    if (!chlTeamRoster) return [];
    return chlTeamRoster.filter(
      (player) => !player.IsInjured && !player.IsRedshirting,
    );
  }, [chlTeamRoster]);

  const chlTeamRosterMap = useMemo(() => {
    if (chlTeamRoster) {
      const dict = {} as Record<number, CollegePlayer | ProfessionalPlayer>;
      for (let i = 0; i < chlTeamRoster.length; i++) {
        const player = chlTeamRoster[i];
        dict[player.ID] = player;
      }
      return dict;
    }
    return null;
  }, [chlTeamRoster]);

  const lineupCategories = useMemo(() => {
    return [
      LineupF1,
      LineupF2,
      LineupF3,
      LineupF4,
      LineupD1,
      LineupD2,
      LineupD3,
      LineupG1,
      LineupG2,
      LineupSO,
    ];
  }, []);

  const zoneCategories = useMemo(() => {
    return [
      DefendingGoalZone,
      DefendingZone,
      NeutralZone,
      AttackingZone,
      AttackingGoalZone,
    ];
  }, []);

  const errors = useMemo(() => {
    if (!currentLineups || !chlTeamRosterMap) return [];
    let errList: string[] = [];
    let playerMap: any = {};
    let shootoutMap: any = {};
    const zoneLimits = {
      DGZ: { min: 0, max: 45 },
      DZ: { min: 0, max: 45 },
      N: { min: 0, max: 30 },
      AZ: { min: 0, max: 60 },
      AGZ: { min: 0, max: 60 },
    };
    const individualLimits = { min: 0, max: 25 };

    const playerLimits = { min: -10, max: 10 };
    // Generalized validation function
    const checkAgainstLimits = (
      value: number,
      key: string,
      min: number,
      max: number,
    ) => {
      if (value > max)
        errList.push(
          `${key} is set to ${value}, whereas the max allowed is ${max}.`,
        );
      if (value < min)
        errList.push(
          `${key} is set to ${value}, whereas the minimum allowed is ${min}.`,
        );
    };

    // Function to validate a player's zone allocations
    const validatePlayerInputs = (
      playerID: number,
      lineupLabel: string,
      isShootout: boolean,
    ) => {
      if (playerID === 0) return;

      const player = chlTeamRosterMap[playerID];
      if (!player || player.ID === 0) return;
      if (player.IsInjured) {
        errList.push(
          `${player.Position} ${player.FirstName} ${player.LastName} is currently injured and will be out for approximately ${player.DaysOfRecovery} days.`,
        );
      }

      if (player.IsRedshirting) {
        errList.push(
          `${player.Position} ${player.FirstName} ${player.LastName} is currently redshirting and cannot play.`,
        );
      }
      const playerLabel = `${lineupLabel}: ${player.Position} ${player.FirstName} ${player.LastName}`;

      if (playerMap[playerID] === true && !isShootout) {
        errList.push(
          `${player.Position} ${player.FirstName} ${player.LastName} is already on an existing line.`,
        );
      }
      if (shootoutMap[playerID] === true && isShootout) {
        errList.push(
          `${player.Position} ${player.FirstName} ${player.LastName} is already on the shootout lineup.`,
        );
      }
      if (!isShootout) {
        playerMap[playerID] = true;
      } else {
        shootoutMap[playerID] = true;
      }

      Object.entries(zoneLimits).forEach(([zone, limits]) => {
        if (player[`${zone}Agility`]) {
          checkAgainstLimits(
            player[`${zone}Agility`],
            `${playerLabel} ${zone} Agility`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}Pass`]) {
          checkAgainstLimits(
            player[`${zone}Pass`],
            `${playerLabel} ${zone} Pass`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}PassBack`]) {
          checkAgainstLimits(
            player[`${zone}PassBack`],
            `${playerLabel} ${zone} Pass Back`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}LongPass`]) {
          checkAgainstLimits(
            player[`${zone}LongPass`],
            `${playerLabel} ${zone} Long Pass`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}BodyCheck`]) {
          checkAgainstLimits(
            player[`${zone}BodyCheck`],
            `${playerLabel} ${zone} Body Check`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}StickCheck`]) {
          checkAgainstLimits(
            player[`${zone}StickCheck`],
            `${playerLabel} ${zone} Stick Check`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}Shot`]) {
          checkAgainstLimits(
            player[`${zone}Shot`],
            `${playerLabel} ${zone} Shot`,
            playerLimits.min,
            playerLimits.max,
          );
        }
      });
    };

    currentLineups.forEach((lineup, i) => {
      const lineupLabel = getLineup(i);

      Object.entries(zoneLimits).forEach(([zone, limits]) => {
        const zoneValue =
          Number(lineup[`${zone}Agility`] || 0) +
          Number(lineup[`${zone}Pass`] || 0) +
          Number(lineup[`${zone}LongPass`] || 0) +
          Number(lineup[`${zone}PassBack`] || 0) +
          Number(lineup[`${zone}Shot`] || 0);
        checkAgainstLimits(
          zoneValue,
          `${lineupLabel} ${zone} Lineup Allocations`,
          limits.min,
          limits.max,
        );
        const defenseValue =
          Number(lineup[`${zone}BodyCheck`] || 0) +
          Number(lineup[`${zone}StickCheck`] || 0);
        checkAgainstLimits(
          defenseValue,
          `${lineupLabel} ${zone} Defense Allocations`,
          0,
          20,
        );
        if (lineup[`${zone}Agility`]) {
          checkAgainstLimits(
            lineup[`${zone}Agility`],
            `${lineupLabel} ${zone} Agility Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}Pass`]) {
          checkAgainstLimits(
            lineup[`${zone}Pass`],
            `${lineupLabel} ${zone} Pass Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}PassBack`]) {
          checkAgainstLimits(
            lineup[`${zone}PassBack`],
            `${lineupLabel} ${zone} Pass Back Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}LongPass`]) {
          checkAgainstLimits(
            lineup[`${zone}LongPass`],
            `${lineupLabel} ${zone} Long Pass Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}Shot`]) {
          checkAgainstLimits(
            lineup[`${zone}Shot`],
            `${lineupLabel} ${zone} Shot Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}BodyCheck`]) {
          checkAgainstLimits(
            lineup[`${zone}BodyCheck`],
            `${lineupLabel} ${zone} Body Check Allocation`,
            0,
            15,
          );
        }
        if (lineup[`${zone}StickCheck`]) {
          checkAgainstLimits(
            lineup[`${zone}StickCheck`],
            `${lineupLabel} ${zone} Stick Check Allocation`,
            0,
            15,
          );
        }
      });

      // Validate each player in the lineup
      [
        lineup.CenterID,
        lineup.Forward1ID,
        lineup.Forward2ID,
        lineup.Defender1ID,
        lineup.Defender2ID,
        lineup.GoalieID,
      ].forEach((playerID) =>
        validatePlayerInputs(playerID, lineupLabel, false),
      );
    });

    // Validate Shooutout lineup
    [
      shootoutLineup?.Shooter1ID,
      shootoutLineup?.Shooter2ID,
      shootoutLineup?.Shooter3ID,
      shootoutLineup?.Shooter4ID,
      shootoutLineup?.Shooter5ID,
      shootoutLineup?.Shooter6ID,
    ].forEach((playerID) =>
      validatePlayerInputs(playerID || 0, "Shootout Lineup", true),
    );
    return errList;
  }, [currentLineups, chlTeamRosterMap, shootoutLineup]);

  return {
    eligiblePlayers,
    chlTeamRoster,
    chlTeamRosterMap,
    lineupCategories,
    zoneCategories,
    errors,
  };
};

export const usePHLLineupUtils = (
  phlTeam?: ProfessionalTeam,
  phlRosterMap?: Record<number, ProfessionalPlayer[]>,
  currentLineups?: ProfessionalLineup[],
  shootoutLineup?: ProfessionalShootoutLineup,
  selectedTeamID?: number,
) => {
  const phlTeamRoster = useMemo(() => {
    if (phlRosterMap && selectedTeamID) {
      return phlRosterMap[selectedTeamID];
    }
    if (phlTeam && phlRosterMap) {
      return phlRosterMap[phlTeam.ID];
    }
    return null;
  }, [phlRosterMap, phlTeam, selectedTeamID]);

  const eligiblePlayers = useMemo(() => {
    if (!phlTeamRoster) return [];
    return phlTeamRoster.filter(
      (player) => !player.IsInjured && !player.IsAffiliatePlayer,
    );
  }, [phlTeamRoster]);

  const phlTeamRosterMap = useMemo(() => {
    if (phlTeamRoster) {
      const dict = {} as Record<number, ProfessionalPlayer>;
      for (let i = 0; i < phlTeamRoster.length; i++) {
        const player = phlTeamRoster[i];
        dict[player.ID] = player;
      }
      return dict;
    }
    return null;
  }, [phlTeamRoster]);

  const lineupCategories = useMemo(() => {
    return [
      LineupF1,
      LineupF2,
      LineupF3,
      LineupF4,
      LineupD1,
      LineupD2,
      LineupD3,
      LineupG1,
      LineupG2,
      LineupSO,
    ];
  }, []);

  const zoneCategories = useMemo(() => {
    return [
      DefendingGoalZone,
      DefendingZone,
      NeutralZone,
      AttackingZone,
      AttackingGoalZone,
    ];
  }, []);

  const errors = useMemo(() => {
    if (!currentLineups || !phlTeamRosterMap) return [];
    let errList: string[] = [];
    let playerMap: any = {};
    let shootoutMap: any = {};
    const zoneLimits = {
      DGZ: { min: 0, max: 45 },
      DZ: { min: 0, max: 45 },
      N: { min: 0, max: 30 },
      AZ: { min: 0, max: 60 },
      AGZ: { min: 0, max: 60 },
    };
    const individualLimits = { min: 0, max: 25 };

    const playerLimits = { min: -10, max: 10 };
    // Generalized validation function
    const checkAgainstLimits = (
      value: number,
      key: string,
      min: number,
      max: number,
    ) => {
      if (value > max)
        errList.push(
          `${key} is set to ${value}, whereas the max allowed is ${max}.`,
        );
      if (value < min)
        errList.push(
          `${key} is set to ${value}, whereas the minimum allowed is ${min}.`,
        );
    };

    // Function to validate a player's zone allocations
    const validatePlayerInputs = (
      playerID: number,
      lineupLabel: string,
      isShootout: boolean,
    ) => {
      if (playerID === 0) return;

      const player = phlTeamRosterMap[playerID];
      if (!player) return;
      const playerLabel = `${lineupLabel}: ${player.Position} ${player.FirstName} ${player.LastName}`;

      if (player.IsInjured) {
        errList.push(
          `${player.Position} ${player.FirstName} ${player.LastName} is currently injured and will be out for approximately ${player.DaysOfRecovery} days.`,
        );
      }

      if (player.IsAffiliatePlayer) {
        errList.push(
          `${player.Position} ${player.FirstName} ${player.LastName} is currently on the affiliate team and cannot play.`,
        );
      }

      if (playerMap[playerID] === true && !isShootout) {
        errList.push(
          `${player.Position} ${player.FirstName} ${player.LastName} is already on an existing line.`,
        );
      }
      if (shootoutMap[playerID] === true && isShootout) {
        errList.push(
          `${player.Position} ${player.FirstName} ${player.LastName} is already on the shootout lineup.`,
        );
      }
      if (isShootout) {
        shootoutMap[playerID] = true;
      } else {
        playerMap[playerID] = true;
      }

      Object.entries(zoneLimits).forEach(([zone, limits]) => {
        if (player[`${zone}Agility`]) {
          checkAgainstLimits(
            player[`${zone}Agility`],
            `${playerLabel} ${zone} Agility`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}Pass`]) {
          checkAgainstLimits(
            player[`${zone}Pass`],
            `${playerLabel} ${zone} Pass`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}PassBack`]) {
          checkAgainstLimits(
            player[`${zone}PassBack`],
            `${playerLabel} ${zone} Pass Back`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}LongPass`]) {
          checkAgainstLimits(
            player[`${zone}LongPass`],
            `${playerLabel} ${zone} Long Pass`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}BodyCheck`]) {
          checkAgainstLimits(
            player[`${zone}BodyCheck`],
            `${playerLabel} ${zone} Body Check`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}StickCheck`]) {
          checkAgainstLimits(
            player[`${zone}StickCheck`],
            `${playerLabel} ${zone} Stick Check`,
            playerLimits.min,
            playerLimits.max,
          );
        }
        if (player[`${zone}Shot`]) {
          checkAgainstLimits(
            player[`${zone}Shot`],
            `${playerLabel} ${zone} Shot`,
            playerLimits.min,
            playerLimits.max,
          );
        }
      });
    };

    currentLineups.forEach((lineup, i) => {
      const lineupLabel = getLineup(i);

      Object.entries(zoneLimits).forEach(([zone, limits]) => {
        const zoneValue =
          Number(lineup[`${zone}Agility`] || 0) +
          Number(lineup[`${zone}Pass`] || 0) +
          Number(lineup[`${zone}LongPass`] || 0) +
          Number(lineup[`${zone}PassBack`] || 0) +
          Number(lineup[`${zone}Shot`] || 0);
        checkAgainstLimits(
          zoneValue,
          `${lineupLabel} ${zone} Lineup Allocations`,
          limits.min,
          limits.max,
        );
        const defenseValue =
          Number(lineup[`${zone}BodyCheck`] || 0) +
          Number(lineup[`${zone}StickCheck`] || 0);
        checkAgainstLimits(
          defenseValue,
          `${lineupLabel} ${zone} Defense Allocations`,
          0,
          20,
        );
        if (lineup[`${zone}Agility`]) {
          checkAgainstLimits(
            lineup[`${zone}Agility`],
            `${lineupLabel} ${zone} Agility Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}Pass`]) {
          checkAgainstLimits(
            lineup[`${zone}Pass`],
            `${lineupLabel} ${zone} Pass Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}PassBack`]) {
          checkAgainstLimits(
            lineup[`${zone}PassBack`],
            `${lineupLabel} ${zone} Pass Back Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}LongPass`]) {
          checkAgainstLimits(
            lineup[`${zone}LongPass`],
            `${lineupLabel} ${zone} Long Pass Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}Shot`]) {
          checkAgainstLimits(
            lineup[`${zone}Shot`],
            `${lineupLabel} ${zone} Shot Allocation`,
            individualLimits.min,
            individualLimits.max,
          );
        }
        if (lineup[`${zone}BodyCheck`]) {
          checkAgainstLimits(
            lineup[`${zone}BodyCheck`],
            `${lineupLabel} ${zone} Body Check Allocation`,
            0,
            15,
          );
        }
        if (lineup[`${zone}StickCheck`]) {
          checkAgainstLimits(
            lineup[`${zone}StickCheck`],
            `${lineupLabel} ${zone} Stick Check Allocation`,
            0,
            15,
          );
        }
      });

      // Validate each player in the lineup
      [
        lineup.CenterID,
        lineup.Forward1ID,
        lineup.Forward2ID,
        lineup.Defender1ID,
        lineup.Defender2ID,
        lineup.GoalieID,
      ].forEach((playerID) =>
        validatePlayerInputs(playerID, lineupLabel, false),
      );
    });

    // Validate Shooutout lineup
    [
      shootoutLineup?.Shooter1ID,
      shootoutLineup?.Shooter2ID,
      shootoutLineup?.Shooter3ID,
      shootoutLineup?.Shooter4ID,
      shootoutLineup?.Shooter5ID,
      shootoutLineup?.Shooter6ID,
    ].forEach((playerID) =>
      validatePlayerInputs(playerID || 0, "Shootout Lineup", true),
    );
    return errList;
  }, [currentLineups, phlTeamRosterMap, shootoutLineup]);

  return {
    eligiblePlayers,
    phlTeamRoster,
    phlTeamRosterMap,
    lineupCategories,
    zoneCategories,
    errors,
  };
};

export const getHCKAISortObject = (value: number): any => {
  const sortMap: any = {
    1: { label: "Overall", value: "1" },
    2: { label: "Close Shot", value: "2" },
    3: { label: "Long Shot", value: "3" },
    4: { label: "Agility", value: "4" },
    5: { label: "Puck Handling", value: "5" },
    6: { label: "Strength", value: "6" },
    7: { label: "Body Check", value: "7" },
    8: { label: "Stick Check", value: "8" },
    9: { label: "Faceoff", value: "9" },
    10: { label: "Passing", value: "10" },
  };
  return sortMap[value];
};

export const getHCKGoalieSortObject = (value: number): any => {
  const goalieSortMap: any = {
    1: { label: "Overall", value: 1 },
    2: { label: "Goalkeeping", value: 2 },
    3: { label: "GoalieVision", value: 3 },
  };
  return goalieSortMap[value];
};

export const getHCKAIShotPreferenceObject = (value: number): any => {
  const shotPrefMap: any = {
    1: { label: "Close", value: 1 },
    2: { label: "Balanced", value: 2 },
    3: { label: "Long", value: 3 },
  };
  return shotPrefMap[value];
};

export const getHCKAICheckPreferenceObject = (value: number): any => {
  const shotPrefMap: any = {
    1: { label: "Body Check", value: 1 },
    2: { label: "Balanced", value: 2 },
    3: { label: "Stick Check", value: 3 },
  };
  return shotPrefMap[value];
};

export const getOffensiveSystemFromMap = (value: number): any => {
  switch (value) {
    case 1:
      return { label: "1-2-2 Forecheck", value: "1" };
    case 2:
      return { label: "2-1-2 Forecheck", value: "2" };
    case 3:
      return { label: "1-1-3 Forecheck", value: "3" };
    case 4:
      return { label: "Cycle Game", value: "4" };
    case 5:
      return { label: "Quick Transition", value: "5" };
    case 6:
      return { label: "Umbrella", value: "6" };
    case 7:
      return { label: "East West Motion", value: "7" };
    case 8:
      return { label: "Crash the Net", value: "8" };
    default:
      return { label: "Unknown", value: "0" };
  }
};

export const getDefensiveSystemFromMap = (value: number): any => {
  switch (value) {
    case 1:
      return { label: "Balanced", value: "1" };
    case 2:
      return { label: "Man to Man", value: "2" };
    case 4:
      return { label: "Neutral Trap", value: "4" };
    case 5:
      return { label: "Left Wing Lock", value: "5" };
    case 6:
      return { label: "Aggressive Forecheck", value: "6" };
    case 7:
      return { label: "Collapsing", value: "7" };
    case 8:
      return { label: "Box", value: "8" };
    case 3:
      return { label: "Zone", value: "3" };
    default:
      return { label: "Unknown", value: "0" };
  }
};

export const getHCKForeCheckTriggerObject = (value: number): any => {
  switch (value) {
    case 2:
      return { label: "When Leading", value: "2" };
    case 3:
      return { label: "When Trailing", value: "3" };
    case 4:
      return { label: "Close Games Only", value: "4" };
    case 0:
    case 1:
    default:
      return { label: "Always", value: "1" };
  }
};

export const getHCKSpecialSituationSystemObject = (value: number): any => {
  switch (value) {
    case 1:
      return { label: "Umbrella PP / Box PK", value: "1" };
    case 2:
      return { label: "Crash Net PP / Collapsing PK", value: "2" };
    case 3:
      return { label: "East-West PP / Zone PK", value: "3" };
    case 4:
      return { label: "Cycle PP / Trap PK", value: "4" };
    case 5:
      return { label: "Quick Trans PP / LW Lock PK", value: "5" };
    case 6:
      return { label: "Umbrella PP / Collapsing PK", value: "6" };
    case 7:
      return { label: "East-West PP / Box PK", value: "7" };
    case 8:
      return { label: "Crash Net PP / Box PK", value: "8" };
    case 0:
    default:
      return { label: "Use Base Systems", value: "0" };
  }
};

export const offensiveSystemsInformationList = {
  1: {
    Philosophy:
      "Balanced forechecking with two forwards pressuring, one covering",
    ZoneEffects: {
      AZ: { ShotBonus: 2, PassBonus: 3, TurnoverChance: -1 },
      N: { PassBonus: 2, AgilityBonus: 3 },
    },
    GoodFits: [
      { archetype: "Grinder", bonus: 3 },
      { archetype: "Two-Way", bonus: 4 },
      { archetype: "Playmaker", bonus: 2 },
      { archetype: "Defensive", bonus: 3 },
    ],
    BadFits: [{ archetype: "Power", penalty: -2 }],
  },
  2: {
    Philosophy: "Aggressive two-forward pressure with one support",
    ZoneEffects: {
      AZ: { ShotBonus: 4, StickCheckBonus: 2, TurnoverChance: -5 },
      N: { AgilityBonus: 4, StickCheckBonus: 1, TurnoverChance: -2 },
    },
    GoodFits: [
      { archetype: "Grinder", bonus: 4 },
      { archetype: "Enforcer", bonus: 5 },
      { archetype: "Playmaker", bonus: 3 },
      { archetype: "Two-Way", bonus: 2 },
      { archetype: "Defensive", bonus: 2 },
    ],
    BadFits: [{ archetype: "Sniper", penalty: -2 }],
  },
  3: {
    Philosophy: "Offensive three-forward attack with minimal backchecking",
    ZoneEffects: {
      AZ: { ShotBonus: 6, PassBonus: 3, TurnoverChance: 3 },
      N: { AgilityBonus: -2 },
    },
    GoodFits: [
      { archetype: "Sniper", bonus: 5 },
      { archetype: "Playmaker", bonus: 4 },
      { archetype: "Power", bonus: 4 },
    ],
    BadFits: [
      { archetype: "Grinder", penalty: -3 },
      { archetype: "Defensive", penalty: -4 },
    ],
  },
  4: {
    Philosophy: "Possession-based offense with extended zone time",
    ZoneEffects: {
      AGZ: { ShotBonus: 5, PassBonus: 4, AgilityBonus: -3 },
      AZ: { PassBonus: 5, ShotBonus: 3, AgilityBonus: -3 },
    },
    GoodFits: [
      { archetype: "Playmaker", bonus: 5 },
      { archetype: "Power", bonus: 4 },
      { archetype: "Sniper", bonus: 4 },
    ],
    BadFits: [
      { archetype: "Grinder", penalty: -3 },
      { archetype: "Enforcer", penalty: -2 },
    ],
  },
  5: {
    Philosophy: "Fast breakouts and rapid zone transitions",
    ZoneEffects: {
      AZ: { PassBonus: -3, AgilityBonus: 3 },
      N: { PassBonus: 5, AgilityBonus: 5 },
      DZ: { PassBonus: 4, AgilityBonus: 3 },
    },
    GoodFits: [
      { archetype: "Offensive", bonus: 5 },
      { archetype: "Sniper", bonus: 4 },
      { archetype: "Two-Way", bonus: 3 },
    ],
    BadFits: [
      { archetype: "Enforcer", penalty: -3 },
      { archetype: "Power", penalty: -6 },
    ],
  },
  6: {
    Philosophy: "Structured passing attack with D-man quarterback",
    ZoneEffects: {
      AGZ: { ShotBonus: 4, PassBonus: 5 },
      AZ: { PassBonus: 6, ShotBonus: -4 },
    },
    GoodFits: [
      { archetype: "Playmaker", bonus: 6 },
      { archetype: "Offensive", bonus: 5 },
      { archetype: "Sniper", bonus: 4 },
      { archetype: "Two-Way", bonus: 3 },
    ],
    BadFits: [
      { archetype: "Enforcer", penalty: -4 },
      { archetype: "Grinder", penalty: -3 },
    ],
  },
  7: {
    Philosophy: "Lateral puck movement and constant player motion",
    ZoneEffects: {
      AGZ: { PassBonus: 5, AgilityBonus: 4 },
      AZ: { PassBonus: 6, AgilityBonus: 5 },
    },
    GoodFits: [
      { archetype: "Playmaker", bonus: 6 },
      { archetype: "Sniper", bonus: 4 },
      { archetype: "Two-Way", bonus: 3 },
      { archetype: "Offensive", bonus: 3 },
    ],
    BadFits: [
      { archetype: "Power", penalty: -3 },
      { archetype: "Enforcer", penalty: -4 },
    ],
  },
  8: {
    Philosophy: "Physical, net-front presence and rebounds",
    ZoneEffects: {
      AGZ: {
        ShotBonus: 6,
        PassBonus: 1,
        AgilityBonus: -3,
        BodyCheckBonus: 3,
        TurnoverChance: -2,
      },
      AZ: {
        ShotBonus: -3,
        PassBonus: -1,
        BodyCheckBonus: 2,
        TurnoverChance: -1,
      },
    },
    GoodFits: [
      { archetype: "Power", bonus: 6 },
      { archetype: "Enforcer", bonus: 4 },
      { archetype: "Grinder", bonus: 3 },
    ],
    BadFits: [
      { archetype: "Playmaker", penalty: -3 },
      { archetype: "Sniper", penalty: -3 },
    ],
  },
};

export const defensiveSystemsInformationList = {
  1: {
    Philosophy: "Neutral Defensive approach with versatility",
    ZoneEffects: {
      DZ: { StickCheckBonus: 2, BodyCheckBonus: 2 },
      DGZ: { StickCheckBonus: 2, BodyCheckBonus: 2 },
      N: { PassBonus: 1 },
    },
    GoodFits: [
      { archetype: "Two-Way", bonus: 4 },
      { archetype: "Defensive", bonus: 2 },
      { archetype: "Grinder", bonus: 2 },
      { archetype: "Offensive", bonus: 1 },
    ],
    BadFits: [{ archetype: "Enforcer", penalty: -1 }],
  },
  2: {
    Philosophy: "Direct player assignment and coverage",
    ZoneEffects: {
      DZ: { StickCheckBonus: 3, BodyCheckBonus: 5 },
      DGZ: { StickCheckBonus: 4, BodyCheckBonus: 6 },
    },
    GoodFits: [
      { archetype: "Defensive", bonus: 4 },
      { archetype: "Grinder", bonus: 3 },
    ],
    BadFits: [],
  },
  3: {
    Philosophy: "Area coverage with structured positioning",
    ZoneEffects: {
      DZ: { StickCheckBonus: 3, PassBonus: 4 },
      DGZ: { StickCheckBonus: 4, BodyCheckBonus: 3 },
      N: { PassBonus: 3 },
    },
    GoodFits: [
      { archetype: "Defensive", bonus: 4 },
      { archetype: "Two-Way", bonus: 3 },
      { archetype: "Grinder", bonus: 2 },
      { archetype: "Playmaker", bonus: 2 },
    ],
    BadFits: [
      { archetype: "Enforcer", penalty: -2 },
      { archetype: "Power", penalty: -2 },
    ],
  },
  4: {
    Philosophy: "Clog neutral zone and force turnovers",
    ZoneEffects: {
      N: { StickCheckBonus: 5, AgilityBonus: 4, TurnoverChance: 4 },
      AZ: { StickCheckBonus: 3 },
    },
    GoodFits: [
      { archetype: "Grinder", bonus: 5 },
      { archetype: "Defensive", bonus: 4 },
      { archetype: "Two-Way", bonus: 3 },
    ],
    BadFits: [
      { archetype: "Offensive", penalty: -3 },
      { archetype: "Sniper", penalty: -2 },
    ],
  },
  5: {
    Philosophy: "Disciplined defensive structure with left-wing coverage",
    ZoneEffects: {
      DZ: { StickCheckBonus: 4, BodyCheckBonus: 3 },
      N: { StickCheckBonus: 3 },
    },
    GoodFits: [
      { archetype: "Two-Way", bonus: 5 },
      { archetype: "Defensive", bonus: 4 },
      { archetype: "Grinder", bonus: 3 },
    ],
    BadFits: [
      { archetype: "Offensive", penalty: -3 },
      { archetype: "Power", penalty: -2 },
    ],
  },
  6: {
    Philosophy: "High-pressure forecheck that trades deep-zone coverage for turnovers",
    ZoneEffects: {
      AZ: { BodyCheckBonus: 6, StickCheckBonus: 4, TurnoverChance: 5 },
      N: { BodyCheckBonus: 5, AgilityBonus: 3 },
      DZ: { StickCheckBonus: -2, BodyCheckBonus: -2 },
      DGZ: { StickCheckBonus: -3, BodyCheckBonus: -2 },
    },
    GoodFits: [
      { archetype: "Enforcer", bonus: 6 },
      { archetype: "Grinder", bonus: 5 },
      { archetype: "Two-Way", bonus: 3 },
    ],
    BadFits: [
      { archetype: "Playmaker", penalty: -4 },
      { archetype: "Sniper", penalty: -4 },
    ],
  },
  7: {
    Philosophy: "Protect goal area by collapsing towards net",
    ZoneEffects: {
      DGZ: { BodyCheckBonus: 4, StickCheckBonus: 3 },
      DZ: { BodyCheckBonus: 3, StickCheckBonus: 3 },
    },
    GoodFits: [
      { archetype: "Defensive", bonus: 5 },
      { archetype: "Two-Way", bonus: 3 },
      { archetype: "Enforcer", bonus: 2 },
    ],
    BadFits: [
      { archetype: "Offensive", penalty: -4 },
      { archetype: "Sniper", penalty: -3 },
    ],
  },
  8: {
    Philosophy: "Structured four-player box in defensive zone",
    ZoneEffects: {
      DGZ: { StickCheckBonus: 4, BodyCheckBonus: 3 },
    },
    GoodFits: [
      { archetype: "Defensive", bonus: 4 },
      { archetype: "Grinder", bonus: 3 },
      { archetype: "Two-Way", bonus: 3 },
      { archetype: "Enforcer", bonus: 2 },
    ],
    BadFits: [
      { archetype: "Offensive", penalty: -3 },
      { archetype: "Playmaker", penalty: -2 },
    ],
  },
};

import {
  AttackingGoalZone,
  AttackingZone,
  DefendingGoalZone,
  DefendingZone,
  League,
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
  NeutralZone,
  SimCHL,
  Zone,
} from "../../../_constants/constants";
import { getHockeyLetterGrade } from "../../../_utility/getLetterGrade";
import {
  CollegePlayer,
  ProfessionalPlayer,
} from "../../../models/hockeyModels";

export const getZoneInputList = (zoneCategory: string) => {
  if (zoneCategory === DefendingGoalZone) {
    return [
      { label: "Pass", key: "DGZPass" },
      { label: "Long Pass", key: "DGZLongPass" },
      { label: "Agility", key: "DGZAgility" },
      { label: "Body Check", key: "DGZBodyCheck" },
      { label: "Stick Check", key: "DGZStickCheck" },
    ];
  }
  if (zoneCategory === DefendingZone) {
    return [
      { label: "Pass", key: "DZPass" },
      { label: "Agility", key: "DZAgility" },
      { label: "Body Check", key: "DZBodyCheck" },
      { label: "Stick Check", key: "DZStickCheck" },
    ];
  }
  if (zoneCategory === NeutralZone) {
    return [
      { label: "Pass", key: "NPass" },
      { label: "Agility", key: "NAgility" },
      { label: "Body Check", key: "NBodyCheck" },
      { label: "Stick Check", key: "NStickCheck" },
    ];
  }
  if (zoneCategory === AttackingZone) {
    return [
      { label: "Shot", key: "AZShot" },
      { label: "Pass", key: "AZPass" },
      { label: "Long Pass", key: "AZLongPass" },
      { label: "Agility", key: "AZAgility" },
      { label: "Body Check", key: "AZBodyCheck" },
      { label: "Stick Check", key: "AZStickCheck" },
    ];
  }
  if (zoneCategory === AttackingGoalZone) {
    return [
      { label: "Shot", key: "AGZShot" },
      { label: "Pass", key: "AGZPass" },
      { label: "Pass Back", key: "AGZPassBack" },
      { label: "Agility", key: "AGZAgility" },
      { label: "Body Check", key: "AGZBodyCheck" },
      { label: "Stick Check", key: "AGZStickCheck" },
    ];
  }

  return [];
};

export const getShootoutOptionList = () => {
  return [
    { label: "Close", value: "1" },
    { label: "Long", value: "2" },
  ];
};

export const getShootoutPlaceholder = (value: string): string => {
  if (value === "1") return "Close";
  return "Long";
};

export const getLineupIdx = (lineCategory: string) => {
  if (lineCategory === LineupF1) {
    return 0;
  }
  if (lineCategory === LineupF2) {
    return 1;
  }
  if (lineCategory === LineupF3) {
    return 2;
  }
  if (lineCategory === LineupF4) {
    return 3;
  }
  if (lineCategory === LineupD1) {
    return 4;
  }
  if (lineCategory === LineupD2) {
    return 5;
  }
  if (lineCategory === LineupD3) {
    return 6;
  }
  if (lineCategory === LineupG1) {
    return 7;
  }
  if (lineCategory === LineupG2) {
    return 8;
  }
  return 0;
};

export const getLineup = (index: number): Lineup => {
  if (index === 0) {
    return LineupF1;
  }
  if (index === 1) {
    return LineupF2;
  }
  if (index === 2) {
    return LineupF3;
  }
  if (index === 3) {
    return LineupF4;
  }
  if (index === 4) {
    return LineupD1;
  }
  if (index === 5) {
    return LineupD2;
  }
  if (index === 6) {
    return LineupD3;
  }
  if (index === 7) {
    return LineupG1;
  }
  return LineupG2;
};

export const getLineupDropdownOptions = (
  roster: CollegePlayer[] | ProfessionalPlayer[],
  league: League,
) => {
  const centerOptions = roster
    .filter((x) => x.Position === "C" || x.Position === "F")
    .map((x) => {
      return {
        label: `${x.Position} ${x.FirstName} ${x.LastName} | ${league === SimCHL ? getHockeyLetterGrade(x.Overall, x.Year) : x.Overall}`,
        value: x.ID.toString(),
      };
    });
  const forwardOptions = roster
    .filter((x) => x.Position === "F" || x.Position === "C")
    .map((x) => {
      return {
        label: `${x.Position} ${x.FirstName} ${x.LastName} | ${league === SimCHL ? getHockeyLetterGrade(x.Overall, x.Year) : x.Overall}`,
        value: x.ID.toString(),
      };
    });
  const defenderOptions = roster
    .filter((x) => x.Position === "D")
    .map((x) => {
      return {
        label: `${x.Position} ${x.FirstName} ${x.LastName} | ${league === SimCHL ? getHockeyLetterGrade(x.Overall, x.Year) : x.Overall}`,
        value: x.ID.toString(),
      };
    });
  const goalieOptions = roster
    .filter((x) => x.Position === "G")
    .map((x) => {
      return {
        label: `${x.Position} ${x.FirstName} ${x.LastName} | ${league === SimCHL ? getHockeyLetterGrade(x.Overall, x.Year) : x.Overall}`,
        value: x.ID.toString(),
      };
    });

  const shootoutOptions = roster.map((x) => {
    return {
      label: `${x.Position} ${x.FirstName} ${x.LastName} | ${league === SimCHL ? getHockeyLetterGrade(x.Overall, x.Year) : x.Overall}`,
      value: x.ID.toString(),
    };
  });

  return {
    centerOptions,
    forwardOptions,
    defenderOptions,
    goalieOptions,
    shootoutOptions,
  };
};

export function updateLineupFieldWithClass<T extends Record<string, any>>(
  setState: React.Dispatch<React.SetStateAction<T>>,
  ClassConstructor: new (data: T) => T,
  key: keyof T,
  value: T[keyof T],
) {
  setState((prevState) => {
    const updated = new ClassConstructor({ ...prevState });
    updated[key] = value;
    return updated;
  });
}

// Zone-specific attribute readouts for a skater, extracted from the
// per-player card so the same values can drive a compact table row.
export const getZoneAttributeDisplay = (
  zoneCategory: Zone,
  player: CollegePlayer | ProfessionalPlayer,
  league: League,
): { label: string; value: number | string }[] => {
  const grade = (value: number) =>
    league === SimCHL
      ? getHockeyLetterGrade(value, (player as CollegePlayer).Year)
      : value;

  if (zoneCategory === DefendingGoalZone || zoneCategory === DefendingZone) {
    return [
      { label: "Body Check", value: grade(player.BodyChecking) },
      { label: "Stick Check", value: grade(player.StickChecking) },
      { label: "Shot Block", value: grade(player.ShotBlocking) },
      { label: "Agility", value: grade(player.Agility) },
    ];
  }
  if (zoneCategory === NeutralZone) {
    return [
      { label: "Agility", value: grade(player.Agility) },
      { label: "Passing", value: grade(player.Passing) },
      { label: "Puck Handling", value: grade(player.PuckHandling) },
    ];
  }
  if (zoneCategory === AttackingZone) {
    return [
      { label: "Agility", value: grade(player.Agility) },
      { label: "Passing", value: grade(player.Passing) },
      { label: "Long Shot Acc", value: grade(player.LongShotAccuracy) },
      { label: "Long Shot Pwr", value: grade(player.LongShotPower) },
    ];
  }
  if (zoneCategory === AttackingGoalZone) {
    return [
      { label: "Agility", value: grade(player.Agility) },
      { label: "Passing", value: grade(player.Passing) },
      { label: "Close Shot Acc", value: grade(player.CloseShotAccuracy) },
      { label: "Close Shot Pwr", value: grade(player.CloseShotPower) },
    ];
  }
  return [];
};

// Labels only (no player required) — used to size/render table headers.
export const getZoneAttributeLabels = (zoneCategory: Zone): string[] => {
  if (zoneCategory === DefendingGoalZone || zoneCategory === DefendingZone) {
    return ["Body Check", "Stick Check", "Shot Block", "Agility"];
  }
  if (zoneCategory === NeutralZone) {
    return ["Agility", "Passing", "Puck Handling"];
  }
  if (zoneCategory === AttackingZone) {
    return ["Agility", "Passing", "Long Shot Acc", "Long Shot Pwr"];
  }
  if (zoneCategory === AttackingGoalZone) {
    return ["Agility", "Passing", "Close Shot Acc", "Close Shot Pwr"];
  }
  return [];
};

export const getFullAttributeDisplay = (
  player: CollegePlayer | ProfessionalPlayer,
  league: League,
): { label: string; value: number | string }[] => {
  const grade = (value: number) =>
    league === SimCHL
      ? getHockeyLetterGrade(value, (player as CollegePlayer).Year)
      : value;
  const attributes = [
    ["Agility", player.Agility],
    ["Faceoffs", player.Faceoffs],
    ["Passing", player.Passing],
    ["Puck Handling", player.PuckHandling],
    ["Body Check", player.BodyChecking],
    ["Stick Check", player.StickChecking],
    ["Shot Block", player.ShotBlocking],
    ["Long Shot Acc", player.LongShotAccuracy],
    ["Long Shot Pwr", player.LongShotPower],
    ["Close Shot Acc", player.CloseShotAccuracy],
    ["Close Shot Pwr", player.CloseShotPower],
    ["One Timer", player.OneTimer],
    ["Strength", player.Strength],
    ["Discipline", player.Discipline],
    ["Aggression", player.Aggression],
  ] as [string, number][];

  if (player.Position === "G") {
    attributes.push(
      ["Goalkeeping", player.Goalkeeping],
      ["Goalie Vision", player.GoalieVision],
      ["Goalie Stamina", player.GoalieStamina],
    );
  }

  return attributes.map(([label, value]) => ({ label, value: grade(value) }));
};

export const getFullAttributeLabels = (isGoalie: boolean): string[] => [
  "Agility",
  "Faceoffs",
  "Passing",
  "Puck Handling",
  "Body Check",
  "Stick Check",
  "Shot Block",
  "Long Shot Acc",
  "Long Shot Pwr",
  "Close Shot Acc",
  "Close Shot Pwr",
  "One Timer",
  "Strength",
  "Discipline",
  "Aggression",
  ...(isGoalie ? ["Goalkeeping", "Goalie Vision", "Goalie Stamina"] : []),
];

// Read-only goalie attribute readouts shown in place of editable zone inputs.
export const getGoalieAttributeDisplay = (
  player: CollegePlayer | ProfessionalPlayer,
  league: League,
): { label: string; value: number | string }[] => {
  const grade = (value: number) =>
    league === SimCHL
      ? getHockeyLetterGrade(value, (player as CollegePlayer).Year)
      : value;
  return [
    { label: "Agility", value: grade(player.Agility) },
    { label: "Strength", value: grade(player.Strength) },
    { label: "Goalie Vision", value: grade(player.GoalieVision) },
    { label: "Goalkeeping", value: grade(player.Goalkeeping) },
    { label: "Stamina", value: `${player.GoalieStamina}/100` },
  ];
};

export const getHCKAIGameplanOptionsOptions = () => {
  const shotPreferenceOptions = [
    { label: "Close", value: "1" },
    { label: "Balanced", value: "2" },
    { label: "Long", value: "3" },
  ];

  const playerSortPreferenceOptions = [
    { label: "Overall", value: "1" },
    { label: "Close Shot", value: "2" },
    { label: "Long Shot", value: "3" },
    { label: "Agility", value: "4" },
    { label: "Puck Handling", value: "5" },
    { label: "Strength", value: "6" },
    { label: "Body Check", value: "7" },
    { label: "Stick Check", value: "8" },
    { label: "Faceoff", value: "9" },
    { label: "Passing", value: "10" },
  ];

  const goalieSortPreferenceOptions = [
    { label: "Overall", value: "1" },
    { label: "Goalkeeping", value: "2" },
    { label: "Goalie Vision", value: "3" },
  ];

  const defensePreferenceOptions = [
    { label: "Body Check", value: "1" },
    { label: "Balanced", value: "2" },
    { label: "Stick Check", value: "3" },
  ];

  const offensiveSystemOptions = [
    { label: "1-2-2 Forecheck", value: "1" },
    { label: "2-1-2 Forecheck", value: "2" },
    { label: "1-1-3 Forecheck", value: "3" },
    { label: "Cycle Game", value: "4" },
    { label: "Quick Transition", value: "5" },
    { label: "Umbrella", value: "6" },
    { label: "East West Motion", value: "7" },
    { label: "Crash the Net", value: "8" },
  ];

  const defensiveSystemOptions = [
    { label: "Balanced", value: "1" },
    { label: "Man to Man", value: "2" },
    { label: "Zone", value: "3" },
    { label: "Neutral Trap", value: "4" },
    { label: "Left Wing Lock", value: "5" },
    { label: "Aggressive Forecheck", value: "6" },
    { label: "Collapsing", value: "7" },
    { label: "Box", value: "8" },
  ];

  const foreCheckTriggerOptions = [
    { label: "Always", value: "1" },
    { label: "When Leading", value: "2" },
    { label: "When Trailing", value: "3" },
    { label: "Close Games Only", value: "4" },
  ];

  const specialSituationSystemOptions = [
    { label: "Use Base Systems", value: "0" },
    { label: "Umbrella PP / Box PK", value: "1" },
    { label: "Crash Net PP / Collapsing PK", value: "2" },
    { label: "East-West PP / Zone PK", value: "3" },
    { label: "Cycle PP / Trap PK", value: "4" },
    { label: "Quick Trans PP / LW Lock PK", value: "5" },
    { label: "Umbrella PP / Collapsing PK", value: "6" },
    { label: "East-West PP / Box PK", value: "7" },
    { label: "Crash Net PP / Box PK", value: "8" },
  ];

  return {
    shotPreferenceOptions,
    playerSortPreferenceOptions,
    goalieSortPreferenceOptions,
    defensePreferenceOptions,
    offensiveSystemOptions,
    defensiveSystemOptions,
    foreCheckTriggerOptions,
    specialSituationSystemOptions,
  };
};

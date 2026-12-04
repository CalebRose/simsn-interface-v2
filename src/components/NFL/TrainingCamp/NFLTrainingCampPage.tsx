import React, { useEffect, useMemo, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { PageContainer } from "../../../_design/Container";
import { Text } from "../../../_design/Typography";
import { Button } from "../../../_design/Buttons";
import { Border } from "../../../_design/Borders";
import { useSimFBAStore } from "../../../context/SimFBAContext";
import { useAuthStore } from "../../../context/AuthContext";
import { NFLPlayer } from "../../../models/footballModels";
import { GetNFLOverall } from "../../Team/TeamPageUtils";
import {
  NFLTrainingCampPageResponse,
  NFLTrainingCampPlayerDrill,
  NFLTrainingCampResult,
  TrainingCampService,
} from "../../../_services/trainingCampService";

interface DrillOption {
  value: string;
  label: string;
}

const UNIVERSAL_DRILLS: DrillOption[] = [
  { value: "speed", label: "Speed Training (Speed)" },
  { value: "lift", label: "Weight Room / Lift (Strength)" },
  { value: "film", label: "Film Study (Football IQ)" },
  { value: "plyometrics", label: "Plyometrics (Agility)" },
];

const TEAM_DRILL_OPTIONS: DrillOption[] = [
  { value: "team_pass", label: "Team Passing Drill" },
  { value: "team_run", label: "Team Running Drill" },
];

const POSITION_ORDER: Record<string, number> = {
  QB: 1,
  RB: 2,
  FB: 3,
  WR: 4,
  TE: 5,
  OT: 6,
  OG: 7,
  C: 8,
  DE: 9,
  DT: 10,
  OLB: 11,
  ILB: 12,
  CB: 13,
  FS: 14,
  SS: 15,
  K: 16,
  P: 17,
  ATH: 18,
};

const getPositionDrillOptions = (
  position: string,
  archetype: string,
): DrillOption[] => {
  switch (position) {
    case "K":
      return [
        { value: "accuracy", label: "Accuracy Drill (Kick Accuracy)" },
        { value: "power", label: "Power Drill (Kick Power)" },
      ];
    case "P":
      return [
        { value: "accuracy", label: "Accuracy Drill (Punt Accuracy)" },
        { value: "power", label: "Power Drill (Punt Power)" },
      ];
    case "QB":
      return [
        { value: "dropback", label: "Dropback Throws (Throw Power)" },
        { value: "screen", label: "Screen / Quick Game (Throw Accuracy)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "RB":
      return [
        { value: "gauntlet", label: "Gauntlet (Carrying)" },
        { value: "square", label: "Route Tree / Square (Route Running)" },
        { value: "blitzpickup", label: "Blitz Pickup (Pass Block)" },
        { value: "jugs", label: "Jugs Machine (Catching)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "FB":
      return [
        { value: "lead", label: "Lead Block (Run Block)" },
        { value: "gauntlet", label: "Gauntlet (Carrying)" },
        { value: "square", label: "Route Tree / Square (Route Running)" },
        { value: "blitzpickup", label: "Blitz Pickup (Pass Block)" },
        { value: "jugs", label: "Jugs Machine (Catching)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "TE":
      return [
        { value: "jugs", label: "Jugs Machine (Catching)" },
        { value: "square", label: "Route Tree / Square (Route Running)" },
        { value: "arc", label: "Arc Block (Run Block)" },
        { value: "blitzpickup", label: "Blitz Pickup (Pass Block)" },
        { value: "gauntlet", label: "Gauntlet (Carrying)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "WR":
      return [
        { value: "square", label: "Route Tree / Square (Route Running)" },
        { value: "jugs", label: "Jugs Machine (Catching)" },
        { value: "gauntlet", label: "Gauntlet (Carrying)" },
        { value: "screenblock", label: "Screen Blocking (Run Block)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "OT":
    case "OG":
    case "C":
      return [
        { value: "mirror", label: "Mirror Steps (Pass Block)" },
        { value: "sled", label: "Sled Drive (Run Block)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "DT":
    case "DE":
      return [
        { value: "rip", label: "Rip / Pass Rush (Pass Rush)" },
        { value: "shed", label: "Block Shedding (Run Defense)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "OLB":
      if (archetype === "Pass Rush" || archetype === "Run Stopper") {
        return [
          { value: "rip", label: "Rip / Pass Rush (Pass Rush)" },
          { value: "shed", label: "Block Shedding (Run Defense)" },
          ...UNIVERSAL_DRILLS,
        ];
      }
      return [
        { value: "runfit", label: "Run Fits (Run Defense)" },
        { value: "rushlane", label: "Rush Lanes (Pass Rush)" },
        { value: "zonedrop", label: "Zone Drops (Zone Coverage)" },
        { value: "hipturn", label: "Hip Turn (Man Coverage)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "ILB":
      return [
        { value: "runfit", label: "Run Fits (Run Defense)" },
        { value: "rushlane", label: "Rush Lanes (Pass Rush)" },
        { value: "zonedrop", label: "Zone Drops (Zone Coverage)" },
        { value: "hipturn", label: "Hip Turn (Man Coverage)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "CB":
      return [
        { value: "hipturn", label: "Hip Turn (Man Coverage)" },
        { value: "zonedrop", label: "Zone Drops (Zone Coverage)" },
        { value: "jugs", label: "Jugs Machine (Catching)" },
        { value: "tackle", label: "Open Field Tackling (Tackle)" },
        ...UNIVERSAL_DRILLS,
      ];
    case "FS":
    case "SS":
      return [
        { value: "centerfield", label: "Centerfield (Zone Coverage)" },
        { value: "match", label: "Match Coverage (Man Coverage)" },
        { value: "alley", label: "Alley Fill (Run Defense)" },
        { value: "handcombat", label: "Hand Combat / Blitz (Pass Rush)" },
        { value: "jugs", label: "Jugs Machine (Catching)" },
        { value: "tackle", label: "Open Field Tackling (Tackle)" },
        ...UNIVERSAL_DRILLS,
      ];
    default:
      return UNIVERSAL_DRILLS;
  }
};

const getDefaultDrillForPlayer = (
  position: string,
  archetype: string,
): string => {
  const options = getPositionDrillOptions(position, archetype);
  return options[0]?.value ?? "film";
};

export const NFLTrainingCampPage: React.FC = () => {
  const { nflTeam, nflTeams, proRosterMap, cfb_Timestamp } = useSimFBAStore();
  const { isAdmin } = useAuthStore();

  const [selectedTeamID, setSelectedTeamID] = useState<number>(
    nflTeam?.ID ?? 0,
  );
  const [campData, setCampData] = useState<NFLTrainingCampPageResponse | null>(
    null,
  );
  const [teamDrill, setTeamDrill] = useState<string>("team_pass");
  const [playerDrills, setPlayerDrills] = useState<
    Record<number, { positionDrill: string; useSecondaryPosition: boolean }>
  >({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isRunningCamp, setIsRunningCamp] = useState<boolean>(false);

  useEffect(() => {
    if (!selectedTeamID && nflTeam?.ID) {
      setSelectedTeamID(nflTeam.ID);
    } else if (!selectedTeamID && isAdmin && nflTeams.length > 0) {
      setSelectedTeamID(nflTeams[0].ID);
    }
  }, [nflTeam, nflTeams, isAdmin, selectedTeamID]);

  const roster: NFLPlayer[] = useMemo(() => {
    if (!selectedTeamID || !proRosterMap) return [];
    const list = proRosterMap[selectedTeamID] ?? [];
    return [...list].sort((a, b) => {
      const posDiff =
        (POSITION_ORDER[a.Position] ?? 99) - (POSITION_ORDER[b.Position] ?? 99);
      if (posDiff !== 0) return posDiff;
      return b.Overall - a.Overall;
    });
  }, [selectedTeamID, proRosterMap]);

  const loadCampData = async (teamID: number) => {
    if (!teamID) return;
    setIsLoading(true);
    try {
      const data = await TrainingCampService.GetNFLTrainingCampData(teamID);
      setCampData(data);
      setTeamDrill(data.Plan?.TeamDrill || "team_pass");

      const drillMap: Record<
        number,
        { positionDrill: string; useSecondaryPosition: boolean }
      > = {};
      for (const pd of data.PlayerDrills || []) {
        drillMap[pd.NFLPlayerID] = {
          positionDrill: pd.PositionDrill,
          useSecondaryPosition: pd.UseSecondaryPosition,
        };
      }
      setPlayerDrills(drillMap);
    } catch (err) {
      console.error("Failed to load NFL Training Camp data:", err);
      enqueueSnackbar("Failed to load Training Camp data.", {
        variant: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedTeamID) {
      loadCampData(selectedTeamID);
    }
  }, [selectedTeamID]);

  const resultByPlayerId = useMemo(() => {
    const map: Record<number, NFLTrainingCampResult> = {};
    for (const r of campData?.Results || []) {
      map[r.NFLPlayerID] = r;
    }
    return map;
  }, [campData]);

  const isCampOpen = Boolean(campData?.IsCampOpen || cfb_Timestamp?.Phase === 5);
  const hasRun = Boolean(campData?.HasRun);
  const canEdit = (isCampOpen || isAdmin) && !hasRun;

  const handlePlayerDrillChange = (
    player: NFLPlayer,
    newDrill: string,
    useSecondary?: boolean,
  ) => {
    setPlayerDrills((prev) => {
      const current = prev[player.ID];
      const nextSecondary =
        useSecondary !== undefined
          ? useSecondary
          : (current?.useSecondaryPosition ?? false);
      const effPos =
        nextSecondary && player.PositionTwo
          ? player.PositionTwo
          : player.Position;
      const effArch =
        nextSecondary && player.PositionTwo
          ? player.ArchetypeTwo
          : player.Archetype;
      const validOptions = getPositionDrillOptions(effPos, effArch);
      const drill = validOptions.some((o) => o.value === newDrill)
        ? newDrill
        : getDefaultDrillForPlayer(effPos, effArch);

      return {
        ...prev,
        [player.ID]: {
          positionDrill: drill,
          useSecondaryPosition: nextSecondary,
        },
      };
    });
  };

  const handleSave = async () => {
    if (!selectedTeamID) return;
    setIsSaving(true);
    try {
      const drillsPayload: NFLTrainingCampPlayerDrill[] = roster.map((p) => {
        const entry = playerDrills[p.ID];
        const useSecondary = entry?.useSecondaryPosition ?? false;
        const effPos =
          useSecondary && p.PositionTwo ? p.PositionTwo : p.Position;
        const effArch =
          useSecondary && p.PositionTwo ? p.ArchetypeTwo : p.Archetype;
        return {
          TeamID: selectedTeamID,
          SeasonID: campData?.SeasonID ?? cfb_Timestamp?.NFLSeasonID ?? 0,
          NFLPlayerID: p.ID,
          PositionDrill:
            entry?.positionDrill || getDefaultDrillForPlayer(effPos, effArch),
          UseSecondaryPosition: useSecondary,
        };
      });

      await TrainingCampService.SaveNFLTrainingCampPlan({
        TeamID: selectedTeamID,
        TeamDrill: teamDrill,
        IsAdmin: isAdmin,
        PlayerDrills: drillsPayload,
      });

      enqueueSnackbar("Training Camp plan saved!", { variant: "success" });
      await loadCampData(selectedTeamID);
    } catch (err) {
      console.error("Failed to save Training Camp plan:", err);
      enqueueSnackbar("Failed to save Training Camp plan.", {
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunCamps = async () => {
    if (!isAdmin) return;
    setIsRunningCamp(true);
    try {
      const season = campData?.SeasonID ?? cfb_Timestamp?.NFLSeasonID ?? 0;
      const msg = await TrainingCampService.RunNFLTrainingCamps(season);
      enqueueSnackbar(
        typeof msg === "string" ? msg : "Training Camp executed!",
        { variant: "success" },
      );
      await loadCampData(selectedTeamID);
    } catch (err) {
      console.error("Failed to run Training Camps:", err);
      enqueueSnackbar("Failed to run Training Camps.", { variant: "error" });
    } finally {
      setIsRunningCamp(false);
    }
  };

  const activeTeamName = useMemo(() => {
    const t = nflTeams.find((team) => team.ID === selectedTeamID);
    return t ? `${t.TeamName} ${t.Mascot}` : "NFL Team";
  }, [nflTeams, selectedTeamID]);

  return (
    <PageContainer title="NFL Training Camp">
      <div className="flex flex-col gap-4 w-full max-w-7xl mx-auto p-2 sm:p-4">
        {/* Top Controls: Team Info, Team Drill Selection & Save */}
        <Border classes="p-4 bg-gray-900/80 border-gray-700 rounded-lg">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Text variant="h4" classes="font-bold">
                {activeTeamName} — Training Camp
              </Text>
              <Text variant="small" classes="text-gray-400">
                {hasRun
                  ? "Training Camp has been completed for this season. Results are shown below."
                  : isCampOpen
                    ? "Training Camp is OPEN. Choose your Team Drill and each player's Position Drill before Wednesday."
                    : isAdmin
                      ? "Training Camp phase is currently closed (Admin View)."
                      : "Training Camp submissions are currently closed."}
              </Text>
              {campData?.Plan?.IsSubmitted && !hasRun && (
                <Text variant="xs" classes="text-green-400 font-semibold">
                  ✓ Plan Submitted
                </Text>
              )}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              {isAdmin && nflTeams.length > 0 && (
                <div className="flex flex-col gap-1">
                  <Text variant="xs" classes="text-gray-400">
                    Admin: Select Team
                  </Text>
                  <select
                    className="bg-gray-800 border border-gray-600 rounded px-3 py-1.5 text-sm text-white"
                    value={selectedTeamID}
                    onChange={(e) => setSelectedTeamID(Number(e.target.value))}
                  >
                    {nflTeams.map((t) => (
                      <option key={t.ID} value={t.ID}>
                        {t.TeamName} {t.Mascot}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <Text variant="xs" classes="text-gray-400 font-semibold">
                  Team Drill
                </Text>
                <select
                  className="bg-gray-800 border border-gray-600 rounded px-3 py-1.5 text-sm text-white disabled:opacity-50"
                  value={teamDrill}
                  disabled={!canEdit}
                  onChange={(e) => setTeamDrill(e.target.value)}
                >
                  {TEAM_DRILL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {canEdit && (
                <Button
                  variant="success"
                  onClick={handleSave}
                  disabled={isSaving || isLoading}
                >
                  {isSaving ? "Saving..." : "Save Training Camp"}
                </Button>
              )}

              {isAdmin && !hasRun && (
                <Button
                  variant="primary"
                  onClick={handleRunCamps}
                  disabled={isRunningCamp || isLoading}
                >
                  {isRunningCamp ? "Running..." : "Admin: Run Training Camps"}
                </Button>
              )}
            </div>
          </div>
        </Border>

        {/* Roster Player Drills Table */}
        <Border classes="p-4 bg-gray-900/80 border-gray-700 rounded-lg overflow-x-auto">
          {isLoading ? (
            <Text variant="body" classes="text-gray-400 py-4 text-center">
              Loading Training Camp roster...
            </Text>
          ) : roster.length === 0 ? (
            <Text variant="body" classes="text-gray-400 py-4 text-center">
              No players found on this roster.
            </Text>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-700 text-gray-300">
                  <th className="py-2 px-3">Player</th>
                  <th className="py-2 px-3">Pos / Arch</th>
                  <th className="py-2 px-3 text-center">Age</th>
                  <th className="py-2 px-3 text-center">OVR</th>
                  <th className="py-2 px-3">2nd Pos</th>
                  <th className="py-2 px-3">Position Drill</th>
                  {hasRun && <th className="py-2 px-3">Camp Results</th>}
                </tr>
              </thead>
              <tbody>
                {roster.map((player) => {
                  const saved = playerDrills[player.ID];
                  const useSecondary = saved?.useSecondaryPosition ?? false;
                  const effPos =
                    useSecondary && player.PositionTwo
                      ? player.PositionTwo
                      : player.Position;
                  const effArch =
                    useSecondary && player.PositionTwo
                      ? player.ArchetypeTwo
                      : player.Archetype;
                  const drillOptions = getPositionDrillOptions(effPos, effArch);
                  const selectedDrill =
                    saved?.positionDrill &&
                    drillOptions.some((o) => o.value === saved.positionDrill)
                      ? saved.positionDrill
                      : getDefaultDrillForPlayer(effPos, effArch);
                  const res = resultByPlayerId[player.ID];

                  return (
                    <tr
                      key={player.ID}
                      className="border-b border-gray-800 hover:bg-gray-800/40"
                    >
                      <td className="py-2 px-3 font-medium">
                        {player.FirstName} {player.LastName}
                      </td>
                      <td className="py-2 px-3 text-gray-300">
                        {effPos} ({effArch})
                      </td>
                      <td className="py-2 px-3 text-center">{player.Age}</td>
                      <td className="py-2 px-3 text-center font-semibold">
                        {GetNFLOverall(player.Overall, player.ShowLetterGrade)}
                      </td>
                      <td className="py-2 px-3">
                        {player.PositionTwo ? (
                          <label className="inline-flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={useSecondary}
                              disabled={!canEdit}
                              onChange={(e) =>
                                handlePlayerDrillChange(
                                  player,
                                  selectedDrill,
                                  e.target.checked,
                                )
                              }
                            />
                            {player.PositionTwo}
                          </label>
                        ) : (
                          <span className="text-gray-600 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <select
                          className="bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white disabled:opacity-50 w-full max-w-xs"
                          value={selectedDrill}
                          disabled={!canEdit}
                          onChange={(e) =>
                            handlePlayerDrillChange(player, e.target.value)
                          }
                        >
                          {drillOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      {hasRun && (
                        <td className="py-2 px-3 text-xs">
                          {res ? (
                            <div className="flex flex-col gap-0.5">
                              <span>
                                Pos ({res.PositionDrillAttribute}):{" "}
                                <strong
                                  className={
                                    res.PositionDrillResult >= 0
                                      ? "text-green-400"
                                      : "text-red-400"
                                  }
                                >
                                  {res.PositionDrillResult >= 0 ? "+" : ""}
                                  {res.PositionDrillResult}
                                </strong>{" "}
                                | Team ({res.TeamDrillAttribute}):{" "}
                                <strong
                                  className={
                                    res.TeamDrillResult >= 0
                                      ? "text-green-400"
                                      : "text-red-400"
                                  }
                                >
                                  {res.TeamDrillResult >= 0 ? "+" : ""}
                                  {res.TeamDrillResult}
                                </strong>
                              </span>
                              {res.EventText && (
                                <span className="text-blue-300">
                                  {res.EventText}
                                </span>
                              )}
                              {res.InjuryText && (
                                <span className="text-red-400">
                                  Injury: {res.InjuryText} ({res.WeeksOut} wks)
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-500">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Border>
      </div>
    </PageContainer>
  );
};

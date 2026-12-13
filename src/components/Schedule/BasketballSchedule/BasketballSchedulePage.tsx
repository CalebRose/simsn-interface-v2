import { FC, useEffect, useMemo, useState } from "react";
import {
  League,
  SimCBB,
  SimNBA,
  Overview,
  TeamGames,
  WeeklyGames,
  Standings,
  FootballSeasons,
  AdminRole,
  AdvStandings,
  AdvSchedule,
} from "../../../_constants/constants";
import { useAuthStore } from "../../../context/AuthContext";
import { SingleValue } from "react-select";
import { SelectOption } from "../../../_hooks/useSelectStyles";
import { Text } from "../../../_design/Typography";
import { useTeamColors } from "../../../_hooks/useTeamColors";
import { useSimBBAStore } from "../../../context/SimBBAContext";
import { isBrightColor } from "../../../_utility/isBrightColor";
import { ActionModal } from "../../Common/ActionModal";
import { useResponsive } from "../../../_hooks/useMobile";
import { GetCurrentWeek } from "../../../_helper/teamHelper";
import { NonFBAExportOptions } from "../HockeySchedule/hockeyScheduleHelper";
import { getTextColorBasedOnBg } from "../../../_utility/getBorderClass";
import { darkenColor } from "../../../_utility/getDarkerColor";
import {
  getScheduleCBBData,
  getScheduleNBAData,
  processSchedule,
  processWeeklyGames,
} from "../Common/SchedulePageHelper";
import { useModal } from "../../../_hooks/useModal";
import { getFBAWeekID } from "../../../_helper/statsPageHelper";
import {
  AdvancedSchedule,
  AdvancedStandings,
  LeagueStandings,
  TeamSchedule,
  TeamStandings,
  WeeklySchedule,
} from "../Common/SchedulePageComponents";
import { SelectDropdown } from "../../../_design/Select";
import { ToggleSwitch } from "../../../_design/Inputs";
import { Button, ButtonGrid, ButtonGroup } from "../../../_design/Buttons";
import { CollegePollModal } from "../Common/CollegePollModal";
import { SubmitPollModal } from "../Common/SubmitPollModal";
import { useBackgroundColor } from "../../../_hooks/useBackgroundColor";
import { CBBConferenceTournamentBracket } from "./CBBConferenceTournamentBracket";
import { CBBPostseasonPage } from "./CBBNationalTournamentBracket";
import { findConferenceTournamentGames } from "./cbbBracketLayout";
import { NBAPostseasonPage } from "./NBAPostseasonBracket";

const ConfTournament = "Conference Tournament";
const Postseason = "Postseason";
const NBAPostseason = "Postseason";

interface SchedulePageProps {
  league: League;
  ts: any;
}

export const CBBSchedulePage = ({ league, ts }: SchedulePageProps) => {
  const { currentUser } = useAuthStore();
  const currentWeek = GetCurrentWeek(league, ts);
  const currentSeason = ts.Season;
  const {
    cbbTeam,
    cbbTeams,
    cbbTeamMap,
    cbbRosterMap,
    cbbTeamOptions,
    cbbStandingsMapBySeason,
    allCollegeGames: allCBBGames,
    isLoading,
    collegePollSubmission,
    submitCollegePoll,
    ExportBasketballSchedule,
    getBootstrapScheduleData,
  } = useSimBBAStore();

  const [selectedTeam, setSelectedTeam] = useState(cbbTeam);
  const [category, setCategory] = useState(Overview);
  const [view, setView] = useState(TeamGames);
  const [isChecked, setIsChecked] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(currentWeek ?? 1);
  const [selectedSeason, setSelectedSeason] = useState(currentSeason ?? 2025);
  const [resultsOverride, setResultsOverride] = useState<boolean>(false);
  const bbaExportOptions = useMemo(() => NonFBAExportOptions(), []);
  const selectedWeekOption = useMemo(() => {
    let numVal = selectedWeek.toString();
    return {
      label: numVal,
      value: numVal,
    };
  }, [selectedWeek]);

  const selectedSeasonOption = useMemo(() => {
    let numVal = selectedSeason.toString();
    return {
      label: numVal,
      value: numVal,
    };
  }, [selectedSeason]);

  const teamColors = useTeamColors(
    selectedTeam?.ColorOne,
    selectedTeam?.ColorTwo,
    selectedTeam?.ColorThree,
  );

  const { backgroundColor } = useBackgroundColor();
  let headerColor = teamColors.One;
  let borderColor = teamColors.Two;
  const { isMobile } = useResponsive();

  if (isBrightColor(headerColor)) {
    [headerColor, borderColor] = [borderColor, headerColor];
  }

  const textColorClass = getTextColorBasedOnBg(backgroundColor);
  const darkerBackgroundColor = darkenColor(backgroundColor, -5);
  const selectedSeasonID = useMemo(() => {
    return selectedSeason - 2020;
  }, [selectedSeason]);

  const collegeGamesBySelectedSeason = useMemo(() => {
    return allCBBGames
      .filter((game) => game.SeasonID === selectedSeasonID)
      .sort(
        (a, b) =>
          a.WeekID - b.WeekID && a.MatchOfWeek.localeCompare(b.MatchOfWeek),
      );
  }, [allCBBGames, selectedSeasonID]);

  console.log({ collegeGamesBySelectedSeason });

  const collegeStandingsBySelectedSeason = useMemo(() => {
    const standings = cbbStandingsMapBySeason?.[selectedSeasonID] ?? [];
    return standings.sort(
      (a, b) =>
        a.ConferenceLosses - b.ConferenceLosses ||
        a.TotalLosses - b.TotalLosses,
    );
  }, [cbbStandingsMapBySeason, selectedSeasonID]);

  const conferenceTournamentGames = useMemo(
    () => findConferenceTournamentGames(collegeGamesBySelectedSeason),
    [collegeGamesBySelectedSeason],
  );

  const playerMap = useMemo(() => {
    if (!cbbRosterMap) return {};

    const map: Record<
      number,
      Record<
        number,
        {
          FirstName: string;
          LastName: string;
          Position: string;
          TeamID: number;
          Team: string;
        }
      >
    > = {};

    Object.entries(cbbRosterMap).forEach(([teamId, roster]) => {
      map[Number(teamId)] = roster.reduce(
        (acc, player) => {
          acc[player.ID] = {
            FirstName: player.FirstName,
            LastName: player.LastName,
            Position: player.Position,
            TeamID: player.TeamID,
            Team: player.Team,
          };
          return acc;
        },
        {} as Record<
          number,
          {
            FirstName: string;
            LastName: string;
            Position: string;
            TeamID: number;
            Team: string;
          }
        >,
      );
    });

    return map;
  }, [cbbRosterMap]);

  const selectTeamOption = (opts: SingleValue<SelectOption>) => {
    const value = Number(opts?.value);
    const nextTeam = cbbTeamMap ? cbbTeamMap[value] : null;
    setSelectedTeam(nextTeam);
    if (category === Standings) {
      setCategory(Overview);
    }
    if (category === AdvStandings) {
      setCategory(AdvSchedule);
    }
  };

  const { teamStandings, teamSchedule, groupedWeeklyGames } = useMemo(() => {
    return getScheduleCBBData(
      selectedTeam,
      currentWeek,
      selectedWeek,
      selectedSeason,
      league,
      collegeStandingsBySelectedSeason,
      collegeGamesBySelectedSeason,
      cbbTeams,
    );
  }, [
    selectedTeam,
    currentWeek,
    selectedWeek,
    selectedSeason,
    league,
    collegeStandingsBySelectedSeason,
    collegeGamesBySelectedSeason,
    cbbTeams,
  ]);

  const processedSchedule = useMemo(
    () =>
      processSchedule(
        teamSchedule,
        selectedTeam,
        ts,
        league,
        resultsOverride,
      ).sort((a, b) => {
        if (a.Week !== b.Week) {
          return a.Week - b.Week;
        }
        if (a.GameDay && b.GameDay) {
          return a.GameDay.localeCompare(b.GameDay);
        }
        return 0;
      }),
    [teamSchedule, selectedTeam, ts, league, resultsOverride],
  );

  const weeklyGames = useMemo(() => {
    if (!selectedWeek) return [];
    const gamesForWeek = groupedWeeklyGames[selectedWeek] || [];
    return processWeeklyGames(gamesForWeek, ts, league, resultsOverride);
  }, [groupedWeeklyGames, selectedWeek, ts, league, resultsOverride]);

  const submitPollModal = useModal();
  const collegePollModal = useModal();

  const handleScheduleExport = async (opts: any) => {
    const dto = {
      SeasonID: selectedSeason - 2020,
      WeekID: getFBAWeekID(selectedWeek, selectedSeason - 2020),
      Timeslot: opts.value,
    };
    await ExportBasketballSchedule(dto);
  };

  useEffect(() => {
    getBootstrapScheduleData();
  }, []);

  return (
    <>
      <CollegePollModal
        league={SimCBB}
        isOpen={collegePollModal.isModalOpen}
        onClose={collegePollModal.handleCloseModal}
        timestamp={ts}
      />
      <SubmitPollModal
        league={SimCBB}
        isOpen={submitPollModal.isModalOpen}
        onClose={submitPollModal.handleCloseModal}
        pollSubmission={collegePollSubmission}
        submitPoll={submitCollegePoll}
        timestamp={ts}
      />
      <div className="flex flex-col w-full">
        <div className="sm:grid sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-6 sm:gap-4 w-full h-[82vh]">
          <div className="flex flex-col w-full sm:col-span-1 md:col-span-2 lg:col-span-1 items-center gap-4 pb-2">
            <div className="flex gap-4 justify-center items-center sm:w-full">
              <ButtonGrid classes="grid-cols-2 justify-center w-full">
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(Overview)}
                  isSelected={category === Overview}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Overview</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(Standings)}
                  isSelected={category === Standings}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Standings</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(AdvSchedule)}
                  isSelected={category === AdvSchedule}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Adv. Schedule</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(AdvStandings)}
                  isSelected={category === AdvStandings}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Adv. Standings</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(ConfTournament)}
                  isSelected={category === ConfTournament}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Conf. Tourney</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(Postseason)}
                  isSelected={category === Postseason}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Natl. Tourney</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  classes="px-3 py-2"
                  onClick={submitPollModal.handleOpenModal}
                >
                  <Text variant="small">Submit Poll</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  classes="px-3 py-2"
                  onClick={collegePollModal.handleOpenModal}
                >
                  <Text variant="small">College Poll</Text>
                </Button>
              </ButtonGrid>
            </div>
            <div className="flex flex-col gap-2 sm:gap-4 items-center">
              {(category === Overview || category === AdvSchedule) && (
                <>
                  <div className="flex justify-center items-center gap-2">
                    <ToggleSwitch
                      onChange={(checked) => {
                        setView(checked ? WeeklyGames : TeamGames);
                        setIsChecked(checked);
                      }}
                      checked={isChecked}
                    />
                    <Text variant="small">Weekly Games</Text>
                  </div>
                  {currentUser?.roleID && currentUser.roleID === AdminRole && (
                    <div className="flex justify-center items-center gap-2">
                      <ToggleSwitch
                        onChange={() => {
                          setResultsOverride((res) => !res);
                        }}
                        checked={resultsOverride}
                      />
                      <Text variant="small">Show Results</Text>
                    </div>
                  )}
                </>
              )}
              <div className="flex items-center gap-2 justify-around sm:flex-col">
                <div className="flex flex-col items-center gap-2 justify-center">
                  {view === TeamGames ? (
                    <>
                      <Text variant="body">Teams</Text>
                      <SelectDropdown
                        options={cbbTeamOptions}
                        placeholder="Select Team..."
                        onChange={selectTeamOption}
                        styles={{
                          control: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isFocused
                              ? "#2d3748"
                              : "#1a202c",
                            borderColor: state.isFocused
                              ? "#4A90E2"
                              : "#4A5568",
                            color: "#ffffff",
                            minWidth: isMobile ? "10rem" : "15rem",
                            maxWidth: "100%",
                            padding: "0.3rem",
                            fontSize: isMobile ? "0.9rem" : "1rem",
                            flexGrow: 1,
                            boxShadow: state.isFocused
                              ? "0 0 0 1px #4A90E2"
                              : "none",
                            borderRadius: "8px",
                            transition: "all 0.2s ease",
                          }),
                          menu: (provided) => ({
                            ...provided,
                            backgroundColor: "#1a202c",
                            borderRadius: "8px",
                          }),
                          menuList: (provided) => ({
                            ...provided,
                            backgroundColor: "#1a202c",
                            padding: "0",
                          }),
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isFocused
                              ? "#2d3748"
                              : "#1a202c",
                            color: "#ffffff",
                            padding: "10px",
                            fontSize: isMobile ? "0.9rem" : "1rem",
                            cursor: "pointer",
                          }),
                          singleValue: (provided) => ({
                            ...provided,
                            color: "#ffffff",
                          }),
                          placeholder: (provided) => ({
                            ...provided,
                            color: "#ffffff",
                          }),
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <Text variant="body">Week</Text>
                      <SelectDropdown
                        value={selectedWeekOption}
                        options={Array.from({ length: 22 }, (_, i) => ({
                          label: `${i + 1}`,
                          value: (i + 1).toString(),
                        }))}
                        placeholder="Select Week..."
                        onChange={(selectedOption) => {
                          const selectedWeek = Number(selectedOption?.value);
                          setSelectedWeek(selectedWeek);
                        }}
                        styles={{
                          control: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isFocused
                              ? "#2d3748"
                              : "#1a202c",
                            borderColor: state.isFocused
                              ? "#4A90E2"
                              : "#4A5568",
                            color: "#ffffff",
                            minWidth: isMobile ? "10rem" : "15rem",
                            maxWidth: "100%",
                            padding: "0.3rem",
                            fontSize: isMobile ? "0.9rem" : "1rem",
                            flexGrow: 1,
                            boxShadow: state.isFocused
                              ? "0 0 0 1px #4A90E2"
                              : "none",
                            borderRadius: "8px",
                            transition: "all 0.2s ease",
                          }),
                          menu: (provided) => ({
                            ...provided,
                            backgroundColor: "#1a202c",
                            borderRadius: "8px",
                          }),
                          menuList: (provided) => ({
                            ...provided,
                            backgroundColor: "#1a202c",
                            padding: "0",
                          }),
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isFocused
                              ? "#2d3748"
                              : "#1a202c",
                            color: "#ffffff",
                            padding: "10px",
                            fontSize: isMobile ? "0.9rem" : "1rem",
                            cursor: "pointer",
                          }),
                          singleValue: (provided) => ({
                            ...provided,
                            color: "#ffffff",
                          }),
                          placeholder: (provided) => ({
                            ...provided,
                            color: "#ffffff",
                          }),
                        }}
                      />
                    </>
                  )}
                </div>
                <div className="flex flex-col items-center gap-2 justify-center">
                  <Text variant="body">Seasons</Text>
                  <SelectDropdown
                    value={selectedSeasonOption}
                    options={FootballSeasons}
                    placeholder="Select Season..."
                    onChange={(selectedOption) => {
                      const selectedSeason = Number(selectedOption?.value);
                      setSelectedSeason(selectedSeason);
                    }}
                    styles={{
                      control: (provided, state) => ({
                        ...provided,
                        backgroundColor: state.isFocused
                          ? "#2d3748"
                          : "#1a202c",
                        borderColor: state.isFocused ? "#4A90E2" : "#4A5568",
                        color: "#ffffff",
                        minWidth: isMobile ? "10.5rem" : "15rem",
                        maxWidth: "100%",
                        padding: "0.3rem",
                        flexGrow: 1,
                        fontSize: isMobile ? "0.9rem" : "1rem",
                        boxShadow: state.isFocused
                          ? "0 0 0 1px #4A90E2"
                          : "none",
                        borderRadius: "8px",
                        transition: "all 0.2s ease",
                      }),
                      menu: (provided) => ({
                        ...provided,
                        backgroundColor: "#1a202c",
                        borderRadius: "8px",
                      }),
                      menuList: (provided) => ({
                        ...provided,
                        backgroundColor: "#1a202c",
                        padding: "0",
                      }),
                      option: (provided, state) => ({
                        ...provided,
                        backgroundColor: state.isFocused
                          ? "#2d3748"
                          : "#1a202c",
                        color: "#ffffff",
                        padding: "10px",
                        fontSize: isMobile ? "0.9rem" : "1rem",
                        cursor: "pointer",
                      }),
                      singleValue: (provided) => ({
                        ...provided,
                        color: "#ffffff",
                      }),
                      placeholder: (provided) => ({
                        ...provided,
                        color: "#ffffff",
                      }),
                    }}
                  />
                </div>
              </div>
              {!isMobile && (
                <div className="flex flex-col items-center gap-2 justify-center">
                  <Text variant="body">Export Day of Week</Text>
                  <SelectDropdown
                    options={bbaExportOptions}
                    placeholder="Select Timeslot..."
                    onChange={handleScheduleExport}
                    isDisabled={view === TeamGames}
                    styles={{
                      control: (provided, state) => ({
                        ...provided,
                        backgroundColor: state.isFocused
                          ? "#2d3748"
                          : "#1a202c",
                        borderColor: state.isFocused ? "#4A90E2" : "#4A5568",
                        color: "#ffffff",
                        minWidth: isMobile ? "10.5rem" : "15rem",
                        maxWidth: "100%",
                        fontSize: isMobile ? "0.9rem" : "1rem",
                        flexGrow: 1,
                        padding: "0.3rem",
                        boxShadow: state.isFocused
                          ? "0 0 0 1px #4A90E2"
                          : "none",
                        borderRadius: "8px",
                        transition: "all 0.2s ease",
                      }),
                      menu: (provided) => ({
                        ...provided,
                        backgroundColor: "#1a202c",
                        borderRadius: "8px",
                      }),
                      menuList: (provided) => ({
                        ...provided,
                        backgroundColor: "#1a202c",
                        padding: "0",
                      }),
                      option: (provided, state) => ({
                        ...provided,
                        backgroundColor: state.isFocused
                          ? "#2d3748"
                          : "#1a202c",
                        color: "#ffffff",
                        padding: "10px",
                        fontSize: isMobile ? "0.9rem" : "1rem",
                        cursor: "pointer",
                      }),
                      singleValue: (provided) => ({
                        ...provided,
                        color: "#ffffff",
                      }),
                      placeholder: (provided) => ({
                        ...provided,
                        color: "#ffffff",
                      }),
                    }}
                  />
                </div>
              )}
            </div>
          </div>
          {category === Standings && (
            <div className="flex flex-col h-full col-span-5">
              <LeagueStandings
                currentUser={currentUser}
                league={league}
                standings={collegeStandingsBySelectedSeason}
                backgroundColor={backgroundColor}
                headerColor={headerColor}
                borderColor={borderColor}
                textColorClass={textColorClass}
                darkerBackgroundColor={darkerBackgroundColor}
                isLoading={isLoading}
              />
            </div>
          )}
          {category === Overview && (
            <div className="flex flex-col pb-4 sm:pb-0 h-full col-span-2 overflow-auto">
              {view === TeamGames && (
                <TeamSchedule
                  team={selectedTeam}
                  Abbr={selectedTeam?.Abbr}
                  category={view}
                  currentUser={currentUser}
                  playerMap={playerMap}
                  teamMap={cbbTeamMap}
                  week={currentWeek}
                  league={league}
                  ts={ts}
                  processedSchedule={processedSchedule}
                  backgroundColor={backgroundColor}
                  headerColor={headerColor}
                  borderColor={borderColor}
                  textColorClass={textColorClass}
                  darkerBackgroundColor={darkerBackgroundColor}
                  isLoading={isLoading}
                />
              )}
              {view === WeeklyGames && (
                <WeeklySchedule
                  team={selectedTeam}
                  Abbr={selectedTeam?.Abbr}
                  category={view}
                  currentUser={currentUser}
                  playerMap={playerMap}
                  teamMap={cbbTeamMap}
                  week={selectedWeek}
                  league={league}
                  ts={ts}
                  processedSchedule={weeklyGames}
                  backgroundColor={backgroundColor}
                  headerColor={headerColor}
                  borderColor={borderColor}
                  textColorClass={textColorClass}
                  darkerBackgroundColor={darkerBackgroundColor}
                  isLoading={isLoading}
                />
              )}
            </div>
          )}
          {category === Overview && (
            <div className="flex flex-col h-full col-span-2 md:col-span-3 lg:col-span-2">
              <TeamStandings
                team={selectedTeam}
                currentUser={currentUser}
                league={league}
                standings={teamStandings}
                backgroundColor={backgroundColor}
                headerColor={headerColor}
                borderColor={borderColor}
                textColorClass={textColorClass}
                darkerBackgroundColor={darkerBackgroundColor}
                isLoading={isLoading}
              />
            </div>
          )}
          {category === ConfTournament && (
            <CBBConferenceTournamentBracket
              games={conferenceTournamentGames}
              standings={
                collegeStandingsBySelectedSeason.length
                  ? collegeStandingsBySelectedSeason
                  : collegeStandingsBySelectedSeason
              }
              season={selectedSeason}
              teamMap={cbbTeamMap}
              defaultConferenceId={selectedTeam?.ConferenceID}
              ts={ts}
              playerMap={playerMap}
              backgroundColor={backgroundColor}
              headerColor={headerColor}
              borderColor={borderColor}
              textColorClass={textColorClass}
            />
          )}
          {category === Postseason && (
            <CBBPostseasonPage
              games={collegeGamesBySelectedSeason}
              teamMap={cbbTeamMap}
              ts={ts}
              playerMap={playerMap}
              backgroundColor={backgroundColor}
              headerColor={headerColor}
              borderColor={borderColor}
              textColorClass={textColorClass}
            />
          )}
          {category === AdvSchedule && (
            <AdvancedSchedule
              team={selectedTeam}
              league={league}
              processedSchedule={collegeGamesBySelectedSeason}
              currentWeek={selectedWeek || 1}
              backgroundColor={backgroundColor}
              headerColor={headerColor}
              borderColor={borderColor}
              textColorClass={textColorClass}
              darkerBackgroundColor={darkerBackgroundColor}
              isLoading={isLoading}
              view={view}
              resultsOverride={resultsOverride}
              currentUser={currentUser}
            />
          )}
          {category === AdvStandings && (
            <AdvancedStandings
              team={selectedTeam}
              league={league}
              backgroundColor={backgroundColor}
              headerColor={headerColor}
              borderColor={borderColor}
              textColorClass={textColorClass}
              darkerBackgroundColor={darkerBackgroundColor}
              isLoading={isLoading}
              view={view}
              selectedSeasonID={selectedSeason - 2020}
              currentUser={currentUser}
            />
          )}
        </div>
      </div>
    </>
  );
};

export const NBASchedulePage = ({ league, ts }: SchedulePageProps) => {
  const { currentUser } = useAuthStore();
  const bbStore = useSimBBAStore();
  const currentWeek = GetCurrentWeek(league, ts);
  const currentSeason = ts.Season;
  const {
    nbaTeam,
    nbaTeams,
    nbaTeamMap,
    proRosterMap,
    nbaTeamOptions,
    allProStandings: allNBAStandings,
    allProGames: allNBAGames,
    proStandingsMapBySeason,
    isLoading,
    ExportBasketballSchedule,
  } = bbStore;

  const [selectedTeam, setSelectedTeam] = useState(nbaTeam);
  const [category, setCategory] = useState(Overview);
  const [view, setView] = useState(TeamGames);
  const [isChecked, setIsChecked] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState(currentWeek ?? 1);
  const [selectedSeason, setSelectedSeason] = useState(currentSeason ?? 2025);
  const [resultsOverride, setResultsOverride] = useState<boolean>(false);
  const bbaExportOptions = useMemo(() => NonFBAExportOptions(), []);
  const selectedWeekOption = useMemo(() => {
    let numVal = selectedWeek.toString();
    return {
      label: numVal,
      value: numVal,
    };
  }, [selectedWeek]);

  const selectedSeasonOption = useMemo(() => {
    let numVal = selectedSeason.toString();
    return {
      label: numVal,
      value: numVal,
    };
  }, [selectedSeason]);

  const selectedSeasonID = useMemo(() => {
    return selectedSeason - 2020;
  }, [selectedSeason]);

  const proGamesBySelectedSeason = useMemo(() => {
    return allNBAGames
      .filter((game) => game.SeasonID === selectedSeasonID)
      .sort(
        (a, b) => a.Week - b.Week || a.MatchOfWeek.localeCompare(b.MatchOfWeek),
      );
  }, [allNBAGames, selectedSeasonID]);

  const proStandingsBySelectedSeason = useMemo(() => {
    return proStandingsMapBySeason?.[selectedSeasonID] ?? [];
  }, [proStandingsMapBySeason, selectedSeasonID]);

  const teamColors = useTeamColors(
    selectedTeam?.ColorOne,
    selectedTeam?.ColorTwo,
    selectedTeam?.ColorThree,
  );

  const { backgroundColor } = useBackgroundColor();
  let headerColor = teamColors.One;
  let borderColor = teamColors.Two;
  const { isMobile } = useResponsive();

  if (isBrightColor(backgroundColor)) {
    [headerColor, borderColor] = [borderColor, headerColor];
  }

  const textColorClass = getTextColorBasedOnBg(backgroundColor);
  const darkerBackgroundColor = darkenColor(backgroundColor, -5);

  const playerMap = useMemo(() => {
    if (!proRosterMap) return {};

    const map: Record<
      number,
      Record<
        number,
        {
          FirstName: string;
          LastName: string;
          Position: string;
          TeamID: number;
          Team: string;
        }
      >
    > = {};

    Object.entries(proRosterMap).forEach(([teamId, roster]) => {
      map[Number(teamId)] = roster.reduce(
        (acc, player) => {
          acc[player.ID] = {
            FirstName: player.FirstName,
            LastName: player.LastName,
            Position: player.Position,
            TeamID: player.TeamID,
            Team: player.Team,
          };
          return acc;
        },
        {} as Record<
          number,
          {
            FirstName: string;
            LastName: string;
            Position: string;
            TeamID: number;
            Team: string;
          }
        >,
      );
    });

    return map;
  }, [proRosterMap]);

  const selectTeamOption = (opts: SingleValue<SelectOption>) => {
    const value = Number(opts?.value);
    const nextTeam = nbaTeamMap ? nbaTeamMap[value] : null;
    setSelectedTeam(nextTeam);
    if (category === Standings) {
      setCategory(Overview);
    }
    if (category === AdvStandings) {
      setCategory(AdvSchedule);
    }
  };

  const { teamStandings, teamSchedule, groupedWeeklyGames } = useMemo(() => {
    return getScheduleNBAData(
      selectedTeam,
      currentWeek,
      selectedWeek,
      selectedSeason,
      league,
      proStandingsBySelectedSeason,
      proGamesBySelectedSeason,
      nbaTeams,
    );
  }, [
    selectedTeam,
    currentWeek,
    selectedWeek,
    selectedSeason,
    league,
    proStandingsBySelectedSeason,
    proGamesBySelectedSeason,
    nbaTeams,
  ]);

  const processedSchedule = useMemo(
    () =>
      processSchedule(
        teamSchedule,
        selectedTeam,
        ts,
        league,
        resultsOverride,
      ).sort((a, b) => {
        if (a.Week !== b.Week) {
          return a.Week - b.Week;
        }
        if (a.GameDay && b.GameDay) {
          return a.GameDay.localeCompare(b.GameDay);
        }
        return 0;
      }),
    [teamSchedule, selectedTeam, ts, league, resultsOverride],
  );

  const weeklyGames = useMemo(() => {
    if (!selectedWeek) return [];
    const gamesForWeek = groupedWeeklyGames[selectedWeek] || [];
    return processWeeklyGames(gamesForWeek, ts, league, resultsOverride);
  }, [groupedWeeklyGames, selectedWeek, ts, league, resultsOverride]);

  const handleScheduleExport = async (opts: any) => {
    const dto = {
      SeasonID: selectedSeason - 2020,
      WeekID: getFBAWeekID(selectedWeek, selectedSeason - 2020),
      Timeslot: opts.value,
    };
    await ExportBasketballSchedule(dto);
  };

  return (
    <>
      <div className="flex flex-col w-full">
        <div className="sm:grid sm:grid-cols-6 md:grid-cols-7 lg:grid-cols-6 sm:gap-4 w-full h-[82vh]">
          <div className="flex flex-col w-full sm:col-span-1 md:col-span-2 lg:col-span-1 items-center gap-4 pb-2">
            <div className="flex gap-4 justify-center items-center sm:w-full">
              <ButtonGrid classes="grid-cols-2 justify-center w-full">
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(Overview)}
                  isSelected={category === Overview}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Overview</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(Standings)}
                  isSelected={category === Standings}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Standings</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(AdvSchedule)}
                  isSelected={category === AdvSchedule}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Adv. Schedule</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(AdvStandings)}
                  isSelected={category === AdvStandings}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Adv. Standings</Text>
                </Button>
                <Button
                  size="md"
                  variant="primary"
                  onClick={() => setCategory(NBAPostseason)}
                  isSelected={category === NBAPostseason}
                  classes="px-3 py-2"
                >
                  <Text variant="small">Postseason</Text>
                </Button>
              </ButtonGrid>
            </div>
            <div className="flex flex-col gap-2 sm:gap-4 items-center">
              {(category === Overview || category === AdvSchedule) && (
                <>
                  <div className="flex justify-center items-center gap-2">
                    <ToggleSwitch
                      onChange={(checked) => {
                        setView(checked ? WeeklyGames : TeamGames);
                        setIsChecked(checked);
                      }}
                      checked={isChecked}
                    />
                    <Text variant="small">Weekly Games</Text>
                  </div>
                  {currentUser?.roleID && currentUser.roleID === AdminRole && (
                    <div className="flex justify-center items-center gap-2">
                      <ToggleSwitch
                        onChange={() => {
                          setResultsOverride((res) => !res);
                        }}
                        checked={resultsOverride}
                      />
                      <Text variant="small">Show Results</Text>
                    </div>
                  )}
                </>
              )}
              <div className="flex items-center gap-2 justify-around sm:flex-col">
                <div className="flex flex-col items-center gap-2 justify-center">
                  {view === TeamGames ? (
                    <>
                      <Text variant="body">Teams</Text>
                      <SelectDropdown
                        options={nbaTeamOptions}
                        placeholder="Select Team..."
                        onChange={selectTeamOption}
                        styles={{
                          control: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isFocused
                              ? "#2d3748"
                              : "#1a202c",
                            borderColor: state.isFocused
                              ? "#4A90E2"
                              : "#4A5568",
                            color: "#ffffff",
                            minWidth: isMobile ? "10rem" : "15rem",
                            maxWidth: "100%",
                            padding: "0.3rem",
                            fontSize: isMobile ? "0.9rem" : "1rem",
                            flexGrow: 1,
                            boxShadow: state.isFocused
                              ? "0 0 0 1px #4A90E2"
                              : "none",
                            borderRadius: "8px",
                            transition: "all 0.2s ease",
                          }),
                          menu: (provided) => ({
                            ...provided,
                            backgroundColor: "#1a202c",
                            borderRadius: "8px",
                          }),
                          menuList: (provided) => ({
                            ...provided,
                            backgroundColor: "#1a202c",
                            padding: "0",
                          }),
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isFocused
                              ? "#2d3748"
                              : "#1a202c",
                            color: "#ffffff",
                            padding: "10px",
                            fontSize: isMobile ? "0.9rem" : "1rem",
                            cursor: "pointer",
                          }),
                          singleValue: (provided) => ({
                            ...provided,
                            color: "#ffffff",
                          }),
                          placeholder: (provided) => ({
                            ...provided,
                            color: "#ffffff",
                          }),
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <Text variant="body">Week</Text>
                      <SelectDropdown
                        value={selectedWeekOption}
                        options={Array.from({ length: 22 }, (_, i) => ({
                          label: `${i + 1}`,
                          value: (i + 1).toString(),
                        }))}
                        placeholder="Select Week..."
                        onChange={(selectedOption) => {
                          const selectedWeek = Number(selectedOption?.value);
                          setSelectedWeek(selectedWeek);
                        }}
                        styles={{
                          control: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isFocused
                              ? "#2d3748"
                              : "#1a202c",
                            borderColor: state.isFocused
                              ? "#4A90E2"
                              : "#4A5568",
                            color: "#ffffff",
                            minWidth: isMobile ? "10rem" : "15rem",
                            maxWidth: "100%",
                            padding: "0.3rem",
                            fontSize: isMobile ? "0.9rem" : "1rem",
                            flexGrow: 1,
                            boxShadow: state.isFocused
                              ? "0 0 0 1px #4A90E2"
                              : "none",
                            borderRadius: "8px",
                            transition: "all 0.2s ease",
                          }),
                          menu: (provided) => ({
                            ...provided,
                            backgroundColor: "#1a202c",
                            borderRadius: "8px",
                          }),
                          menuList: (provided) => ({
                            ...provided,
                            backgroundColor: "#1a202c",
                            padding: "0",
                          }),
                          option: (provided, state) => ({
                            ...provided,
                            backgroundColor: state.isFocused
                              ? "#2d3748"
                              : "#1a202c",
                            color: "#ffffff",
                            padding: "10px",
                            fontSize: isMobile ? "0.9rem" : "1rem",
                            cursor: "pointer",
                          }),
                          singleValue: (provided) => ({
                            ...provided,
                            color: "#ffffff",
                          }),
                          placeholder: (provided) => ({
                            ...provided,
                            color: "#ffffff",
                          }),
                        }}
                      />
                    </>
                  )}
                </div>
                <div className="flex flex-col items-center gap-2 justify-center">
                  <Text variant="body">Seasons</Text>
                  <SelectDropdown
                    value={selectedSeasonOption}
                    options={FootballSeasons}
                    placeholder="Select Season..."
                    onChange={(selectedOption) => {
                      const selectedSeason = Number(selectedOption?.value);
                      setSelectedSeason(selectedSeason);
                    }}
                    styles={{
                      control: (provided, state) => ({
                        ...provided,
                        backgroundColor: state.isFocused
                          ? "#2d3748"
                          : "#1a202c",
                        borderColor: state.isFocused ? "#4A90E2" : "#4A5568",
                        color: "#ffffff",
                        minWidth: isMobile ? "10.5rem" : "15rem",
                        maxWidth: "100%",
                        padding: "0.3rem",
                        flexGrow: 1,
                        fontSize: isMobile ? "0.9rem" : "1rem",
                        boxShadow: state.isFocused
                          ? "0 0 0 1px #4A90E2"
                          : "none",
                        borderRadius: "8px",
                        transition: "all 0.2s ease",
                      }),
                      menu: (provided) => ({
                        ...provided,
                        backgroundColor: "#1a202c",
                        borderRadius: "8px",
                      }),
                      menuList: (provided) => ({
                        ...provided,
                        backgroundColor: "#1a202c",
                        padding: "0",
                      }),
                      option: (provided, state) => ({
                        ...provided,
                        backgroundColor: state.isFocused
                          ? "#2d3748"
                          : "#1a202c",
                        color: "#ffffff",
                        padding: "10px",
                        fontSize: isMobile ? "0.9rem" : "1rem",
                        cursor: "pointer",
                      }),
                      singleValue: (provided) => ({
                        ...provided,
                        color: "#ffffff",
                      }),
                      placeholder: (provided) => ({
                        ...provided,
                        color: "#ffffff",
                      }),
                    }}
                  />
                </div>
              </div>
              {!isMobile && (
                <div className="flex flex-col items-center gap-2 justify-center">
                  <Text variant="body">Export Day of Week</Text>
                  <SelectDropdown
                    options={bbaExportOptions}
                    placeholder="Select Timeslot..."
                    onChange={handleScheduleExport}
                    isDisabled={view === TeamGames}
                    styles={{
                      control: (provided, state) => ({
                        ...provided,
                        backgroundColor: state.isFocused
                          ? "#2d3748"
                          : "#1a202c",
                        borderColor: state.isFocused ? "#4A90E2" : "#4A5568",
                        color: "#ffffff",
                        minWidth: isMobile ? "10.5rem" : "15rem",
                        maxWidth: "100%",
                        fontSize: isMobile ? "0.9rem" : "1rem",
                        flexGrow: 1,
                        padding: "0.3rem",
                        boxShadow: state.isFocused
                          ? "0 0 0 1px #4A90E2"
                          : "none",
                        borderRadius: "8px",
                        transition: "all 0.2s ease",
                      }),
                      menu: (provided) => ({
                        ...provided,
                        backgroundColor: "#1a202c",
                        borderRadius: "8px",
                      }),
                      menuList: (provided) => ({
                        ...provided,
                        backgroundColor: "#1a202c",
                        padding: "0",
                      }),
                      option: (provided, state) => ({
                        ...provided,
                        backgroundColor: state.isFocused
                          ? "#2d3748"
                          : "#1a202c",
                        color: "#ffffff",
                        padding: "10px",
                        fontSize: isMobile ? "0.9rem" : "1rem",
                        cursor: "pointer",
                      }),
                      singleValue: (provided) => ({
                        ...provided,
                        color: "#ffffff",
                      }),
                      placeholder: (provided) => ({
                        ...provided,
                        color: "#ffffff",
                      }),
                    }}
                  />
                </div>
              )}
            </div>
          </div>
          {category === Standings && (
            <div className="flex flex-col h-full col-span-5">
              <LeagueStandings
                currentUser={currentUser}
                league={league}
                standings={proStandingsBySelectedSeason}
                backgroundColor={backgroundColor}
                headerColor={headerColor}
                borderColor={borderColor}
                textColorClass={textColorClass}
                darkerBackgroundColor={darkerBackgroundColor}
                isLoading={isLoading}
              />
            </div>
          )}
          {category === Overview && (
            <div className="flex flex-col pb-4 sm:pb-0 h-full col-span-2 overflow-auto">
              {view === TeamGames && (
                <TeamSchedule
                  team={selectedTeam}
                  Abbr={selectedTeam?.Abbr}
                  category={view}
                  currentUser={currentUser}
                  playerMap={playerMap}
                  teamMap={nbaTeamMap}
                  week={currentWeek}
                  league={league}
                  ts={ts}
                  processedSchedule={processedSchedule}
                  backgroundColor={backgroundColor}
                  headerColor={headerColor}
                  borderColor={borderColor}
                  textColorClass={textColorClass}
                  darkerBackgroundColor={darkerBackgroundColor}
                  isLoading={isLoading}
                />
              )}
              {view === WeeklyGames && (
                <WeeklySchedule
                  team={selectedTeam}
                  Abbr={selectedTeam?.Abbr}
                  category={view}
                  currentUser={currentUser}
                  playerMap={playerMap}
                  teamMap={nbaTeamMap}
                  week={selectedWeek}
                  league={league}
                  ts={ts}
                  processedSchedule={weeklyGames}
                  backgroundColor={backgroundColor}
                  headerColor={headerColor}
                  borderColor={borderColor}
                  textColorClass={textColorClass}
                  darkerBackgroundColor={darkerBackgroundColor}
                  isLoading={isLoading}
                />
              )}
            </div>
          )}
          {category === Overview && (
            <div className="flex flex-col h-full col-span-2 md:col-span-3 lg:col-span-2">
              <TeamStandings
                team={selectedTeam}
                currentUser={currentUser}
                league={league}
                standings={teamStandings}
                backgroundColor={backgroundColor}
                headerColor={headerColor}
                borderColor={borderColor}
                textColorClass={textColorClass}
                darkerBackgroundColor={darkerBackgroundColor}
                isLoading={isLoading}
              />
            </div>
          )}
          {category === NBAPostseason && (
            <NBAPostseasonPage
              games={proGamesBySelectedSeason}
              teamMap={nbaTeamMap}
              ts={ts}
              playerMap={playerMap}
              backgroundColor={backgroundColor}
              headerColor={headerColor}
              borderColor={borderColor}
              textColorClass={textColorClass}
            />
          )}
          {category === AdvSchedule && (
            <AdvancedSchedule
              team={selectedTeam}
              league={league}
              processedSchedule={proGamesBySelectedSeason}
              currentWeek={selectedWeek || 1}
              backgroundColor={backgroundColor}
              headerColor={headerColor}
              borderColor={borderColor}
              textColorClass={textColorClass}
              darkerBackgroundColor={darkerBackgroundColor}
              isLoading={isLoading}
              view={view}
              resultsOverride={resultsOverride}
              currentUser={currentUser}
            />
          )}
          {category === AdvStandings && (
            <AdvancedStandings
              team={selectedTeam}
              league={league}
              backgroundColor={backgroundColor}
              headerColor={headerColor}
              borderColor={borderColor}
              textColorClass={textColorClass}
              darkerBackgroundColor={darkerBackgroundColor}
              isLoading={isLoading}
              view={view}
              selectedSeasonID={selectedSeason - 2020}
              currentUser={currentUser}
            />
          )}
        </div>
      </div>
    </>
  );
};

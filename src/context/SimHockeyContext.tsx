import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuthStore } from "./AuthContext";
import { BootstrapService } from "../_services/bootstrapService";
import { useWebSockets } from "../_hooks/useWebsockets";
import {
  CollegeTeam,
  Notification,
  ProfessionalTeam,
  CollegeStandings,
  CollegePlayer,
  Croot,
  RecruitingTeamProfile,
  NewsLog,
  CollegeGame,
  ProfessionalStandings,
  ProfessionalPlayer,
  ProCapsheet,
  ProfessionalGame,
  ProTeamRequest,
  Timestamp,
  CollegeLineup,
  CollegeShootoutLineup,
  ProfessionalLineup,
  ProfessionalShootoutLineup,
  RecruitPlayerProfile,
  FaceDataResponse,
  ProContract,
  ExtensionOffer,
  UpdateRecruitingBoardDTO,
  FreeAgencyOffer,
  WaiverOffer,
  FreeAgencyOfferDTO,
  WaiverOfferDTO,
  CollegePlayerGameStats,
  CollegePlayerSeasonStats,
  CollegeTeamGameStats,
  CollegeTeamSeasonStats,
  ProfessionalPlayerGameStats,
  ProfessionalPlayerSeasonStats,
  ProfessionalTeamGameStats,
  ProfessionalTeamSeasonStats,
  SearchStatsResponse,
  TradeProposal,
  TradePreferences,
  DraftPick,
  CollegeGameplan,
  ProGameplan,
  CollegePollOfficial,
  CollegePollSubmission,
  TransferPortalProfile,
  CollegePromise,
  DraftablePlayer,
  ProDraftPageResponse,
  ProWarRoom,
  ScoutingProfile,
  HistoricCollegePlayer,
  RetiredPlayer,
  HockeyInvitational,
  HockeyInvitationalRequest,
  CHLGameRequest,
  Arena,
} from "../models/hockeyModels";
import { TeamService } from "../_services/teamService";
import {
  Coach,
  GM,
  Marketing,
  Owner,
  Scout,
  SEASON_VIEW,
  SimCHL,
  SimHCK,
  SimPHL,
} from "../_constants/constants";
import { exportToCsv } from "../_utility/csvExport";
import {
  getOverallGrade,
  getHockeyAttributeGrade,
  getGradeValue,
} from "../components/Draft/common/draftHelpers";
import { hck_ws } from "../_constants/urls";
import { PlayerService } from "../_services/playerService";
import { GameplanService } from "../_services/gameplanService";
import { useSnackbar } from "notistack";
import { RecruitService } from "../_services/recruitService";
import { FreeAgencyService } from "../_services/freeAgencyService";
import { StatsService } from "../_services/statsService";
import { GenerateNumberFromRange } from "../_helper/utilHelper";
import { TradeService } from "../_services/tradeService";
import { CollegePollService } from "../_services/collegePollService";
import FBAScheduleService from "../_services/scheduleService";
import { TransferPortalService } from "../_services/transferPortalService";
import { DraftService } from "../_services/draftService";
import { notificationService } from "../_services/notificationService";

// ✅ Define the context props
interface SimHCKContextProps {
  hck_Timestamp: Timestamp | null;
  isLoading: boolean;
  chlTeam: CollegeTeam | null;
  phlTeam: ProfessionalTeam | null;
  chlTeams: CollegeTeam[];
  chlTeamMap: Record<number, CollegeTeam>;
  chlTeamOptions: { label: string; value: string }[];
  chlConferenceOptions: { label: string; value: string }[];
  hockeyInvitationals: HockeyInvitational[];
  hockeyInvitationalRequests: HockeyInvitationalRequest[];
  chlGameRequests: CHLGameRequest[];
  allCHLStandings: CollegeStandings[];
  currentCHLStandings: CollegeStandings[];
  chlStandingsMap: Record<number, CollegeStandings>;
  historicCollegePlayers: CollegePlayer[];
  retiredProPlayers: ProfessionalPlayer[];
  chlRosterMap: Record<number, CollegePlayer[]>;
  chlPlayerMap: Record<number, CollegePlayer>;
  chlGameplan: CollegeGameplan;
  chlLineupsMap: Record<number, CollegeLineup[]>;
  chlLineups: CollegeLineup[];
  chlShootoutLineupsMap: Record<number, CollegeShootoutLineup>;
  chlShootoutLineup: CollegeShootoutLineup;
  phlGameplan: ProGameplan;
  chlGameplanMap: Record<number, CollegeGameplan>;
  phlGameplanMap: Record<number, ProGameplan>;
  phlLineupsMap: Record<number, ProfessionalLineup[]>;
  phlShootoutLineupsMap: Record<number, ProfessionalShootoutLineup>;
  phlLineups: ProfessionalLineup[];
  phlShootoutLineup: ProfessionalShootoutLineup;
  recruits: Croot[]; // Replace with a more specific type if available
  recruitProfiles: RecruitPlayerProfile[];
  teamProfileMap: Record<number, RecruitingTeamProfile>;
  portalPlayers: CollegePlayer[]; // Replace with a more specific type if available
  collegeInjuryReport: CollegePlayer[];
  collegeNews: NewsLog[];
  collegePolls: CollegePollOfficial[];
  collegePollSubmission: CollegePollSubmission;
  allCollegeGames: CollegeGame[];
  currentCollegeSeasonGames: CollegeGame[];
  collegeTeamsGames: CollegeGame[];
  collegeNotifications: Notification[];
  phlTeams: ProfessionalTeam[];
  phlTeamOptions: { label: string; value: string }[];
  phlTeamMap: Record<number, ProfessionalTeam>;
  phlConferenceOptions: { label: string; value: string }[];
  allProStandings: ProfessionalStandings[];
  currentProStandings: ProfessionalStandings[];
  proStandingsMap: Record<number, ProfessionalStandings>;
  proRosterMap: Record<number, ProfessionalPlayer[]>;
  affiliatePlayers: ProfessionalPlayer[];
  freeAgentOffers: FreeAgencyOffer[];
  waiverOffers: WaiverOffer[];
  capsheetMap: Record<number, ProCapsheet>;
  proInjuryReport: ProfessionalPlayer[];
  proNews: NewsLog[];
  allProGames: ProfessionalGame[];
  currentProSeasonGames: ProfessionalGame[];
  proTeamsGames: ProfessionalGame[];
  proNotifications: Notification[];
  topCHLGoals: CollegePlayer[];
  topCHLAssists: CollegePlayer[];
  topCHLSaves: CollegePlayer[];
  topPHLGoals: ProfessionalPlayer[];
  topPHLAssists: ProfessionalPlayer[];
  topPHLSaves: ProfessionalPlayer[];
  tradeProposalsMap: Record<number, TradeProposal[]>;
  tradePreferencesMap: Record<number, TradePreferences>;
  transferPortalProfiles: TransferPortalProfile[];
  teamTransferPortalProfiles: TransferPortalProfile[];
  collegePromises: CollegePromise[];
  collegePromiseMap: Record<number, CollegePromise>;
  transferProfileMapByPlayerID: Record<number, TransferPortalProfile[]>;
  addTransferPlayerToBoard: (dto: any) => Promise<void>;
  removeTransferPlayerFromBoard: (dto: any) => Promise<void>;
  saveTransferPortalBoard: () => Promise<void>;
  createPromise: (dto: any) => Promise<void>;
  cancelPromise: (dto: any) => Promise<void>;
  exportTransferPortalPlayers: () => Promise<void>;
  updatePointsOnRecruit: (id: number, name: string, points: number) => void;
  removeUserfromCHLTeamCall: (teamID: number) => Promise<void>;
  removeUserfromPHLTeamCall: (request: ProTeamRequest) => Promise<void>;
  addUserToCHLTeam: (teamID: number, user: string) => void;
  addUserToPHLTeam: (teamID: number, user: string, role: string) => void;
  cutCHLPlayer: (playerID: number, teamID: number) => Promise<void>;
  cutPHLPlayer: (playerID: number, teamID: number) => Promise<void>;
  placeCHLPlayerOnInjuryReserve: (
    playerID: number,
    teamID: number,
  ) => Promise<void>;
  placePHLPlayerOnInjuryReserve: (
    playerID: number,
    teamID: number,
  ) => Promise<void>;
  affiliatePlayer: (playerID: number, teamID: number) => Promise<void>;
  redshirtPlayer: (playerID: number, teamID: number) => Promise<void>;
  updateCHLRosterMap: (newMap: Record<number, CollegePlayer[]>) => void;
  updateProRosterMap: (newMap: Record<number, ProfessionalPlayer[]>) => void;
  saveCHLGameplan: (dto: any) => Promise<void>;
  saveCHLAIGameplan: (dto: any) => Promise<void>;
  savePHLGameplan: (dto: any) => Promise<void>;
  savePHLAIGameplan: (dto: any) => Promise<void>;
  addRecruitToBoard: (dto: any) => Promise<void>;
  toggleScholarship: (dto: any) => Promise<void>;
  removeRecruitFromBoard: (dto: any) => Promise<void>;
  scoutCrootAttribute: (dto: any) => Promise<void>;
  updatePointsOnPortalPlayer: (
    id: number,
    name: string,
    points: number,
  ) => void;
  scoutPortalAttribute: (dto: any) => Promise<void>;
  SaveFreeAgencyOffer: (dto: any) => Promise<void>;
  CancelFreeAgencyOffer: (dto: any) => Promise<void>;
  SaveWaiverWireOffer: (dto: any) => Promise<void>;
  CancelWaiverWireOffer: (dto: any) => Promise<void>;
  SaveExtensionOffer: (dto: any) => Promise<void>;
  CancelExtensionOffer: (dto: any) => Promise<void>;
  SaveRecruitingBoard: () => Promise<void>;
  SaveAIRecruitingSettings: (dto: UpdateRecruitingBoardDTO) => Promise<void>;
  SearchHockeyStats: (dto: any) => Promise<void>;
  ExportHockeyStats: (dto: any) => Promise<void>;
  ExportHockeySchedule: (dto: any) => Promise<void>;
  ExportHCKRoster: (
    teamID: number,
    isPro: boolean,
    teamName: string,
  ) => Promise<void>;
  ExportCHLRecruits: () => Promise<void>;
  ExportPlayByPlay: (dto: any) => Promise<void>;
  proposeTrade: (dto: TradeProposal) => Promise<void>;
  acceptTrade: (dto: TradeProposal) => Promise<void>;
  rejectTrade: (dto: TradeProposal) => Promise<void>;
  cancelTrade: (dto: TradeProposal) => Promise<void>;
  syncAcceptedTrade: (dto: TradeProposal) => Promise<void>;
  vetoTrade: (dto: TradeProposal) => Promise<void>;
  PlacePHLPlayerOnTradeBlock: (
    playerID: number,
    teamID: number,
  ) => Promise<void>;
  submitCollegePoll: (dto: any) => Promise<void>;
  getBootstrapStatsData: () => Promise<void>;
  getBootstrapNewsData: () => Promise<void>;
  toggleNotificationAsRead: (
    notificationID: number,
    isPro: boolean,
  ) => Promise<void>;
  deleteNotification: (notificationID: number, isPro: boolean) => Promise<void>;

  playerFaces: {
    [key: number]: FaceDataResponse;
  };
  proContractMap: Record<number, ProContract> | null;
  proExtensionMap: Record<number, ExtensionOffer> | null;
  chlPlayerGameStatsMap: Record<number, CollegePlayerGameStats[]>;
  chlPlayerSeasonStatsMap: Record<number, CollegePlayerSeasonStats[]>;
  chlTeamGameStatsMap: Record<number, CollegeTeamGameStats[]>;
  chlTeamSeasonStatsMap: Record<number, CollegeTeamSeasonStats[]>;
  phlPlayerGameStatsMap: Record<number, ProfessionalPlayerGameStats[]>;
  phlPlayerSeasonStatsMap: Record<number, ProfessionalPlayerSeasonStats[]>;
  phlTeamGameStatsMap: Record<number, ProfessionalTeamGameStats[]>;
  phlTeamSeasonStatsMap: Record<number, ProfessionalTeamSeasonStats[]>;
  phlDraftPicks: Record<number, DraftPick[]>; // MAP BY TEAM ID
  phlDraftPickMap: Record<number, DraftPick[]>; // FOR DRAFT PAGE
  individualDraftPickMap: Record<number, DraftPick>;
  proPlayerMap: Record<number, ProfessionalPlayer>;
  collegeGamesMapBySeason: Record<number, CollegeGame[]>;
  proGamesMapBySeason: Record<number, ProfessionalGame[]>;
  collegePollsBySeason: Record<number, CollegePollOfficial[]>;
  collegeStandingsMapBySeason: Record<number, CollegeStandings[]>;
  proStandingsMapBySeason: Record<number, ProfessionalStandings[]>;
  proDraftablePlayers: DraftablePlayer[];
  proWarRoom: Record<number, ProWarRoom | null>;
  proScoutingProfile: Record<number, ScoutingProfile | null>;
  phlScoutProfiles: ScoutingProfile[];
  phlAllDraftPicks: DraftPick[];
  arenas: Arena[];
  arenaMap: Record<number, Arena>;
  getBootstrapDraftData: () => Promise<DraftPick[]>;
  getBootstrapScheduleData: () => Promise<void>;
  getBootstrapLineupData: () => Promise<void>;
  addPlayerToScoutBoard: (dto: any, playerData?: any) => Promise<void>;
  revealScoutingAttribute: (dto: any) => Promise<void>;
  removePlayerFromScoutBoard: (id: number) => Promise<void>;
  exportDraftPicks: (dto: any) => Promise<void>;
  bringUpCollegePlayer: (draftPickID: number) => Promise<void>;
  exportPHLDraftees: () => Promise<void>;
  exportPHLFreeAgents: () => Promise<void>;
}

// ✅ Default context value
const defaultContext: SimHCKContextProps = {
  hck_Timestamp: null,
  isLoading: true,
  chlTeam: null,
  phlTeam: null,
  chlTeams: [],
  chlTeamMap: {},
  chlTeamOptions: [],
  chlConferenceOptions: [],
  allCHLStandings: [],
  currentCHLStandings: [],
  chlStandingsMap: {},
  chlRosterMap: {},
  chlPlayerMap: {},
  chlGameplan: {} as CollegeGameplan,
  chlGameplanMap: {},
  chlLineupsMap: {},
  chlShootoutLineupsMap: {},
  chlLineups: [],
  chlShootoutLineup: {} as CollegeShootoutLineup,
  phlGameplan: {} as ProGameplan,
  phlGameplanMap: {},
  phlLineupsMap: {},
  phlShootoutLineupsMap: {},
  phlLineups: [],
  phlShootoutLineup: {} as ProfessionalShootoutLineup,
  recruits: [],
  recruitProfiles: [],
  teamProfileMap: {},
  portalPlayers: [],
  collegeInjuryReport: [],
  collegeNews: [],
  allCollegeGames: [],
  currentCollegeSeasonGames: [],
  collegeTeamsGames: [],
  collegeNotifications: [],
  phlTeams: [],
  phlTeamOptions: [],
  phlTeamMap: {},
  phlConferenceOptions: [],
  allProStandings: [],
  currentProStandings: [],
  proStandingsMap: {},
  proRosterMap: {},
  affiliatePlayers: [],
  freeAgentOffers: [],
  waiverOffers: [],
  capsheetMap: {},
  proInjuryReport: [],
  proNews: [],
  allProGames: [],
  currentProSeasonGames: [],
  proTeamsGames: [],
  proNotifications: [],
  tradeProposalsMap: {},
  tradePreferencesMap: {},
  phlDraftPicks: {},
  phlDraftPickMap: {},
  collegePolls: [],
  collegePollSubmission: {} as CollegePollSubmission,
  transferPortalProfiles: [],
  collegePromises: [],
  collegePromiseMap: {},
  teamTransferPortalProfiles: [],
  transferProfileMapByPlayerID: {},
  hockeyInvitationals: [],
  hockeyInvitationalRequests: [],
  chlGameRequests: [],
  historicCollegePlayers: [],
  retiredProPlayers: [],
  addTransferPlayerToBoard: async () => {},
  removeTransferPlayerFromBoard: async () => {},
  saveTransferPortalBoard: async () => {},
  createPromise: async () => {},
  cancelPromise: async () => {},
  exportTransferPortalPlayers: async () => {},
  removeUserfromCHLTeamCall: async () => {},
  removeUserfromPHLTeamCall: async () => {},
  addUserToCHLTeam: () => {},
  addUserToPHLTeam: () => {},
  cutCHLPlayer: async () => {},
  cutPHLPlayer: async () => {},
  placeCHLPlayerOnInjuryReserve: async () => {},
  placePHLPlayerOnInjuryReserve: async () => {},
  affiliatePlayer: async () => {},
  redshirtPlayer: async () => {},
  updateCHLRosterMap: () => {},
  updateProRosterMap: () => {},
  saveCHLGameplan: async () => {},
  savePHLGameplan: async () => {},
  saveCHLAIGameplan: async () => {},
  savePHLAIGameplan: async () => {},
  addRecruitToBoard: async () => {},
  removeRecruitFromBoard: async () => {},
  updatePointsOnRecruit: () => {},
  toggleScholarship: async () => {},
  scoutCrootAttribute: async () => {},
  SaveRecruitingBoard: async () => {},
  SaveAIRecruitingSettings: async () => {},
  SaveFreeAgencyOffer: async () => {},
  CancelFreeAgencyOffer: async () => {},
  SaveWaiverWireOffer: async () => {},
  CancelWaiverWireOffer: async () => {},
  SaveExtensionOffer: async () => {},
  CancelExtensionOffer: async () => {},
  SearchHockeyStats: async () => {},
  ExportHockeyStats: async () => {},
  ExportHCKRoster: async () => {},
  ExportCHLRecruits: async () => {},
  ExportHockeySchedule: async () => {},
  ExportPlayByPlay: async () => {},
  PlacePHLPlayerOnTradeBlock: async () => {},
  proposeTrade: async () => {},
  acceptTrade: async () => {},
  rejectTrade: async () => {},
  cancelTrade: async () => {},
  syncAcceptedTrade: async () => {},
  vetoTrade: async () => {},
  submitCollegePoll: async () => {},
  getBootstrapNewsData: async () => {},
  updatePointsOnPortalPlayer: () => {},
  scoutPortalAttribute: async () => {},
  topCHLGoals: [],
  topCHLAssists: [],
  topCHLSaves: [],
  topPHLGoals: [],
  topPHLAssists: [],
  topPHLSaves: [],
  playerFaces: {},
  proContractMap: {},
  proExtensionMap: {},
  chlPlayerGameStatsMap: {},
  chlPlayerSeasonStatsMap: {},
  chlTeamGameStatsMap: {},
  chlTeamSeasonStatsMap: {},
  phlPlayerGameStatsMap: {},
  phlPlayerSeasonStatsMap: {},
  phlTeamGameStatsMap: {},
  phlTeamSeasonStatsMap: {},
  individualDraftPickMap: {},
  proPlayerMap: {},
  collegeGamesMapBySeason: {},
  proGamesMapBySeason: {},
  collegePollsBySeason: {},
  collegeStandingsMapBySeason: {},
  proStandingsMapBySeason: {},
  proDraftablePlayers: [],
  proWarRoom: {},
  proScoutingProfile: {},
  phlScoutProfiles: [],
  phlAllDraftPicks: [],
  arenas: [],
  arenaMap: {},
  getBootstrapDraftData: async () => [],
  getBootstrapStatsData: async () => {},
  getBootstrapScheduleData: async () => {},
  getBootstrapLineupData: async () => {},
  addPlayerToScoutBoard: async () => {},
  revealScoutingAttribute: async () => {},
  removePlayerFromScoutBoard: async () => {},
  exportDraftPicks: async () => {},
  bringUpCollegePlayer: async () => {},
  toggleNotificationAsRead: async () => {},
  deleteNotification: async () => {},
  exportPHLDraftees: async () => {},
  exportPHLFreeAgents: async () => {},
};

// ✅ Create the context
export const SimHCKContext = createContext<SimHCKContextProps>(defaultContext);

// ✅ Define the provider props
interface SimHCKProviderProps {
  children: ReactNode;
}

export const SimHCKProvider: React.FC<SimHCKProviderProps> = ({ children }) => {
  const { enqueueSnackbar } = useSnackbar();
  const { currentUser } = useAuthStore();
  const { hck_Timestamp, setHCK_Timestamp } = useWebSockets(hck_ws, SimHCK);
  const isFetching = useRef(false);
  const scheduleService = new FBAScheduleService();

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [recruitingLoading, setRecruitingLoading] = useState<boolean>(false);
  const [transferPortalLoading, setTransferPortalLoading] =
    useState<boolean>(false);
  const [freeAgencyLoading, setFreeAgencyLoading] = useState<boolean>(false);
  const [chlTeam, setCHLTeam] = useState<CollegeTeam | null>(null); // College Hockey
  const [phlTeam, setPHLTeam] = useState<ProfessionalTeam | null>(null); // Pro Hockey
  const [chlTeams, setCHLTeams] = useState<CollegeTeam[]>([]);
  const [chlTeamMap, setCHLTeamMap] = useState<Record<number, CollegeTeam>>({});
  const [chlTeamOptions, setCHLTeamOptions] = useState<
    { label: string; value: string }[]
  >([]);
  const [chlConferenceOptions, setCHLConferenceOptions] = useState<
    { label: string; value: string }[]
  >([]);
  const [allCHLStandings, setAllCHLStandings] = useState<CollegeStandings[]>(
    [],
  );
  const [chlRosterMap, setCHLRosterMap] = useState<
    Record<number, CollegePlayer[]>
  >({});
  const [chlGameplanMap, setCHLGameplanMap] = useState<
    Record<number, CollegeGameplan>
  >({});
  const [chlLineups, setCHLLineups] = useState<CollegeLineup[]>([]);
  const [chlShootoutLineup, setCHLShootoutLineup] =
    useState<CollegeShootoutLineup>({} as CollegeShootoutLineup);
  const [phlGameplanMap, setPHLGameplanMap] = useState<
    Record<number, ProGameplan>
  >({});
  const [phlLineups, setPHLLineups] = useState<ProfessionalLineup[]>([]);
  const [phlShootoutLineup, setPHLShootoutLineup] =
    useState<CollegeShootoutLineup>({} as ProfessionalShootoutLineup);
  const [recruits, setRecruits] = useState<Croot[]>([]);
  const [proDraftablePlayers, setProDraftablePlayers] = useState<
    DraftablePlayer[]
  >([]);
  const [historicCollegePlayers, setHistoricCollegePlayers] = useState<
    CollegePlayer[]
  >([]);
  const [retiredProPlayers, setRetiredPlayers] = useState<ProfessionalPlayer[]>(
    [],
  );
  const [proWarRoom, setProWarRoom] = useState<
    Record<number, ProWarRoom | null>
  >({});
  const [proScoutingProfile, setProScoutingProfile] = useState<
    Record<number, ScoutingProfile | null>
  >({});
  const [recruitProfiles, setRecruitProfiles] = useState<
    RecruitPlayerProfile[]
  >([]);
  const [teamProfileMap, setTeamProfileMap] = useState<
    Record<number, RecruitingTeamProfile>
  >({});
  const [portalPlayers, setPortalPlayers] = useState<CollegePlayer[]>([]);
  const [collegeInjuryReport, setCollegeInjuryReport] = useState<
    CollegePlayer[]
  >([]);
  const [collegeNews, setCollegeNews] = useState<NewsLog[]>([]);
  const [allCollegeGames, setAllCollegeGames] = useState<CollegeGame[]>([]);
  const [collegeNotifications, setCollegeNotifications] = useState<
    Notification[]
  >([]);
  // Pro
  const [phlTeams, setProTeams] = useState<ProfessionalTeam[]>([]);
  const [phlTeamOptions, setProTeamOptions] = useState<
    { label: string; value: string }[]
  >([]);
  const [phlTeamMap, setProTeamMap] = useState<
    Record<number, ProfessionalTeam>
  >({});
  const [phlConferenceOptions, setProConferenceOptions] = useState<
    { label: string; value: string }[]
  >([]);
  const [allProStandings, setAllProStandings] = useState<
    ProfessionalStandings[]
  >([]);
  const [proRosterMap, setProRosterMap] = useState<
    Record<number, ProfessionalPlayer[]>
  >({});
  const [freeAgentOffers, setFreeAgentOffers] = useState<FreeAgencyOffer[]>([]);
  const [waiverOffers, setWaiverOffers] = useState<WaiverOffer[]>([]);
  const [capsheetMap, setCapsheetMap] = useState<Record<number, ProCapsheet>>(
    {},
  );
  const [proInjuryReport, setProInjuryReport] = useState<ProfessionalPlayer[]>(
    [],
  );
  const [affiliatePlayers, setAffiliatePlayers] = useState<
    ProfessionalPlayer[]
  >([]);
  const [proNews, setProNews] = useState<NewsLog[]>([]);
  const [allProGames, setAllProGames] = useState<ProfessionalGame[]>([]);
  const [proNotifications, setProNotifications] = useState<Notification[]>([]);
  const [playerFaces, setPlayerFaces] = useState<{
    [key: number]: FaceDataResponse;
  }>({});
  const [proContractMap, setProContractMap] = useState<Record<
    number,
    ProContract
  > | null>({});
  const [proExtensionMap, setProExtensionMap] = useState<Record<
    number,
    ExtensionOffer
  > | null>({});
  const [transferPortalProfiles, setTransferPortalProfiles] = useState<
    TransferPortalProfile[]
  >([]);
  const [collegePromises, setCollegePromises] = useState<CollegePromise[]>([]);

  /*
  collegePolls: [],
  collegePollSubmission: {} as CollegePollSubmission,
  */
  const [collegePolls, setCollegePolls] = useState<CollegePollOfficial[]>([]);
  const [collegePollSubmission, setCollegePollSubmission] =
    useState<CollegePollSubmission>({} as CollegePollSubmission);

  const [topCHLGoals, setTopCHLGoals] = useState<CollegePlayer[]>([]);
  const [topCHLAssists, setTopCHLAssists] = useState<CollegePlayer[]>([]);
  const [topCHLSaves, setTopCHLSaves] = useState<CollegePlayer[]>([]);
  const [topPHLGoals, setTopPHLGoals] = useState<ProfessionalPlayer[]>([]);
  const [topPHLAssists, setTopPHLAssists] = useState<ProfessionalPlayer[]>([]);
  const [topPHLSaves, setTopPHLSaves] = useState<ProfessionalPlayer[]>([]);
  const [hockeyInvitationals, setHockeyInvitationals] = useState<
    HockeyInvitational[]
  >([]);
  const [hockeyInvitationalRequests, setHockeyInvitationalRequests] = useState<
    HockeyInvitationalRequest[]
  >([]);
  const [chlGameRequests, setChlGameRequests] = useState<CHLGameRequest[]>([]);
  const [chlLineupsMap, setChlLineupsMap] = useState<
    Record<number, CollegeLineup[]>
  >({});
  const [chlShootoutLineupsMap, setChlShootoutLineupsMap] = useState<
    Record<number, CollegeShootoutLineup>
  >({});
  const [phlLineupsMap, setPhlLineupsMap] = useState<
    Record<number, ProfessionalLineup[]>
  >({});
  const [phlShootoutLineupsMap, setPhlShootoutLineupsMap] = useState<
    Record<number, ProfessionalShootoutLineup>
  >({});
  const [chlPlayerGameStatsMap, setChlPlayerGameStatsMap] = useState<
    Record<number, CollegePlayerGameStats[]>
  >({});
  const [chlPlayerSeasonStatsMap, setChlPlayerSeasonStats] = useState<
    Record<number, CollegePlayerSeasonStats[]>
  >({});
  const [chlTeamGameStatsMap, setChlTeamGameStats] = useState<
    Record<number, CollegeTeamGameStats[]>
  >({});
  const [chlTeamSeasonStatsMap, setChlTeamSeasonStats] = useState<
    Record<number, CollegeTeamSeasonStats[]>
  >({});
  const [phlPlayerGameStatsMap, setPhlPlayerGameStats] = useState<
    Record<number, ProfessionalPlayerGameStats[]>
  >({});
  const [phlPlayerSeasonStatsMap, setPhlPlayerSeasonStats] = useState<
    Record<number, ProfessionalPlayerSeasonStats[]>
  >({});
  const [phlTeamGameStatsMap, setPhlTeamGameStats] = useState<
    Record<number, ProfessionalTeamGameStats[]>
  >({});
  const [phlTeamSeasonStatsMap, setPhlTeamSeasonStats] = useState<
    Record<number, ProfessionalTeamSeasonStats[]>
  >({});
  const [tradeProposalsMap, setTradeProposalsMap] = useState<
    Record<number, TradeProposal[]>
  >({});
  const [tradePreferencesMap, setTradePreferencesMap] = useState<
    Record<number, TradePreferences>
  >({});
  const [phlDraftPicks, setPHLDraftPicks] = useState<
    Record<number, DraftPick[]>
  >({});
  const [phlScoutProfiles, setPhlScoutProfiles] = useState<ScoutingProfile[]>(
    [],
  );
  const [phlDraftPickMap, setPhlDraftPickMap] = useState<
    Record<number, DraftPick[]>
  >({});
  const [arenas, setArenas] = useState<Arena[]>([]);

  const arenaMap = useMemo(() => {
    const map: Record<number, Arena> = {};
    for (let i = 0; i < arenas.length; i++) {
      const arena = arenas[i];
      map[arena.ID] = arena;
    }
    return map;
  }, [arenas]);

  const chlGameplan = useMemo(() => {
    if (!chlTeam) return {} as CollegeGameplan;
    return chlGameplanMap[chlTeam.ID];
  }, [chlTeam, chlGameplanMap]);

  const phlGameplan = useMemo(() => {
    if (!phlTeam) return {} as ProGameplan;
    return phlGameplanMap[phlTeam.ID];
  }, [phlTeam, phlGameplanMap]);

  const individualDraftPickMap = useMemo(() => {
    if (!phlDraftPicks || !phlTeams) return {};
    const pickMap: Record<number, DraftPick> = {};

    for (let i = 0; i < phlTeams.length; i++) {
      const teamID = phlTeams[i].ID;
      const draftPicks = phlDraftPicks[teamID];
      if (!draftPicks) continue;
      for (let i = 0; i < draftPicks.length; i++) {
        const pick = draftPicks[i];
        pickMap[pick.ID] = pick;
      }
    }

    return pickMap;
  }, [phlDraftPicks, phlTeams]);

  const proPlayerMap = useMemo(() => {
    const playerMap: Record<number, ProfessionalPlayer> = {};

    if (proRosterMap && phlTeams) {
      for (let i = 0; i < phlTeams.length; i++) {
        const team = phlTeams[i];
        const roster = proRosterMap[team.ID];
        if (roster) {
          for (let j = 0; j < roster.length; j++) {
            const p = roster[j];
            playerMap[p.ID] = p;
          }
        }
      }
      const freeAgents = proRosterMap[0];
      if (freeAgents) {
        for (let i = 0; i < freeAgents.length; i++) {
          const p = freeAgents[i];
          playerMap[p.ID] = p;
        }
      }
    }

    if (retiredProPlayers) {
      for (let i = 0; i < retiredProPlayers.length; i++) {
        const p = new ProfessionalPlayer({ ...retiredProPlayers[i] });
        playerMap[p.ID] = p;
      }
    }

    return playerMap;
  }, [proRosterMap, phlTeams, retiredProPlayers]);

  const teamTransferPortalProfiles = useMemo(() => {
    if (!chlTeam) return [];
    return transferPortalProfiles.filter(
      (profile) => profile.ProfileID === chlTeam.ID,
    );
  }, [chlTeam, transferPortalProfiles]);

  const chlPlayerMap = useMemo(() => {
    const playerMap: Record<number, CollegePlayer> = {};
    if (chlRosterMap) {
      // We need to include players that do not have a team ID. Meaning, include chlRosterMap[0] as well.
      Object.values(chlRosterMap).forEach((roster) => {
        if (roster) {
          for (let j = 0; j < roster.length; j++) {
            const p = roster[j];
            playerMap[p.ID] = p;
          }
        }
      });
    }
    if (portalPlayers) {
      for (let i = 0; i < portalPlayers.length; i++) {
        const p = new CollegePlayer({ ...portalPlayers[i] });
        playerMap[p.ID] = p;
      }
    }
    if (historicCollegePlayers) {
      for (let i = 0; i < historicCollegePlayers.length; i++) {
        const p = historicCollegePlayers[i];
        playerMap[p.ID] = p;
      }
    }
    return playerMap;
  }, [chlRosterMap, chlTeams, portalPlayers, historicCollegePlayers]);

  const transferProfileMapByPlayerID = useMemo(() => {
    const transferProfileMap: Record<number, TransferPortalProfile[]> = {};
    for (let i = 0; i < portalPlayers.length; i++) {
      const p = portalPlayers[i];
      const profiles = transferPortalProfiles.filter(
        (profile) => profile.CollegePlayerID === p.ID,
      );
      transferProfileMap[p.ID] = profiles;
    }
    return transferProfileMap;
  }, [portalPlayers, transferPortalProfiles]);

  const teamCollegePromises = useMemo(() => {
    if (!chlTeam || !collegePromises) return [];
    return collegePromises.filter((promise) => promise.TeamID === chlTeam.ID);
  }, [chlTeam, collegePromises]);

  const collegePromiseMap = useMemo(() => {
    const map: Record<number, CollegePromise> = {};
    for (let i = 0; i < teamCollegePromises.length; i++) {
      const promise = teamCollegePromises[i];
      map[promise.CollegePlayerID] = promise;
    }
    return map;
  }, [teamCollegePromises]);

  useEffect(() => {
    getBootstrapTeamData();
  }, []);

  const getBootstrapTeamData = async () => {
    let chlID = 0;
    let phlID = 0;
    if (currentUser && currentUser.CHLTeamID) {
      chlID = currentUser.CHLTeamID;
    }
    if (currentUser && currentUser.PHLTeamID) {
      phlID = currentUser.PHLTeamID;
    }
    const res = await BootstrapService.GetHCKBootstrapTeamData();
    // Sort by LeagueID ascending so that teams are always in the same order (NCAA, ACHA, USPORTS, etc.)
    const ct = res.AllCollegeTeams.sort((a, b) => a.LeagueID - b.LeagueID);
    setCHLTeams(ct);
    setProTeams(res.AllProTeams);
    if (res.AllCollegeTeams.length > 0) {
      // Sort by LeagueID and then TeamName so that teams are always in the same order (NCAA, ACHA, USPORTS, etc.) and then alphabetically within each league
      const sortedCollegeTeams = res.AllCollegeTeams.sort((a, b) => {
        if (a.LeagueID === b.LeagueID) {
          return a.TeamName.localeCompare(b.TeamName);
        }
        return a.LeagueID - b.LeagueID;
      });
      const chlTeamOptions = sortedCollegeTeams.map((team) => ({
        label: `${team.TeamName} | ${team.Abbreviation}`,
        value: team.ID.toString(),
      }));
      const chlConferenceOptions = Array.from(
        new Map(
          sortedCollegeTeams.map((team) => [
            team.ConferenceID,
            { label: team.Conference, value: team.ConferenceID.toString() },
          ]),
        ).values(),
      ).sort((a, b) => a.label.localeCompare(b.label));
      const chlTeamMap = Object.fromEntries(
        sortedCollegeTeams.map((team) => [team.ID, team]),
      );
      setCHLTeamOptions(chlTeamOptions);
      setCHLConferenceOptions(chlConferenceOptions);
      setCHLTeamMap(chlTeamMap);
    }

    if (res.AllProTeams.length > 0) {
      const sortedTeams = res.AllProTeams.sort((a, b) =>
        a.TeamName.localeCompare(b.TeamName),
      );
      const teamOptionsList = sortedTeams.map((x) => {
        return { label: `${x.TeamName} ${x.Mascot}`, value: x.ID.toString() };
      });
      const confs = sortedTeams.map((x) => {
        return { label: x.Conference, value: x.ConferenceID.toString() };
      });
      const filtered = Array.from(
        new Map(confs.map((item) => [item.value, item])).values(),
      ).sort((a, b) => a.label.localeCompare(b.label));
      setProTeamOptions(teamOptionsList);
      setProConferenceOptions(filtered);
      const ProTeamMap = Object.fromEntries(
        res.AllProTeams.map((team) => [team.ID, team]),
      );
      setProTeamMap(ProTeamMap);
    }
  };

  useEffect(() => {
    if (currentUser && !isFetching.current) {
      isFetching.current = true;
      getBootstrapData();
    }
  }, [currentUser]);

  const collegeStandingsMapBySeason = useMemo(() => {
    const map: Record<number, CollegeStandings[]> = {};
    const standings = Array.isArray(allCHLStandings) ? allCHLStandings : [];
    for (let i = 0; i < standings.length; i++) {
      const standing = standings[i];
      if (!standing) continue;
      if (!map[standing.SeasonID]) {
        map[standing.SeasonID] = [standing];
      } else {
        map[standing.SeasonID].push(standing);
      }
    }
    return map;
  }, [allCHLStandings, hck_Timestamp?.SeasonID]);

  const currentCHLStandings = useMemo(() => {
    return collegeStandingsMapBySeason[hck_Timestamp?.SeasonID || 0];
  }, [collegeStandingsMapBySeason, hck_Timestamp?.SeasonID]);

  const chlStandingsMap = useMemo(() => {
    const map: Record<number, CollegeStandings> = {};
    if (!currentCHLStandings) return map;
    for (let i = 0; i < currentCHLStandings.length; i++) {
      const standing = currentCHLStandings[i];
      map[standing.TeamID] = standing;
    }
    return map;
  }, [currentCHLStandings, hck_Timestamp?.SeasonID]);

  const proStandingsMapBySeason = useMemo(() => {
    const map: Record<number, ProfessionalStandings[]> = {};
    const standings = Array.isArray(allProStandings) ? allProStandings : [];
    for (let i = 0; i < standings.length; i++) {
      const standing = standings[i];
      if (!standing) continue;
      if (!map[standing.SeasonID]) {
        map[standing.SeasonID] = [standing];
      } else {
        map[standing.SeasonID].push(standing);
      }
    }
    return map;
  }, [allProStandings, hck_Timestamp?.SeasonID]);

  const currentProStandings = useMemo(() => {
    return proStandingsMapBySeason[hck_Timestamp?.SeasonID || 0];
  }, [proStandingsMapBySeason, hck_Timestamp?.SeasonID]);

  const proStandingsMap = useMemo(() => {
    const map: Record<number, ProfessionalStandings> = {};
    if (!currentProStandings) return map;
    for (let i = 0; i < currentProStandings.length; i++) {
      const standing = currentProStandings[i];
      map[standing.TeamID] = standing;
    }
    return map;
  }, [currentProStandings, hck_Timestamp?.SeasonID]);

  const collegeGamesMapBySeason = useMemo(() => {
    const map: Record<number, CollegeGame[]> = {};
    const games = Array.isArray(allCollegeGames) ? allCollegeGames : [];
    for (let i = 0; i < games.length; i++) {
      const game = games[i];
      if (!game) continue;
      if (!map[game.SeasonID]) {
        map[game.SeasonID] = [game];
      } else {
        map[game.SeasonID].push(game);
      }
    }
    return map;
  }, [allCollegeGames]);

  const currentCollegeSeasonGames = useMemo(() => {
    return collegeGamesMapBySeason[hck_Timestamp?.SeasonID || 0] || [];
  }, [collegeGamesMapBySeason, hck_Timestamp?.SeasonID]);

  const collegeTeamsGames = useMemo(() => {
    if (!chlTeam) return [];
    if (!currentCollegeSeasonGames) return [];
    return currentCollegeSeasonGames.filter(
      (x) => x.HomeTeamID === chlTeam.ID || x.AwayTeamID === chlTeam.ID,
    );
  }, [currentCollegeSeasonGames, chlTeam]);

  const proGamesMapBySeason = useMemo(() => {
    const map: Record<number, ProfessionalGame[]> = {};
    const games = Array.isArray(allProGames) ? allProGames : [];
    for (let i = 0; i < games.length; i++) {
      const game = games[i];
      if (!game) continue;
      if (!map[game.SeasonID]) {
        map[game.SeasonID] = [game];
      } else {
        map[game.SeasonID].push(game);
      }
    }
    return map;
  }, [allProGames]);

  const currentProSeasonGames = useMemo(() => {
    return proGamesMapBySeason[hck_Timestamp?.SeasonID || 0] || [];
  }, [proGamesMapBySeason, hck_Timestamp?.SeasonID]);

  const proTeamsGames = useMemo(() => {
    if (!phlTeam) return [];
    return currentProSeasonGames.filter(
      (x) => x.HomeTeamID === phlTeam.ID || x.AwayTeamID === phlTeam.ID,
    );
  }, [currentProSeasonGames, phlTeam]);

  const collegePollsBySeason = useMemo(() => {
    const map: Record<number, CollegePollOfficial[]> = {};
    for (let i = 0; i < collegePolls.length; i++) {
      const poll = collegePolls[i];
      if (!poll) continue;
      if (!map[poll.SeasonID]) {
        map[poll.SeasonID] = [poll];
      } else {
        map[poll.SeasonID].push(poll);
      }
    }
    return map;
  }, [collegePolls]);

  const phlAllDraftPicks = useMemo(() => {
    const list = Object.values(phlDraftPickMap)
      .flat()
      .sort((a, b) => a.DraftNumber - b.DraftNumber);
    return list;
  }, [phlDraftPickMap]);

  const getBootstrapNewsData = useCallback(async () => {
    let chlid = 0;
    let phlid = 0;
    if (currentUser && currentUser.CHLTeamID) {
      chlid = currentUser.CHLTeamID;
    }
    if (currentUser && currentUser.PHLTeamID) {
      phlid = currentUser.PHLTeamID;
    }
    if (chlid === 0 && phlid === 0) {
      return;
    }
    const res = await BootstrapService.GetHCKNewsBootstrapData(chlid, phlid);

    if (chlid > 0) {
      setCollegeNews(res.CollegeNews as any);
    }

    if (phlid > 0) {
      setProNews(res.ProNews as any);
    }
  }, [currentUser?.CHLTeamID, currentUser?.PHLTeamID]);

  const getBootstrapData = async () => {
    let chlid = 0;
    let phlid = 0;
    if (currentUser && currentUser.CHLTeamID) {
      chlid = currentUser.CHLTeamID;
    }
    if (currentUser && currentUser.PHLTeamID) {
      phlid = currentUser.PHLTeamID;
    }
    // if the user has no hockey teams, skip all HCK bootstrapping
    if (chlid == 0 && phlid == 0) {
      setIsLoading(false);
      return;
    }
    const res = await BootstrapService.GetHCKBootstrapData(chlid, phlid);
    setCHLRosterMap(res.CollegeRosterMap);
    setPortalPlayers(res.PortalPlayers);

    if (chlid > 0) {
      const games = Array.isArray(res.AllCollegeGames)
        ? res.AllCollegeGames
        : [];
      const sortedGames = games.sort((a, b) => {
        return a.WeekID - b.WeekID || a.GameDay.localeCompare(b.GameDay);
      });
      setAllCollegeGames(sortedGames);
      setCollegeInjuryReport(res.CollegeInjuryReport);
      setCHLTeam(res.CollegeTeam);
      setCollegeNotifications(res.CollegeNotifications);
      setAllCHLStandings(
        Array.isArray(res.CollegeStandings) ? res.CollegeStandings : [],
      );
      setCHLGameplanMap(res.CHLGameplanMap);
      setCHLLineups(res.CollegeTeamLineups);
      setCHLShootoutLineup(res.CollegeTeamShootoutLineup);
      setTopCHLGoals(res.TopCHLGoals);
      setTopCHLAssists(res.TopCHLAssists);
      setTopCHLSaves(res.TopCHLSaves);
      setProScoutingProfile({});
      setRecruits(res.Recruits);
      setRecruitProfiles(res.RecruitProfiles);
      setTeamProfileMap(res.TeamProfileMap);
      setTransferPortalProfiles(res.TransferPortalProfiles);
      setCollegePromises(res.CollegePromises);
    }
    if (phlid > 0) {
      setAllProGames(Array.isArray(res.AllProGames) ? res.AllProGames : []);
      setCapsheetMap(res.CapsheetMap);
      setProInjuryReport(res.ProInjuryReport);
      setPHLTeam(res.ProTeam);
      setPHLLineups(res.ProTeamLineups);
      setPHLGameplanMap(res.PHLGameplanMap);
      setPHLShootoutLineup(res.ProTeamShootoutLineup);
      setAllProStandings(
        Array.isArray(res.ProStandings) ? res.ProStandings : [],
      );
      setProRosterMap(res.ProRosterMap);
      setFreeAgentOffers(res.FreeAgentOffers);
      setWaiverOffers(res.WaiverWireOffers);
      setAffiliatePlayers(res.AffiliatePlayers);
      setProNotifications(res.ProNotifications);
      setProContractMap(res.ContractMap);
      setProExtensionMap(res.ExtensionMap);
      setTopPHLGoals(res.TopPHLGoals);
      setTopPHLAssists(res.TopPHLAssists);
      setTopPHLSaves(res.TopPHLSaves);
      setTradeProposalsMap(res.ProTradeProposalMap);
      setTradePreferencesMap(res.ProTradePreferenceMap);
      setPHLDraftPicks(res.DraftPicks);
    }
    setPlayerFaces(res.FaceData);
    setIsLoading(false);
    isFetching.current = false;
  };

  const getBootstrapLineupData = useCallback(async () => {
    let chlid = 0;
    let phlid = 0;
    if (currentUser && currentUser.CHLTeamID) {
      chlid = currentUser.CHLTeamID;
    }
    if (currentUser && currentUser.PHLTeamID) {
      phlid = currentUser.PHLTeamID;
    }
    // if the user has no hockey teams, skip all HCK bootstrapping
    if (chlid == 0 && phlid == 0) {
      setIsLoading(false);
      return;
    }
    const res = await BootstrapService.GetHCKBootstrapLineupData(chlid, phlid);

    if (chlid > 0) {
      setChlLineupsMap(res.CollegeLineupsMap);
      setChlShootoutLineupsMap(res.CollegeShootoutLineupsMap);
    }
    if (phlid > 0) {
      setPhlLineupsMap(res.ProLineupsMap);
      setPhlShootoutLineupsMap(res.ProShootoutLineupsMap);
    }
  }, [currentUser?.CHLTeamID, currentUser?.PHLTeamID]);

  const getBootstrapScheduleData = useCallback(async () => {
    let chlid = 0;
    let phlid = 0;
    if (!currentUser) {
      setIsLoading(false);
      return;
    }
    if (currentUser && currentUser.CHLTeamID) {
      chlid = currentUser.CHLTeamID;
    }
    if (currentUser && currentUser.PHLTeamID) {
      phlid = currentUser.PHLTeamID;
    }
    // if the user has no hockey teams, skip all HCK bootstrapping
    if (chlid == 0 && phlid == 0) {
      setIsLoading(false);
      return;
    }
    const res = await BootstrapService.GetHCKBootstrapScheduleData(
      chlid,
      phlid,
      currentUser!.username,
    );

    setArenas(res.Arenas);

    if (chlid > 0) {
      setHockeyInvitationals(res.HockeyInvitationals);
      setHockeyInvitationalRequests(res.HockeyInvitationalRequests);
      setChlGameRequests(res.CollegeGameRequests);
      setCollegePollSubmission(res.CollegePoll);
      setCollegePolls(res.OfficialPolls);
      setHistoricCollegePlayers(res.HistoricCollegePlayers);
    }

    if (phlid > 0) {
      setRetiredPlayers(res.RetiredProPlayers);
    }
  }, [currentUser?.CHLTeamID, currentUser?.PHLTeamID, currentUser?.username]);

  const getBootstrapStatsData = useCallback(async () => {
    let chlid = 0;
    let phlid = 0;
    if (currentUser && currentUser.CHLTeamID) {
      chlid = currentUser.CHLTeamID;
    }
    if (currentUser && currentUser.PHLTeamID) {
      phlid = currentUser.PHLTeamID;
    }
    if (chlid === 0 && phlid === 0) {
      return;
    }
    const res = await BootstrapService.GetHCKStatsBootstrapData(chlid, phlid);

    setHistoricCollegePlayers(res.HistoricCollegePlayers);

    if (phlid > 0) {
      setRetiredPlayers(res.RetiredProPlayers);
    }
  }, [currentUser?.CHLTeamID, currentUser?.PHLTeamID]);

  const removeUserfromCHLTeamCall = useCallback(
    async (teamID: number) => {
      const res = await TeamService.RemoveUserFromCHLTeam(teamID);
      const chlTeamsList = [...chlTeams];
      const teamIDX = chlTeamsList.findIndex((x) => x.ID === teamID);
      if (teamIDX > -1) {
        chlTeamsList[teamIDX].Coach = "";
        chlTeamsList[teamIDX].IsUserCoached = false;
      }
      setCHLTeams(chlTeamsList);
    },
    [chlTeams],
  );

  const removeUserfromPHLTeamCall = useCallback(
    async (request: ProTeamRequest) => {
      const res = await TeamService.RemoveUserFromPHLTeam(request);
      const phlTeamsList = [...phlTeams];
      const teamIDX = phlTeamsList.findIndex((x) => x.ID === request.TeamID);
      if (teamIDX < 0) {
        console.warn(
          "Resigned PHL team not found in the local team list",
          request.TeamID,
        );
      } else if (request.Role === Owner) {
        phlTeamsList[teamIDX].Owner = "";
      } else if (request.Role === Coach) {
        phlTeamsList[teamIDX].Coach = "";
      } else if (request.Role === GM) {
        phlTeamsList[teamIDX].GM = "";
      } else if (request.Role === Scout) {
        phlTeamsList[teamIDX].Scout = "";
      } else if (request.Role === Marketing) {
        phlTeamsList[teamIDX].Marketing = "";
      }
      setProTeams(phlTeamsList);
    },
    [phlTeams],
  );

  const addUserToCHLTeam = useCallback(
    (teamID: number, user: string) => {
      const teams = [...chlTeams];
      const teamIDX = teams.findIndex((team) => team.ID === teamID);
      if (teamID > -1) {
        teams[teamIDX].Coach = user;
        enqueueSnackbar(
          `${user} has been added as the Head Coach for ${teams[teamIDX].TeamName} Organization`,
          {
            variant: "success",
            autoHideDuration: 3000,
          },
        );
      }
      setCHLTeams(teams);
    },
    [chlTeams],
  );

  const addUserToPHLTeam = useCallback(
    (teamID: number, user: string, role: string) => {
      const teams = [...phlTeams];
      const teamIDX = teams.findIndex((team) => team.ID === teamID);
      if (teamID > -1) {
        if (role === "Owner") {
          teams[teamIDX].Owner = user;
        } else if (role === "Coach") {
          teams[teamIDX].Coach = user;
        } else if (role === "GM") {
          teams[teamIDX].GM = user;
        } else if (role === "Assistant") {
          teams[teamIDX].Scout = user;
        } else {
          teams[teamIDX].Marketing = user;
        }
        enqueueSnackbar(
          `${user} has been added as a ${role} to the ${teams[teamIDX].Mascot} Organization`,
          {
            variant: "success",
            autoHideDuration: 3000,
          },
        );
      }
      setProTeams(teams);
    },
    [phlTeams],
  );

  const cutCHLPlayer = useCallback(
    async (playerID: number, teamID: number) => {
      const res = await PlayerService.CutCHLPlayer(playerID);
      const rosterMap = { ...chlRosterMap };
      rosterMap[teamID] = rosterMap[teamID].filter(
        (player) => player.ID !== playerID,
      );
      setCHLRosterMap(rosterMap);
    },
    [chlRosterMap],
  );
  const redshirtPlayer = useCallback(
    async (playerID: number, teamID: number) => {
      const res = await PlayerService.RedshirtCHLPlayer(playerID);
      const rosterMap = { ...chlRosterMap };
      const playerIDX = rosterMap[teamID].findIndex(
        (player) => player.ID === playerID,
      );
      if (playerIDX > -1) {
        rosterMap[teamID][playerIDX].IsRedshirting = true;
        setCHLRosterMap(rosterMap);
      }
    },
    [chlRosterMap],
  );
  const cutPHLPlayer = useCallback(
    async (playerID: number, teamID: number) => {
      const res = await PlayerService.CutPHLPlayer(playerID);
      const rosterMap = { ...proRosterMap };
      rosterMap[teamID] = rosterMap[teamID].filter(
        (player) => player.ID !== playerID,
      );
      setProRosterMap(rosterMap);
    },
    [proRosterMap],
  );

  const placeCHLPlayerOnInjuryReserve = useCallback(
    async (playerID: number, teamID: number) => {
      await PlayerService.PlaceCHLPlayerOnInjuryReserve(playerID);
      setCHLRosterMap((prevMap) => {
        const teamRoster = prevMap[teamID];
        if (!teamRoster) return prevMap;
        return {
          ...prevMap,
          [teamID]: teamRoster.map((player) =>
            player.ID === playerID
              ? new CollegePlayer({
                  ...player,
                  IsInjuryReserve: !player.IsInjuryReserve,
                })
              : player,
          ),
        };
      });
    },
    [],
  );

  const placePHLPlayerOnInjuryReserve = useCallback(
    async (playerID: number, teamID: number) => {
      await PlayerService.PlacePHLPlayerOnInjuryReserve(playerID);
      setProRosterMap((prevMap) => {
        const teamRoster = prevMap[teamID];
        if (!teamRoster) return prevMap;
        return {
          ...prevMap,
          [teamID]: teamRoster.map((player) =>
            player.ID === playerID
              ? new ProfessionalPlayer({
                  ...player,
                  IsInjuryReserve: !player.IsInjuryReserve,
                })
              : player,
          ),
        };
      });
    },
    [],
  );

  const PlacePHLPlayerOnTradeBlock = useCallback(
    async (playerID: number, teamID: number) => {
      const res = await PlayerService.SendPHLPlayerToTradeBlock(playerID);
      setProRosterMap((prevMap) => {
        const teamRoster = prevMap[teamID];
        if (!teamRoster) return prevMap;

        return {
          ...prevMap,
          [teamID]: teamRoster.map((player) =>
            player.ID === playerID
              ? new ProfessionalPlayer({
                  ...player,
                  IsOnTradeBlock: !player.IsOnTradeBlock,
                })
              : player,
          ),
        };
      });
    },
    [],
  );

  const affiliatePlayer = useCallback(
    async (playerID: number, teamID: number) => {
      const contract = proContractMap!![playerID];
      if (contract.NoMovementClause) {
        enqueueSnackbar(
          "Cannot move player with No Movement Clause to affiliate team!",
          {
            variant: "warning",
            autoHideDuration: 3000,
          },
        );
        return;
      }
      const res = await PlayerService.SendPHLPlayerToAffiliate(playerID);
      enqueueSnackbar("Player has been sent to affiliate team!", {
        variant: "success",
        autoHideDuration: 3000,
      });
      const rosterMap = { ...proRosterMap };
      const playerIDX = rosterMap[teamID].findIndex(
        (player) => player.ID === playerID,
      );
      if (playerIDX > -1) {
        rosterMap[teamID][playerIDX].IsAffiliatePlayer =
          !rosterMap[teamID][playerIDX].IsAffiliatePlayer;
        setProRosterMap(rosterMap);
      }
    },
    [proRosterMap, proContractMap],
  );

  const updateCHLRosterMap = (newMap: Record<number, CollegePlayer[]>) => {
    setCHLRosterMap(newMap);
  };

  const updateProRosterMap = (newMap: Record<number, ProfessionalPlayer[]>) => {
    setProRosterMap(newMap);
  };

  const saveCHLGameplan = async (dto: any) => {
    await GameplanService.SaveCHLGameplan(dto);
    if (dto.CHLTeamID === chlTeam?.ID) {
      setCHLLineups(dto.CHLLineups);
      setCHLShootoutLineup(dto.CHLShootoutLineup);
    }
    setChlLineupsMap((prev) => ({ ...prev, [dto.CHLTeamID]: dto.CHLLineups }));
    setChlShootoutLineupsMap((prev) => ({
      ...prev,
      [dto.CHLTeamID]: dto.CHLShootoutLineup,
    }));
    enqueueSnackbar("Lineups saved!", {
      variant: "success",
      autoHideDuration: 3000,
    });
  };

  const savePHLGameplan = async (dto: any) => {
    await GameplanService.SavePHLGameplan(dto);
    if (dto.PHLTeamID === phlTeam?.ID) {
      setPHLLineups(dto.PHLLineups);
      setPHLShootoutLineup(dto.PHLShootoutLineup);
    }
    setPhlLineupsMap((prev) => ({ ...prev, [dto.PHLTeamID]: dto.PHLLineups }));
    setPhlShootoutLineupsMap((prev) => ({
      ...prev,
      [dto.PHLTeamID]: dto.PHLShootoutLineup,
    }));
    enqueueSnackbar("Lineups saved!", {
      variant: "success",
      autoHideDuration: 3000,
    });
  };

  const saveCHLAIGameplan = async (dto: any) => {
    const res = await GameplanService.SaveCHLAIGameplan(dto);
    setCHLGameplanMap((prev) => {
      return {
        ...prev,
        [dto.TeamID]: dto,
      };
    });
    enqueueSnackbar("AI Gameplan saved!", {
      variant: "success",
      autoHideDuration: 3000,
    });
  };

  const savePHLAIGameplan = async (dto: any) => {
    const res = await GameplanService.SavePHLAIGameplan(dto);
    setPHLGameplanMap((prev) => {
      return {
        ...prev,
        [dto.TeamID]: dto,
      };
    });
    enqueueSnackbar("Lineups saved!", {
      variant: "success",
      autoHideDuration: 3000,
    });
  };

  const addRecruitToBoard = async (dto: any) => {
    if (recruitingLoading) return; // Prevent double clicks

    setRecruitingLoading(true);
    try {
      const apiDTO = {
        ...dto,
        SeasonID: hck_Timestamp?.SeasonID,
        Team: chlTeam,
        Recruiter: chlTeam?.Coach,
        ProfileID: chlTeam?.ID,
      };
      enqueueSnackbar("Adding recruit...", {
        autoHideDuration: 1000,
      });
      const profile = await RecruitService.HCKCreateRecruitProfile(apiDTO);
      if (profile) {
        const newProfile = new RecruitPlayerProfile({
          ...profile,
          ID: GenerateNumberFromRange(500000, 1000000),
        });
        setRecruitProfiles((profiles) => [...profiles, newProfile]);
      }
    } finally {
      setRecruitingLoading(false);
    }
  };

  const removeRecruitFromBoard = async (dto: any) => {
    if (recruitingLoading) return; // Prevent double clicks

    setRecruitingLoading(true);
    try {
      const profile = await RecruitService.HCKRemoveCrootFromBoard(dto);
      if (profile) {
        setRecruitProfiles((profiles) =>
          [...profiles].filter((p) => p.RecruitID != dto.RecruitID),
        );
        enqueueSnackbar("Removed recruit from board!", {
          variant: "success",
          autoHideDuration: 3000,
        });
      }
    } finally {
      setRecruitingLoading(false);
    }
  };

  const toggleScholarship = async (dto: any) => {
    if (recruitingLoading) return; // Prevent double clicks

    setRecruitingLoading(true);
    try {
      const profile = await RecruitService.HCKToggleScholarship(dto);
      if (profile) {
        setRecruitProfiles((profiles) =>
          [...profiles].map((p) =>
            p.RecruitID === profile.RecruitID
              ? new RecruitPlayerProfile({
                  ...p,
                  Scholarship: profile.Scholarship,
                  ScholarshipRevoked: profile.ScholarshipRevoked,
                })
              : p,
          ),
        );
        setTeamProfileMap((prev) => {
          const currentProfile = prev[profile.ProfileID];
          if (!currentProfile) return prev;

          const adjustment = profile.Scholarship
            ? -1
            : profile.ScholarshipRevoked
              ? 1
              : 0;
          return {
            ...prev,
            [profile.ProfileID]: new RecruitingTeamProfile({
              ...currentProfile,
              ScholarshipsAvailable:
                currentProfile.ScholarshipsAvailable + adjustment,
            }),
          };
        });
      }
    } finally {
      setRecruitingLoading(false);
    }
  };

  const scoutCrootAttribute = async (dto: any) => {
    if (recruitingLoading) return; // Prevent double clicks

    setRecruitingLoading(true);
    try {
      const profile = await RecruitService.HCKScoutRecruitingAttribute(dto);
      if (profile) {
        setRecruitProfiles((profiles) =>
          [...profiles].map((p) =>
            p.RecruitID === profile.RecruitID
              ? new RecruitPlayerProfile({
                  ...profile,
                  [dto.Attribute]: true,
                })
              : p,
          ),
        );
        setTeamProfileMap((prev) => {
          const currentProfile = prev[profile.ProfileID];
          if (!currentProfile) return prev;
          return {
            ...prev,
            [profile.ProfileID]: new RecruitingTeamProfile({
              ...currentProfile,
              WeeklyScoutingPoints: currentProfile.WeeklyScoutingPoints - 1,
            }),
          };
        });
      }
    } finally {
      setRecruitingLoading(false);
    }
  };

  const updatePointsOnRecruit = (id: number, name: string, points: number) => {
    setRecruitProfiles((prevProfiles) => {
      // Update the profiles and get the new profiles array.
      const updatedProfiles = prevProfiles.map((profile) =>
        profile.ID === id && profile.ID > 0
          ? new RecruitPlayerProfile({ ...profile, [name]: points })
          : profile,
      );

      // Calculate the total points from the updated profiles.
      const totalPoints = updatedProfiles.reduce(
        (sum, profile) => sum + (profile.CurrentWeeksPoints || 0),
        0,
      );

      // Update the recruiting team profile based on the updated points.
      setTeamProfileMap((prevTeamProfiles) => {
        const currentProfile = prevTeamProfiles[chlTeam!.ID];
        if (!currentProfile) return prevTeamProfiles;
        return {
          ...prevTeamProfiles,
          [chlTeam!.ID]: new RecruitingTeamProfile({
            ...currentProfile,
            SpentPoints: totalPoints,
          }),
        };
      });

      return updatedProfiles;
    });
  };

  const SaveRecruitingBoard = useCallback(async () => {
    if (recruitingLoading) return; // Prevent double clicks

    setRecruitingLoading(true);
    try {
      const dto = {
        Profile: teamProfileMap[chlTeam!.ID],
        Recruits: recruitProfiles,
        TeamID: chlTeam!.ID,
      };
      enqueueSnackbar("Saving...", {
        variant: "info",
        autoHideDuration: 1000,
      });
      await RecruitService.HCKSaveRecruitingBoard(dto);
      enqueueSnackbar("Recruiting Board Saved!", {
        variant: "success",
        autoHideDuration: 3000,
      });
    } finally {
      setRecruitingLoading(false);
    }
  }, [teamProfileMap, recruitProfiles, chlTeam, recruitingLoading]);

  const SaveAIRecruitingSettings = useCallback(
    async (dto: UpdateRecruitingBoardDTO) => {
      const res = await RecruitService.HCKSaveAISettings(dto);
      if (res) {
        enqueueSnackbar("AI Recruiting Settings Saved!", {
          variant: "success",
          autoHideDuration: 3000,
        });
        setTeamProfileMap((prevTeamProfiles) => {
          let currentProfile = prevTeamProfiles[dto.TeamID];
          if (!currentProfile) return prevTeamProfiles;
          return {
            ...prevTeamProfiles,
            [chlTeam!.ID]: new RecruitingTeamProfile({
              ...currentProfile,
              ...dto.Profile,
            }),
          };
        });
      }
    },
    [chlTeamMap],
  );

  const SaveFreeAgencyOffer = useCallback(
    async (dto: FreeAgencyOfferDTO) => {
      if (freeAgencyLoading) return; // Prevent double clicks

      setFreeAgencyLoading(true);
      try {
        const res = await FreeAgencyService.HCKSaveFreeAgencyOffer(dto);
        if (res) {
          enqueueSnackbar("Free Agency Offer Created!", {
            variant: "success",
            autoHideDuration: 3000,
          });
          setFreeAgentOffers((prevOffers) => {
            const offers = [...prevOffers];
            const index = offers.findIndex((offer) => offer.ID === res.ID);
            if (index > -1) {
              offers[index] = new FreeAgencyOffer({ ...res });
            } else {
              offers.push(res);
            }
            return offers;
          });
        }
      } finally {
        setFreeAgencyLoading(false);
      }
    },
    [freeAgencyLoading],
  );

  const CancelFreeAgencyOffer = useCallback(
    async (dto: FreeAgencyOfferDTO) => {
      if (freeAgencyLoading) return; // Prevent double clicks

      setFreeAgencyLoading(true);
      try {
        const res = await FreeAgencyService.HCKCancelFreeAgencyOffer(dto);
        if (res) {
          enqueueSnackbar("Free Agency Offer Cancelled!", {
            variant: "success",
            autoHideDuration: 3000,
          });
          setFreeAgentOffers((prevOffers) => {
            const offers = [...prevOffers].filter(
              (offer) => offer.ID !== dto.ID,
            );
            return offers;
          });
        }
      } finally {
        setFreeAgencyLoading(false);
      }
    },
    [freeAgencyLoading],
  );

  const SaveWaiverWireOffer = useCallback(
    async (dto: WaiverOfferDTO) => {
      if (freeAgencyLoading) return; // Prevent double clicks

      setFreeAgencyLoading(true);
      try {
        const res = await FreeAgencyService.HCKSaveWaiverWireOffer(dto);
        if (res) {
          enqueueSnackbar("Waiver Offer Created!", {
            variant: "success",
            autoHideDuration: 3000,
          });
          setWaiverOffers((prevOffers) => {
            const offers = [...prevOffers];
            const index = offers.findIndex((offer) => offer.ID === res.ID);
            if (index > -1) {
              offers[index] = new WaiverOffer({ ...res });
            } else {
              offers.push(res);
            }
            return offers;
          });
        }
      } finally {
        setFreeAgencyLoading(false);
      }
    },
    [freeAgencyLoading],
  );

  const CancelWaiverWireOffer = useCallback(
    async (dto: WaiverOfferDTO) => {
      if (freeAgencyLoading) return; // Prevent double clicks

      setFreeAgencyLoading(true);
      try {
        const res = await FreeAgencyService.HCKCancelWaiverWireOffer(dto);
        if (res) {
          enqueueSnackbar("Waiver Offer Cancelled!", {
            variant: "success",
            autoHideDuration: 3000,
          });
          setWaiverOffers((prevOffers) => {
            const offers = [...prevOffers].filter(
              (offer) => offer.ID !== res.ID,
            );
            return offers;
          });
        }
      } finally {
        setFreeAgencyLoading(false);
      }
    },
    [freeAgencyLoading],
  );

  const SaveExtensionOffer = useCallback(
    async (dto: ExtensionOffer) => {
      if (freeAgencyLoading) return; // Prevent double clicks

      setFreeAgencyLoading(true);
      try {
        const res = await FreeAgencyService.HCKSaveExtensionOffer(dto);
        if (res) {
          enqueueSnackbar("Extension Offer Created!", {
            variant: "success",
            autoHideDuration: 3000,
          });
          setProExtensionMap((prevOffers) => {
            const offers = { ...prevOffers };
            offers[res.PlayerID] = new ExtensionOffer({ ...res });
            return offers;
          });
        }
      } finally {
        setFreeAgencyLoading(false);
      }
    },
    [freeAgencyLoading],
  );

  const CancelExtensionOffer = useCallback(
    async (dto: ExtensionOffer) => {
      if (freeAgencyLoading) return; // Prevent double clicks

      setFreeAgencyLoading(true);
      try {
        const res = await FreeAgencyService.HCKCancelExtensionOffer(dto);
        if (res) {
          enqueueSnackbar("Extension Offer Cancelled!", {
            variant: "success",
            autoHideDuration: 3000,
          });
          setProExtensionMap((prevOffers) => {
            const offers = { ...prevOffers };
            delete offers[dto.PlayerID];
            return offers;
          });
        }
      } finally {
        setFreeAgencyLoading(false);
      }
    },
    [freeAgencyLoading],
  );

  const SearchHockeyStats = useCallback(async (dto: any) => {
    if (dto.League === SimCHL) {
      const res = await StatsService.HCKCollegeStatsSearch(dto);
      if (dto.ViewType === SEASON_VIEW) {
        setChlPlayerSeasonStats((prev) => {
          return { ...prev, [dto.SeasonID]: res.CHLPlayerSeasonStats };
        });
        setChlTeamSeasonStats((prev) => {
          return {
            ...prev,
            [dto.SeasonID]: res.CHLTeamSeasonStats,
          };
        });
      } else {
        setChlPlayerGameStatsMap((prev) => {
          return {
            ...prev,
            [dto.WeekID]: res.CHLPlayerGameStats,
          };
        });
        setChlTeamGameStats((prev) => {
          return {
            ...prev,
            [dto.WeekID]: res.CHLTeamGameStats,
          };
        });
      }
    } else {
      const res = await StatsService.HCKProStatsSearch(dto);
      if (dto.ViewType === SEASON_VIEW) {
        setPhlPlayerSeasonStats((prev) => {
          return {
            ...prev,
            [dto.SeasonID]: res.PHLPlayerSeasonStats,
          };
        });
        setPhlTeamSeasonStats((prev) => {
          return {
            ...prev,
            [dto.SeasonID]: res.PHLTeamSeasonStats,
          };
        });
      } else {
        setPhlPlayerGameStats((prev) => {
          return {
            ...prev,
            [dto.WeekID]: res.PHLPlayerGameStats,
          };
        });
        setPhlTeamGameStats((prev) => {
          return {
            ...prev,
            [dto.WeekID]: res.PHLTeamGameStats,
          };
        });
      }
    }
  }, []);

  const ExportHockeyStats = useCallback(async (dto: any) => {
    if (dto.League === SimCHL) {
      const res = await StatsService.HCKCollegeStatsExport(dto);
    } else {
      const res = await StatsService.HCKProStatsExport(dto);
    }
  }, []);

  const proposeTrade = useCallback(async (dto: TradeProposal) => {
    const res = await TradeService.HCKCreateTradeProposal(dto as TradeProposal);
    enqueueSnackbar(
      `Sent trade proposal to ${phlTeamMap[dto.RecepientTeamID].TeamName}!`,
      {
        variant: "success",
        autoHideDuration: 3000,
      },
    );
    setTradeProposalsMap((tp) => {
      const team = tp[dto.TeamID];
      if (!team) return tp;
      return {
        ...tp,
        [dto.TeamID]: [...tp[dto.TeamID], dto],
      };
    });
  }, []);

  const acceptTrade = useCallback(async (dto: TradeProposal) => {
    const res = await TradeService.HCKAcceptTradeProposal(dto.ID);

    setTradeProposalsMap((tp) => {
      const team = tp[dto.TeamID];
      if (!team) return tp;
      return {
        ...tp,
        [dto.TeamID]: [...tp[dto.TeamID]].filter((x) => x.ID !== dto.ID),
      };
    });
  }, []);

  const rejectTrade = useCallback(async (dto: TradeProposal) => {
    const res = await TradeService.HCKRejectTradeProposal(dto.ID);

    setTradeProposalsMap((tp) => {
      const team = tp[dto.TeamID];
      if (!team) return tp;
      return {
        ...tp,
        [dto.TeamID]: [...tp[dto.TeamID]].filter((x) => x.ID !== dto.ID),
      };
    });
  }, []);

  const cancelTrade = useCallback(async (dto: TradeProposal) => {
    const res = await TradeService.HCKCancelTradeProposal(dto.ID);

    setTradeProposalsMap((tp) => {
      const team = tp[dto.TeamID];
      if (!team) return tp;
      return {
        ...tp,
        [dto.TeamID]: [...tp[dto.TeamID]].filter((x) => x.ID !== dto.ID),
      };
    });
  }, []);

  const ExportHCKRoster = useCallback(
    async (teamID: number, isPro: boolean, teamName: string) => {
      if (isPro) {
        await TeamService.ExportPHLRoster(teamID, teamName);
      } else {
        await TeamService.ExportCHLRoster(teamID, teamName);
      }
    },
    [],
  );

  const ExportCHLRecruits = useCallback(async () => {
    await RecruitService.ExportCHLRecruits();
  }, []);

  const syncAcceptedTrade = useCallback(async (dto: TradeProposal) => {
    const res = await TradeService.HCKProcessAcceptedTrade(dto.ID);

    setTradeProposalsMap((tp) => {
      const team = tp[dto.TeamID];
      if (!team) return tp;
      return {
        ...tp,
        [dto.TeamID]: [...tp[dto.TeamID]].filter((x) => x.ID !== dto.ID),
      };
    });
  }, []);

  const vetoTrade = useCallback(async (dto: TradeProposal) => {
    const res = await TradeService.HCKVetoAcceptedTrade(dto.ID);

    setTradeProposalsMap((tp) => {
      const team = tp[dto.TeamID];
      if (!team) return tp;
      return {
        ...tp,
        [dto.TeamID]: [...tp[dto.TeamID]].filter((x) => x.ID !== dto.ID),
      };
    });
  }, []);

  const submitCollegePoll = useCallback(async (dto: any) => {
    const res = await CollegePollService.HCKSubmitPoll(dto);
    if (res) {
      setCollegePollSubmission(res);
      enqueueSnackbar(`College Poll Submitted!`, {
        variant: "success",
        autoHideDuration: 3000,
      });
    }
  }, []);

  const scoutPortalAttribute = async (dto: any) => {
    const profile = await TransferPortalService.HCKScoutPortalAttribute(dto);
    if (profile) {
      setTransferPortalProfiles((profiles) =>
        [...profiles].map((p) =>
          p.CollegePlayerID === dto.RecruitID
            ? new TransferPortalProfile({
                ...p,
                [dto.Attribute]: true,
              })
            : p,
        ),
      );
      setTeamProfileMap((prev) => {
        const currentProfile = prev[profile.ProfileID];
        if (!currentProfile) return prev;
        return {
          ...prev,
          [profile.ProfileID]: new RecruitingTeamProfile({
            ...currentProfile,
            WeeklyScoutingPoints: currentProfile.WeeklyScoutingPoints - 1,
          }),
        };
      });
    }
  };

  const updatePointsOnPortalPlayer = (
    id: number,
    name: string,
    points: number,
  ) => {
    const profileIdx = transferPortalProfiles.findIndex((x) => x.ID === id);
    if (profileIdx === -1) return;
    // Profile Exists and there are already points allocated, return. Users cannot update the amount of points lower than what's already allocated.
    const existingProfile = transferPortalProfiles[profileIdx];
    if (
      existingProfile.TotalPoints > 0 &&
      existingProfile.PreviouslySpentPoints > points
    ) {
      return;
    }
    let pointsValue = points;
    if (points > 10) {
      pointsValue = 10;
    } else if (points < 0) {
      pointsValue = 0;
    } else if (
      points < existingProfile.CurrentWeeksPoints &&
      existingProfile.TotalPoints > 0
    ) {
      pointsValue = existingProfile.CurrentWeeksPoints;
    }

    setTransferPortalProfiles((prevProfiles) => {
      // Update the profiles and get the new profiles array.
      const updatedProfiles = prevProfiles.map((profile) =>
        profile.ID === id && profile.ID > 0
          ? new TransferPortalProfile({ ...profile, [name]: pointsValue })
          : profile,
      );

      // Calculate the total points from the updated profiles.
      const totalPoints = updatedProfiles.reduce(
        (sum, profile) => sum + (profile.CurrentWeeksPoints || 0),
        0,
      );

      // Update the recruiting team profile based on the updated points.
      setTeamProfileMap((prevTeamProfiles) => {
        const currentProfile = prevTeamProfiles[chlTeam!.ID];
        if (!currentProfile) return prevTeamProfiles;
        return {
          ...prevTeamProfiles,
          [chlTeam!.ID]: new RecruitingTeamProfile({
            ...currentProfile,
            SpentPoints: totalPoints,
          }),
        };
      });

      return updatedProfiles;
    });
  };

  const addTransferPlayerToBoard = useCallback(
    async (dto: any) => {
      if (transferPortalLoading) return; // Prevent double clicks

      setTransferPortalLoading(true);
      try {
        const apiDTO = {
          ...dto,
          TeamAbbreviation: chlTeam?.Abbreviation,
          Recruiter: chlTeam?.Coach,
          SeasonID: hck_Timestamp?.SeasonID,
          ProfileID: chlTeam?.ID,
        };
        enqueueSnackbar("Adding transfer player...", {
          variant: "info",
          autoHideDuration: 1000,
        });
        const profile =
          await TransferPortalService.HCKCreateTransferPortalProfile(apiDTO);
        if (profile) {
          const newProfile = new TransferPortalProfile({
            ...profile,
            ID: GenerateNumberFromRange(500000, 1000000),
          });
          setTransferPortalProfiles((profiles) => [...profiles, newProfile]);
        }
      } finally {
        setTransferPortalLoading(false);
      }
    },
    [transferPortalProfiles, transferPortalLoading],
  );

  const removeTransferPlayerFromBoard = useCallback(
    async (dto: any) => {
      if (transferPortalLoading) return; // Prevent double clicks

      setTransferPortalLoading(true);
      try {
        enqueueSnackbar("Removing transfer player from board...", {
          variant: "info",
          autoHideDuration: 1000,
        });
        const profile =
          await TransferPortalService.HCKRemoveProfileFromBoard(dto);
        enqueueSnackbar("Player removed from board!", {
          variant: "success",
          autoHideDuration: 3000,
        });
        setTransferPortalProfiles((profiles) =>
          [...profiles].filter((p) => p.CollegePlayerID != dto.CollegePlayerID),
        );
      } finally {
        setTransferPortalLoading(false);
      }
    },
    [transferPortalProfiles, transferPortalLoading],
  );

  const saveTransferPortalBoard = useCallback(async () => {
    if (transferPortalLoading) return; // Prevent double clicks

    setTransferPortalLoading(true);
    try {
      const dto = {
        Profile: teamProfileMap[chlTeam!.ID],
        Players: teamTransferPortalProfiles,
        TeamID: chlTeam!.ID,
      };
      enqueueSnackbar("Saving...", {
        variant: "info",
        autoHideDuration: 1000,
      });
      await TransferPortalService.HCKSaveTransferPortalBoard(dto);
      enqueueSnackbar("Transfer Portal Board Saved!", {
        variant: "success",
        autoHideDuration: 3000,
      });
    } finally {
      setTransferPortalLoading(false);
    }
  }, [teamProfileMap, transferPortalProfiles, chlTeam, transferPortalLoading]);

  const createPromise = useCallback(
    async (dto: any) => {
      if (transferPortalLoading) return; // Prevent double clicks

      setTransferPortalLoading(true);
      try {
        const res = await TransferPortalService.HCKCreatePromise(dto);
        if (res) {
          setCollegePromises((promises) => [...promises, res]);
          enqueueSnackbar("Promise Created!", {
            variant: "success",
            autoHideDuration: 3000,
          });
        }
      } finally {
        setTransferPortalLoading(false);
      }
    },
    [collegePromises, transferPortalLoading],
  );

  const cancelPromise = useCallback(
    async (dto: any) => {
      if (transferPortalLoading) return; // Prevent double clicks

      setTransferPortalLoading(true);
      try {
        await TransferPortalService.HCKCancelPromise(dto);

        setCollegePromises((promises) =>
          [...promises].filter(
            (x) => x.CollegePlayerID !== dto.CollegePlayerID,
          ),
        );
        enqueueSnackbar("Promise Cancelled!", {
          variant: "success",
          autoHideDuration: 3000,
        });
      } finally {
        setTransferPortalLoading(false);
      }
    },
    [collegePromises, transferPortalLoading],
  );

  const exportTransferPortalPlayers = useCallback(async () => {
    const res = await TransferPortalService.ExportHCKPortal();
  }, []);

  const ExportHockeySchedule = useCallback(async (dto: any) => {
    const res = await scheduleService.HCKTimeslotExport(dto);
  }, []);

  const ExportPlayByPlay = useCallback(async (dto: any) => {
    if (dto.League === SimCHL) {
      const res = await scheduleService.HCKExportCHLPlayByPlay(dto);
    } else {
      const res = await scheduleService.HCKExportPHLPlayByPlay(dto);
    }
  }, []);

  const getBootstrapDraftData = useCallback(async (): Promise<DraftPick[]> => {
    let phlID = 0;
    if (currentUser && currentUser.PHLTeamID) {
      phlID = currentUser.PHLTeamID;
    }
    if (phlID === 0) {
      return [];
    }
    try {
      const res = await DraftService.GetPHLDraftPageData(phlID);
      if (res) {
        setPhlDraftPickMap(res.DraftPicks);

        if (res.DraftablePlayers) {
          const playersWithGrades = res.DraftablePlayers.map(
            (p: DraftablePlayer) => ({
              ...p,
              OverallGrade: getOverallGrade(p, SimPHL),
            }),
          );
          const sorted = playersWithGrades.sort((a: any, b: any) => {
            const valA = getGradeValue(a.OverallGrade);
            const valB = getGradeValue(b.OverallGrade);
            if (valB !== valA) return valB - valA;
            if (b.Overall !== a.Overall) return b.Overall - a.Overall;
            return b.Age - a.Age;
          });
          setProDraftablePlayers(sorted);
        }

        if (res.WarRoomMap && res.WarRoomMap[phlID]) {
          setProWarRoom(res.WarRoomMap);
        }

        if (res.ScoutingProfiles) {
          const profiles = res.ScoutingProfiles.map(
            (p: any) => new ScoutingProfile(p),
          );
          setPhlScoutProfiles(profiles);
        }

        return Object.values(
          res.DraftPicks as Record<number, DraftPick[]>,
        ).flat();
      }
    } catch (error) {
      console.error("Failed to load draft data:", error);
    }
    return [];
  }, [currentUser?.PHLTeamID]);

  const addPlayerToScoutBoard = useCallback(
    async (dto: any, playerData?: any) => {
      // Create optimistic profile with temporary negative ID
      const tempId = -Date.now();
      const optimisticProfile = new ScoutingProfile({
        ID: tempId,
        PlayerID: dto.PlayerID,
        TeamID: dto.TeamID,
        FirstName: playerData?.FirstName || "",
        LastName: playerData?.LastName || "",
        Position: playerData?.Position || "",
        Archetype: playerData?.Archetype || "",
        College: playerData?.College || "",
        Overall: playerData?.Overall || 0,
        ShowCount: 0,
      });

      // Optimistic update - add immediately
      setPhlScoutProfiles((prev) => [...prev, optimisticProfile]);
      enqueueSnackbar("Player added to scouting board!", {
        variant: "success",
        autoHideDuration: 3000,
      });

      try {
        const res = await DraftService.CreatePHLScoutingProfile(dto);
        if (res) {
          const responseProfile =
            typeof res === "object" && res !== null ? res : {};
          const newProfile = new ScoutingProfile({
            ...optimisticProfile,
            ...responseProfile,
            ID: responseProfile.ID ?? optimisticProfile.ID,
            PlayerID: responseProfile.PlayerID ?? dto.PlayerID,
            TeamID: responseProfile.TeamID ?? dto.TeamID,
            ShowCount: responseProfile.ShowCount ?? 0,
          });
          if (newProfile.ID > 0) {
            setPhlScoutProfiles((prev) =>
              prev.map((p) => (p.ID === tempId ? newProfile : p)),
            );
          } else {
            await getBootstrapDraftData();
          }
        } else {
          await getBootstrapDraftData();
        }
      } catch (error) {
        console.error("Failed to add player to scouting board:", error);
        setPhlScoutProfiles((prev) => prev.filter((p) => p.ID !== tempId));
        enqueueSnackbar("Failed to add player to scouting board", {
          variant: "error",
          autoHideDuration: 3000,
        });
      }
    },
    [enqueueSnackbar, getBootstrapDraftData],
  );

  const revealScoutingAttribute = useCallback(
    async (dto: any) => {
      try {
        const res = await DraftService.RevealPHLAttribute(dto);
        // Testing purposes
        // console.log({ dto });
        // const res = true;
        if (res) {
          setPhlScoutProfiles((prev) =>
            prev.map((p) =>
              p.ID === dto.ScoutProfileID
                ? new ScoutingProfile({
                    ...p,
                    [dto.Attribute]: true,
                    ShowCount: p.ShowCount + 1,
                  })
                : p,
            ),
          );

          setProWarRoom((prev) => {
            const currentWarRoom = prev[dto.TeamID];
            if (!currentWarRoom) return prev;
            return {
              ...prev,
              [dto.TeamID]: new ProWarRoom({
                ...currentWarRoom,
                SpentPoints: currentWarRoom.SpentPoints + dto.Points,
              }),
            };
          });

          enqueueSnackbar("Attribute revealed!", {
            variant: "success",
            autoHideDuration: 3000,
          });
        }
      } catch (error) {
        console.error("Failed to reveal attribute:", error);
        enqueueSnackbar("Failed to reveal attribute", {
          variant: "error",
          autoHideDuration: 3000,
        });
      }
    },
    [phlTeam, enqueueSnackbar],
  );

  const removePlayerFromScoutBoard = useCallback(
    async (id: number) => {
      const removedProfile = phlScoutProfiles.find((p) => p.ID === id);

      // Optimistic update
      setPhlScoutProfiles((prev) => prev.filter((p) => p.ID !== id));
      enqueueSnackbar("Player removed from scouting board!", {
        variant: "success",
        autoHideDuration: 3000,
      });

      try {
        await DraftService.RemovePHLPlayerFromBoard(id);
      } catch (error) {
        console.error("Failed to remove player from scouting board:", error);
        if (removedProfile) {
          setPhlScoutProfiles((prev) => [...prev, removedProfile]);
        }
        enqueueSnackbar("Failed to remove player from scouting board", {
          variant: "error",
          autoHideDuration: 3000,
        });
      }
    },
    [phlScoutProfiles, enqueueSnackbar],
  );

  const exportDraftPicks = useCallback(
    async (dto: any) => {
      try {
        await DraftService.ExportPHLDraftPicks(dto);
        enqueueSnackbar("Draft picks exported!", {
          variant: "success",
          autoHideDuration: 3000,
        });
      } catch (error) {
        console.error("Failed to export draft picks:", error);
        enqueueSnackbar("Failed to export draft picks", {
          variant: "error",
          autoHideDuration: 3000,
        });
      }
    },
    [enqueueSnackbar],
  );

  const bringUpCollegePlayer = useCallback(
    async (dto: any) => {
      const { DraftPickID, CollegePlayer } = dto;
      try {
        const res = await DraftService.BringUpCHLPlayerToPHL(DraftPickID);

        if (res) {
          enqueueSnackbar("Player brought up to pro roster!", {
            variant: "success",
            autoHideDuration: 3000,
          });
          // Convert player to pro player and add to pro team roster
          const proPlayer = new ProfessionalPlayer(CollegePlayer);
          // Add proPlayer to the pro team roster here
          setProRosterMap((prev) => {
            const teamRoster = prev[phlTeam!.ID] || [];
            return {
              ...prev,
              [phlTeam!.ID]: [...teamRoster, proPlayer],
            };
          });
          // Add Contract
          const contract = new ProContract({
            IsActive: true,
            PlayerID: proPlayer.ID,
            TeamID: phlTeam!.ID,
            OriginalTeamID: phlTeam!.ID,
            Y1BaseSalary: 1,
            Y2BaseSalary: 1,
            Y3BaseSalary: 1,
            Y4BaseSalary: 1,
            ContractLength: 4,
            ContractType: "Rookie",
          });
          if (proContractMap) {
            setProContractMap((prev) => {
              if (!prev) return {};
              return {
                ...prev,
                [proPlayer.ID]: contract,
              };
            });
          }
        }
      } catch (error) {
        console.error("Failed to bring up player:", error);
        enqueueSnackbar("Failed to bring up player", {
          variant: "error",
          autoHideDuration: 3000,
        });
      }
    },
    [enqueueSnackbar],
  );
  const toggleNotificationAsRead = useCallback(
    async (notificationID: number, isPro: boolean) => {
      const res =
        await notificationService.ToggleSimHCKNotification(notificationID);
      if (!isPro) {
        setCollegeNotifications((prevNotifications) => {
          return prevNotifications.map((notification) =>
            notification.ID === notificationID
              ? new Notification({
                  ...notification,
                  IsRead: !notification.IsRead,
                })
              : notification,
          );
        });
      } else {
        setProNotifications((prevNotifications) => {
          return prevNotifications.map((notification) =>
            notification.ID === notificationID
              ? new Notification({
                  ...notification,
                  IsRead: !notification.IsRead,
                })
              : notification,
          );
        });
      }
    },
    [setCollegeNotifications, setProNotifications],
  );

  const deleteNotification = useCallback(
    async (notificationID: number, isPro: boolean) => {
      const res =
        await notificationService.DeleteSimHCKNotification(notificationID);
      if (!isPro) {
        setCollegeNotifications((prevNotifications) => {
          return prevNotifications.filter(
            (notification) => notification.ID !== notificationID,
          );
        });
      } else {
        setProNotifications((prevNotifications) => {
          return prevNotifications.filter(
            (notification) => notification.ID !== notificationID,
          );
        });
      }
    },
    [setCollegeNotifications, setProNotifications],
  );

  const exportPHLDraftees = useCallback(async () => {
    if (proDraftablePlayers && proDraftablePlayers.length > 0) {
      enqueueSnackbar("Exporting PHL Draftees...", {
        variant: "info",
        autoHideDuration: 2000,
      });

      const seasonStr = hck_Timestamp?.Season
        ? String(hck_Timestamp.Season)
        : "Official";
      const filename = `${seasonStr}_Official_Draft_List.csv`;

      const headers = [
        "College",
        "ID",
        "First Name",
        "Last Name",
        "Position",
        "Archetype",
        "Height",
        "Weight",
        "City",
        "Region",
        "Country",
        "Stars",
        "Age",
        "Overall",
        "Agility",
        "Faceoffs",
        "LongShotAccuracy",
        "LongShotPower",
        "CloseShotAccuracy",
        "CloseShotPower",
        "Passing",
        "PuckHandling",
        "Strength",
        "BodyChecking",
        "StickChecking",
        "ShotBlocking",
        "Goalkeeping",
        "GoalieVision",
        "Stamina",
        "Injury Rating",
        "Goals",
        "Assists",
        "Points",
        "+/-",
        "Penalty Minutes",
        "Even Strength Goals",
        "Even Strength Points",
        "Power Play Goals",
        "Power Play Points",
        "Shorthanded Goals",
        "Shorthanded Points",
        "Overtime Goals",
        "Game Winning Goals",
        "Shots",
        "Shooting Percentage",
        "Time One Ice",
        "Faceoff Win Percentage",
        "Faceoffs Won",
        "Faceoffs",
        "Goalie Wins",
        "Goalie Losses",
        "Goalie Ties",
        "OT Losses",
        "Shots Against",
        "Saves",
        "Goals Against",
        "Save Percentage",
        "Shutouts",
        "Shots Blocked",
        "Body Checks",
        "Stick Checks",
      ];

      // Sort matching Draft Board & Scouting Board order: Display Grade desc, Overall desc, Age desc
      const sorted = [...proDraftablePlayers].sort((a, b) => {
        const gradeA = getOverallGrade(a, SimPHL);
        const gradeB = getOverallGrade(b, SimPHL);
        const valA = getGradeValue(gradeA);
        const valB = getGradeValue(gradeB);
        if (valB !== valA) return valB - valA;
        if (b.Overall !== a.Overall) return b.Overall - a.Overall;
        return b.Age - a.Age;
      });

      const getPotentialLetter = (val: number) => {
        if (val > 85) return "A+";
        if (val > 75) return "A";
        if (val > 65) return "B";
        if (val > 55) return "C";
        if (val > 45) return "D";
        return "F";
      };

      const rows = sorted.map((p: any) => {
        const team = p.Team || p.College || "PORTAL";
        const overallGrade = getOverallGrade(p, SimPHL);
        const agility = getHockeyAttributeGrade(p, "Agility");
        const faceoffs = getHockeyAttributeGrade(p, "Faceoffs");
        const longShotAccuracy = getHockeyAttributeGrade(p, "LongShotAccuracy");
        const longShotPower = getHockeyAttributeGrade(p, "LongShotPower");
        const closeShotAccuracy = getHockeyAttributeGrade(
          p,
          "CloseShotAccuracy",
        );
        const closeShotPower = getHockeyAttributeGrade(p, "CloseShotPower");
        const passing = getHockeyAttributeGrade(p, "Passing");
        const puckHandling = getHockeyAttributeGrade(p, "PuckHandling");
        const strength = getHockeyAttributeGrade(p, "Strength");
        const bodyChecking = getHockeyAttributeGrade(p, "BodyChecking");
        const stickChecking = getHockeyAttributeGrade(p, "StickChecking");
        const shotBlocking = getHockeyAttributeGrade(p, "ShotBlocking");
        const goalkeeping = getHockeyAttributeGrade(p, "Goalkeeping");
        const goalieVision = getHockeyAttributeGrade(p, "GoalieVision");
        const stamina = getPotentialLetter(p.Stamina || 0);
        const injuryRating = getPotentialLetter(p.InjuryRating || 0);

        return [
          team,
          p.ID,
          p.FirstName,
          p.LastName,
          p.Position,
          p.Archetype,
          p.Height,
          p.Weight,
          p.City,
          p.State || p.Region || "",
          p.Country,
          p.Stars,
          p.Age,
          overallGrade,
          agility,
          faceoffs,
          longShotAccuracy,
          longShotPower,
          closeShotAccuracy,
          closeShotPower,
          passing,
          puckHandling,
          strength,
          bodyChecking,
          stickChecking,
          shotBlocking,
          goalkeeping,
          goalieVision,
          stamina,
          injuryRating,
          p.Goals ?? 0,
          p.Assists ?? 0,
          p.Points ?? 0,
          p.PlusMinus ?? 0,
          p.PenaltyMinutes ?? 0,
          p.EvenStrengthGoals ?? 0,
          p.EvenStrengthPoints ?? 0,
          p.PowerPlayGoals ?? 0,
          p.PowerPlayPoints ?? 0,
          p.ShorthandedGoals ?? 0,
          p.ShorthandedPoints ?? 0,
          p.OvertimeGoals ?? 0,
          p.GameWinningGoals ?? 0,
          p.Shots ?? 0,
          p.ShootingPercentage ?? 0,
          p.TimeOnIce ?? "00:00",
          p.FaceoffWinPercentage ?? 0,
          p.FaceoffsWon ?? 0,
          p.FaceoffsLost ?? 0,
          p.GoalieWins ?? 0,
          p.GoalieLosses ?? 0,
          p.GoalieTies ?? 0,
          p.OTLosses ?? 0,
          p.ShotsAgainst ?? 0,
          p.Saves ?? 0,
          p.GoalsAgainst ?? 0,
          p.SavePercentage ?? 0,
          p.Shutouts ?? 0,
          p.ShotsBlocked ?? 0,
          p.BodyChecks ?? 0,
          p.StickChecks ?? 0,
        ];
      });

      exportToCsv(filename, headers, rows);
      return;
    }

    await DraftService.ExportPHLDraftees();
    enqueueSnackbar("Exporting PHL Draftees...", {
      variant: "warning",
      autoHideDuration: 3000,
    });
  }, [proDraftablePlayers, hck_Timestamp]);

  const exportPHLFreeAgents = useCallback(async () => {
    await FreeAgencyService.ExportPHLFreeAgents();
    enqueueSnackbar("Exporting PHL Free Agents...", {
      variant: "warning",
      autoHideDuration: 3000,
    });
  }, []);

  return (
    <SimHCKContext.Provider
      value={{
        hck_Timestamp,
        affiliatePlayers,
        isLoading,
        chlTeam,
        phlTeam,
        chlTeams,
        chlTeamMap,
        chlTeamOptions,
        chlConferenceOptions,
        allCHLStandings,
        currentCHLStandings,
        chlStandingsMap,
        chlRosterMap,
        chlPlayerMap,
        hockeyInvitationalRequests,
        hockeyInvitationals,
        chlGameRequests,
        chlGameplan,
        chlGameplanMap,
        phlGameplanMap,
        chlLineupsMap,
        chlShootoutLineupsMap,
        chlLineups,
        chlShootoutLineup,
        phlGameplan,
        phlLineupsMap,
        phlShootoutLineupsMap,
        phlLineups,
        phlShootoutLineup,
        recruits,
        recruitProfiles,
        teamProfileMap,
        portalPlayers,
        collegeInjuryReport,
        collegeNews,
        allCollegeGames,
        currentCollegeSeasonGames,
        collegeTeamsGames,
        collegeNotifications,
        phlTeams,
        phlTeamOptions,
        phlTeamMap,
        phlConferenceOptions,
        allProStandings,
        currentProStandings,
        proStandingsMap,
        proRosterMap,
        freeAgentOffers,
        waiverOffers,
        capsheetMap,
        proInjuryReport,
        proNews,
        allProGames,
        currentProSeasonGames,
        proTeamsGames,
        proNotifications,
        topCHLGoals,
        topCHLAssists,
        topCHLSaves,
        topPHLGoals,
        topPHLAssists,
        topPHLSaves,
        phlDraftPicks,
        phlDraftPickMap,
        transferPortalProfiles,
        collegePromises,
        collegePromiseMap,
        teamTransferPortalProfiles,
        transferProfileMapByPlayerID,
        historicCollegePlayers,
        retiredProPlayers,
        arenas,
        arenaMap,
        removeUserfromCHLTeamCall,
        removeUserfromPHLTeamCall,
        addUserToCHLTeam,
        addUserToPHLTeam,
        getBootstrapStatsData,
        cutCHLPlayer,
        redshirtPlayer,
        cutPHLPlayer,
        placeCHLPlayerOnInjuryReserve,
        placePHLPlayerOnInjuryReserve,
        PlacePHLPlayerOnTradeBlock,
        affiliatePlayer,
        updateCHLRosterMap,
        updateProRosterMap,
        saveCHLGameplan,
        savePHLGameplan,
        saveCHLAIGameplan,
        savePHLAIGameplan,
        addRecruitToBoard,
        removeRecruitFromBoard,
        updatePointsOnRecruit,
        toggleScholarship,
        scoutCrootAttribute,
        SaveRecruitingBoard,
        ExportHockeySchedule,
        ExportPlayByPlay,
        playerFaces,
        proContractMap,
        proExtensionMap,
        SaveAIRecruitingSettings,
        SaveFreeAgencyOffer,
        CancelFreeAgencyOffer,
        SaveWaiverWireOffer,
        CancelWaiverWireOffer,
        SaveExtensionOffer,
        CancelExtensionOffer,
        chlPlayerGameStatsMap,
        chlPlayerSeasonStatsMap,
        chlTeamGameStatsMap,
        chlTeamSeasonStatsMap,
        phlPlayerGameStatsMap,
        phlPlayerSeasonStatsMap,
        phlTeamGameStatsMap,
        phlTeamSeasonStatsMap,
        SearchHockeyStats,
        ExportHockeyStats,
        tradeProposalsMap,
        tradePreferencesMap,
        proposeTrade,
        acceptTrade,
        rejectTrade,
        cancelTrade,
        syncAcceptedTrade,
        vetoTrade,
        individualDraftPickMap,
        proPlayerMap,
        ExportHCKRoster,
        ExportCHLRecruits,
        collegePolls,
        collegePollSubmission,
        submitCollegePoll,
        getBootstrapNewsData,
        addTransferPlayerToBoard,
        removeTransferPlayerFromBoard,
        saveTransferPortalBoard,
        createPromise,
        cancelPromise,
        exportTransferPortalPlayers,
        scoutPortalAttribute,
        updatePointsOnPortalPlayer,
        collegeGamesMapBySeason,
        proGamesMapBySeason,
        collegePollsBySeason,
        collegeStandingsMapBySeason,
        proStandingsMapBySeason,
        proDraftablePlayers,
        proWarRoom,
        proScoutingProfile,
        phlScoutProfiles,
        phlAllDraftPicks,
        getBootstrapDraftData,
        getBootstrapLineupData,
        getBootstrapScheduleData,
        addPlayerToScoutBoard,
        revealScoutingAttribute,
        removePlayerFromScoutBoard,
        exportDraftPicks,
        bringUpCollegePlayer,
        toggleNotificationAsRead,
        deleteNotification,
        exportPHLDraftees,
        exportPHLFreeAgents,
      }}
    >
      {children}
    </SimHCKContext.Provider>
  );
};

export const useSimHCKStore = () => {
  const store = useContext(SimHCKContext);
  return store;
};

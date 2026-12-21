import { getAuth } from "firebase/auth";
import { f1Url } from "../_constants/urls";
import {
  ATRAllocation,
  CapBreachCase,
  CarSpec,
  CashLedger,
  CostCapLedger,
  DevelopmentProject,
  DiscordStreamPayload,
  DriverContract,
  DynoResult,
  F1BootstrapPayload,
  F1Driver,
  F1Timestamp,
  PUComponentPool,
  PowerUnitDepartment,
  PracticeTrimSubmission,
  PreseasonTestRecord,
  RaceLapChart,
  RaceLapEvent,
  RaceResult,
  RaceStrategy,
  RegulationSet,
  ScoutedDriverView,
  SeasonStandingHistory,
  SponsorAgreement,
  SponsorOffer,
  TeamMember,
  TeamRole,
} from "../models/f1Models";

async function buildHeaders(
  firebaseUid?: string,
  adminKey?: string,
): Promise<HeadersInit> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  try {
    const token = await getAuth().currentUser?.getIdToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  } catch {
    // Ignore if Firebase Auth is not initialized in unit tests
  }
  if (firebaseUid) {
    headers["X-Firebase-UID"] = firebaseUid;
  }
  if (adminKey) {
    headers["X-Admin-Key"] = adminKey;
  }
  return headers;
}

async function f1Fetch<T>(
  path: string,
  options: RequestInit = {},
  firebaseUid?: string,
  adminKey?: string,
): Promise<T> {
  const headers = await buildHeaders(firebaseUid, adminKey);
  const res = await fetch(`${f1Url}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `SimF1 request failed (${res.status})`);
  }
  return data as T;
}

export const f1Service = {
  getBootstrap: () => f1Fetch<F1BootstrapPayload>("f1/bootstrap"),

  getTeamDetails: (teamId: number) =>
    f1Fetch<{
      capLedger: CostCapLedger[];
      cashLedger: CashLedger[];
      puPool: PUComponentPool[];
      projects: DevelopmentProject[];
      breaches: CapBreachCase[];
    }>(`f1/team/${teamId}/details`),

  assignTeamMember: (
    payload: {
      f1TeamId: number;
      firebaseUid: string;
      username: string;
      role: TeamRole;
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<TeamMember>(
      "f1/team/member",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  removeTeamMember: (
    payload: { f1TeamId: number; firebaseUid: string },
    firebaseUid?: string,
    adminKey?: string,
  ) =>
    f1Fetch<{ status: string }>(
      "f1/team/member",
      { method: "DELETE", body: JSON.stringify(payload) },
      firebaseUid,
      adminKey,
    ),

  swapMainAndReserve: (
    payload: {
      f1TeamId: number;
      mainDriverId: number;
      reserveDriverId: number;
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<{ status: string }>(
      "f1/team/swap-drivers",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  submitInitialBuild: (
    payload: {
      F1TeamID: number;
      Season: number;
      ChassisRating: number;
      SuspensionRating: number;
      AeroRating: number;
      GearboxRating: number;
      BrakesRating: number;
      EngineRating: number;
      BalanceShift: number;
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<CarSpec>(
      "f1/car-dev/initial-build",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  submitCarDev: (
    payload: {
      F1TeamID: number;
      Season: number;
      Week: number;
      Phase: string;
      TargetCar: "Current" | "NextSeason";
      FocusArea: string;
      CapCost: number;
      WindTunnelHours: number;
      CFDItems: number;
      BalanceShift?: number;
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<DevelopmentProject>(
      "f1/car-dev",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  tunePowerUnit: (
    payload: {
      F1TeamID: number;
      Season: number;
      PeakPowerTuning: number;
      Driveability: number;
      ERSRecovery: number;
      FuelEfficiency: number;
      ReliabilityTuning: number;
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<PowerUnitDepartment>(
      "f1/power-unit/tune",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  swapPUComponent: (
    payload: {
      f1TeamId: number;
      driverId: number;
      season: number;
      componentType: string;
      unitNumber: number;
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<{ component: PUComponentPool; gridPenalty: number }>(
      "f1/power-unit/swap",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  buyPUComponent: (
    payload: {
      f1TeamId: number;
      driverId: number;
      season: number;
      componentType: string;
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<{ component: PUComponentPool }>(
      "f1/power-unit/buy",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  runPUDyno: (teamId: number, driverId: number) =>
    f1Fetch<DynoResult>(`f1/power-unit/dyno/${teamId}/${driverId}`),

  getSponsorOffers: (teamId: number) =>
    f1Fetch<SponsorOffer[]>(`f1/sponsors/offers/${teamId}`),

  signSponsor: (payload: SponsorOffer, firebaseUid?: string) =>
    f1Fetch<SponsorAgreement>(
      "f1/sponsors",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  submitPracticeTrims: (
    payload: {
      raceWeekendId: number;
      f1TeamId: number;
      driverId: number;
      trims: PracticeTrimSubmission[];
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<{ status: string }>(
      "f1/weekend/trims",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  submitRaceStrategy: (payload: RaceStrategy, firebaseUid?: string) =>
    f1Fetch<RaceStrategy>(
      "f1/weekend/strategy",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  getWeekendResults: (weekendId: number) =>
    f1Fetch<{
      trims: PracticeTrimSubmission[];
      results: RaceResult[];
      lapEvents: RaceLapEvent[];
      lapCharts: RaceLapChart[];
    }>(`f1/weekend/${weekendId}/results`),

  getDiscordStream: (weekendId: number, session: "Qualifying" | "GrandPrix") =>
    f1Fetch<DiscordStreamPayload>(
      `f1/weekend/${weekendId}/stream?session=${session}`,
    ),

  signDriver: (
    payload: {
      f1TeamId: number;
      driverId: number;
      seatType: "Main" | "Reserve";
      annualSalary: number;
      startSeason: number;
      endSeason: number;
    },
    firebaseUid?: string,
  ) =>
    f1Fetch<DriverContract>(
      "f1/market/sign",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  setTrainingFocus: (
    payload: { f1TeamId: number; driverId: number; focus: string },
    firebaseUid?: string,
  ) =>
    f1Fetch<F1Driver>(
      "f1/driver/training-focus",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  getScoutingBoard: (teamId: number) =>
    f1Fetch<ScoutedDriverView[]>(`f1/scouting/${teamId}`),

  scoutDriver: (
    payload: { f1TeamId: number; driverId: number; pointsCost?: number },
    firebaseUid?: string,
  ) =>
    f1Fetch(
      "f1/scouting/scout",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
    ),

  getStandingsHistory: (season?: number) =>
    f1Fetch<SeasonStandingHistory[]>(
      season ? `f1/history/standings?season=${season}` : "f1/history/standings",
    ),

  advancePhase: (firebaseUid?: string, adminKey?: string) =>
    f1Fetch<{
      timestamp: F1Timestamp;
      discordStream?: DiscordStreamPayload;
    }>("f1/admin/advance-phase", { method: "POST" }, firebaseUid, adminKey),

  runPreseasonTesting: (firebaseUid?: string, adminKey?: string) =>
    f1Fetch<PreseasonTestRecord[]>(
      "f1/season/preseason-testing",
      { method: "POST" },
      firebaseUid,
      adminKey,
    ),

  endSeason: (
    payload: { season: number; isMajorReset: boolean },
    firebaseUid?: string,
    adminKey?: string,
  ) =>
    f1Fetch<RegulationSet>(
      "f1/season/end-season",
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
      adminKey,
    ),

  applyCapBreachPenalty: (
    breachId: number,
    payload: {
      fineAmount: number;
      atrTunnelReduction: number;
      pointsDeducted: number;
      commissionerNote: string;
    },
    firebaseUid?: string,
    adminKey?: string,
  ) =>
    f1Fetch<{ status: string }>(
      `f1/commissioner/cap-breach/${breachId}/apply`,
      { method: "POST", body: JSON.stringify(payload) },
      firebaseUid,
      adminKey,
    ),
};

export type { ATRAllocation };

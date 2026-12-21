export type TeamRole = "TeamPrincipal" | "ChiefDesigner" | "RaceEngineer";

export interface F1Timestamp {
  ID: number;
  SeasonID: number;
  Season: number;
  Phase: "offseason" | "preseason" | "inseason" | "postseason";
  WeekendPhase:
    | "WeekendPreparation"
    | "PracticeFriday"
    | "QualifyingSaturday"
    | "RaceSunday"
    | "";
  Week: number;
  IsPreseasonTesting: boolean;
  IsRaceWeekend: boolean;
  RunCron: boolean;
  LastAdvanceAt: string;
}

export interface RegulationSet {
  ID: number;
  Season: number;
  IsMajorReset: boolean;
  AeroResetFactor: number;
  ChassisResetFactor: number;
  PUResetFactor: number;
  CostCapLimit: number;
  BaseWindTunnelHours: number;
  BaseCFDItems: number;
  MaxPUComponentsICE: number;
  MaxPUComponentsMGU: number;
  MaxPUComponentsES: number;
  MaxPUComponentsTurbo: number;
}

export interface CommissionerSettings {
  ID: number;
  LeagueName: string;
  AllowManualCapPenalty: boolean;
  AutoFallbackEnabled: boolean;
  AcademyMaxTotal: number;
  AcademyMaxF2: number;
  F2MaxF1StartsAllowed: number;
}

export interface F1Team {
  ID: number;
  Name: string;
  ShortName: string;
  Abbreviation: string;
  Country: string;
  BaseCity: string;
  ColorPrimary: string;
  ColorSecondary: string;
  ColorAccent: string;
  PowerUnitBrand: string;
  PrevSeasonRank: number;
  ConstructorsPts: number;
  Reputation: number;
  NonCapCash: number;
  CostCapRemaining: number;
  ScoutingPointsRemaining: number;
}

export interface TeamMember {
  ID: number;
  F1TeamID: number;
  FirebaseUID: string;
  Username: string;
  Role: TeamRole;
  IsActive: boolean;
}

export interface F1Driver {
  ID: number;
  FirstName: string;
  LastName: string;
  Nationality: string;
  Age: number;
  PrimeStartAge: number;
  PrimeEndAge: number;
  IsRetired: boolean;
  TrainingFocus: string;
  CurrentSeries: string;
  CurrentTeamID: number | null;
  IsReserve: boolean;
  F1RaceStarts: number;
  PendingGridPenalty: number;
  SeasonPoints: number;
  SeasonWins: number;
  SeasonPodiums: number;
  CareerWins: number;
  CareerPodiums: number;
  Championships: number;
  MarketValue: number;
  SalaryExpectation: number;
  Pace: number;
  QualifyingSkill: number;
  Racecraft: number;
  TyreManagement: number;
  WetWeather: number;
  Consistency: number;
  Feedback: number;
  Potential: number;
  Morale: number;
  HandlingStyle: "Oversteer" | "Neutral" | "Understeer" | string;
  PreferredAeroBalance: number;
  PreferredStiffness: number;
}

export interface DriverContract {
  ID: number;
  DriverID: number;
  F1TeamID: number;
  SeatType: "Main" | "Reserve" | "LoanedOut";
  LoanedToTeamID: number | null;
  AnnualSalary: number;
  StartSeason: number;
  EndSeason: number;
  BuyoutClause: number;
  IsActive: boolean;
}

export interface CarSpec {
  ID: number;
  F1TeamID: number;
  Season: number;
  IsNextSeasonCar: boolean;
  ChassisRating: number;
  SuspensionRating: number;
  AeroRating: number;
  GearboxRating: number;
  BrakesRating: number;
  EngineRating: number;
  CompatibilityScore: number;
  BalanceCharacteristic: number;
  BuildProgressPct: number;
  InitialBuildLocked: boolean;
  OverheatWarning: boolean;
  OverheatReason: string;
  LowSpeedDownforce: number;
  MedSpeedDownforce: number;
  HighSpeedDownforce: number;
  DragEfficiency: number;
  TyreWearFactor: number;
  Cooling: number;
  ChassisWeight: number;
  OverallRating: number;
}

export interface PowerUnitDepartment {
  ID: number;
  F1TeamID: number;
  Season: number;
  PeakPowerTuning: number;
  Driveability: number;
  ERSRecovery: number;
  FuelEfficiency: number;
  ReliabilityTuning: number;
}

export interface PUComponentPool {
  ID: number;
  F1TeamID: number;
  DriverID: number;
  Season: number;
  ComponentType: "ICE" | "Turbo" | "MGUK" | "EnergyStore";
  UnitNumber: number;
  WearPercent: number;
  IsDestroyed: boolean;
  IsActive: boolean;
}

export interface DynoResult {
  driverId: number;
  nominalBhp: number;
  currentBhp: number;
  wearLossBhp: number;
  wearLossPct: number;
  lapTimeDeltaMs: number;
}

export interface DevelopmentProject {
  ID: number;
  F1TeamID: number;
  Season: number;
  Week: number;
  Phase: string;
  TargetCar: string;
  FocusArea: string;
  CapCost: number;
  WindTunnelHours: number;
  CFDItemsUsed: number;
  ExpectedGain: number;
  ActualGain: number;
  DeliveryWeek: number;
  IsCompleted: boolean;
  WasAutoFallback: boolean;
}

export interface ATRAllocation {
  ID: number;
  F1TeamID: number;
  Season: number;
  Period: number;
  WindTunnelHoursTotal: number;
  WindTunnelHoursUsed: number;
  CFDItemsTotal: number;
  CFDItemsUsed: number;
}

export interface PreseasonTestRecord {
  ID: number;
  Season: number;
  F1TeamID: number;
  TeamName: string;
  DriverID: number;
  DriverName: string;
  BestLapMs: number;
  LapsCompleted: number;
  ReliabilityScore: number;
}

export interface CostCapLedger {
  ID: number;
  F1TeamID: number;
  Season: number;
  Week: number;
  Category: string;
  Description: string;
  Amount: number;
}

export interface CashLedger {
  ID: number;
  F1TeamID: number;
  Season: number;
  Week: number;
  Category: string;
  Description: string;
  Amount: number;
}

export interface SponsorAgreement {
  ID: number;
  F1TeamID: number;
  SponsorName: string;
  Season: number;
  UpfrontPayment: number;
  BonusPerPoint: number;
  PodiumBonus: number;
  WinBonus: number;
  ConstructorsMin: number;
  SeasonEndBonus: number;
  TotalEarned: number;
  IsActive: boolean;
}

export interface SponsorOffer {
  F1TeamID: number;
  Season: number;
  SponsorName: string;
  UpfrontPayment: number;
  BonusPerPoint: number;
  PodiumBonus: number;
  WinBonus: number;
  ConstructorsMin: number;
  SeasonEndBonus: number;
}

export interface CapBreachCase {
  ID: number;
  F1TeamID: number;
  Season: number;
  OverageAmount: number;
  FineAmount: number;
  ATRTunnelReduction: number;
  PointsDeducted: number;
  Status: string;
  CommissionerNote: string;
}

export interface RaceWeekend {
  ID: number;
  Season: number;
  RoundNumber: number;
  GrandPrix: string;
  CircuitName: string;
  Country: string;
  IsSprint: boolean;
  HasF2: boolean;
  HasF3: boolean;
  Laps: number;
  BaseWeather: string;
  BaseLapMs: number;
  PitLossMs: number;
  OvertakeDifficulty: number;
  TyreStress: number;
  LowSpeedWeight: number;
  HighSpeedWeight: number;
  DragWeight: number;
  Status: string;
}

export interface PracticeTrimSubmission {
  ID?: number;
  RaceWeekendID: number;
  F1TeamID: number;
  DriverID: number;
  TrimCategory: "Qualifying" | "Race";
  SlotNumber: number;
  FrontWingAngle: number;
  RearWingAngle: number;
  AeroBalance: number;
  SuspensionStiff: number;
  GearRatioBias: number;
  TyrePressure: number;
  FuelSaveMode: number;
  EnginePushMode: number;
  PracticeLapMs?: number;
  TyreDegScore?: number;
  FuelScore?: number;
  SetupConfidence?: number;
  DriverFeedbackNote?: string;
  IsSelectedBest?: boolean;
  WasAutoFallback?: boolean;
}

export interface RaceStrategy {
  ID?: number;
  RaceWeekendID: number;
  F1TeamID: number;
  DriverID: number;
  StartingCompound: "Soft" | "Medium" | "Hard";
  PlannedStops: number;
  Stint2Compound: "Soft" | "Medium" | "Hard";
  Stint3Compound: "Soft" | "Medium" | "Hard";
  PitWindowLap1: number;
  PitWindowLap2: number;
  SafetyCarWearThreshold: number;
  Aggression: number;
}

export interface RaceResult {
  ID: number;
  RaceWeekendID: number;
  SessionType: string;
  F1TeamID: number;
  DriverID: number;
  GridPosition: number;
  FinishPosition: number;
  PointsAwarded: number;
  FastestLap: boolean;
  DNF: boolean;
  DNFReason: string;
  RepairCapCost: number;
  ChassisWriteOff: boolean;
  PitStops: number;
  TimePenaltySec: number;
  TotalTimeMs: number;
  BestLapMs: number;
  GapToLeaderMs: number;
}

export interface RaceLapEvent {
  ID: number;
  RaceWeekendID: number;
  SessionType: string;
  LapNumber: number;
  EventType: string;
  DriverID: number;
  TargetDriverID: number;
  Description: string;
}

export interface RaceLapChart {
  ID: number;
  RaceWeekendID: number;
  SessionType: string;
  LapNumber: number;
  Position: number;
  DriverID: number;
  F1TeamID: number;
  GapToLeaderMs: number;
  Compound: string;
  PitStops: number;
}

export interface DiscordStreamPayload {
  raceWeekendId: number;
  sessionType: string;
  title: string;
  lines: string[];
}

export interface NewsLog {
  ID: number;
  Season: number;
  Week: number;
  Category: string;
  F1TeamID: number | null;
  DriverID: number | null;
  Headline: string;
  Body: string;
}

export interface SeasonStandingHistory {
  ID: number;
  Season: number;
  StandingType: "Drivers" | "Constructors";
  Position: number;
  F1TeamID: number;
  TeamName: string;
  DriverID: number | null;
  DriverName: string;
  Points: number;
  Wins: number;
  Podiums: number;
}

export interface ScoutedDriverView {
  driverId: number;
  firstName: string;
  lastName: string;
  nationality: string;
  age: number;
  currentSeries: string;
  isScouted: boolean;
  pace: number;
  qualifyingSkill: number;
  racecraft: number;
  tyreManagement: number;
  wetWeather: number;
  consistency: number;
  feedback: number;
  potential: number;
  estimatedBand: string;
}

export interface F1BootstrapPayload {
  timestamp: F1Timestamp;
  regulations: RegulationSet;
  settings: CommissionerSettings;
  teams: F1Team[];
  members: TeamMember[];
  drivers: F1Driver[];
  contracts: DriverContract[];
  cars: CarSpec[];
  powerUnits: PowerUnitDepartment[];
  atr: ATRAllocation[];
  calendar: RaceWeekend[];
  sponsors: SponsorAgreement[];
  preseasonTests: PreseasonTestRecord[];
  news: NewsLog[];
}

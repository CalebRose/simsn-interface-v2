import React, { useEffect, useMemo, useState } from "react";
import { f1Service } from "../../_services/f1Service";
import { useSimF1Store } from "../../context/SimF1Context";
import {
  DevelopmentProject,
  DynoResult,
  PUComponentPool,
} from "../../models/f1Models";
import { SimF1PageShell } from "./SimF1Nav";

const PART_COSTS: Record<string, number> = {
  Brakes: 1_000_000,
  Aero: 1_200_000,
  Suspension: 2_000_000,
  Chassis: 2_200_000,
  Gearbox: 3_200_000,
  Engine: 3_800_000,
};

const PARTS = Object.keys(PART_COSTS);

export const SimF1CarDevPage: React.FC = () => {
  const {
    activeTeam,
    cars,
    powerUnits,
    atr,
    drivers,
    regulations,
    f1Timestamp,
    isChiefDesigner,
    isRaceEngineer,
    firebaseUid,
    refreshBootstrap,
  } = useSimF1Store();

  const currentCar = useMemo(
    () =>
      cars.find(
        (c) =>
          c.F1TeamID === activeTeam?.ID &&
          c.Season === f1Timestamp?.Season &&
          !c.IsNextSeasonCar,
      ) || null,
    [cars, activeTeam, f1Timestamp],
  );

  const currentPU = useMemo(
    () =>
      powerUnits.find(
        (p) =>
          p.F1TeamID === activeTeam?.ID && p.Season === f1Timestamp?.Season,
      ) || null,
    [powerUnits, activeTeam, f1Timestamp],
  );

  const teamATR = useMemo(
    () =>
      atr.filter(
        (a) =>
          a.F1TeamID === activeTeam?.ID && a.Season === f1Timestamp?.Season,
      ),
    [atr, activeTeam, f1Timestamp],
  );

  const teamDrivers = useMemo(
    () =>
      drivers.filter(
        (d) => d.CurrentTeamID === activeTeam?.ID && !d.IsReserve,
      ),
    [drivers, activeTeam],
  );

  // Week 1 225-point Initial Build state
  const [initChassis, setInitChassis] = useState(38);
  const [initSusp, setInitSusp] = useState(37);
  const [initAero, setInitAero] = useState(38);
  const [initGear, setInitGear] = useState(37);
  const [initBrakes, setInitBrakes] = useState(38);
  const [initEngine, setInitEngine] = useState(37);
  const [initBalance, setInitBalance] = useState(0);
  const initTotal =
    initChassis + initSusp + initAero + initGear + initBrakes + initEngine;
  const initValid =
    initTotal <= 225 &&
    [initChassis, initSusp, initAero, initGear, initBrakes, initEngine].every(
      (v) => v >= 25 && v <= 50,
    );

  // Weekly / In-Season Upgrade state
  const [targetCar, setTargetCar] = useState<"Current" | "NextSeason">(
    "Current",
  );
  const [focusArea, setFocusArea] = useState<string>("Aero");
  const [windTunnelHours, setWindTunnelHours] = useState<number>(15);
  const [cfdItems, setCfdItems] = useState<number>(100);
  const [balanceShift, setBalanceShift] = useState<number>(0);

  const [puPool, setPuPool] = useState<PUComponentPool[]>([]);
  const [projects, setProjects] = useState<DevelopmentProject[]>([]);
  const [dynoMap, setDynoMap] = useState<Record<number, DynoResult>>({});
  const [swapModal, setSwapModal] = useState<{
    driverId: number;
    driverName: string;
    componentType: string;
  } | null>(null);

  const [puPeak, setPuPeak] = useState(60);
  const [puDrive, setPuDrive] = useState(60);
  const [puErs, setPuErs] = useState(60);
  const [puFuel, setPuFuel] = useState(60);
  const [puRel, setPuRel] = useState(60);
  const [feedback, setFeedback] = useState("");
  const [devStatus, setDevStatus] = useState("");

  const puTotal = puPeak + puDrive + puErs + puFuel + puRel;
  const puOverCap = puTotal > 300;
  const dictatedCost = PART_COSTS[focusArea] || 2_000_000;
  const upgradesLockedWeek1 =
    f1Timestamp?.Phase === "preseason" && (f1Timestamp?.Week || 1) < 2;
  const currentPhaseStr =
    f1Timestamp?.Phase === "preseason" ? "preseason" : "inseason";
  const upgradedThisWeek = projects.some(
    (p) =>
      p.Season === f1Timestamp?.Season &&
      p.Phase === currentPhaseStr &&
      p.Week === f1Timestamp?.Week,
  );

  const formatPartRating = (val: number) => {
    if (!currentCar?.InitialBuildLocked && val === 0) {
      return "00.0";
    }
    return val.toFixed(1);
  };

  useEffect(() => {
    if (currentPU) {
      setPuPeak(currentPU.PeakPowerTuning);
      setPuDrive(currentPU.Driveability);
      setPuErs(currentPU.ERSRecovery);
      setPuFuel(currentPU.FuelEfficiency);
      setPuRel(currentPU.ReliabilityTuning);
    }
  }, [currentPU]);

  const loadTeamDetails = async () => {
    if (!activeTeam) return;
    try {
      const d = await f1Service.getTeamDetails(activeTeam.ID);
      setPuPool(d.puPool || []);
      setProjects(d.projects || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadTeamDetails();
  }, [activeTeam]);

  const handleLockInitialBuild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !f1Timestamp || !initValid) return;
    setFeedback("");
    try {
      await f1Service.submitInitialBuild(
        {
          F1TeamID: activeTeam.ID,
          Season: f1Timestamp.Season,
          ChassisRating: initChassis,
          SuspensionRating: initSusp,
          AeroRating: initAero,
          GearboxRating: initGear,
          BrakesRating: initBrakes,
          EngineRating: initEngine,
          BalanceShift: initBalance,
        },
        firebaseUid,
      );
      setFeedback("Week 1 Initial Car Concept locked in (20% build complete)!");
      await refreshBootstrap();
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const handleSubmitDev = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !f1Timestamp) return;
    setFeedback("");
    setDevStatus("");
    try {
      await f1Service.submitCarDev(
        {
          F1TeamID: activeTeam.ID,
          Season: f1Timestamp.Season,
          Week: f1Timestamp.Week,
          Phase: f1Timestamp.Phase === "preseason" ? "preseason" : "inseason",
          TargetCar: targetCar,
          FocusArea: focusArea,
          CapCost: dictatedCost,
          WindTunnelHours: windTunnelHours,
          CFDItems: cfdItems,
          BalanceShift: balanceShift,
        },
        firebaseUid,
      );
      const isPre = f1Timestamp.Phase === "preseason";
      const msg = isPre
        ? `Applied ${focusArea} pre-season package ($${(dictatedCost / 1_000_000).toFixed(2)}M) immediately!`
        : `Locked in ${focusArea} upgrade ($${(dictatedCost / 1_000_000).toFixed(2)}M) — arrives Week ${f1Timestamp.Week + 1}.`;
      setFeedback(msg);
      setDevStatus(msg);
      await refreshBootstrap();
      await loadTeamDetails();
    } catch (err: any) {
      setFeedback(err.message);
      setDevStatus(`Error: ${err.message}`);
    }
  };

  const handleTunePU = async () => {
    if (!activeTeam || !f1Timestamp || puOverCap) return;
    setFeedback("");
    try {
      await f1Service.tunePowerUnit(
        {
          F1TeamID: activeTeam.ID,
          Season: f1Timestamp.Season,
          PeakPowerTuning: puPeak,
          Driveability: puDrive,
          ERSRecovery: puErs,
          FuelEfficiency: puFuel,
          ReliabilityTuning: puRel,
        },
        firebaseUid,
      );
      setFeedback("Power Unit department tuning updated.");
      await refreshBootstrap();
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const handleSelectUnit = async (
    driverId: number,
    componentType: string,
    unitNumber: number,
  ) => {
    if (!activeTeam || !f1Timestamp) return;
    try {
      const res = await f1Service.swapPUComponent(
        {
          f1TeamId: activeTeam.ID,
          driverId,
          season: f1Timestamp.Season,
          componentType,
          unitNumber,
        },
        firebaseUid,
      );
      setFeedback(
        `Mounted ${componentType} Unit #${res.component.UnitNumber} (no penalty for legal pool swaps).`,
      );
      setSwapModal(null);
      await loadTeamDetails();
      await handleRunDyno(driverId);
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const handleBuyUnit = async (driverId: number, componentType: string) => {
    if (!activeTeam || !f1Timestamp) return;
    try {
      const res = await f1Service.buyPUComponent(
        {
          f1TeamId: activeTeam.ID,
          driverId,
          season: f1Timestamp.Season,
          componentType,
        },
        firebaseUid,
      );
      setFeedback(
        `Purchased & mounted ${componentType} Unit #${res.component.UnitNumber}. Penalty applies only if mounted when a race weekend starts.`,
      );
      await loadTeamDetails();
      await handleRunDyno(driverId);
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const handleRunDyno = async (driverId: number) => {
    if (!activeTeam) return;
    try {
      const res = await f1Service.runPUDyno(activeTeam.ID, driverId);
      setDynoMap((prev) => ({ ...prev, [driverId]: res }));
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const maxAllowedForType = (type: string) => {
    if (!regulations) return 4;
    if (type === "EnergyStore") return regulations.MaxPUComponentsES;
    if (type === "ICE") return regulations.MaxPUComponentsICE;
    if (type === "Turbo") return regulations.MaxPUComponentsTurbo;
    return regulations.MaxPUComponentsMGU;
  };

  const pendingProjects = projects.filter((p) => !p.IsCompleted);

  return (
    <SimF1PageShell>
      {feedback && (
        <div className="mb-4 rounded-lg border border-sky-500/40 bg-sky-950/60 px-4 py-2 text-sm text-sky-200">
          {feedback}
        </div>
      )}

      {currentCar?.OverheatWarning && (
        <div className="mb-4 rounded-lg border border-amber-500/60 bg-amber-950/70 px-4 py-3 text-sm font-medium text-amber-200">
          OVERHEATING WARNING: {currentCar.OverheatReason} — Reliability risk
          increased until Chassis/Suspension catches up.
        </div>
      )}

      {/* Pre-Season Build Status & Milestone Tracker */}
      {f1Timestamp?.Phase === "preseason" && currentCar && (
        <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold">
              Pre-Season Car Build Status ({activeTeam?.ShortName})
            </span>
            <span className="font-bold text-emerald-400">
              {currentCar.BuildProgressPct}% Complete •{" "}
              {!currentCar.InitialBuildLocked
                ? "Stage 1: Allocate Initial 225-pt Concept"
                : f1Timestamp.IsPreseasonTesting
                  ? "Stage 3: Pre-Season Testing"
                  : `Stage 2: Component R&D (${pendingProjects.length} in pipeline)`}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-gradient-to-r from-red-600 to-emerald-500 transition-all"
              style={{ width: `${currentCar.BuildProgressPct}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
            <span>
              Wk 1: Initial Concept{" "}
              {currentCar.InitialBuildLocked ? "✓ Locked" : "• Pending"}
            </span>
            <span>
              Wks 2–5: Weekly CFD &amp; Wind Tunnel Upgrades (1-wk turnaround)
            </span>
            <span>
              Wk 6: Pre-Season Testing{" "}
              {f1Timestamp.IsPreseasonTesting ? "• Active" : ""}
            </span>
          </div>
        </div>
      )}

      {/* Week 1 Initial 225-pt Build Principle Form */}
      {f1Timestamp?.Phase === "preseason" &&
        currentCar &&
        !currentCar.InitialBuildLocked && (
          <form
            onSubmit={handleLockInitialBuild}
            className="mb-6 rounded-xl border border-amber-500/40 bg-slate-900 p-5"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-amber-300">
                  Week 1: Define Initial Car Build Principle
                </h2>
                <p className="text-xs text-slate-400">
                  Allocate up to 225 points across all 6 departments (Min 25,
                  Max 50 per part).
                </p>
              </div>
              <span
                className={`rounded px-3 py-1 text-sm font-bold ${
                  initValid
                    ? "bg-emerald-950 text-emerald-300"
                    : "bg-red-950 text-red-300"
                }`}
              >
                {initTotal} / 225 pts
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
              {(
                [
                  ["Chassis", initChassis, setInitChassis],
                  ["Suspension", initSusp, setInitSusp],
                  ["Aero", initAero, setInitAero],
                  ["Gearbox", initGear, setInitGear],
                  ["Brakes", initBrakes, setInitBrakes],
                  ["Engine", initEngine, setInitEngine],
                ] as const
              ).map(([label, val, setter]) => (
                <label
                  key={label}
                  className="rounded-lg bg-slate-800/80 p-3 font-semibold"
                >
                  {label}
                  <input
                    type="number"
                    min={25}
                    max={50}
                    value={val}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="mt-1.5 w-full rounded border border-slate-700 bg-slate-900 p-1.5 text-sm text-white"
                  />
                </label>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <div className="w-64 text-xs">
                <span>
                  Initial Handling Target:{" "}
                  <strong>
                    {initBalance < 0
                      ? `${initBalance} Oversteer`
                      : initBalance > 0
                        ? `+${initBalance} Understeer`
                        : "0 Neutral"}
                  </strong>
                </span>
                <input
                  type="range"
                  min={-2}
                  max={2}
                  value={initBalance}
                  onChange={(e) => setInitBalance(Number(e.target.value))}
                  className="mt-1 w-full"
                />
              </div>
              <button
                type="submit"
                disabled={!isChiefDesigner || !initValid}
                className="rounded-lg bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-40"
              >
                Lock In Initial Build
              </button>
            </div>
          </form>
        )}

      {/* Detailed Top-Down 2D F1 Car Blueprint */}
      {currentCar && (
        <div className="mb-6 rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {activeTeam?.ShortName} Car Engineering Blueprint
            </h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded bg-slate-800 px-2.5 py-1 text-emerald-400">
                Compatibility: {currentCar.CompatibilityScore.toFixed(0)}%
              </span>
              <span className="rounded bg-slate-800 px-2.5 py-1 text-sky-300">
                Overall: {currentCar.OverallRating.toFixed(1)}
              </span>
              <span className="rounded bg-slate-800 px-2.5 py-1 text-amber-300">
                Cap Left: $
                {((activeTeam?.CostCapRemaining || 0) / 1_000_000).toFixed(2)}M
              </span>
            </div>
          </div>

          <svg
            viewBox="0 0 860 360"
            className="mx-auto w-full max-w-4xl"
            role="img"
            aria-label="2027 Formula 1 Car Engineering Blueprint"
          >
            {/* Top Rating Boxes & Leader Lines */}
            <g>
              <rect x="20" y="10" width="185" height="54" rx="8" fill="#1e293b" stroke="#475569" />
              <text x="34" y="31" fill="#94a3b8" fontSize="12">Aero (Wings &amp; Body)</text>
              <text x="34" y="52" fill="#ffffff" fontSize="18" fontWeight="bold">{formatPartRating(currentCar.AeroRating)}</text>
              <polyline points="112,64 112,102 152,144" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 3" />

              <rect x="335" y="10" width="190" height="54" rx="8" fill="#1e293b" stroke="#475569" />
              <text x="349" y="31" fill="#94a3b8" fontSize="12">Chassis &amp; Floor</text>
              <text x="349" y="52" fill="#ffffff" fontSize="18" fontWeight="bold">{formatPartRating(currentCar.ChassisRating)}</text>
              <line x1="430" y1="64" x2="430" y2="128" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 3" />

              <rect x="655" y="10" width="185" height="54" rx="8" fill="#1e293b" stroke="#475569" />
              <text x="669" y="31" fill="#94a3b8" fontSize="12">Engine (ICE / ERS)</text>
              <text x="669" y="52" fill="#ffffff" fontSize="18" fontWeight="bold">{formatPartRating(currentCar.EngineRating)}</text>
              <polyline points="745,64 745,102 575,154" fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="4 3" />
            </g>

            {/* 2027 Proportioned Top-Down Formula 1 Car (~5.4m x 1.9m => 2.84:1 ratio, 580x204) */}
            <g transform="translate(130, 78)">
              {/* Floor / Venturi Underbody */}
              <path
                d="M170,32 L515,24 L545,42 L545,162 L515,180 L170,172 L150,145 L150,59 Z"
                fill="#0f172a"
                stroke="#334155"
                strokeWidth="1.5"
              />
              {/* Front Wing Multi-Element Assembly (Wide 2027 span) */}
              <path
                d="M12,18 L54,12 L64,102 L54,192 L12,186 L6,102 Z"
                fill={activeTeam?.ColorPrimary || "#dc2626"}
                stroke="#cbd5e1"
                strokeWidth="1"
              />
              <rect x="6" y="12" width="52" height="7" rx="2" fill={activeTeam?.ColorAccent || "#facc15"} />
              <rect x="6" y="185" width="52" height="7" rx="2" fill={activeTeam?.ColorAccent || "#facc15"} />

              {/* Suspension Wishbones (Front & Rear) */}
              <g stroke="#94a3b8" strokeWidth="3">
                <line x1="120" y1="86" x2="152" y2="34" />
                <line x1="146" y1="86" x2="152" y2="34" />
                <line x1="120" y1="118" x2="152" y2="170" />
                <line x1="146" y1="118" x2="152" y2="170" />
                <line x1="485" y1="84" x2="512" y2="34" />
                <line x1="510" y1="84" x2="512" y2="34" />
                <line x1="485" y1="120" x2="512" y2="170" />
                <line x1="510" y1="120" x2="512" y2="170" />
              </g>

              {/* Black Tyres (Front & Rear) */}
              <rect x="122" y="2" width="56" height="32" rx="7" fill="#09090b" stroke="#27272a" strokeWidth="2" />
              <rect x="122" y="170" width="56" height="32" rx="7" fill="#09090b" stroke="#27272a" strokeWidth="2" />
              <rect x="480" y="0" width="64" height="36" rx="7" fill="#09090b" stroke="#27272a" strokeWidth="2" />
              <rect x="480" y="168" width="64" height="36" rx="7" fill="#09090b" stroke="#27272a" strokeWidth="2" />

              {/* Nose Cone & Monocoque */}
              <path
                d="M20,94 L150,78 L265,72 L265,132 L150,126 L20,110 Z"
                fill={activeTeam?.ColorPrimary || "#dc2626"}
              />
              {/* Sculpted Wide Sidepods */}
              <path
                d="M235,44 Q320,28 460,52 L505,74 L505,130 L460,152 Q320,176 235,160 Z"
                fill={activeTeam?.ColorPrimary || "#dc2626"}
                stroke={activeTeam?.ColorSecondary || "#000"}
                strokeWidth="2"
              />
              {/* Livery Accent Stripes */}
              <path d="M255,56 L445,62 L445,68 L255,63 Z" fill={activeTeam?.ColorAccent || "#facc15"} />
              <path d="M255,141 L445,136 L445,142 L255,148 Z" fill={activeTeam?.ColorAccent || "#facc15"} />

              {/* Cockpit & Halo */}
              <ellipse cx="300" cy="102" rx="38" ry="18" fill="#020617" stroke="#cbd5e1" strokeWidth="2.5" />
              <path d="M264,102 Q300,82 335,98 M264,102 Q300,122 335,106 M324,102 L344,102" fill="none" stroke="#e2e8f0" strokeWidth="3" />

              {/* Engine Cover & Shark Fin */}
              <path d="M342,90 L520,97 L520,107 L342,114 Z" fill={activeTeam?.ColorSecondary || "#0f172a"} />
              <line x1="370" y1="102" x2="548" y2="102" stroke="#94a3b8" strokeWidth="2.5" />

              {/* Rear Wing & DRS Endplates */}
              <rect x="556" y="34" width="32" height="136" rx="5" fill={activeTeam?.ColorSecondary || "#0f172a"} stroke="#cbd5e1" strokeWidth="1.5" />
              <rect x="566" y="40" width="14" height="124" rx="2" fill={activeTeam?.ColorPrimary || "#dc2626"} />
            </g>

            {/* Bottom Rating Boxes & Leader Lines */}
            <g>
              <rect x="20" y="294" width="185" height="54" rx="8" fill="#1e293b" stroke="#475569" />
              <text x="34" y="315" fill="#94a3b8" fontSize="12">Brakes (Ducts &amp; Calipers)</text>
              <text x="34" y="336" fill="#ffffff" fontSize="18" fontWeight="bold">{formatPartRating(currentCar.BrakesRating)}</text>
              <polyline points="125,294 125,274 252,248" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />

              <rect x="335" y="294" width="190" height="54" rx="8" fill="#1e293b" stroke="#475569" />
              <text x="349" y="315" fill="#94a3b8" fontSize="12">Suspension (Wishbones)</text>
              <text x="349" y="336" fill="#ffffff" fontSize="18" fontWeight="bold">{formatPartRating(currentCar.SuspensionRating)}</text>
              <polyline points="430,294 430,268 275,244" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />

              <rect x="655" y="294" width="185" height="54" rx="8" fill="#1e293b" stroke="#475569" />
              <text x="669" y="315" fill="#94a3b8" fontSize="12">Gearbox (8-Speed / Diff)</text>
              <text x="669" y="336" fill="#ffffff" fontSize="18" fontWeight="bold">{formatPartRating(currentCar.GearboxRating)}</text>
              <polyline points="735,294 735,264 615,212" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4 3" />
            </g>
          </svg>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Submit R&D Upgrade (Dictated Cost + 1-Week Turnaround) */}
        <form
          onSubmit={handleSubmitDev}
          className="rounded-xl border border-slate-800 bg-slate-900 p-4"
        >
          <h2 className="mb-3 text-lg font-semibold">
            Commission Car Upgrade (1-Week Turnaround)
          </h2>
          {upgradesLockedWeek1 && (
            <div className="mb-3 rounded-lg border border-amber-500/40 bg-amber-950/60 px-3 py-2 text-xs text-amber-200">
              Locked until Pre-Season Week 2. Complete your Week 1 Initial Car
              Build first.
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs">
              Target Car
              <select
                value={targetCar}
                onChange={(e) =>
                  setTargetCar(e.target.value as "Current" | "NextSeason")
                }
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
              >
                <option value="Current">Current Season Car (1-wk lead)</option>
                <option value="NextSeason">Next Season Car</option>
              </select>
            </label>
            <label className="text-xs">
              Engineering Department
              <select
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
              >
                {PARTS.map((p) => (
                  <option key={p} value={p}>
                    {p} (${(PART_COSTS[p] / 1_000_000).toFixed(1)}M)
                  </option>
                ))}
              </select>
            </label>
            <div className="rounded border border-slate-700 bg-slate-800/60 p-2 text-xs">
              <div className="text-slate-400">Dictated Cost Cap Spend</div>
              <div className="mt-0.5 text-sm font-bold text-amber-300">
                ${(dictatedCost / 1_000_000).toFixed(2)}M
              </div>
            </div>
            <label className="text-xs">
              Wind Tunnel Hours
              <input
                type="number"
                min={0}
                value={windTunnelHours}
                onChange={(e) => setWindTunnelHours(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
              />
            </label>
            <label className="text-xs">
              CFD Items
              <input
                type="number"
                min={0}
                value={cfdItems}
                onChange={(e) => setCfdItems(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
              />
            </label>
            <div className="text-xs">
              <div>
                Handling Balance Shift:{" "}
                <strong>
                  {balanceShift < 0
                    ? `${balanceShift} (Oversteer / Pointy)`
                    : balanceShift > 0
                      ? `+${balanceShift} (Understeer / Planted)`
                      : "0 (Neutral)"}
                </strong>
              </div>
              <input
                type="range"
                min={-2}
                max={2}
                value={balanceShift}
                onChange={(e) => setBalanceShift(Number(e.target.value))}
                className="mt-2 w-full"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>-2 Oversteer</span>
                <span>0 Neutral</span>
                <span>+2 Understeer</span>
              </div>
            </div>
          </div>
          <button
            type="submit"
            disabled={!isChiefDesigner || upgradesLockedWeek1 || upgradedThisWeek}
            className="mt-4 w-full rounded-lg bg-red-600 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-40"
          >
            {upgradesLockedWeek1
              ? "Unlocks in Pre-Season Week 2"
              : upgradedThisWeek
                ? `Upgrade Locked In for Week ${f1Timestamp?.Week} (1/Week Limit)`
                : isChiefDesigner
                  ? "Commission Upgrade"
                  : "Chief Designer / TP Role Required"}
          </button>

          {devStatus && (
            <div
              className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                devStatus.startsWith("Error:")
                  ? "border-red-500/40 bg-red-950/60 text-red-200"
                  : "border-emerald-500/40 bg-emerald-950/60 text-emerald-200"
              }`}
            >
              {devStatus}
            </div>
          )}

          <h3 className="mt-5 mb-2 text-sm font-semibold text-slate-300">
            Upgrade Pipeline ({projects.length})
          </h3>
          <div className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
            {projects.length === 0 ? (
              <p className="text-slate-500">No upgrades commissioned yet.</p>
            ) : (
              projects.slice(0, 8).map((p) => (
                <div
                  key={p.ID}
                  className="flex items-center justify-between rounded bg-slate-800/70 px-2.5 py-1.5"
                >
                  <span>
                    <strong>{p.FocusArea}</strong> ({p.TargetCar}) • $
                    {(p.CapCost / 1_000_000).toFixed(1)}M
                  </span>
                  <span
                    className={
                      p.IsCompleted
                        ? "font-semibold text-emerald-400"
                        : "font-semibold text-amber-300"
                    }
                  >
                    {p.IsCompleted
                      ? "Delivered ✓"
                      : `Pending (Wk ${p.DeliveryWeek})`}
                  </span>
                </div>
              ))
            )}
          </div>

          <h3 className="mt-5 mb-2 text-sm font-semibold text-slate-300">
            ATR Wind Tunnel &amp; CFD Periods
          </h3>
          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
            {teamATR.map((a) => (
              <div key={a.ID} className="rounded bg-slate-800/70 p-2">
                <div className="font-semibold">Period {a.Period}</div>
                <div className="text-slate-400">
                  WT: {a.WindTunnelHoursUsed.toFixed(1)}/
                  {a.WindTunnelHoursTotal.toFixed(1)}h
                </div>
                <div className="text-slate-400">
                  CFD: {a.CFDItemsUsed}/{a.CFDItemsTotal}
                </div>
              </div>
            ))}
          </div>
        </form>

        {/* Power Unit Tuning (300-point cap) & Component Pools */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                Power Unit Department Tuning
              </h2>
              <span
                className={`rounded px-2.5 py-1 text-xs font-bold ${
                  puOverCap
                    ? "bg-red-900/70 text-red-200"
                    : "bg-slate-800 text-emerald-400"
                }`}
              >
                {puTotal.toFixed(0)} / 300 pts
              </span>
            </div>
            <div className="space-y-3 text-xs">
              {(
                [
                  { label: "Peak Power", val: puPeak, setter: setPuPeak },
                  { label: "Driveability", val: puDrive, setter: setPuDrive },
                  { label: "ERS Recovery", val: puErs, setter: setPuErs },
                  { label: "Fuel Efficiency", val: puFuel, setter: setPuFuel },
                  { label: "Reliability", val: puRel, setter: setPuRel },
                ] as const
              ).map(({ label, val, setter }) => (
                <div key={label}>
                  <div className="flex justify-between">
                    <span>{label}</span>
                    <span>{val.toFixed(0)}</span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    value={val}
                    onChange={(e) => setter(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={!isChiefDesigner || puOverCap}
              onClick={handleTunePU}
              className="mt-4 w-full rounded-lg bg-sky-600 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
            >
              {puOverCap
                ? "Over 300-Point Limit — Reduce Tuning"
                : "Save PU Tuning"}
            </button>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h2 className="mb-3 text-lg font-semibold">PU Component Pools</h2>
            <div className="space-y-3">
              {teamDrivers.map((d) => {
                const driverParts = puPool.filter((p) => p.DriverID === d.ID);
                const activeParts = driverParts.filter((p) => p.IsActive);
                return (
                  <div key={d.ID} className="rounded-lg bg-slate-800/70 p-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                      <span>
                        {d.FirstName} {d.LastName}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-amber-300">
                          Grid Pen: +{d.PendingGridPenalty}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRunDyno(d.ID)}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                        >
                          Run Dyno
                        </button>
                      </div>
                    </div>
                    {dynoMap[d.ID] && (
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded bg-slate-950/80 px-2.5 py-1.5 text-xs">
                        <span>
                          Dyno Output:{" "}
                          <strong className="text-emerald-400">
                            {dynoMap[d.ID].currentBhp.toFixed(1)} bhp
                          </strong>{" "}
                          <span className="text-slate-400">
                            (Nominal {dynoMap[d.ID].nominalBhp.toFixed(1)} bhp)
                          </span>
                        </span>
                        <span className="text-amber-300">
                          Wear Loss: -{dynoMap[d.ID].wearLossBhp.toFixed(1)} bhp
                          (+{(dynoMap[d.ID].lapTimeDeltaMs / 1000).toFixed(3)}
                          s/lap)
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {activeParts.map((p) => {
                        const ownedCount = driverParts.filter(
                          (x) => x.ComponentType === p.ComponentType,
                        ).length;
                        return (
                          <div
                            key={p.ID}
                            className="flex items-center justify-between rounded bg-slate-900 px-2 py-1.5"
                          >
                            <div>
                              <div className="font-medium">
                                {p.ComponentType} #{p.UnitNumber} ({ownedCount}/
                                {maxAllowedForType(p.ComponentType)})
                              </div>
                              <div className="text-slate-400">
                                Wear: {p.WearPercent.toFixed(0)}%
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!isRaceEngineer && !isChiefDesigner}
                              onClick={() =>
                                setSwapModal({
                                  driverId: d.ID,
                                  driverName: `${d.FirstName} ${d.LastName}`,
                                  componentType: p.ComponentType,
                                })
                              }
                              className="rounded bg-slate-700 px-2 py-1 text-[11px] hover:bg-slate-600 disabled:opacity-40"
                            >
                              Swap
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* PU Component Swap / Buy Modal */}
      {swapModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-5 text-slate-100 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {swapModal.driverName} — {swapModal.componentType} Pool
              </h3>
              <button
                type="button"
                onClick={() => setSwapModal(null)}
                className="text-sm text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <p className="mb-3 text-xs text-slate-400">
              Seasonal Limit: {maxAllowedForType(swapModal.componentType)}{" "}
              units. Swapping between owned units incurs no penalty.
            </p>
            <div className="mb-4 max-h-64 space-y-2 overflow-y-auto text-xs">
              {puPool
                .filter(
                  (p) =>
                    p.DriverID === swapModal.driverId &&
                    p.ComponentType === swapModal.componentType,
                )
                .map((u) => (
                  <div
                    key={u.ID}
                    className="flex items-center justify-between rounded-lg bg-slate-800 px-3 py-2"
                  >
                    <div>
                      <span className="font-semibold">
                        Unit #{u.UnitNumber}
                      </span>
                      <span className="ml-2 text-slate-400">
                        Wear: {u.WearPercent.toFixed(0)}%
                        {u.IsDestroyed ? " (Destroyed)" : ""}
                        {u.IsActive ? " • MOUNTED" : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={u.IsActive || u.IsDestroyed}
                      onClick={() =>
                        handleSelectUnit(
                          swapModal.driverId,
                          swapModal.componentType,
                          u.UnitNumber,
                        )
                      }
                      className="rounded bg-sky-600 px-2.5 py-1 font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
                    >
                      {u.IsActive ? "Mounted" : "Mount"}
                    </button>
                  </div>
                ))}
            </div>
            <button
              type="button"
              onClick={() =>
                handleBuyUnit(swapModal.driverId, swapModal.componentType)
              }
              className="w-full rounded-lg bg-amber-600 py-2 text-xs font-semibold text-white hover:bg-amber-500"
            >
              Buy Additional {swapModal.componentType} (Penalty applies only if
              mounted at weekend start)
            </button>
          </div>
        </div>
      )}
    </SimF1PageShell>
  );
};

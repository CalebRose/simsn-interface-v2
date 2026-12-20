import React, { useEffect, useMemo, useState } from "react";
import { f1Service } from "../../_services/f1Service";
import { useSimF1Store } from "../../context/SimF1Context";
import { PUComponentPool } from "../../models/f1Models";
import { SimF1Nav } from "./SimF1Nav";

const PARTS = [
  "Chassis",
  "Suspension",
  "Aero",
  "Gearbox",
  "Brakes",
  "Engine",
] as const;

export const SimF1CarDevPage: React.FC = () => {
  const {
    activeTeam,
    cars,
    powerUnits,
    atr,
    drivers,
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

  const [targetCar, setTargetCar] = useState<"Current" | "NextSeason">(
    "Current",
  );
  const [focusArea, setFocusArea] = useState<string>("Aero");
  const [capCost, setCapCost] = useState<number>(2500000);
  const [windTunnelHours, setWindTunnelHours] = useState<number>(15);
  const [cfdItems, setCfdItems] = useState<number>(100);
  const [balanceShift, setBalanceShift] = useState<number>(0);

  const [puPool, setPuPool] = useState<PUComponentPool[]>([]);
  const [puPeak, setPuPeak] = useState(70);
  const [puDrive, setPuDrive] = useState(70);
  const [puErs, setPuErs] = useState(70);
  const [puFuel, setPuFuel] = useState(70);
  const [puRel, setPuRel] = useState(70);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (currentPU) {
      setPuPeak(currentPU.PeakPowerTuning);
      setPuDrive(currentPU.Driveability);
      setPuErs(currentPU.ERSRecovery);
      setPuFuel(currentPU.FuelEfficiency);
      setPuRel(currentPU.ReliabilityTuning);
    }
  }, [currentPU]);

  useEffect(() => {
    if (!activeTeam) return;
    f1Service
      .getTeamDetails(activeTeam.ID)
      .then((d) => setPuPool(d.puPool || []))
      .catch(() => {});
  }, [activeTeam]);

  const handleSubmitDev = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeam || !f1Timestamp) return;
    setFeedback("");
    try {
      await f1Service.submitCarDev(
        {
          F1TeamID: activeTeam.ID,
          Season: f1Timestamp.Season,
          Week: f1Timestamp.Week,
          Phase: f1Timestamp.Phase === "preseason" ? "preseason" : "inseason",
          TargetCar: targetCar,
          FocusArea: focusArea,
          CapCost: capCost,
          WindTunnelHours: windTunnelHours,
          CFDItems: cfdItems,
          BalanceShift: balanceShift,
        },
        firebaseUid,
      );
      setFeedback(`Submitted ${focusArea} upgrade for ${targetCar} car.`);
      await refreshBootstrap();
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  const handleTunePU = async () => {
    if (!activeTeam || !f1Timestamp) return;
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

  const handleSwapPU = async (driverId: number, componentType: string) => {
    if (!activeTeam || !f1Timestamp) return;
    try {
      const res = await f1Service.swapPUComponent(
        {
          f1TeamId: activeTeam.ID,
          driverId,
          season: f1Timestamp.Season,
          componentType,
        },
        firebaseUid,
      );
      setFeedback(
        `Installed fresh ${componentType} (Unit #${res.component.UnitNumber}). Grid penalty: +${res.gridPenalty} places.`,
      );
      const details = await f1Service.getTeamDetails(activeTeam.ID);
      setPuPool(details.puPool || []);
      await refreshBootstrap();
    } catch (err: any) {
      setFeedback(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 text-slate-100">
      <SimF1Nav />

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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 6-Part Car Ratings & Compatibility */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              {activeTeam?.ShortName} Car Departments
            </h2>
            <span className="rounded bg-slate-800 px-2.5 py-1 text-xs font-semibold text-emerald-400">
              Compatibility:{" "}
              {currentCar ? currentCar.CompatibilityScore.toFixed(0) : 100}%
            </span>
          </div>

          {currentCar && (
            <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              {[
                ["Chassis & Floor", currentCar.ChassisRating],
                ["Suspension", currentCar.SuspensionRating],
                ["Aero", currentCar.AeroRating],
                ["Gearbox", currentCar.GearboxRating],
                ["Brakes", currentCar.BrakesRating],
                ["Engine", currentCar.EngineRating],
              ].map(([label, val]) => (
                <div key={String(label)} className="rounded-lg bg-slate-800 p-3">
                  <div className="text-xs text-slate-400">{label}</div>
                  <div className="mt-1 text-lg font-bold text-white">
                    {Number(val).toFixed(1)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {currentCar && (
            <div className="mt-4 flex flex-wrap justify-between gap-2 rounded-lg bg-slate-800/60 px-3 py-2 text-xs text-slate-300">
              <span>Overall: {currentCar.OverallRating.toFixed(1)}</span>
              <span>
                Handling Balance: {currentCar.BalanceCharacteristic} (
                {currentCar.BalanceCharacteristic < 0
                  ? "Oversteer"
                  : currentCar.BalanceCharacteristic > 0
                    ? "Understeer"
                    : "Neutral"}
                )
              </span>
              <span>
                Cap Remaining: $
                {((activeTeam?.CostCapRemaining || 0) / 1_000_000).toFixed(2)}M
              </span>
            </div>
          )}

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
        </div>

        {/* Submit R&D Upgrade */}
        <form
          onSubmit={handleSubmitDev}
          className="rounded-xl border border-slate-800 bg-slate-900 p-4"
        >
          <h2 className="mb-3 text-lg font-semibold">
            Submit Car Development Project
          </h2>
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
                <option value="Current">Current Season Car (2-wk lead)</option>
                <option value="NextSeason">Next Season Car</option>
              </select>
            </label>
            <label className="text-xs">
              Department
              <select
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
              >
                {PARTS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Cost Cap Spend ($)
              <input
                type="number"
                value={capCost}
                onChange={(e) => setCapCost(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
              />
            </label>
            <label className="text-xs">
              Wind Tunnel Hours
              <input
                type="number"
                value={windTunnelHours}
                onChange={(e) => setWindTunnelHours(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
              />
            </label>
            <label className="text-xs">
              CFD Items
              <input
                type="number"
                value={cfdItems}
                onChange={(e) => setCfdItems(Number(e.target.value))}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-800 p-2 text-sm"
              />
            </label>
            <label className="text-xs">
              Handling Balance Shift ({balanceShift})
              <input
                type="range"
                min={-2}
                max={2}
                value={balanceShift}
                onChange={(e) => setBalanceShift(Number(e.target.value))}
                className="mt-2 w-full"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={!isChiefDesigner}
            className="mt-4 w-full rounded-lg bg-red-600 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-40"
          >
            {isChiefDesigner
              ? "Commission Upgrade"
              : "Chief Designer / TP Role Required"}
          </button>
        </form>

        {/* Power Unit Tuning */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="mb-3 text-lg font-semibold">
            Power Unit Department Tuning
          </h2>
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
            disabled={!isChiefDesigner}
            onClick={handleTunePU}
            className="mt-4 w-full rounded-lg bg-sky-600 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
          >
            Save PU Tuning
          </button>
        </div>

        {/* PU Component Pools & Strategic Swaps */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="mb-3 text-lg font-semibold">
            PU Component Pools &amp; Strategic Swaps
          </h2>
          <div className="space-y-3">
            {teamDrivers.map((d) => {
              const parts = puPool.filter((p) => p.DriverID === d.ID && p.IsActive);
              return (
                <div key={d.ID} className="rounded-lg bg-slate-800/70 p-3">
                  <div className="mb-2 flex justify-between text-sm font-semibold">
                    <span>
                      {d.FirstName} {d.LastName}
                    </span>
                    <span className="text-xs text-amber-300">
                      Pending Grid Penalty: +{d.PendingGridPenalty}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {parts.map((p) => (
                      <div
                        key={p.ID}
                        className="flex items-center justify-between rounded bg-slate-900 px-2 py-1.5"
                      >
                        <div>
                          <div className="font-medium">
                            {p.ComponentType} #{p.UnitNumber}
                          </div>
                          <div className="text-slate-400">
                            Wear: {p.WearPercent.toFixed(0)}%
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!isRaceEngineer && !isChiefDesigner}
                          onClick={() => handleSwapPU(d.ID, p.ComponentType)}
                          className="rounded bg-slate-700 px-2 py-1 text-[11px] hover:bg-slate-600 disabled:opacity-40"
                        >
                          Swap
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

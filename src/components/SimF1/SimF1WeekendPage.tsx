import React, { useEffect, useMemo, useState } from "react";
import { f1Service } from "../../_services/f1Service";
import { useSimF1Store } from "../../context/SimF1Context";
import {
  DiscordStreamPayload,
  PracticeTrimSubmission,
  RaceLapChart,
  RaceLapEvent,
  RaceResult,
  RaceStrategy,
} from "../../models/f1Models";
import { SimF1PageShell } from "./SimF1Nav";

const makeDefaultTrims = (
  weekendId: number,
  teamId: number,
  driverId: number,
  isSprint: boolean,
): PracticeTrimSubmission[] => {
  const count = isSprint ? 2 : 3;
  const out: PracticeTrimSubmission[] = [];
  for (const cat of ["Qualifying", "Race"] as const) {
    for (let s = 1; s <= count; s++) {
      out.push({
        RaceWeekendID: weekendId,
        F1TeamID: teamId,
        DriverID: driverId,
        TrimCategory: cat,
        SlotNumber: s,
        FrontWingAngle: s === 1 ? 26 : s === 2 ? 24 : 21,
        RearWingAngle: s === 1 ? 24 : s === 2 ? 24 : 25,
        AeroBalance: 0,
        SuspensionStiff: s === 1 ? 4 : s === 2 ? 6 : 8,
        GearRatioBias: 5,
        TyrePressure: 22,
        FuelSaveMode: cat === "Race" ? 2 : 0,
        EnginePushMode: cat === "Qualifying" ? 9 : 6,
      });
    }
  }
  return out;
};

export const SimF1WeekendPage: React.FC = () => {
  const {
    calendar,
    activeTeam,
    drivers,
    f1Timestamp,
    isRaceEngineer,
    firebaseUid,
  } = useSimF1Store();

  const [selectedWeekendId, setSelectedWeekendId] = useState<number>(0);
  const [selectedDriverId, setSelectedDriverId] = useState<number>(0);
  const [trims, setTrims] = useState<PracticeTrimSubmission[]>([]);
  const [strategy, setStrategy] = useState<RaceStrategy>({
    RaceWeekendID: 0,
    F1TeamID: 0,
    DriverID: 0,
    StartingCompound: "Medium",
    PlannedStops: 1,
    Stint2Compound: "Hard",
    Stint3Compound: "Medium",
    PitWindowLap1: 28,
    PitWindowLap2: 0,
    SafetyCarWearThreshold: 50,
    Aggression: 5,
  });

  const [results, setResults] = useState<RaceResult[]>([]);
  const [submittedTrims, setSubmittedTrims] = useState<
    PracticeTrimSubmission[]
  >([]);
  const [lapEvents, setLapEvents] = useState<RaceLapEvent[]>([]);
  const [lapCharts, setLapCharts] = useState<RaceLapChart[]>([]);
  const [stream, setStream] = useState<DiscordStreamPayload | null>(null);
  const [sessionTab, setSessionTab] = useState<"Qualifying" | "GrandPrix">(
    "GrandPrix",
  );
  const [msg, setMsg] = useState("");

  const teamDrivers = useMemo(
    () =>
      drivers.filter(
        (d) => d.CurrentTeamID === activeTeam?.ID && !d.IsReserve,
      ),
    [drivers, activeTeam],
  );

  const selectedWeekend = useMemo(
    () => calendar.find((w) => w.ID === selectedWeekendId) || calendar[0] || null,
    [calendar, selectedWeekendId],
  );

  const tyreLife = useMemo(() => {
    const stress = selectedWeekend?.TyreStress || 1.0;
    return {
      Soft: Math.round(24 / stress),
      Medium: Math.round(34 / stress),
      Hard: Math.round(46 / stress),
    };
  }, [selectedWeekend]);

  useEffect(() => {
    if (!selectedWeekendId && calendar.length > 0) {
      const currentRound =
        calendar.find((w) => w.RoundNumber === f1Timestamp?.Week) ||
        calendar[0];
      setSelectedWeekendId(currentRound.ID);
    }
  }, [calendar, f1Timestamp, selectedWeekendId]);

  useEffect(() => {
    if (teamDrivers.length > 0 && !selectedDriverId) {
      setSelectedDriverId(teamDrivers[0].ID);
    }
  }, [teamDrivers, selectedDriverId]);

  useEffect(() => {
    if (!selectedWeekend || !activeTeam || !selectedDriverId) return;
    setTrims(
      makeDefaultTrims(
        selectedWeekend.ID,
        activeTeam.ID,
        selectedDriverId,
        selectedWeekend.IsSprint,
      ),
    );
    setStrategy((prev) => ({
      ...prev,
      RaceWeekendID: selectedWeekend.ID,
      F1TeamID: activeTeam.ID,
      DriverID: selectedDriverId,
      PitWindowLap1: Math.round(selectedWeekend.Laps / 2),
      PitWindowLap2: Math.round((selectedWeekend.Laps * 2) / 3),
    }));

    f1Service
      .getWeekendResults(selectedWeekend.ID)
      .then((res) => {
        setResults(res.results || []);
        setSubmittedTrims(res.trims || []);
        setLapEvents(res.lapEvents || []);
        setLapCharts(res.lapCharts || []);
      })
      .catch(() => {});
  }, [selectedWeekend, activeTeam, selectedDriverId]);

  const handleSaveTrims = async () => {
    if (!selectedWeekend || !activeTeam || !selectedDriverId) return;
    setMsg("");
    try {
      await f1Service.submitPracticeTrims(
        {
          raceWeekendId: selectedWeekend.ID,
          f1TeamId: activeTeam.ID,
          driverId: selectedDriverId,
          trims,
        },
        firebaseUid,
      );
      setMsg("Practice trims saved.");
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleSaveStrategy = async () => {
    setMsg("");
    try {
      await f1Service.submitRaceStrategy(strategy, firebaseUid);
      setMsg("Race strategy saved.");
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleLoadStream = async (session: "Qualifying" | "GrandPrix") => {
    if (!selectedWeekend) return;
    setSessionTab(session);
    try {
      const s = await f1Service.getDiscordStream(selectedWeekend.ID, session);
      setStream(s);
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const driverName = (id: number) => {
    const d = drivers.find((dr) => dr.ID === id);
    return d ? `${d.FirstName} ${d.LastName}` : `#${id}`;
  };

  const sessionResults = useMemo(
    () =>
      results
        .filter((r) => r.SessionType === sessionTab)
        .sort((a, b) => a.FinishPosition - b.FinishPosition),
    [results, sessionTab],
  );

  return (
    <SimF1PageShell>
      {msg && (
        <div className="mb-4 rounded-lg border border-sky-500/40 bg-sky-950/60 px-4 py-2 text-sm text-sky-200">
          {msg}
        </div>
      )}

      {/* Calendar & Driver Selector */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select Race Weekend"
            value={selectedWeekend?.ID || ""}
            onChange={(e) => setSelectedWeekendId(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
          >
            {calendar.map((w) => (
              <option key={w.ID} value={w.ID}>
                R{w.RoundNumber}: {w.GrandPrix}{" "}
                {w.IsSprint ? "(Sprint)" : ""} — {w.Status}
              </option>
            ))}
          </select>

          <select
            aria-label="Select Driver"
            value={selectedDriverId}
            onChange={(e) => setSelectedDriverId(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
          >
            {teamDrivers.map((d) => (
              <option key={d.ID} value={d.ID}>
                {d.FirstName} {d.LastName}
              </option>
            ))}
          </select>
        </div>

        {selectedWeekend && (
          <div className="text-xs text-slate-300">
            {selectedWeekend.CircuitName} • {selectedWeekend.Laps} laps •{" "}
            {selectedWeekend.BaseWeather} • Tyre Est: Soft ~{tyreLife.Soft}L /
            Med ~{tyreLife.Medium}L / Hard ~{tyreLife.Hard}L
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Practice Trims */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Practice Trims ({selectedWeekend?.IsSprint ? "2Q / 2R" : "3Q / 3R"})
            </h2>
            <button
              type="button"
              disabled={!isRaceEngineer}
              onClick={handleSaveTrims}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-40"
            >
              Save Trims
            </button>
          </div>
          <div className="space-y-3">
            {trims.map((t, idx) => (
              <div
                key={`${t.TrimCategory}-${t.SlotNumber}`}
                className="rounded-lg bg-slate-800/70 p-3 text-xs"
              >
                <div className="mb-2 font-semibold text-sky-300">
                  {t.TrimCategory} Trim #{t.SlotNumber}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label>
                    Front Wing ({t.FrontWingAngle})
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={t.FrontWingAngle}
                      onChange={(e) => {
                        const copy = [...trims];
                        copy[idx].FrontWingAngle = Number(e.target.value);
                        setTrims(copy);
                      }}
                      className="mt-1 w-full rounded bg-slate-900 p-1"
                    />
                  </label>
                  <label>
                    Rear Wing ({t.RearWingAngle})
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={t.RearWingAngle}
                      onChange={(e) => {
                        const copy = [...trims];
                        copy[idx].RearWingAngle = Number(e.target.value);
                        setTrims(copy);
                      }}
                      className="mt-1 w-full rounded bg-slate-900 p-1"
                    />
                  </label>
                  <label>
                    Suspension ({t.SuspensionStiff})
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={t.SuspensionStiff}
                      onChange={(e) => {
                        const copy = [...trims];
                        copy[idx].SuspensionStiff = Number(e.target.value);
                        setTrims(copy);
                      }}
                      className="mt-1 w-full rounded bg-slate-900 p-1"
                    />
                  </label>
                  <label>
                    Gear Ratios ({t.GearRatioBias})
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={t.GearRatioBias}
                      onChange={(e) => {
                        const copy = [...trims];
                        copy[idx].GearRatioBias = Number(e.target.value);
                        setTrims(copy);
                      }}
                      className="mt-1 w-full rounded bg-slate-900 p-1"
                    />
                  </label>
                  <label>
                    Tyre PSI ({t.TyrePressure})
                    <input
                      type="number"
                      min={18}
                      max={26}
                      value={t.TyrePressure}
                      onChange={(e) => {
                        const copy = [...trims];
                        copy[idx].TyrePressure = Number(e.target.value);
                        setTrims(copy);
                      }}
                      className="mt-1 w-full rounded bg-slate-900 p-1"
                    />
                  </label>
                  <label>
                    Engine Mode ({t.EnginePushMode})
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={t.EnginePushMode}
                      onChange={(e) => {
                        const copy = [...trims];
                        copy[idx].EnginePushMode = Number(e.target.value);
                        setTrims(copy);
                      }}
                      className="mt-1 w-full rounded bg-slate-900 p-1"
                    />
                  </label>
                  <label>
                    Fuel Mix ({t.FuelSaveMode})
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={t.FuelSaveMode}
                      onChange={(e) => {
                        const copy = [...trims];
                        copy[idx].FuelSaveMode = Number(e.target.value);
                        setTrims(copy);
                      }}
                      className="mt-1 w-full rounded bg-slate-900 p-1"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Race Strategy & Evaluated Practice Feedback */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                Pit &amp; Tyre Strategy
              </h2>
              <button
                type="button"
                disabled={!isRaceEngineer}
                onClick={handleSaveStrategy}
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
              >
                Save Strategy
              </button>
            </div>

            <div className="mb-3 rounded bg-slate-800/60 p-2.5 text-[11px] text-slate-300">
              Tyre Wear Guide: <strong>50%</strong> pace degrades •{" "}
              <strong>75%</strong> heavy deg • <strong>90%</strong> puncture
              risk • <strong>100%</strong> tyre failure
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <label>
                Start Tyre
                <select
                  value={strategy.StartingCompound}
                  onChange={(e) =>
                    setStrategy({
                      ...strategy,
                      StartingCompound: e.target.value as any,
                    })
                  }
                  className="mt-1 w-full rounded bg-slate-800 p-1.5"
                >
                  <option value="Soft">Soft (~{tyreLife.Soft}L)</option>
                  <option value="Medium">Medium (~{tyreLife.Medium}L)</option>
                  <option value="Hard">Hard (~{tyreLife.Hard}L)</option>
                </select>
              </label>
              <label>
                Planned Stops
                <select
                  value={strategy.PlannedStops}
                  onChange={(e) =>
                    setStrategy({
                      ...strategy,
                      PlannedStops: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded bg-slate-800 p-1.5"
                >
                  <option value={1}>1 Stop</option>
                  <option value={2}>2 Stops</option>
                  <option value={3}>3 Stops</option>
                </select>
              </label>
              <label>
                Aggression ({strategy.Aggression})
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={strategy.Aggression}
                  onChange={(e) =>
                    setStrategy({
                      ...strategy,
                      Aggression: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded bg-slate-800 p-1.5"
                />
              </label>
              <label>
                Stop 1 Lap
                <input
                  type="number"
                  min={1}
                  max={selectedWeekend?.Laps || 78}
                  value={strategy.PitWindowLap1}
                  onChange={(e) =>
                    setStrategy({
                      ...strategy,
                      PitWindowLap1: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded bg-slate-800 p-1.5"
                />
              </label>
              <label>
                Stint 2 Tyre
                <select
                  value={strategy.Stint2Compound}
                  onChange={(e) =>
                    setStrategy({
                      ...strategy,
                      Stint2Compound: e.target.value as any,
                    })
                  }
                  className="mt-1 w-full rounded bg-slate-800 p-1.5"
                >
                  <option value="Soft">Soft</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </label>
              {strategy.PlannedStops >= 2 && (
                <>
                  <label>
                    Stop 2 Lap
                    <input
                      type="number"
                      min={1}
                      max={selectedWeekend?.Laps || 78}
                      value={strategy.PitWindowLap2}
                      onChange={(e) =>
                        setStrategy({
                          ...strategy,
                          PitWindowLap2: Number(e.target.value),
                        })
                      }
                      className="mt-1 w-full rounded bg-slate-800 p-1.5"
                    />
                  </label>
                  <label>
                    Stint 3 Tyre
                    <select
                      value={strategy.Stint3Compound}
                      onChange={(e) =>
                        setStrategy({
                          ...strategy,
                          Stint3Compound: e.target.value as any,
                        })
                      }
                      className="mt-1 w-full rounded bg-slate-800 p-1.5"
                    >
                      <option value="Soft">Soft</option>
                      <option value="Medium">Medium</option>
                      <option value="Hard">Hard</option>
                    </select>
                  </label>
                </>
              )}
            </div>

            <div className="mt-3 text-xs">
              <div className="flex justify-between">
                <span>Safety Car Early Pit Wear Threshold</span>
                <strong>{strategy.SafetyCarWearThreshold}% wear</strong>
              </div>
              <input
                type="range"
                min={20}
                max={90}
                step={5}
                value={strategy.SafetyCarWearThreshold}
                onChange={(e) =>
                  setStrategy({
                    ...strategy,
                    SafetyCarWearThreshold: Number(e.target.value),
                  })
                }
                className="mt-1 w-full"
              />
            </div>
          </div>

          {/* Practice Feedback */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h2 className="mb-2 text-lg font-semibold">
              Practice Trim Telemetry &amp; Driver Feedback
            </h2>
            <div className="max-h-56 space-y-2 overflow-y-auto text-xs">
              {submittedTrims
                .filter((t) => t.DriverID === selectedDriverId)
                .map((t) => (
                  <div
                    key={t.ID}
                    className={`rounded-lg border p-2.5 ${
                      t.IsSelectedBest
                        ? "border-emerald-500/60 bg-emerald-950/30"
                        : "border-slate-800 bg-slate-800/50"
                    }`}
                  >
                    <div className="flex justify-between font-semibold">
                      <span>
                        {t.TrimCategory} #{t.SlotNumber}{" "}
                        {t.IsSelectedBest ? "• SELECTED BEST" : ""}
                      </span>
                      <span>
                        {t.PracticeLapMs
                          ? `${(t.PracticeLapMs / 1000).toFixed(3)}s`
                          : "-"}{" "}
                        • {t.SetupConfidence ?? 0}% conf
                      </span>
                    </div>
                    {t.DriverFeedbackNote && (
                      <div className="mt-1 text-slate-300">
                        &ldquo;{t.DriverFeedbackNote}&rdquo;
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Session Results & Discord Stream */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleLoadStream("Qualifying")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  sessionTab === "Qualifying"
                    ? "bg-red-600 text-white"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                Qualifying + Discord Stream
              </button>
              <button
                type="button"
                onClick={() => handleLoadStream("GrandPrix")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  sessionTab === "GrandPrix"
                    ? "bg-red-600 text-white"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                Grand Prix + Lap Stream
              </button>
            </div>
            <span className="text-xs text-slate-400">
              {lapCharts.length} lap snapshots • {lapEvents.length} race events
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="max-h-80 overflow-y-auto rounded-lg bg-slate-800/50 p-3 text-xs">
              {sessionResults.length === 0 ? (
                <p className="text-slate-400">No results recorded yet.</p>
              ) : (
                sessionResults.map((r) => (
                  <div
                    key={r.ID}
                    className="flex items-center justify-between border-b border-slate-800 py-1.5"
                  >
                    <span>
                      P{r.FinishPosition} {driverName(r.DriverID)}
                      {r.FastestLap ? " (FL)" : ""}
                    </span>
                    <span className="text-slate-300">
                      {r.DNF
                        ? `DNF (${r.DNFReason})`
                        : r.TimePenaltySec > 0
                          ? `+${r.TimePenaltySec}s pen • ${r.PointsAwarded} pts`
                          : `${r.PointsAwarded} pts`}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="max-h-80 overflow-y-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
              {stream ? (
                <>
                  <div className="mb-2 font-bold text-white">{stream.title}</div>
                  {stream.lines.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </>
              ) : (
                <p className="text-slate-500">
                  Click &ldquo;Qualifying + Discord Stream&rdquo; or &ldquo;Grand Prix + Lap
                  Stream&rdquo; to preview the Discord stream output.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </SimF1PageShell>
  );
};

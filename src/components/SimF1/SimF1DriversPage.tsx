import React, { useMemo, useState } from "react";
import { f1Service } from "../../_services/f1Service";
import { useSimF1Store } from "../../context/SimF1Context";
import { F1Driver } from "../../models/f1Models";
import { SimF1PageShell } from "./SimF1Nav";

const FOCUSES = [
  "Balanced",
  "Pace",
  "QualifyingSkill",
  "Racecraft",
  "TyreManagement",
  "WetWeather",
  "Consistency",
  "Feedback",
];

const DriverAttributeGrid: React.FC<{ driver: F1Driver }> = ({ driver }) => {
  const attrs = [
    ["Pace", driver.Pace],
    ["Qualifying", driver.QualifyingSkill],
    ["Racecraft", driver.Racecraft],
    ["Tyre Mgmt", driver.TyreManagement],
    ["Wet Weather", driver.WetWeather],
    ["Consistency", driver.Consistency],
    ["Feedback", driver.Feedback],
    ["Potential", driver.Potential],
    ["Morale", driver.Morale],
  ];
  return (
    <div className="grid grid-cols-3 gap-2 text-xs">
      {attrs.map(([label, val]) => (
        <div
          key={String(label)}
          className="flex items-center justify-between rounded bg-slate-800/80 px-2.5 py-1.5"
        >
          <span className="text-slate-400">{label}</span>
          <span className="font-bold text-white">{val}</span>
        </div>
      ))}
    </div>
  );
};

export const SimF1DriversPage: React.FC = () => {
  const {
    activeTeam,
    drivers,
    isTeamPrincipal,
    firebaseUid,
    refreshBootstrap,
  } = useSimF1Store();

  const [msg, setMsg] = useState("");

  const mainDrivers = useMemo(
    () =>
      drivers
        .filter(
          (d) =>
            d.CurrentSeries === "F1" &&
            d.CurrentTeamID === activeTeam?.ID &&
            !d.IsReserve &&
            !d.IsRetired,
        )
        .slice(0, 2),
    [drivers, activeTeam],
  );

  const reserveDriver = useMemo(
    () =>
      drivers.find(
        (d) =>
          d.CurrentSeries === "F1" &&
          d.CurrentTeamID === activeTeam?.ID &&
          d.IsReserve &&
          !d.IsRetired,
      ) || null,
    [drivers, activeTeam],
  );

  const academySlots = useMemo(() => {
    const slots: Array<F1Driver | null> = [null, null, null, null, null];
    // Academy placements will populate here once junior formulas are wired.
    return slots;
  }, []);

  const handleTrainingFocus = async (driverId: number, focus: string) => {
    if (!activeTeam) return;
    setMsg("");
    try {
      await f1Service.setTrainingFocus(
        { f1TeamId: activeTeam.ID, driverId, focus },
        firebaseUid,
      );
      setMsg(`Updated driver training focus to ${focus}.`);
      await refreshBootstrap();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  return (
    <SimF1PageShell>
      {msg && (
        <div className="mb-4 rounded-lg border border-sky-500/40 bg-sky-950/60 px-4 py-2 text-sm text-sky-200">
          {msg}
        </div>
      )}

      {/* Two Main Drivers Side-by-Side */}
      <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-2">
        {mainDrivers.map((d, idx) => (
          <div
            key={d.ID}
            className="rounded-xl border border-slate-800 bg-slate-900 p-5 shadow"
          >
            <div className="mb-3 flex items-start justify-between">
              <div>
                <span className="rounded bg-red-600/20 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                  Car #{idx + 1} • Main Driver
                </span>
                <h2 className="mt-1 text-xl font-bold">
                  {d.FirstName} {d.LastName}
                </h2>
                <p className="text-xs text-slate-400">
                  {d.Nationality} • Age {d.Age} (Prime {d.PrimeStartAge}–
                  {d.PrimeEndAge}) • {d.F1RaceStarts} GP Starts
                </p>
              </div>
              <div className="text-right text-xs">
                <div className="font-semibold text-amber-300">
                  {d.SeasonPoints} pts ({d.SeasonWins}W / {d.SeasonPodiums}P)
                </div>
                <div className="text-slate-400">
                  Career: {d.CareerWins}W • {d.Championships} WDC
                </div>
              </div>
            </div>

            <DriverAttributeGrid driver={d} />

            {/* Driver Training & Handling Preference Section */}
            <div className="mt-4 rounded-lg border border-slate-800 bg-slate-800/50 p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-sky-300">
                  Driver Training &amp; Handling
                </span>
                <span className="rounded bg-slate-900 px-2 py-0.5 text-slate-300">
                  Preference:{" "}
                  <strong>{d.HandlingStyle || "Neutral"}</strong> (Aero{" "}
                  {d.PreferredAeroBalance >= 0
                    ? `+${d.PreferredAeroBalance}`
                    : d.PreferredAeroBalance}
                  , Stiff{" "}
                  {d.PreferredStiffness >= 0
                    ? `+${d.PreferredStiffness}`
                    : d.PreferredStiffness}
                  )
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">Training Focus:</span>
                <select
                  aria-label={`Training Focus for ${d.LastName}`}
                  disabled={!isTeamPrincipal}
                  value={d.TrainingFocus || "Balanced"}
                  onChange={(e) => handleTrainingFocus(d.ID, e.target.value)}
                  className="flex-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
                >
                  {FOCUSES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Reserve Driver Centered Underneath */}
      <div className="mb-8 flex justify-center">
        <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-4">
          <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
            Reserve Driver
          </span>
          {reserveDriver ? (
            <>
              <div className="mt-1 flex items-center justify-between">
                <h3 className="text-lg font-bold">
                  {reserveDriver.FirstName} {reserveDriver.LastName}
                </h3>
                <span className="text-xs text-slate-400">
                  Age {reserveDriver.Age} • {reserveDriver.Nationality}
                </span>
              </div>
              <div className="mt-3">
                <DriverAttributeGrid driver={reserveDriver} />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 rounded bg-slate-800/60 px-2.5 py-2 text-xs">
                <span className="text-slate-300">
                  Pref: <strong>{reserveDriver.HandlingStyle || "Neutral"}</strong>
                </span>
                <select
                  aria-label="Reserve Driver Training Focus"
                  disabled={!isTeamPrincipal}
                  value={reserveDriver.TrainingFocus || "Balanced"}
                  onChange={(e) =>
                    handleTrainingFocus(reserveDriver.ID, e.target.value)
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs"
                >
                  {FOCUSES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <p className="mt-2 text-xs text-slate-400">
              No reserve driver currently signed.
            </p>
          )}
        </div>
      </div>

      {/* Academy Slots (5) */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
        <h2 className="mb-3 text-lg font-semibold">
          Driver Academy (5 Slots)
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {academySlots.map((acad, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-dashed border-slate-700 bg-slate-800/40 p-3 text-xs"
            >
              <div className="mb-1 font-semibold text-slate-300">
                Academy Slot #{idx + 1}
              </div>
              {acad ? (
                <div>
                  <div className="font-bold text-white">
                    {acad.FirstName} {acad.LastName}
                  </div>
                  <div className="mt-1 text-slate-400">
                    Pace {acad.Pace} • Pot {acad.Potential}
                  </div>
                </div>
              ) : (
                <div className="text-slate-500">
                  Open Slot — Available for Academy Signing
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </SimF1PageShell>
  );
};

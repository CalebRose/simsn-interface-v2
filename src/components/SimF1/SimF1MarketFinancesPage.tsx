import React, { useEffect, useMemo, useState } from "react";
import { f1Service } from "../../_services/f1Service";
import { useSimF1Store } from "../../context/SimF1Context";
import {
  CashLedger,
  CostCapLedger,
  ScoutedDriverView,
  SponsorOffer,
} from "../../models/f1Models";
import { SimF1Nav } from "./SimF1Nav";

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

export const SimF1MarketFinancesPage: React.FC = () => {
  const {
    activeTeam,
    drivers,
    f1Timestamp,
    isTeamPrincipal,
    firebaseUid,
    refreshBootstrap,
  } = useSimF1Store();

  const [offers, setOffers] = useState<SponsorOffer[]>([]);
  const [scouting, setScouting] = useState<ScoutedDriverView[]>([]);
  const [capLedger, setCapLedger] = useState<CostCapLedger[]>([]);
  const [cashLedger, setCashLedger] = useState<CashLedger[]>([]);
  const [msg, setMsg] = useState("");

  const teamRoster = useMemo(
    () =>
      drivers.filter(
        (d) => d.CurrentTeamID === activeTeam?.ID && !d.IsRetired,
      ),
    [drivers, activeTeam],
  );

  const loadData = async () => {
    if (!activeTeam) return;
    const [o, s, det] = await Promise.all([
      f1Service.getSponsorOffers(activeTeam.ID).catch(() => []),
      f1Service.getScoutingBoard(activeTeam.ID).catch(() => []),
      f1Service
        .getTeamDetails(activeTeam.ID)
        .catch(() => ({ capLedger: [], cashLedger: [] })),
    ]);
    setOffers(o);
    setScouting(s);
    setCapLedger(det.capLedger || []);
    setCashLedger(det.cashLedger || []);
  };

  useEffect(() => {
    loadData();
  }, [activeTeam]);

  const handleSignSponsor = async (offer: SponsorOffer) => {
    setMsg("");
    try {
      await f1Service.signSponsor(offer, firebaseUid);
      setMsg(`Signed ${offer.SponsorName}!`);
      await refreshBootstrap();
      await loadData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleScout = async (driverId: number) => {
    if (!activeTeam) return;
    setMsg("");
    try {
      await f1Service.scoutDriver(
        { f1TeamId: activeTeam.ID, driverId, pointsCost: 1 },
        firebaseUid,
      );
      setMsg("Scouting report unlocked for this season.");
      await refreshBootstrap();
      await loadData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleFocus = async (driverId: number, focus: string) => {
    if (!activeTeam) return;
    try {
      await f1Service.setTrainingFocus(
        { f1TeamId: activeTeam.ID, driverId, focus },
        firebaseUid,
      );
      setMsg(`Updated training focus to ${focus}.`);
      await refreshBootstrap();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const handleSignFA = async (driverId: number, salary: number) => {
    if (!activeTeam || !f1Timestamp) return;
    setMsg("");
    try {
      await f1Service.signDriver(
        {
          f1TeamId: activeTeam.ID,
          driverId,
          seatType: "Main",
          annualSalary: salary,
          startSeason: f1Timestamp.Season,
          endSeason: f1Timestamp.Season + 1,
        },
        firebaseUid,
      );
      setMsg("Driver signed!");
      await refreshBootstrap();
      await loadData();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 text-slate-100">
      <SimF1Nav />

      {msg && (
        <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-950/60 px-4 py-2 text-sm text-amber-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Roster & Training Focus */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <h2 className="mb-3 text-lg font-semibold">
            {activeTeam?.ShortName} Drivers &amp; Training Focus
          </h2>
          <div className="space-y-3 text-xs">
            {teamRoster.map((d) => (
              <div
                key={d.ID}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-800/70 p-3"
              >
                <div>
                  <div className="text-sm font-semibold">
                    {d.FirstName} {d.LastName}{" "}
                    {d.IsReserve ? "(Reserve)" : "(Main)"}
                  </div>
                  <div className="text-slate-400">
                    Age {d.Age} (Prime {d.PrimeStartAge}-{d.PrimeEndAge}) • Pace{" "}
                    {d.Pace} • Morale {d.Morale} • {d.HandlingStyle}
                  </div>
                </div>
                <select
                  disabled={!isTeamPrincipal}
                  value={d.TrainingFocus || "Balanced"}
                  onChange={(e) => handleFocus(d.ID, e.target.value)}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs"
                >
                  {FOCUSES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Finances & Sponsors */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="mb-3 flex justify-between">
            <h2 className="text-lg font-semibold">Finances &amp; Sponsors</h2>
            <span className="text-xs text-emerald-400">
              Non-Cap Cash: $
              {((activeTeam?.NonCapCash || 0) / 1_000_000).toFixed(2)}M
            </span>
          </div>
          <div className="space-y-2 text-xs">
            {offers.map((o, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-lg bg-slate-800/70 p-3"
              >
                <div>
                  <div className="font-semibold text-white">
                    {o.SponsorName}
                  </div>
                  <div className="text-slate-400">
                    Upfront: ${(o.UpfrontPayment / 1_000_000).toFixed(1)}M • $
                    {(o.BonusPerPoint / 1000).toFixed(0)}k/pt • Win: $
                    {(o.WinBonus / 1_000_000).toFixed(1)}M
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!isTeamPrincipal}
                  onClick={() => handleSignSponsor(o)}
                  className="rounded bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
                >
                  Sign
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-[11px]">
            <div className="max-h-36 overflow-y-auto rounded bg-slate-800/50 p-2">
              <div className="mb-1 font-semibold text-slate-300">
                Recent Cap Ledger
              </div>
              {capLedger.slice(0, 8).map((c) => (
                <div key={c.ID} className="flex justify-between py-0.5">
                  <span className="truncate">{c.Description}</span>
                  <span>-${(c.Amount / 1_000_000).toFixed(2)}M</span>
                </div>
              ))}
            </div>
            <div className="max-h-36 overflow-y-auto rounded bg-slate-800/50 p-2">
              <div className="mb-1 font-semibold text-slate-300">
                Recent Cash Ledger
              </div>
              {cashLedger.slice(0, 8).map((c) => (
                <div key={c.ID} className="flex justify-between py-0.5">
                  <span className="truncate">{c.Description}</span>
                  <span>${(c.Amount / 1_000_000).toFixed(2)}M</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Scouting Board */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Driver Scouting &amp; Market
            </h2>
            <span className="rounded bg-slate-800 px-3 py-1 text-xs font-semibold text-sky-300">
              Scouting Points Left: {activeTeam?.ScoutingPointsRemaining ?? 0}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {scouting.slice(0, 24).map((s) => (
              <div
                key={s.driverId}
                className="flex items-center justify-between rounded-lg bg-slate-800/60 p-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold">
                    {s.firstName} {s.lastName} ({s.age})
                  </div>
                  <div className="text-slate-400">
                    {s.isScouted
                      ? `Pace ${s.pace} • Quali ${s.qualifyingSkill} • Pot ${s.potential}`
                      : s.estimatedBand}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  {!s.isScouted && (
                    <button
                      type="button"
                      disabled={!isTeamPrincipal}
                      onClick={() => handleScout(s.driverId)}
                      className="rounded bg-sky-600 px-2 py-1 font-semibold text-white hover:bg-sky-500 disabled:opacity-40"
                    >
                      Scout (1pt)
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!isTeamPrincipal}
                    onClick={() => handleSignFA(s.driverId, 10_000_000)}
                    className="rounded bg-slate-700 px-2 py-1 hover:bg-slate-600 disabled:opacity-40"
                  >
                    Offer
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

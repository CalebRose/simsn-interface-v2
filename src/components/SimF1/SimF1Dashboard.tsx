import React, { useMemo, useState } from "react";
import { f1Service } from "../../_services/f1Service";
import { useAuthStore } from "../../context/AuthContext";
import { useSimF1Store } from "../../context/SimF1Context";
import { TeamRole } from "../../models/f1Models";
import { SimF1Nav } from "./SimF1Nav";

export const SimF1Dashboard: React.FC = () => {
  const { currentUser } = useAuthStore();
  const {
    teams,
    drivers,
    activeTeam,
    members,
    preseasonTests,
    news,
    firebaseUid,
    refreshBootstrap,
    isLoading,
  } = useSimF1Store();

  const [roleToClaim, setRoleToClaim] = useState<TeamRole>("TeamPrincipal");
  const [statusMsg, setStatusMsg] = useState<string>("");

  const sortedConstructors = useMemo(
    () =>
      [...teams].sort(
        (a, b) =>
          b.ConstructorsPts - a.ConstructorsPts ||
          a.PrevSeasonRank - b.PrevSeasonRank,
      ),
    [teams],
  );

  const sortedDrivers = useMemo(
    () =>
      [...drivers]
        .filter((d) => d.CurrentSeries === "F1" && !d.IsRetired)
        .sort(
          (a, b) =>
            b.SeasonPoints - a.SeasonPoints || b.SeasonWins - a.SeasonWins,
        )
        .slice(0, 22),
    [drivers],
  );

  const teamMembers = useMemo(
    () => members.filter((m) => m.F1TeamID === activeTeam?.ID && m.IsActive),
    [members, activeTeam],
  );

  const handleClaimRole = async () => {
    if (!activeTeam) return;
    setStatusMsg("");
    try {
      await f1Service.assignTeamMember(
        {
          f1TeamId: activeTeam.ID,
          firebaseUid: firebaseUid || "local-dev-user",
          username: currentUser?.username || "TeamUser",
          role: roleToClaim,
        },
        firebaseUid,
      );
      setStatusMsg(`Assigned as ${roleToClaim} for ${activeTeam.ShortName}`);
      await refreshBootstrap();
    } catch (err: any) {
      setStatusMsg(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl p-4 text-slate-100">
      <SimF1Nav />

      {isLoading ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-400">
          Loading SimF1 paddock...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Constructors Standings */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h2 className="mb-3 text-lg font-semibold">
              Constructors&apos; Championship
            </h2>
            <div className="space-y-2">
              {sortedConstructors.map((t, idx) => (
                <div
                  key={t.ID}
                  className="flex items-center justify-between rounded-lg bg-slate-800/60 px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="w-5 text-xs font-bold text-slate-400">
                      {idx + 1}
                    </span>
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: t.ColorPrimary }}
                    />
                    <span className="font-medium">{t.ShortName}</span>
                  </div>
                  <span className="font-bold text-amber-300">
                    {t.ConstructorsPts} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Drivers Standings */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
            <h2 className="mb-3 text-lg font-semibold">
              Drivers&apos; Championship
            </h2>
            <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {sortedDrivers.map((d, idx) => (
                <div
                  key={d.ID}
                  className="flex items-center justify-between rounded-lg bg-slate-800/60 px-3 py-1.5 text-sm"
                >
                  <div>
                    <span className="mr-2 text-xs text-slate-400">
                      {idx + 1}.
                    </span>
                    <span className="font-medium">
                      {d.FirstName} {d.LastName}
                    </span>
                    <span className="ml-2 text-xs text-slate-400">
                      ({d.HandlingStyle || "Neutral"})
                    </span>
                  </div>
                  <span className="font-semibold text-sky-300">
                    {d.SeasonPoints} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Team Staff & Paddock News */}
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <h2 className="mb-2 text-lg font-semibold">
                {activeTeam?.ShortName} Staff &amp; Roles
              </h2>
              <div className="mb-3 space-y-1 text-xs text-slate-300">
                {teamMembers.length === 0 ? (
                  <p className="text-slate-400">
                    No users assigned yet. Claim Team Principal first.
                  </p>
                ) : (
                  teamMembers.map((m) => (
                    <div
                      key={m.ID}
                      className="flex justify-between rounded bg-slate-800 px-2.5 py-1.5"
                    >
                      <span>{m.Username || m.FirebaseUID}</span>
                      <span className="font-semibold text-emerald-400">
                        {m.Role}
                      </span>
                    </div>
                  ))
                )}
              </div>
              <div className="flex gap-2">
                <select
                  aria-label="Role to claim"
                  value={roleToClaim}
                  onChange={(e) => setRoleToClaim(e.target.value as TeamRole)}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs"
                >
                  <option value="TeamPrincipal">Team Principal</option>
                  <option value="ChiefDesigner">Chief Designer</option>
                  <option value="RaceEngineer">Race Engineer</option>
                </select>
                <button
                  type="button"
                  onClick={handleClaimRole}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
                >
                  Claim Role
                </button>
              </div>
              {statusMsg && (
                <p className="mt-2 text-xs text-amber-300">{statusMsg}</p>
              )}
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <h2 className="mb-2 text-lg font-semibold">Paddock News</h2>
              <div className="max-h-60 space-y-2 overflow-y-auto text-xs">
                {news.length === 0 ? (
                  <p className="text-slate-400">No paddock news yet.</p>
                ) : (
                  news.map((n) => (
                    <div
                      key={n.ID}
                      className="rounded-lg border border-slate-800 bg-slate-800/50 p-2.5"
                    >
                      <div className="font-semibold text-white">
                        {n.Headline}
                      </div>
                      <div className="mt-0.5 text-slate-400">{n.Body}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Pre-season Testing Telemetry */}
          {preseasonTests.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 lg:col-span-3">
              <h2 className="mb-3 text-lg font-semibold">
                Pre-Season Testing Classification
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {preseasonTests.slice(0, 12).map((rec, idx) => (
                  <div
                    key={rec.ID}
                    className="rounded-lg bg-slate-800/70 p-2.5 text-xs"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>
                        P{idx + 1} {rec.DriverName}
                      </span>
                      <span className="text-sky-300">
                        {(rec.BestLapMs / 1000).toFixed(3)}s
                      </span>
                    </div>
                    <div className="mt-1 text-slate-400">
                      {rec.TeamName} • {rec.LapsCompleted} laps • Rel{" "}
                      {rec.ReliabilityScore.toFixed(0)}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

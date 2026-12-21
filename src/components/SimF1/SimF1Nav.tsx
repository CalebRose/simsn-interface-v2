import React, { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import routes from "../../_constants/routes";
import { useSimF1Store } from "../../context/SimF1Context";

const navItems = [
  { label: "Paddock Hub", to: routes.F1_HOME },
  { label: "Drivers", to: routes.F1_DRIVERS },
  { label: "Car & PU Dev", to: routes.F1_CAR_DEV },
  { label: "Race Weekend", to: routes.F1_WEEKEND },
  { label: "Market & Finances", to: routes.F1_MARKET },
];

export const SimF1PageShell: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  return (
    <div className="min-h-screen w-full overflow-y-scroll px-4 pt-20 pb-8 text-slate-100">
      <div className="mx-auto w-full max-w-7xl">
        <SimF1Nav />
        {children}
      </div>
    </div>
  );
};

export const SimF1Nav: React.FC = () => {
  const { pathname } = useLocation();
  const {
    f1Timestamp,
    teams,
    activeTeam,
    setActiveTeamId,
    currentMember,
    refreshBootstrap,
    error,
  } = useSimF1Store();

  return (
    <div className="mb-6 rounded-xl border border-slate-700 bg-slate-900/90 p-4 text-slate-100 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="rounded bg-red-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white">
              SimF1
            </span>
            <h1 className="text-xl font-bold">
              {f1Timestamp ? `${f1Timestamp.Season} Season` : "ProjectScuderia"}
            </h1>
            {f1Timestamp && (
              <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-medium text-sky-300">
                {f1Timestamp.Phase.toUpperCase()} • Week {f1Timestamp.Week}
                {f1Timestamp.WeekendPhase ? ` (${f1Timestamp.WeekendPhase})` : ""}
              </span>
            )}
          </div>
          {currentMember && (
            <p className="mt-1 text-xs text-emerald-400">
              Signed in as {currentMember.Username || currentMember.FirebaseUID} •{" "}
              {currentMember.Role}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select F1 Team"
            value={activeTeam?.ID || ""}
            onChange={(e) => setActiveTeamId(Number(e.target.value))}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm text-white"
          >
            {teams.map((t) => (
              <option key={t.ID} value={t.ID}>
                {t.Abbreviation} — {t.ShortName}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => refreshBootstrap()}
            className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
          {error} (Ensure ProjectScuderia backend is running on localhost:8080)
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800 pt-3">
        {navItems.map((item) => {
          const active = pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                active
                  ? "bg-red-600 text-white"
                  : "bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
};

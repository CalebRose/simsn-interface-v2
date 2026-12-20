import React, { useState } from "react";
import { f1Service } from "../../_services/f1Service";
import { useSimF1Store } from "../../context/SimF1Context";
import { DiscordStreamPayload } from "../../models/f1Models";
import { SimF1Nav } from "./SimF1Nav";

export const SimF1AdminPage: React.FC = () => {
  const { f1Timestamp, firebaseUid, refreshBootstrap } = useSimF1Store();
  const [adminKey, setAdminKey] = useState("");
  const [isMajorReset, setIsMajorReset] = useState(false);
  const [lastStream, setLastStream] = useState<DiscordStreamPayload | null>(
    null,
  );
  const [status, setStatus] = useState("");

  const handleAdvancePhase = async () => {
    setStatus("");
    try {
      const res = await f1Service.advancePhase(firebaseUid, adminKey);
      setLastStream(res.discordStream || null);
      setStatus(
        `Advanced to ${res.timestamp.Phase} Week ${res.timestamp.Week} ${res.timestamp.WeekendPhase || ""}`,
      );
      await refreshBootstrap();
    } catch (err: any) {
      setStatus(err.message);
    }
  };

  const handleEndSeason = async () => {
    if (!f1Timestamp) return;
    setStatus("");
    try {
      const regs = await f1Service.endSeason(
        { season: f1Timestamp.Season, isMajorReset },
        firebaseUid,
        adminKey,
      );
      setStatus(`Rolled over to Season ${regs.Season}!`);
      await refreshBootstrap();
    } catch (err: any) {
      setStatus(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-4 text-slate-100">
      <SimF1Nav />

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="mb-2 text-lg font-semibold">
          SimF1 Commissioner Controls (Manual Advance — No Active Cron)
        </h2>
        <p className="mb-4 text-xs text-slate-400">
          Current State: <strong>{f1Timestamp?.Phase}</strong> • Week{" "}
          <strong>{f1Timestamp?.Week}</strong> • Weekend Phase:{" "}
          <strong>{f1Timestamp?.WeekendPhase || "N/A"}</strong>
        </p>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            type="password"
            placeholder="Commissioner Admin Key (X-Admin-Key)"
            value={adminKey}
            onChange={(e) => setAdminKey(e.target.value)}
            className="w-72 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={handleAdvancePhase}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
          >
            Advance Phase
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-slate-800 pt-4">
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={isMajorReset}
              onChange={(e) => setIsMajorReset(e.target.checked)}
            />
            Major Regulation Reset
          </label>
          <button
            type="button"
            onClick={handleEndSeason}
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
          >
            Process End of Season
          </button>
        </div>

        {status && (
          <div className="mt-4 rounded-lg border border-sky-500/40 bg-sky-950/60 px-3 py-2 text-xs text-sky-200">
            {status}
          </div>
        )}

        {lastStream && (
          <div className="mt-4 max-h-72 overflow-y-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
            <div className="mb-2 font-bold text-white">{lastStream.title}</div>
            {lastStream.lines.map((l, idx) => (
              <div key={idx}>{l}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

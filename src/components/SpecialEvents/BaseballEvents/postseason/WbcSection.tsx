import { FC, useState } from "react";
import {
  useBaseballBracket,
  useBaseballWbcRosters,
  useBaseballWbcTeams,
} from "../../../../_hooks/useBaseballPostseason";
import { wbcPoolTable, wbcPools } from "../../../../_utility/baseballPostseason";
import { ROUND_LABELS } from "../../../../models/baseball/baseballEventModels";
import { SportPanel, SportSegmented } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import { BracketColumns } from "./bracketDisplay";

type WbcView = "pools" | "knockout" | "rosters";
const VIEWS: ReadonlyArray<readonly [WbcView, string]> = [
  ["pools", "Pools"],
  ["knockout", "Knockout round"],
  ["rosters", "Rosters"],
];

/** The WBC's knockout games are stored as a bracket at this level. */
const WBC_LEVEL = 99;
const KNOCKOUT_ROUNDS = ["QF", "SF", "F"];

/** The World Baseball Classic: pool tables, the knockout round and rosters. */
export const WbcSection: FC<{
  /** The season's WBC event, or null when there is none. */
  eventId: number | null;
  leagueYearId: number;
  seasonYear: number;
}> = ({ eventId, leagueYearId, seasonYear }) => {
  const [view, setView] = useState<WbcView>("pools");
  const [country, setCountry] = useState<string | null>(null);
  const teams = useBaseballWbcTeams(eventId);
  // The bracket and the rosters load when their view is first opened.
  const knockout = useBaseballBracket(eventId !== null && view === "knockout" ? leagueYearId : null, WBC_LEVEL);
  const rosters = useBaseballWbcRosters(view === "rosters" ? eventId : null);

  if (eventId === null) {
    return (
      <SportPanel>
        <SportEmpty>No World Baseball Classic has been set up for {seasonYear}.</SportEmpty>
      </SportPanel>
    );
  }

  const pools = wbcPools(teams.data ?? []);
  const countries = Object.keys(rosters.data?.rosters ?? {}).sort();
  const shownCountry = country && countries.includes(country) ? country : (countries[0] ?? null);
  const countryName = (code: string) =>
    (teams.data ?? []).find((team) => team.country_code === code)?.country_name ?? code;
  const rounds = knockout.data?.rounds ?? {};

  return (
    <>
      <SportPanel>
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <SportSegmented options={VIEWS} value={view} onChange={setView} label="View" />
        </div>
      </SportPanel>

      {view === "pools" && (
        <SportLoad loading={teams.loading} error={teams.error} rows={8}>
          {pools.length === 0 ? (
            <SportPanel>
              <SportEmpty>The pools have not been drawn.</SportEmpty>
            </SportPanel>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {pools.map((pool) => (
                <SportPanel key={pool} title={`Pool ${pool}`}>
                  <table data-keep-table className={sportTableClass}>
                    <thead className={sportHeadClass}>
                      <tr>
                        <th scope="col" className={sportCell}>Country</th>
                        <th scope="col" className={`${sportCell} text-right`}>W</th>
                        <th scope="col" className={`${sportCell} text-right`}>L</th>
                        <th scope="col" className={sportCell}>
                          <span className="sr-only">Standing</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {wbcPoolTable(teams.data ?? [], pool).map((team) => (
                        <tr
                          key={team.country_code}
                          className={`${sportRowClass} ${team.eliminated ? "text-(--text-muted)" : ""}`}
                        >
                          <th scope="row" className={`${sportCell} font-normal`}>
                            <span className="font-semibold">{team.country_code}</span>{" "}
                            <span className="text-xs text-(--text-muted)">{team.country_name}</span>
                          </th>
                          <td className={sportNum}>{team.pool_wins}</td>
                          <td className={sportNum}>{team.pool_losses}</td>
                          <td className={`${sportCell} text-xs text-(--text-muted)`}>
                            {team.eliminated ? "Out" : ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </SportPanel>
              ))}
            </div>
          )}
        </SportLoad>
      )}

      {view === "knockout" && (
        <SportLoad loading={knockout.loading} error={knockout.error} rows={6}>
          <SportPanel title="Knockout round">
            {Object.keys(rounds).length === 0 ? (
              <SportEmpty>The knockout round starts when the pools are decided.</SportEmpty>
            ) : (
              <BracketColumns
                columns={KNOCKOUT_ROUNDS.map((key) => ({
                  key,
                  label: ROUND_LABELS[key] ?? key,
                  series: rounds[key] ?? [],
                }))}
              />
            )}
          </SportPanel>
        </SportLoad>
      )}

      {view === "rosters" && (
        <SportLoad loading={rosters.loading} error={rosters.error} rows={8}>
          {countries.length === 0 || !shownCountry ? (
            <SportPanel>
              <SportEmpty>The rosters have not been named.</SportEmpty>
            </SportPanel>
          ) : (
            <SportPanel
              title={`${countryName(shownCountry)} · ${rosters.data?.rosters[shownCountry].length ?? 0} players`}
              actions={
                <SportSegmented
                  options={countries.map((code) => [code, code] as const)}
                  value={shownCountry}
                  onChange={setCountry}
                  label="Country"
                />
              }
            >
              <table data-keep-table className={sportTableClass}>
                <thead className={sportHeadClass}>
                  <tr>
                    <th scope="col" className={sportCell}>Player</th>
                    <th scope="col" className={sportCell}>Position</th>
                  </tr>
                </thead>
                <tbody>
                  {(rosters.data?.rosters[shownCountry] ?? []).map((player) => (
                    <tr key={player.player_id} className={sportRowClass}>
                      <th scope="row" className={`${sportCell} font-normal`}>
                        <BaseballPlayerLink playerId={player.player_id} name={player.name} />
                      </th>
                      <td className={sportCell}>{player.position.toUpperCase()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </SportPanel>
          )}
        </SportLoad>
      )}
    </>
  );
};

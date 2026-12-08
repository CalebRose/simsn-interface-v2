import { FC, useState } from "react";
import { PostseasonLoad } from "../../../../_hooks/useBaseballPostseason";
import {
  byeTeams,
  conferenceTournamentStatusText,
  conferenceTournamentSummary,
  sortTournamentRounds,
  tournamentRoundLabel,
} from "../../../../_utility/baseballPostseason";
import { PlayoffBracketResponse } from "../../../../models/baseball/baseballEventModels";
import { SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportLinkProps,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { BracketColumns, BracketGameLink, BracketLogo } from "./bracketDisplay";

/**
 * Every conference's tournament: where each stands, and the bracket of the
 * one picked. The winners go on to the national tournament.
 */
export const ConferenceTournamentsSection: FC<{
  bracket: PostseasonLoad<PlayoffBracketResponse>;
  seasonYear: number;
  /** The user's conference, shown first. */
  ownConference: string | null;
  logo: BracketLogo;
  gameLink: BracketGameLink;
}> = ({ bracket, seasonYear, ownConference, logo, gameLink }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const tournaments = bracket.data?.conf_tournaments ?? {};
  const names = Object.keys(tournaments).sort();
  const summaries = names.map((name) => conferenceTournamentSummary(name, tournaments[name]));
  const decided = summaries.filter((summary) => summary.status === "complete").length;
  const shown =
    picked && tournaments[picked]
      ? picked
      : ownConference && tournaments[ownConference]
        ? ownConference
        : (names[0] ?? null);
  const data = shown ? tournaments[shown] : null;
  const keys = data ? sortTournamentRounds(Object.keys(data.rounds)) : [];
  const shownSummary = summaries.find((summary) => summary.name === shown);
  const totalRounds = shownSummary?.totalRounds ?? keys.length;

  return (
    <SportLoad loading={bracket.loading} error={bracket.error} rows={8}>
      {names.length === 0 ? (
        <SportPanel>
          <SportEmpty>The {seasonYear} conference tournaments have not started.</SportEmpty>
        </SportPanel>
      ) : (
        <div className="grid gap-2 lg:grid-cols-3">
          <SportPanel
            title={`Conferences · ${decided} of ${names.length} decided`}
            classes="lg:col-span-1"
          >
            <table data-keep-table className={sportTableClass}>
              <thead className={sportHeadClass}>
                <tr>
                  <th scope="col" className={sportCell}>Conference</th>
                  <th scope="col" className={sportCell}>Stands at</th>
                </tr>
              </thead>
              <tbody>
                {summaries.map((summary) => (
                  <tr
                    key={summary.name}
                    className={`${sportRowClass} ${summary.name === shown ? "bg-(--sport-surface-2)" : ""}`}
                  >
                    <th scope="row" className={`${sportCell} font-normal`}>
                      <span
                        {...sportLinkProps(() => setPicked(summary.name))}
                        aria-current={summary.name === shown ? "true" : undefined}
                        className={sportLinkClass}
                      >
                        {summary.name}
                      </span>
                    </th>
                    <td className={`${sportCell} text-(--text-muted)`}>
                      {conferenceTournamentStatusText(summary)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SportPanel>
          <SportPanel
            title={shown ? `${shown} tournament` : "Tournament"}
            classes="lg:col-span-2"
            actions={
              shownSummary ? (
                <span className="text-xs text-(--text-muted)">
                  {conferenceTournamentStatusText(shownSummary)}
                </span>
              ) : undefined
            }
          >
            {data && keys.length > 0 ? (
              <BracketColumns
                columns={keys.map((key, index) => ({
                  key,
                  label: tournamentRoundLabel(
                    parseInt(key.replace("CT_R", ""), 10) || index + 1,
                    totalRounds,
                  ),
                  series: data.rounds[key] ?? [],
                  byes:
                    index === 0 && keys.length > 1
                      ? byeTeams(data.rounds[key] ?? [], data.rounds[keys[1]] ?? [])
                      : undefined,
                }))}
                logo={logo}
                gameLink={gameLink}
              />
            ) : (
              <SportEmpty>This tournament has not started.</SportEmpty>
            )}
          </SportPanel>
        </div>
      )}
    </SportLoad>
  );
};

import { FC, useState } from "react";
import { PostseasonLoad } from "../../../../_hooks/useBaseballPostseason";
import {
  doubleEliminationGames,
  seriesResultText,
} from "../../../../_utility/baseballPostseason";
import {
  CWSBracketEntry,
  CWS_ROUND_ORDER,
  NcaaGroup,
  NcaaTournament,
  PlayoffBracketResponse,
  ROUND_LABELS,
} from "../../../../models/baseball/baseballEventModels";
import { SportChip, SportPanel, SportSegmented } from "../../../Common/SportKit";
import { SportEmpty, SportLoad, sportLinkClass } from "../../../Common/SportTable";
import { Link } from "react-router-dom";
import { BaseballClubLink } from "../../../Team/baseball/BaseballClubLink";
import {
  BracketColumns,
  BracketGameLink,
  BracketLogo,
  SeriesBox,
} from "./bracketDisplay";

type Stage = "regionals" | "supers" | "series";
const STAGES: ReadonlyArray<readonly [Stage, string]> = [
  ["regionals", "Regionals"],
  ["supers", "Super regionals"],
  ["series", "World Series"],
];

const teamStanding = (team: CWSBracketEntry, group: NcaaGroup): string => {
  if (group.champion?.id === team.team_id) return "Advanced";
  if (group.complete) return "Out";
  if (team.losses >= 2) return "Out";
  return team.losses === 1 ? "One loss" : "Unbeaten";
};

/**
 * Four teams playing double elimination: who they are, where each stands,
 * and every game in the order it was played.
 */
const GroupCard: FC<{
  title: string;
  group: NcaaGroup;
  logo: BracketLogo;
  gameLink: BracketGameLink;
  /** Show each team's seed within the group (a regional has them). */
  seeded?: boolean;
}> = ({ title, group, logo, gameLink, seeded = false }) => {
  const games = doubleEliminationGames(group.rounds);
  return (
    <section className="flex flex-col gap-2 rounded-lg bg-(--sport-surface-2) px-3 py-2 text-left">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <SportChip>
          {group.champion
            ? `Won by ${group.champion.abbrev}`
            : games.length
              ? "In progress"
              : "Not started"}
        </SportChip>
      </div>
      <ul className="flex flex-col gap-0.5">
        {group.teams.map((team) => {
          const through = group.champion?.id === team.team_id;
          return (
            <li
              key={team.team_id}
              className={`flex items-center gap-2 text-sm ${through ? "font-semibold" : ""}`}
            >
              {seeded && (
                <span className="w-4 text-right text-xs tabular-nums text-(--text-muted)">
                  {team.regional_seed ?? ""}
                </span>
              )}
              <img
                src={logo(team.team_id)}
                alt=""
                className="h-5 w-5 shrink-0 object-contain"
                onError={(event) => {
                  (event.target as HTMLImageElement).style.display = "none";
                }}
              />
              <span className="min-w-0 flex-1 truncate">
                <BaseballClubLink teamId={team.team_id}>{team.team_abbrev}</BaseballClubLink>
              </span>
              <span className="text-xs font-normal text-(--text-muted)">
                {teamStanding(team, group)}
              </span>
            </li>
          );
        })}
      </ul>
      {games.length > 0 && (
        <ol className="flex flex-col gap-0.5 border-t border-(--sport-divider) pt-2 text-xs text-(--text-muted)">
          {games.map(({ label, series }) => {
            // Each of these is one game: it opens its page once played.
            const game = series.games?.find(
              (entry) => entry.played && entry.game_outcome !== "CANCELLED",
            );
            return (
              <li key={series.series_id}>
                {game ? (
                  <Link
                    to={gameLink(game.game_id)}
                    className={`flex justify-between gap-2 text-inherit ${sportLinkClass} font-normal`}
                    aria-label={`${label}: ${seriesResultText(series)}. Open the game.`}
                  >
                    <span>{label}</span>
                    <span className="text-(--text-primary) underline decoration-dotted underline-offset-2">
                      {seriesResultText(series)}
                    </span>
                  </Link>
                ) : (
                  <span className="flex justify-between gap-2">
                    <span>{label}</span>
                    <span className="text-(--text-primary)">{seriesResultText(series)}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};

const latestStage = (ncaa: NcaaTournament): Stage => {
  const seriesStarted =
    ncaa.final !== null ||
    Object.values(ncaa.mcws).some((group) => group && Object.keys(group.rounds).length > 0);
  if (seriesStarted) return "series";
  return ncaa.super_regionals.length > 0 ? "supers" : "regionals";
};

const NationalTournament: FC<{
  ncaa: NcaaTournament;
  seasonYear: number;
  logo: BracketLogo;
  gameLink: BracketGameLink;
}> = ({ ncaa, seasonYear, logo, gameLink }) => {
  const [asked, setAsked] = useState<Stage | null>(null);
  const stage = asked ?? latestStage(ncaa);
  const brackets = (["A", "B"] as const).flatMap((side) => {
    const group = ncaa.mcws[side];
    return group ? [{ side, group }] : [];
  });
  return (
    <>
      <SportPanel>
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <SportSegmented options={STAGES} value={stage} onChange={setAsked} label="Stage" />
          {ncaa.champion && (
            <span className="text-sm">
              {seasonYear} national champion:{" "}
              <span className="font-semibold">{ncaa.champion.abbrev}</span>
            </span>
          )}
        </div>
      </SportPanel>

      {stage === "regionals" && (
        <SportPanel title={`Regionals · ${ncaa.regionals.length} of four teams, double elimination`}>
          <div className="grid gap-2 px-3 pb-3 sm:grid-cols-2 xl:grid-cols-4">
            {ncaa.regionals.map((regional) => (
              <GroupCard
                key={regional.group}
                title={`Regional ${regional.regional_no}${regional.host ? ` · host ${regional.host}` : ""}`}
                group={regional}
                logo={logo}
                gameLink={gameLink}
                seeded
              />
            ))}
          </div>
        </SportPanel>
      )}

      {stage === "supers" && (
        <SportPanel title="Super regionals · best of three">
          {ncaa.super_regionals.length === 0 ? (
            <SportEmpty>The super regionals start when the regionals are decided.</SportEmpty>
          ) : (
            <div className="grid gap-2 px-3 pb-3 sm:grid-cols-2 lg:grid-cols-4">
              {ncaa.super_regionals.map((series) => (
                <SeriesBox
                  key={series.series_id}
                  series={series}
                  logo={logo}
                  gameLink={gameLink}
                />
              ))}
            </div>
          )}
        </SportPanel>
      )}

      {stage === "series" && (
        <SportPanel title="College World Series">
          {brackets.length === 0 && !ncaa.final ? (
            <SportEmpty>The World Series starts when the super regionals are decided.</SportEmpty>
          ) : (
            <div className="grid gap-2 px-3 pb-3 lg:grid-cols-3">
              {brackets.map(({ side, group }) => (
                <GroupCard
                  key={side}
                  title={`Bracket ${side}`}
                  group={group}
                  logo={logo}
                  gameLink={gameLink}
                />
              ))}
              {ncaa.final && (
                <div className="flex flex-col gap-2">
                  <SeriesBox
                    series={ncaa.final}
                    logo={logo}
                    gameLink={gameLink}
                    label="Championship, best of three"
                  />
                </div>
              )}
            </div>
          )}
        </SportPanel>
      )}
    </>
  );
};

/**
 * The college national tournament: regionals, super regionals and the World
 * Series. A season stored in the older eight-team format shows its rounds.
 */
export const CollegeTournamentSection: FC<{
  bracket: PostseasonLoad<PlayoffBracketResponse>;
  seasonYear: number;
  logo: BracketLogo;
  gameLink: BracketGameLink;
}> = ({ bracket, seasonYear, logo, gameLink }) => {
  const ncaa = bracket.data?.ncaa;
  const rounds = bracket.data?.rounds ?? {};
  const fieldSet = ncaa?.regionals.some((regional) => regional.teams.length > 0) ?? false;
  const olderRounds = CWS_ROUND_ORDER.filter((key) => rounds[key]?.length);
  return (
    <SportLoad loading={bracket.loading} error={bracket.error} rows={8}>
      {ncaa && fieldSet ? (
        <NationalTournament
          ncaa={ncaa}
          seasonYear={seasonYear}
          logo={logo}
          gameLink={gameLink}
        />
      ) : olderRounds.length > 0 ? (
        <SportPanel title={`${seasonYear} College World Series`}>
          <BracketColumns
            columns={olderRounds.map((key) => ({
              key,
              label: ROUND_LABELS[key] ?? key,
              series: rounds[key],
            }))}
            logo={logo}
            gameLink={gameLink}
          />
        </SportPanel>
      ) : (
        <SportPanel>
          <SportEmpty>
            The {seasonYear} national tournament field has not been set yet.
          </SportEmpty>
        </SportPanel>
      )}
    </SportLoad>
  );
};

/**
 * The Overview of a club page: the season so far and the affiliates', the
 * lineup the club would field today, its moves of the last week, the
 * season's trades that touched its MLB roster, and its trade block.
 */
import { FC } from "react";
import { Link } from "react-router-dom";
import routes from "../../../../_constants/routes";
import { KeyedLoad } from "../../../../_hooks/useKeyedLoad";
import {
  clubLevelLabel,
  finishText,
  moveText,
  pctText,
  postseasonText,
  recordText,
  runDiffText,
  shortDate,
} from "../../../../_utility/baseballClub";
import {
  ClubActivity,
  ClubAffiliate,
  ClubPage,
  ClubProjectedLineup,
  ClubSeason,
  ClubTradePlayer,
} from "../../../../models/baseball/baseballTeamPageModels";
import { TradeBlockView } from "../../../../models/baseball/baseballMovementModels";
import { SportChip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballClubLink } from "../BaseballClubLink";
import { BaseballPlayerLink } from "../BaseballPlayerCard";

/** The season shown first: the one under way, or the one just played. */
export const SeasonPanel: FC<{
  page: ClubPage;
  season: ClubSeason | null;
  seasonOver: boolean;
  year: number;
  accent?: string;
}> = ({ page, season, seasonOver, year, accent }) => (
  <SportPanel title={`${year} season`} accent={accent}>
    {!season ? (
      <SportEmpty>No games played yet in {year}.</SportEmpty>
    ) : (
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-3 pb-3 text-left sm:grid-cols-4">
        <SportFact label="Record">
          {recordText(season)} <span className="text-(--text-muted)">({pctText(season.pct)})</span>
        </SportFact>
        <SportFact label="Standing">{finishText(season)}</SportFact>
        <SportFact label="Run differential">{runDiffText(season.run_diff)}</SportFact>
        <SportFact label="Postseason">{postseasonText(season, seasonOver)}</SportFact>
      </div>
    )}
    {page.affiliates.length > 0 && <AffiliateTable affiliates={page.affiliates} />}
  </SportPanel>
);

/** Each affiliate's line from its level's latest season. */
const AffiliateTable: FC<{ affiliates: ClubAffiliate[] }> = ({ affiliates }) => (
  <table className={`${sportTableClass} border-t border-(--sport-divider)`} data-keep-table>
    <thead>
      <tr className={sportHeadClass}>
        <th className={sportCell}>Affiliate</th>
        <th className={sportCell}>Level</th>
        <th className={sportNum}>Record</th>
        <th className={sportCell}>Standing</th>
        <th className={`${sportCell} hidden sm:table-cell`}>Ballpark</th>
      </tr>
    </thead>
    <tbody>
      {affiliates.map((team) => (
        <tr key={team.id} className={sportRowClass}>
          <td className={sportCell}>
            <Link
              to={`${routes.MLB_SCHEDULE}?level=${team.team_level}&team=${team.id}`}
              className={sportLinkClass}
              title="Its schedule"
            >
              {[team.team_city, team.team_nickname].filter(Boolean).join(" ") ||
                team.team_abbrev}
            </Link>
          </td>
          <td className={sportCell}>{clubLevelLabel(team.team_level)}</td>
          <td className={sportNum}>
            {team.season ? `${recordText(team.season)} (${team.season.year})` : "–"}
          </td>
          <td className={sportCell}>{team.season ? finishText(team.season) : "–"}</td>
          <td className={`${sportCell} hidden text-(--text-muted) sm:table-cell`}>
            {team.ballpark_name ?? "–"}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);

/** The rotation in the order its turns come, with the projected starter marked. */
const RotationList: FC<{ lineup: ClubProjectedLineup; teamId: number }> = ({ lineup, teamId }) => {
  const rotation = lineup.rotation;
  // An older league server sends no rotation: say nothing.
  if (rotation === undefined) return null;
  const spotStart = rotation.length > 0 && !rotation.some((pitcher) => pitcher.starts_next);
  return (
    <div className="border-t border-(--sport-divider) text-left">
      <h3 className="px-3 pt-2 text-xs font-semibold uppercase tracking-wide text-(--text-muted)">
        Projected rotation
      </h3>
      {rotation.length === 0 ? (
        <p className="px-3 py-2 text-sm text-(--text-muted)">
          The club has set no rotation: the game picks each day&apos;s starter from its
          rested pitchers.
        </p>
      ) : (
        <ol className="flex flex-col text-sm">
          {rotation.map((pitcher) => (
            <li
              key={pitcher.player_id}
              className="flex items-center gap-2 border-t border-(--sport-divider) px-3 py-1.5 first:border-t-0"
            >
              <span className="w-4 shrink-0 text-right tabular-nums text-(--text-muted)">
                {pitcher.turn}
              </span>
              <span className="min-w-0 flex-1 truncate">
                <BaseballPlayerLink
                  playerId={pitcher.player_id}
                  name={pitcher.name}
                  teamId={teamId}
                />
              </span>
              {pitcher.starts_next && <SportChip tone="attention">Starts next</SportChip>}
            </li>
          ))}
        </ol>
      )}
      {spotStart && (
        <p className="px-3 pb-2 text-xs text-(--text-muted)">
          The pitcher whose turn it is needs rest, so a spot starter goes next.
        </p>
      )}
    </div>
  );
};

/** The lineup the engine would field today, from the club's gameplan. */
export const ProjectedLineupPanel: FC<{
  lineup: KeyedLoad<ClubProjectedLineup>;
  teamId: number;
  gameplanPath: string | null;
}> = ({ lineup, teamId, gameplanPath }) => {
  const data = lineup.data;
  return (
    <SportPanel
      title="Projected lineup and rotation"
      actions={
        gameplanPath && (
          <Link to={gameplanPath} className={`text-xs ${sportLinkClass}`}>
            Your gameplan
          </Link>
        )
      }
    >
      <SportLoad loading={lineup.loading && !data} error={data ? null : lineup.error} rows={9}>
        {data &&
          (data.lineup.length === 0 ? (
            <SportEmpty>{data.reason ?? "There is no lineup to project."}</SportEmpty>
          ) : (
            <>
              <table className={sportTableClass} data-keep-table>
                <thead>
                  <tr className={sportHeadClass}>
                    <th className={sportNum}>#</th>
                    <th className={sportCell}>Pos</th>
                    <th className={sportCell}>Player</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lineup.map((player) => (
                    <tr key={player.player_id} className={sportRowClass}>
                      <td className={sportNum}>{player.order}</td>
                      <td className={sportCell}>{player.position ?? "–"}</td>
                      <td className={sportCell}>
                        <BaseballPlayerLink
                          playerId={player.player_id}
                          name={player.name}
                          teamId={teamId}
                        />
                      </td>
                    </tr>
                  ))}
                  {data.starting_pitcher && (
                    <tr className={sportRowClass}>
                      <td className={sportNum} />
                      <td className={sportCell}>SP</td>
                      <td className={sportCell}>
                        <BaseballPlayerLink
                          playerId={data.starting_pitcher.player_id}
                          name={data.starting_pitcher.name}
                          teamId={teamId}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <RotationList lineup={data} teamId={teamId} />
              {data.bench.length > 0 && (
                <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-sm">
                  <span className="text-xs uppercase text-(--text-muted)">Bench </span>
                  {data.bench.map((player, index) => (
                    <span key={player.player_id}>
                      {index > 0 && ", "}
                      <BaseballPlayerLink
                        playerId={player.player_id}
                        name={player.name}
                        face={false}
                      />
                    </span>
                  ))}
                </p>
              )}
              <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
                Built the way the game builds it, from the club&apos;s gameplan as it stands
                now, with the next starter in its rotation. A platoon plan shows its default
                side.
              </p>
            </>
          ))}
      </SportLoad>
    </SportPanel>
  );
};

/** Promotions, demotions and injured-list moves from the last seven days. */
export const RecentMovesPanel: FC<{ activity: KeyedLoad<ClubActivity> }> = ({ activity }) => {
  const moves = activity.data?.internal_moves ?? [];
  return (
    <SportPanel title="Moves in the last week">
      <SportLoad
        loading={activity.loading && !activity.data}
        error={activity.data ? null : activity.error}
        rows={4}
      >
        {moves.length === 0 ? (
          <SportEmpty>No promotions, demotions or injured-list moves this week.</SportEmpty>
        ) : (
          <ul className="flex flex-col text-left text-sm">
            {moves.map((move) => (
              <li
                key={move.id}
                className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-(--sport-divider) px-3 py-1.5 first:border-t-0"
              >
                <span className="w-12 shrink-0 text-xs text-(--text-muted)">
                  {shortDate(move.executed_at)}
                </span>
                {move.player_id ? (
                  <BaseballPlayerLink
                    playerId={move.player_id}
                    name={move.name ?? `Player ${move.player_id}`}
                    face={false}
                  />
                ) : (
                  <span>{move.name ?? "A player"}</span>
                )}
                <span className="text-(--text-muted)">{moveText(move)}</span>
              </li>
            ))}
          </ul>
        )}
      </SportLoad>
    </SportPanel>
  );
};

const PlayerList: FC<{ players: ClubTradePlayer[] }> = ({ players }) =>
  players.length === 0 ? (
    <span className="text-(--text-muted)">nobody</span>
  ) : (
    <>
      {players.map((player, index) => (
        <span key={player.player_id}>
          {index > 0 && ", "}
          <BaseballPlayerLink playerId={player.player_id} name={player.name} face={false} />
        </span>
      ))}
    </>
  );

/** The season's trades in which a player came off or went onto the MLB roster. */
export const MlbTradesPanel: FC<{ activity: KeyedLoad<ClubActivity> }> = ({ activity }) => {
  const trades = activity.data?.mlb_trades ?? [];
  return (
    <SportPanel title="Trades this season touching the MLB roster">
      <SportLoad
        loading={activity.loading && !activity.data}
        error={activity.data ? null : activity.error}
        rows={3}
      >
        {trades.length === 0 ? (
          <SportEmpty>No trades this season have moved a player on or off the MLB roster.</SportEmpty>
        ) : (
          <ul className="flex flex-col text-left text-sm">
            {trades.map((trade) => (
              <li
                key={trade.id}
                className="flex flex-col gap-0.5 border-t border-(--sport-divider) px-3 py-2 first:border-t-0"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-(--text-muted)">{shortDate(trade.executed_at)}</span>
                  <span>With</span>
                  <BaseballClubLink orgId={trade.partner_org_id}>
                    {trade.partner_abbrev ?? `organization ${trade.partner_org_id}`}
                  </BaseballClubLink>
                </span>
                <span>
                  <span className="text-xs uppercase text-(--text-muted)">Got </span>
                  <PlayerList players={trade.received} />
                </span>
                <span>
                  <span className="text-xs uppercase text-(--text-muted)">Gave </span>
                  <PlayerList players={trade.sent} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </SportLoad>
    </SportPanel>
  );
};

/** The club's players on the trade block, as the viewer's scouts see them, and what it wants. */
export const ClubTradeBlockPanel: FC<{
  orgId: number;
  block: KeyedLoad<TradeBlockView>;
}> = ({ orgId, block }) => {
  const view = block.data;
  const players = (view?.players ?? []).filter((player) => player.org_id === orgId);
  const needs = view?.needs.find((club) => club.org_id === orgId);
  return (
    <SportPanel
      title={`Trade block${view?.installed ? ` · ${players.length} listed` : ""}`}
      actions={
        <Link to={`${routes.MLB_TRADES}?tab=block`} className={`text-xs ${sportLinkClass}`}>
          The league&apos;s trade block
        </Link>
      }
    >
      <SportLoad loading={block.loading && !view} error={view ? null : block.error} rows={3}>
        {view && !view.installed ? (
          <SportEmpty>The trade block is not turned on for the league yet.</SportEmpty>
        ) : (
          <div className="flex flex-col text-left text-sm">
            {players.length === 0 ? (
              <p className="px-3 py-2 text-(--text-muted)">Nobody listed.</p>
            ) : (
              <ul className="flex flex-col">
                {players.map((player) => (
                  <li
                    key={player.player_id}
                    className="flex flex-wrap items-center gap-2 border-t border-(--sport-divider) px-3 py-1.5 first:border-t-0"
                  >
                    <BaseballPlayerLink
                      playerId={player.player_id}
                      name={player.name}
                      face={false}
                    />
                    <span className="text-xs text-(--text-muted)">
                      {player.position ?? "–"}, {clubLevelLabel(player.level_id)}, overall{" "}
                      {player.overall ?? "–"}
                    </span>
                    {player.note && (
                      <span className="min-w-0 flex-1 truncate text-xs text-(--text-muted)">
                        “{player.note}”
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {needs && (needs.positions.length > 0 || needs.note) && (
              <p className="flex flex-wrap items-center gap-1.5 border-t border-(--sport-divider) px-3 py-2">
                <span className="text-xs uppercase text-(--text-muted)">Looking for</span>
                {needs.positions.map((position) => (
                  <SportChip key={position}>{position}</SportChip>
                ))}
                {needs.note && <span className="text-xs text-(--text-muted)">“{needs.note}”</span>}
              </p>
            )}
            <p className="border-t border-(--sport-divider) px-3 py-2 text-xs text-(--text-muted)">
              Overalls are as your scouts see them.
            </p>
          </div>
        )}
      </SportLoad>
    </SportPanel>
  );
};

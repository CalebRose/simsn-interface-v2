import { FC, ReactNode, useState } from "react";
import {
  useBaseballPlayerCareer,
  useBaseballPlayerGamelog,
  useBaseballPlayerSplits,
  useBaseballPlayerStats,
} from "../../../../_hooks/useBaseballPlayer";
import {
  latestGames,
  latestSeasonId,
  levelName,
  seasonLabel,
} from "../../../../_utility/baseballPlayer";
import { scheduleDayLabel } from "../../../../_utility/baseballSchedule";
import type { ScoutingPlayerResponse } from "../../../../models/baseball/baseballScoutingModels";
import type {
  BattingSplitRow,
  CareerBattingSeason,
  CareerPitchingSeason,
  GamelogBattingRow,
  GamelogPitchingRow,
  PitchingSplitRow,
  PlayerFieldingSeason,
  PlayerPitchingSeason,
  PlayerStatsSeason,
} from "../../../../models/baseball/baseballStatsModels";
import { SportButton, SportSegmented } from "../../../Common/SportKit";
import { SportLoad, sportLinkClass, sportLinkProps } from "../../../Common/SportTable";
import { useLeagueYearLabels } from "../Awards/awardsDisplay";
import { PlayerNote, PlayerPanel } from "./sections/playerPanels";
import {
  BATTING_FIELDS,
  BATTING_RATE_FIELDS,
  FIELDING_FIELDS,
  LineColumn,
  LineTable,
  PITCHING_FIELDS,
  PITCHING_SPLIT_FIELDS,
  fieldColumns,
} from "./sections/PlayerStatTables";
import { ScoutReport, ScoutedStatLines } from "./sections/ScoutedStats";
import { BaseballClubLink } from "../BaseballClubLink";

const RECENT = 15;

// ─── Career ─────────────────────────────────────────────────────────────────

const careerLead = <Row extends { season: number | "Career"; team: string | null; level: number | null }>(): LineColumn<Row>[] => [
  { label: "Season", text: true, value: (row) => row.season },
  { label: "Team", text: true, value: (row) => row.team ?? "" },
  { label: "Level", text: true, value: (row) => levelName(row.level) },
];

const CAREER_BATTING: LineColumn<CareerBattingSeason>[] = [
  ...careerLead<CareerBattingSeason>(),
  ...fieldColumns<CareerBattingSeason>(BATTING_RATE_FIELDS),
];
const CAREER_PITCHING: LineColumn<CareerPitchingSeason>[] = [
  ...careerLead<CareerPitchingSeason>(),
  ...fieldColumns<CareerPitchingSeason>(PITCHING_FIELDS),
];

// ─── A season's lines by team (the postseason, fielding) ────────────────────

type SeasonRow = { league_year_id: number; team_id: number; team_abbrev: string };

const seasonLead = <Row extends SeasonRow>(label: (id: number) => string): LineColumn<Row>[] => [
  { label: "Season", text: true, value: (row) => label(row.league_year_id) },
  {
    label: "Team",
    text: true,
    value: (row) => <BaseballClubLink teamId={row.team_id}>{row.team_abbrev}</BaseballClubLink>,
  },
];

// ─── Game log ───────────────────────────────────────────────────────────────

const gameLead = <Row extends { game_id: number; week: number; subweek: string; opponent: string }>(
  openGame: (gameId: number) => void,
): LineColumn<Row>[] => [
  {
    label: "Game",
    text: true,
    value: (row) => (
      <span
        {...sportLinkProps(() => openGame(row.game_id))}
        className={sportLinkClass}
        aria-label={`Open the game against ${row.opponent}, week ${row.week}, ${scheduleDayLabel(row.subweek)}`}
      >
        Wk {row.week} {row.subweek.toUpperCase()}
      </span>
    ),
  },
  { label: "Opponent", text: true, title: "@ marks a game away", value: (row) => row.opponent },
];

const battingLog = (openGame: (gameId: number) => void): LineColumn<GamelogBattingRow>[] => [
  ...gameLead<GamelogBattingRow>(openGame),
  { label: "Result", text: true, value: (row) => row.result },
  ...fieldColumns<GamelogBattingRow>([
    ["ab", "AB", "At bats"],
    ["r", "R", "Runs"],
    ["h", "H", "Hits"],
    ["2b", "2B", "Doubles"],
    ["3b", "3B", "Triples"],
    ["hr", "HR", "Home runs"],
    ["rbi", "RBI", "Runs batted in"],
    ["bb", "BB", "Walks"],
    ["so", "SO", "Strikeouts"],
    ["sb", "SB", "Stolen bases"],
    ["avg", "AVG", "Batting average for the season after this game"],
    ["ops", "OPS", "OPS for the season after this game"],
  ]),
];

const pitchingLog = (openGame: (gameId: number) => void): LineColumn<GamelogPitchingRow>[] => [
  ...gameLead<GamelogPitchingRow>(openGame),
  { label: "Dec", text: true, title: "Win, loss, save or hold", value: (row) => row.dec || "" },
  ...fieldColumns<GamelogPitchingRow>([
    ["gs", "GS", "Started the game"],
    ["ip", "IP", "Innings pitched"],
    ["h", "H", "Hits allowed"],
    ["r", "R", "Runs allowed"],
    ["er", "ER", "Earned runs"],
    ["bb", "BB", "Walks"],
    ["so", "SO", "Strikeouts"],
    ["hr", "HR", "Home runs allowed"],
    ["pitches", "Pit", "Pitches thrown"],
    ["era", "ERA", "Earned run average for the season after this game"],
  ]),
];

// ─── Splits ─────────────────────────────────────────────────────────────────

type Labelled<Row> = Row & { cut: string };

const splitColumns = <Row,>(
  first: string,
  fields: ReadonlyArray<readonly [string, string, string?]>,
): LineColumn<Labelled<Row>>[] => [
  { label: first, text: true, value: (row) => row.cut },
  ...fieldColumns<Labelled<Row>>(fields),
];

const homeAway = <Row,>(pair: { home?: Row; away?: Row } | undefined): Labelled<Row>[] => [
  ...(pair?.home ? [{ ...pair.home, cut: "Home" }] : []),
  ...(pair?.away ? [{ ...pair.away, cut: "Away" }] : []),
];

const SplitBlock = <Row,>({
  title,
  first,
  fields,
  rows,
}: {
  title: string;
  first: string;
  fields: ReadonlyArray<readonly [string, string, string?]>;
  rows: Labelled<Row>[];
}) =>
  rows.length === 0 ? null : (
    <PlayerPanel title={title}>
      <LineTable
        caption={title}
        columns={splitColumns<Row>(first, fields)}
        rows={rows}
        rowKey={(row) => row.cut}
      />
    </PlayerPanel>
  );

// ─── The section ────────────────────────────────────────────────────────────

/** A game log: the latest games, with the rest one press away. */
const GameLog = <Row extends { game_id: number; week: number; subweek: string }>({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: LineColumn<Row>[];
  rows: Row[];
}) => {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return null;
  const shown = latestGames(rows, all ? 0 : RECENT);
  return (
    <PlayerPanel
      title={title}
      aside={
        rows.length > RECENT ? (
          <SportButton size="xs" variant="secondary" onClick={() => setAll(!all)}>
            {all ? `Latest ${RECENT} only` : `All ${rows.length} games`}
          </SportButton>
        ) : (
          `${rows.length} games`
        )
      }
    >
      <LineTable caption={title} columns={columns} rows={shown} rowKey={(row) => row.game_id} />
    </PlayerPanel>
  );
};

const Heading: FC<{ children: ReactNode; aside?: ReactNode }> = ({ children, aside }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
    <h2 className="text-left text-xs font-semibold uppercase tracking-wider text-(--text-muted)">
      {children}
    </h2>
    {aside}
  </div>
);

/**
 * Everything a player has done: his career by season, his postseasons, his
 * fielding, and one season at a time game by game and cut by month,
 * opponent, and home or away.
 */
export const PlayerStatistics: FC<{
  player: ScoutingPlayerResponse;
  /** The seasons the calendar names, newest first, to label league years. */
  seasons: { id: number; year: number }[];
  openGame: (gameId: number) => void;
}> = ({ player, seasons, openGame }) => {
  const playerId = player.bio.id;
  const career = useBaseballPlayerCareer(playerId);
  const stats = useBaseballPlayerStats(playerId);
  const awardYears = useLeagueYearLabels(true);
  const [asked, setAsked] = useState<number | null>(null);

  const every = [
    ...(stats.data?.batting ?? []),
    ...(stats.data?.pitching ?? []),
    ...(stats.data?.fielding ?? []),
  ];
  // League year ids do not run in step with years, so each is looked up:
  // the calendar names the latest, the awards record the rest.
  const label = (id: number): string =>
    awardYears.has(id) ? String(awardYears.get(id)) : seasonLabel(id, seasons);
  const seasonIds = [...new Set(every.map((row) => row.league_year_id))].sort(
    (a, b) => label(b).localeCompare(label(a), undefined, { numeric: true }),
  );
  const seasonId =
    asked !== null && seasonIds.includes(asked) ? asked : latestSeasonId(every, seasons);
  const log = useBaseballPlayerGamelog(seasonId ? playerId : null, seasonId);
  const splits = useBaseballPlayerSplits(seasonId ? playerId : null, seasonId);

  const batting = career.data?.batting ?? [];
  const pitching = career.data?.pitching ?? [];
  const post = stats.data?.postseason;
  const scouted = player.generated_stats ?? player.counting_stats;
  const noRecord =
    !career.loading && !stats.loading && batting.length === 0 && pitching.length === 0 && every.length === 0;

  return (
    <div className="flex flex-col gap-3">
      {player.text_report && <ScoutReport report={player.text_report} />}
      {scouted && <ScoutedStatLines title="Before the league" stats={scouted} />}

      <SportLoad loading={career.loading && !career.data} error={career.error} rows={4}>
        {batting.length > 0 && (
          <PlayerPanel title="Career batting">
            <LineTable
              caption="Career batting"
              columns={CAREER_BATTING}
              rows={batting}
              rowKey={(row, index) => `${row.season}-${row.team}-${index}`}
              strong={(row) => row.season === "Career"}
            />
          </PlayerPanel>
        )}
        {pitching.length > 0 && (
          <PlayerPanel title="Career pitching">
            <LineTable
              caption="Career pitching"
              columns={CAREER_PITCHING}
              rows={pitching}
              rowKey={(row, index) => `${row.season}-${row.team}-${index}`}
              strong={(row) => row.season === "Career"}
            />
          </PlayerPanel>
        )}
      </SportLoad>

      <SportLoad loading={stats.loading && !stats.data} error={stats.error} rows={3}>
        {(post?.batting.length ?? 0) > 0 && (
          <PlayerPanel title="Postseason batting">
            <LineTable
              caption="Postseason batting"
              columns={[
                ...seasonLead<PlayerStatsSeason>(label),
                ...fieldColumns<PlayerStatsSeason>(BATTING_FIELDS),
              ]}
              rows={post?.batting ?? []}
              rowKey={(row) => `${row.league_year_id}-${row.team_id}`}
            />
          </PlayerPanel>
        )}
        {(post?.pitching.length ?? 0) > 0 && (
          <PlayerPanel title="Postseason pitching">
            <LineTable
              caption="Postseason pitching"
              columns={[
                ...seasonLead<PlayerPitchingSeason>(label),
                ...fieldColumns<PlayerPitchingSeason>(PITCHING_FIELDS),
              ]}
              rows={post?.pitching ?? []}
              rowKey={(row) => `${row.league_year_id}-${row.team_id}`}
            />
          </PlayerPanel>
        )}
        {(stats.data?.fielding.length ?? 0) > 0 && (
          <PlayerPanel title="Fielding by season">
            <LineTable
              caption="Fielding by season"
              columns={[
                ...seasonLead<PlayerFieldingSeason>(label),
                ...fieldColumns<PlayerFieldingSeason>(FIELDING_FIELDS),
              ]}
              rows={stats.data?.fielding ?? []}
              rowKey={(row) => `${row.league_year_id}-${row.team_id}-${row.pos}`}
            />
          </PlayerPanel>
        )}
      </SportLoad>

      {noRecord && !scouted && (
        <PlayerPanel>
          <PlayerNote>He has not played a league game yet.</PlayerNote>
        </PlayerPanel>
      )}

      {seasonId !== null && (
        <>
          <Heading
            aside={
              seasonIds.length > 1 ? (
                <SportSegmented
                  options={seasonIds.map((id) => [id, label(id)] as const)}
                  value={seasonId}
                  onChange={setAsked}
                  label="Season"
                />
              ) : undefined
            }
          >
            {label(seasonId)}, game by game
          </Heading>
          <SportLoad loading={log.loading && !log.data} error={log.error} rows={5}>
            <GameLog
              title="Batting game log"
              columns={battingLog(openGame)}
              rows={log.data?.batting ?? []}
            />
            <GameLog
              title="Pitching game log"
              columns={pitchingLog(openGame)}
              rows={log.data?.pitching ?? []}
            />
            {log.data && log.data.batting.length === 0 && log.data.pitching.length === 0 && (
              <PlayerPanel>
                <PlayerNote>No games on record for this season.</PlayerNote>
              </PlayerPanel>
            )}
          </SportLoad>

          <Heading>{label(seasonId)} splits</Heading>
          <SportLoad loading={splits.loading && !splits.data} error={splits.error} rows={4}>
            <SplitBlock<BattingSplitRow>
              title="Batting by month"
              first="Month"
              fields={BATTING_RATE_FIELDS}
              rows={(splits.data?.batting_by_month ?? []).map((row) => ({ ...row, cut: row.label }))}
            />
            <SplitBlock<BattingSplitRow>
              title="Batting by opponent"
              first="Opponent"
              fields={BATTING_RATE_FIELDS}
              rows={(splits.data?.batting_vs_opponent ?? []).map((row) => ({
                ...row,
                cut: row.opponent,
              }))}
            />
            <SplitBlock<BattingSplitRow>
              title="Batting at home and away"
              first="Where"
              fields={BATTING_RATE_FIELDS}
              rows={homeAway(splits.data?.batting_home_away)}
            />
            <SplitBlock<PitchingSplitRow>
              title="Pitching by month"
              first="Month"
              fields={PITCHING_SPLIT_FIELDS}
              rows={(splits.data?.pitching_by_month ?? []).map((row) => ({ ...row, cut: row.label }))}
            />
            <SplitBlock<PitchingSplitRow>
              title="Pitching by opponent"
              first="Opponent"
              fields={PITCHING_SPLIT_FIELDS}
              rows={(splits.data?.pitching_vs_opponent ?? []).map((row) => ({
                ...row,
                cut: row.opponent,
              }))}
            />
            <SplitBlock<PitchingSplitRow>
              title="Pitching at home and away"
              first="Where"
              fields={PITCHING_SPLIT_FIELDS}
              rows={homeAway(splits.data?.pitching_home_away)}
            />
            {splits.data && !splits.data.batting_by_month && (
              <PlayerNote>
                Splits by month arrive with the next league server update.
              </PlayerNote>
            )}
          </SportLoad>
        </>
      )}
    </div>
  );
};

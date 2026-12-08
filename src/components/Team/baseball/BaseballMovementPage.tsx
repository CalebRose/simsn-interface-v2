/**
 * Organization movement: every player a club holds, level by level, and the
 * moves between them (up, down, on and off the injured list), each made as
 * it is pressed. It also says what the roster rules will do: a club over a
 * limit when games are played loses its lowest-rated surplus to the
 * unassigned level, and a player on the injured list stays for his term.
 * Players are listed for trade, and the club says what it wants, from here.
 */
import { DragEvent, FC, useState } from "react";
import { SimMLB } from "../../../_constants/constants";
import { PageContainer } from "../../../_design/Container";
import {
  refreshBaseballBlockListings,
  useBaseballMovement,
  useBaseballOrgSeasonLines,
} from "../../../_hooks/useBaseballMovement";
import { BaseballService } from "../../../_services/baseballService";
import { getResultsSeason } from "../../../_utility/baseballHelpers";
import {
  MovementAction,
  groupCounts,
  levelCountText,
  levelMove,
  movementLevelLabel,
  movementPrompts,
  playersAt,
  seasonLineFor,
} from "../../../_utility/baseballMovement";
import { useAuthStore } from "../../../context/AuthContext";
import { useSimBaseballStore } from "../../../context/SimBaseballContext";
import {
  MovementLevel,
  MovementPlayer,
  MovementView,
} from "../../../models/baseball/baseballMovementModels";
import { SportButton, SportChip, SportPanel } from "../../Common/SportKit";
import { SportEmpty, SportLoad } from "../../Common/SportTable";
import { useBaseballOrg } from "../../LandingPage/baseballNav";
import { MovementDo, MovementRow } from "./Movement/MovementRow";
import { TradeBlockNeedsEditor } from "./Movement/TradeBlockNeedsEditor";

const LevelPanel: FC<{
  level: MovementLevel;
  view: MovementView;
  lines: Map<number, { batting?: string; pitching?: string }>;
  openId: number | null;
  onOpen: (playerId: number | null) => void;
  marked: Set<number>;
  busy: boolean;
  perform: MovementDo;
  accent?: string;
}> = ({ level, view, lines, openId, onOpen, marked, busy, perform, accent }) => {
  const [over, setOver] = useState(false);
  const active = playersAt(view.players, level.level_id, false);
  const injured = playersAt(view.players, level.level_id, true);
  const groups = groupCounts(view.players, level.level_id);

  const drop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setOver(false);
    const player = view.players.find(
      (candidate) => candidate.player_id === Number(event.dataTransfer.getData("text/plain")),
    );
    if (!player || player.level_id === level.level_id || busy) return;
    perform.move(player, levelMove(player, level.level_id, view));
  };
  const row = (player: MovementPlayer) => (
    <MovementRow
      key={player.player_id}
      player={player}
      view={view}
      line={seasonLineFor(player, lines)}
      open={openId === player.player_id}
      onToggle={() => onOpen(openId === player.player_id ? null : player.player_id)}
      marked={marked.has(player.player_id)}
      busy={busy}
      perform={perform}
    />
  );

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={over ? "rounded-xl ring-2 ring-(--accent-primary)" : ""}
    >
      <SportPanel
        accent={accent}
        title={`${movementLevelLabel(level.level_id)} · ${levelCountText(level)}`}
        actions={
          <>
            {level.over_limit && <SportChip tone="attention">Over the limit</SportChip>}
            {level.under_limit && <SportChip tone="attention">Short</SportChip>}
            {level.warning && <SportChip>Crowded</SportChip>}
          </>
        }
      >
        <p className="px-3 pb-1 text-left text-xs text-(--text-muted)">
          {groups.length > 0
            ? groups.map(([group, count]) => `${count} ${group.toLowerCase()}`).join(", ")
            : "Nobody on the active roster."}
        </p>
        <ul>{active.map(row)}</ul>
        {injured.length > 0 && (
          <>
            <h3 className="border-t border-(--sport-divider) bg-(--sport-surface-2)/50 px-3 py-1 text-left text-xs font-semibold uppercase tracking-wide text-(--text-muted)">
              Injured list · {injured.length} (not counted)
            </h3>
            <ul>{injured.map(row)}</ul>
          </>
        )}
      </SportPanel>
    </div>
  );
};

export const BaseballMovementPage: FC = () => {
  const { currentUser } = useAuthStore();
  const { seasonContext } = useSimBaseballStore();
  const { org, accent } = useBaseballOrg(SimMLB);
  const orgId = org?.id ?? null;
  const leagueYearId = seasonContext?.current_league_year_id ?? 0;
  const movement = useBaseballMovement(orgId, leagueYearId);
  // The season with results: in the offseason that is the one just played.
  const lines = useBaseballOrgSeasonLines(orgId, getResultsSeason(seasonContext).leagueYearId);
  const [openId, setOpenId] = useState<number | null>(null);
  const [pointed, setPointed] = useState<number[]>([]);
  const view = movement.view.data;
  const { act } = movement;
  const who = currentUser?.username;

  if (!org) {
    return (
      <PageContainer>
        <SportPanel>
          <SportEmpty>You need an MLB organization to move players.</SportEmpty>
        </SportPanel>
      </PageContainer>
    );
  }

  const perform: MovementDo = {
    move: (player: MovementPlayer, action: MovementAction) => {
      if (action.blocked) return;
      const ids = { contract_id: player.contract_id, league_year_id: leagueYearId };
      const to = action.targetLevel;
      const work =
        action.kind === "il_place"
          ? () => BaseballService.PlaceOnIR(ids)
          : action.kind === "il_activate"
            ? () => BaseballService.ActivateFromIR(ids)
            : action.kind === "promote"
              ? () =>
                  BaseballService.PromotePlayer({
                    ...ids,
                    target_level_id: to as number,
                    executed_by: who,
                  })
              : () =>
                  BaseballService.DemotePlayer({
                    ...ids,
                    target_level_id: to as number,
                    executed_by: who,
                  });
      const done =
        action.kind === "il_place"
          ? `${player.name} is on the injured list.`
          : action.kind === "il_activate"
            ? `${player.name} is off the injured list.`
            : `${player.name} is now at ${movementLevelLabel(to as number)}.`;
      void act(work, done, `${player.name} could not be moved.`);
      setOpenId(null);
    },
    release: (player) => {
      void act(
        () =>
          BaseballService.ReleasePlayer({
            contract_id: player.contract_id,
            org_id: org.id,
            league_year_id: leagueYearId,
          }),
        `${player.name} was released.`,
        `${player.name} could not be released.`,
      );
      setOpenId(null);
    },
    block: (player, note) => {
      void act(
        note === null
          ? () => BaseballService.RemoveFromTradeBlock(org.id, player.player_id)
          : () =>
              BaseballService.AddToTradeBlock({
                org_id: org.id,
                player_id: player.player_id,
                note,
                created_by: who,
              }),
        note === null
          ? `${player.name} is off the trade block.`
          : `${player.name} is on the trade block.`,
        "The trade block could not be changed.",
        // Names elsewhere (a player window, the roster) are marked from the block.
      ).then(refreshBaseballBlockListings);
    },
  };

  const point = (playerIds: number[]) => {
    setPointed(playerIds);
    if (playerIds.length > 0) {
      document
        .getElementById(`movement-player-${playerIds[0]}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };
  const prompts = view ? movementPrompts(view) : [];
  const marked = new Set([
    ...pointed,
    ...(view?.players.filter((player) => player.forced).map((player) => player.player_id) ?? []),
  ]);

  return (
    <PageContainer>
      <div className="flex w-full flex-col gap-2 px-2 md:mb-6 md:px-0">
        <SportLoad
          loading={movement.view.loading && !view}
          error={view ? null : movement.view.error}
          rows={12}
        >
          {view && (
            <>
              <SportPanel title={`Week ${view.week}${view.offseason ? " · offseason" : ""}`}>
                {prompts.length === 0 ? (
                  <p className="px-3 pb-3 text-left text-sm text-(--text-muted)">
                    Every level is inside its limits and nobody needs moving.
                  </p>
                ) : (
                  <ul className="flex flex-col">
                    {prompts.map((prompt) => (
                      <li
                        key={prompt.key}
                        className="flex flex-wrap items-center gap-2 border-t border-(--sport-divider) px-3 py-2 text-left text-sm first:border-t-0"
                      >
                        <SportChip tone={prompt.tone === "fix" ? "attention" : "neutral"}>
                          {prompt.tone === "fix" ? "To put right" : "To know"}
                        </SportChip>
                        <span className="min-w-0 flex-1">{prompt.text}</span>
                        {prompt.playerIds.length > 0 && (
                          <SportButton
                            size="xs"
                            variant="secondary"
                            onClick={() => point(prompt.playerIds)}
                          >
                            {prompt.playerIds.length === 1
                              ? "Show affected player"
                              : "Show affected players"}
                          </SportButton>
                        )}
                        {prompt.forcedMoveId !== undefined && (
                          <SportButton
                            size="xs"
                            variant="secondary"
                            disabled={movement.busy}
                            onClick={() =>
                              void act(
                                () =>
                                  BaseballService.ResolveForcedMove(
                                    prompt.forcedMoveId as number,
                                    org.id,
                                    who,
                                  ),
                                "Acknowledged.",
                                "That could not be acknowledged.",
                              )
                            }
                          >
                            Acknowledge
                          </SportButton>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
                  {!view.installed
                    ? "Roster limits and injured-list terms are not turned on for the league yet: counts over a limit are a warning only."
                    : view.offseason
                      ? "It is the offseason: a level may hold any number. Once the season starts, a level over its limit when games are played loses its lowest-rated players, by your scouts, to unassigned."
                      : view.rules.enforce_limits
                        ? `A level over its limit when games are played loses its lowest-rated players, by your scouts, to unassigned. The injured list does not count, takes only players who are hurt, and holds a player at least ${view.rules.il_min_weeks} ${view.rules.il_min_weeks === 1 ? "week" : "weeks"}.`
                        : "Roster limits are not being enforced at the moment."}{" "}
                  A move is made as soon as you press it. You can also drag a player onto a level.
                </p>
              </SportPanel>

              <TradeBlockNeedsEditor
                key={`${view.needs.positions.join(",")}|${view.needs.note ?? ""}`}
                installed={view.installed}
                needs={view.needs}
                listed={view.players.filter((player) => player.on_block)}
                busy={movement.busy}
                onShow={(playerId) => {
                  setOpenId(playerId);
                  point([playerId]);
                }}
                onRemove={(player) => perform.block(player, null)}
                onSave={(positions, note) =>
                  void act(
                    () =>
                      BaseballService.SetTradeBlockNeeds({
                        org_id: org.id,
                        positions,
                        note,
                        updated_by: who,
                      }),
                    "What you are looking for was saved.",
                    "That could not be saved.",
                  )
                }
              />

              <div className="grid items-start gap-2 lg:grid-cols-2 2xl:grid-cols-3">
                {view.levels.map((level, index) => (
                  <LevelPanel
                    key={level.level_id}
                    level={level}
                    view={view}
                    lines={lines}
                    openId={openId}
                    onOpen={setOpenId}
                    marked={marked}
                    busy={movement.busy}
                    perform={perform}
                    accent={index === 0 ? accent : undefined}
                  />
                ))}
              </div>

            </>
          )}
        </SportLoad>
      </div>
    </PageContainer>
  );
};

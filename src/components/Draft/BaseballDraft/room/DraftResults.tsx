import { FC, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { useBaseballDraftTradeProposals } from "../../../../_hooks/useBaseballDraftRoom";
import { BaseballService } from "../../../../_services/baseballService";
import { formatMoneyCompact } from "../../../../_utility/baseballMoney";
import { picksByRound } from "../../../../_utility/baseballDraft";
import {
  BaseballDraftPick,
  DraftTradeProposal,
} from "../../../../models/baseball/baseballDraftModels";
import { gameplanError } from "../../../Gameplan/BaseballGameplan/gameplanControls";
import { SportButton, SportChip, SportPanel, SportSegmented } from "../../../Common/SportKit";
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
import { AutopilotChip, ClubTag, DraftRoomView, pickPlace } from "./draftDisplay";
import { BaseballClubLink } from "../../../Team/baseball/BaseballClubLink";

type ResultsView = "round" | "club" | "trades";

const selectClass =
  "h-9 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)";

const SIGN_TEXT: Record<string, string> = {
  pending: "Unsigned",
  signed: "Signed",
  passed: "Not signed",
  refused: "Went back to school",
};

interface PicksTableProps {
  room: DraftRoomView;
  picks: BaseballDraftPick[];
  showClub: boolean;
  showSigning: boolean;
}

const PicksTable: FC<PicksTableProps> = ({ room, picks, showClub, showSigning }) => (
  <div className="overflow-x-auto">
    <table data-keep-table className={`${sportTableClass} min-w-[560px]`}>
      <thead className={sportHeadClass}>
        <tr>
          <th scope="col" className={sportCell}>Pick</th>
          {showClub && <th scope="col" className={sportCell}>Club</th>}
          <th scope="col" className={sportCell}>Player</th>
          <th scope="col" className={`${sportCell} text-right`}>Slot value</th>
          {showSigning && <th scope="col" className={sportCell}>Signing</th>}
        </tr>
      </thead>
      <tbody>
        {picks.map((pick) => (
          <tr
            key={pick.pick_id}
            className={`${sportRowClass} ${pick.overall_pick === room.currentOverall && room.state?.phase === "IN_PROGRESS" ? "bg-(--sport-surface-2)" : ""}`}
          >
            <td className={`${sportCell} tabular-nums text-(--text-muted)`}>
              {showClub ? `${pick.pick_in_round} · #${pick.overall_pick}` : pickPlace(pick)}
            </td>
            {showClub && (
              <td className={sportCell}>
                <BaseballClubLink orgId={pick.current_org_id}>
                  <ClubTag
                    abbrev={room.abbrev(pick.current_org_id)}
                    mine={pick.current_org_id === room.orgId}
                  />
                </BaseballClubLink>
                {pick.current_org_id !== pick.original_org_id && (
                  <span className="ml-1 text-xs text-(--text-muted)">
                    from{" "}
                    <BaseballClubLink orgId={pick.original_org_id}>
                      {room.abbrev(pick.original_org_id)}
                    </BaseballClubLink>
                  </span>
                )}
              </td>
            )}
            <td className={sportCell}>
              {pick.player_id !== null ? (
                <span className="inline-flex items-center gap-2">
                  <BaseballPlayerLink
                    playerId={pick.player_id}
                    name={pick.player_name ?? `Player ${pick.player_id}`}
                  />
                  {pick.is_auto_pick && <AutopilotChip />}
                </span>
              ) : (
                <span className="text-(--text-muted)">
                  {pick.overall_pick === room.currentOverall && room.state?.phase === "IN_PROGRESS"
                    ? "On the clock"
                    : "–"}
                </span>
              )}
            </td>
            <td className={`${sportNum} text-(--text-muted)`}>
              {pick.slot_value ? formatMoneyCompact(pick.slot_value) : "–"}
            </td>
            {showSigning && (
              <td className={`${sportCell} text-(--text-muted)`}>
                {pick.player_id !== null && pick.sign_status
                  ? `${SIGN_TEXT[pick.sign_status] ?? pick.sign_status}${pick.bonus_agreed ? ` · ${formatMoneyCompact(pick.bonus_agreed)}` : ""}`
                  : "–"}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

interface PickTradesProps {
  room: DraftRoomView;
  /** Bumped when a trade is proposed, answered or completed anywhere. */
  tradeVersion: number;
  clubs: { id: number; abbrev: string }[];
  onTraded: () => void;
}

const pickText = (pick: BaseballDraftPick | undefined, id: number): string =>
  pick ? `Round ${pick.round}, pick ${pick.pick_in_round} (#${pick.overall_pick})` : `Pick ${id}`;

/** Pick-for-pick trades: propose one, and answer the ones sent to the club. */
const PickTrades: FC<PickTradesProps> = ({ room, tradeVersion, clubs, onTraded }) => {
  const { orgId, leagueYearId, picks } = room;
  const [made, setMade] = useState(0);
  const proposals = useBaseballDraftTradeProposals(orgId, leagueYearId, `${tradeVersion}:${made}`);
  const [partner, setPartner] = useState(0);
  const [offered, setOffered] = useState<number[]>([]);
  const [wanted, setWanted] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);

  if (orgId === null) {
    return <SportEmpty>Pick trades are between clubs. You do not run an MLB club.</SportEmpty>;
  }
  const open = (owner: number) =>
    picks
      .filter((pick) => pick.player_id === null && pick.current_org_id === owner)
      .sort((a, b) => a.overall_pick - b.overall_pick);
  const byId = new Map(picks.map((pick) => [pick.pick_id, pick]));
  const toggle = (list: number[], id: number) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

  const act = async (work: () => Promise<unknown>, done: string, failed: string) => {
    setBusy(true);
    try {
      await work();
      enqueueSnackbar(done, { variant: "success", autoHideDuration: 3000 });
      setMade((count) => count + 1);
      onTraded();
    } catch (cause: unknown) {
      console.error(`Baseball draft: pick trade action failed for org ${orgId}`, cause);
      enqueueSnackbar(gameplanError(cause, failed), { variant: "error", autoHideDuration: 5000 });
    } finally {
      setBusy(false);
    }
  };
  const propose = () =>
    act(
      () =>
        BaseballService.ProposeDraftTrade({
          league_year_id: leagueYearId,
          proposing_org_id: orgId,
          receiving_org_id: partner,
          picks_offered: offered,
          picks_requested: wanted,
        }).then(() => {
          setOffered([]);
          setWanted([]);
        }),
      "Trade proposed.",
      "The trade could not be proposed.",
    );

  const pending = (proposals.data ?? []).filter((proposal) => proposal.status === "pending");
  const incoming = pending.filter((proposal) => proposal.receiving_org_id === orgId);
  const outgoing = pending.filter((proposal) => proposal.proposing_org_id === orgId);
  const picksOpen = room.state?.phase !== "SIGNING" && room.state?.phase !== "COMPLETE";

  const proposalRow = (proposal: DraftTradeProposal, mine: boolean) => (
    <li
      key={proposal.id}
      className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-(--sport-divider) px-3 py-2 text-left text-sm first:border-t-0"
    >
      <span className="min-w-0 flex-1 basis-64">
        <span className="font-semibold">
          {mine ? `To ${proposal.receiving_org_abbrev}` : `From ${proposal.proposing_org_abbrev}`}
        </span>
        <span className="block text-xs text-(--text-muted)">
          {mine ? "You give" : "You get"}:{" "}
          {proposal.picks_offered.map((id) => pickText(byId.get(id), id)).join("; ") || "nothing"}
        </span>
        <span className="block text-xs text-(--text-muted)">
          {mine ? "You get" : "You give"}:{" "}
          {proposal.picks_requested.map((id) => pickText(byId.get(id), id)).join("; ") || "nothing"}
        </span>
      </span>
      {mine ? (
        <SportChip>Waiting for an answer</SportChip>
      ) : (
        <span className="inline-flex gap-1">
          <SportButton
            size="xs"
            variant="success"
            disabled={busy}
            onClick={() =>
              act(
                () => BaseballService.AcceptDraftTrade(proposal.id),
                "Trade accepted.",
                "The trade could not be accepted.",
              )
            }
          >
            Accept
          </SportButton>
          <SportButton
            size="xs"
            variant="danger"
            disabled={busy}
            onClick={() =>
              act(
                () => BaseballService.RejectDraftTrade(proposal.id),
                "Trade turned down.",
                "The trade could not be turned down.",
              )
            }
          >
            Turn down
          </SportButton>
        </span>
      )}
    </li>
  );

  return (
    <div className="flex flex-col">
      <SportLoad loading={proposals.loading && !proposals.data} error={proposals.error} rows={2}>
        {pending.length === 0 ? (
          <p className="px-3 pb-3 text-left text-sm text-(--text-muted)">
            No pick trades are waiting on you or on another club.
          </p>
        ) : (
          <ul className="flex flex-col pb-2">
            {incoming.map((proposal) => proposalRow(proposal, false))}
            {outgoing.map((proposal) => proposalRow(proposal, true))}
          </ul>
        )}
      </SportLoad>

      {picksOpen && (
        <div className="flex flex-col gap-3 border-t border-(--sport-divider) px-3 py-3 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">Propose a trade with</span>
            <select
              aria-label="Club to trade with"
              className={selectClass}
              value={partner}
              onChange={(event) => {
                setPartner(Number(event.target.value));
                setWanted([]);
              }}
            >
              <option value={0}>Pick a club…</option>
              {clubs
                .filter((club) => club.id !== orgId)
                .map((club) => (
                  <option key={club.id} value={club.id}>
                    {club.abbrev}
                  </option>
                ))}
            </select>
          </div>
          {partner > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["You give", open(orgId), offered, setOffered],
                  [`${room.abbrev(partner)} gives`, open(partner), wanted, setWanted],
                ] as const
              ).map(([label, list, chosen, setChosen]) => (
                <fieldset key={label} className="min-w-0">
                  <legend className="mb-1 text-xs font-semibold uppercase text-(--text-muted)">
                    {label}
                  </legend>
                  {list.length === 0 ? (
                    <p className="text-sm text-(--text-muted)">No picks left.</p>
                  ) : (
                    <ul className="flex max-h-56 flex-col gap-0.5 overflow-y-auto">
                      {list.map((pick) => (
                        <li key={pick.pick_id}>
                          <label className="flex items-center gap-2 rounded-md px-1 py-0.5 text-sm hover:bg-(--sport-surface-2)">
                            <input
                              type="checkbox"
                              checked={chosen.includes(pick.pick_id)}
                              onChange={() => setChosen(toggle(chosen, pick.pick_id))}
                            />
                            {pickText(pick, pick.pick_id)}
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </fieldset>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <SportButton
              size="sm"
              disabled={busy || partner === 0 || (offered.length === 0 && wanted.length === 0)}
              onClick={propose}
            >
              Propose trade
            </SportButton>
            <span className="text-xs text-(--text-muted)">
              Draft trades are pick for pick. The other club answers on this page.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

interface DraftResultsProps {
  room: DraftRoomView;
  tradeVersion: number;
  clubs: { id: number; abbrev: string }[];
  onTraded: () => void;
}

/** Every pick of the draft, by round or by club, and the pick trades. */
export const DraftResults: FC<DraftResultsProps> = ({ room, tradeVersion, clubs, onTraded }) => {
  const { state, picks, orgId } = room;
  const [view, setView] = useState<ResultsView>("round");
  const [round, setRound] = useState<number | null>(null);
  const [club, setClub] = useState<number | null>(null);

  if (!state) {
    return (
      <SportPanel>
        <SportEmpty>The league has not set this year&apos;s draft up yet.</SportEmpty>
      </SportPanel>
    );
  }
  const rounds = picksByRound(picks);
  const shownRound = round ?? state.current_round;
  const shownClub = club ?? orgId ?? clubs[0]?.id ?? 0;
  const showSigning = state.phase === "SIGNING" || state.phase === "COMPLETE";
  const clubPicks = picks
    .filter((pick) => pick.current_org_id === shownClub)
    .sort((a, b) => a.overall_pick - b.overall_pick);

  return (
    <SportPanel
      title="Picks"
      actions={
        <SportSegmented<ResultsView>
          label="Picks shown"
          options={[
            ["round", "By round"],
            ["club", "By club"],
            ["trades", "Pick trades"],
          ]}
          value={view}
          onChange={setView}
        />
      }
    >
      {view === "round" && (
        <>
          <div className="flex flex-wrap gap-1 px-3 pb-2" role="group" aria-label="Round">
            {[...rounds.keys()].map((number) => (
              <SportButton
                key={number}
                size="xs"
                variant={number === shownRound ? "primary" : "secondary"}
                aria-pressed={number === shownRound}
                aria-label={`Round ${number}`}
                onClick={() => setRound(number)}
              >
                {number}
              </SportButton>
            ))}
          </div>
          <PicksTable room={room} picks={rounds.get(shownRound) ?? []} showClub showSigning={showSigning} />
        </>
      )}
      {view === "club" && (
        <>
          <div className="px-3 pb-2 text-left">
            <select
              aria-label="Club"
              className={selectClass}
              value={shownClub}
              onChange={(event) => setClub(Number(event.target.value))}
            >
              {clubs.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.abbrev}
                  {entry.id === orgId ? " (your club)" : ""}
                </option>
              ))}
            </select>
          </div>
          {clubPicks.length === 0 ? (
            <SportEmpty>This club holds no picks.</SportEmpty>
          ) : (
            <PicksTable room={room} picks={clubPicks} showClub={false} showSigning={showSigning} />
          )}
        </>
      )}
      {view === "trades" && (
        <PickTrades room={room} tradeVersion={tradeVersion} clubs={clubs} onTraded={onTraded} />
      )}
    </SportPanel>
  );
};

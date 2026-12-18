import { FC, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { useBaseballDraftOrgPicks } from "../../../../_hooks/useBaseballDraftRoom";
import { BaseballService } from "../../../../_services/baseballService";
import { signingOdds, signingTotals } from "../../../../_utility/baseballDraft";
import { formatMoney, formatMoneyCompact } from "../../../../_utility/baseballMoney";
import {
  BaseballDraftPick,
  DRAFT_CLASS_LABELS,
} from "../../../../models/baseball/baseballDraftModels";
import { MoneyInput } from "../../../Common/MoneyInput";
import { gameplanError } from "../../../Gameplan/BaseballGameplan/gameplanControls";
import { SportButton, SportChip, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportFact,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";
import { BaseballPlayerLink } from "../../../Team/baseball/BaseballPlayerCard";
import { DraftRoomView, pickPlace } from "./draftDisplay";

interface DraftSigningProps {
  room: DraftRoomView;
}

const STATUS: Record<string, string> = {
  signed: "Signed",
  passed: "You passed",
  refused: "Went back to school",
};

/**
 * Signing the club's draft class. A player always signs for his slot value;
 * a lower offer may be turned down, and a club has a few offers before he
 * goes back to school.
 */
export const DraftSigning: FC<DraftSigningProps> = ({ room }) => {
  const { orgId, leagueYearId, state } = room;
  const picksMade = room.picks.filter((pick) => pick.player_id !== null).length;
  const [changes, setChanges] = useState(0);
  const mine = useBaseballDraftOrgPicks(orgId, leagueYearId, `${picksMade}:${changes}`);

  // What the club can spend on bonuses right now.
  const [budget, setBudget] = useState<number | null>(null);
  useEffect(() => {
    if (!orgId || !leagueYearId) return;
    let current = true;
    BaseballService.GetSigningBudget(orgId, leagueYearId)
      .then((answer) => {
        if (current) setBudget(answer.available_budget);
      })
      .catch((cause: unknown) => {
        console.error(`Baseball draft: signing budget for org ${orgId} failed`, cause);
      });
    return () => {
      current = false;
    };
  }, [orgId, leagueYearId, changes]);

  // The pick an under-slot offer is being written for, and its amount.
  const [offerFor, setOfferFor] = useState<number | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [passing, setPassing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  if (orgId === null) {
    return (
      <SportPanel>
        <SportEmpty>Signing is for clubs with picks. You do not run an MLB club.</SportEmpty>
      </SportPanel>
    );
  }

  const open = state?.phase === "SIGNING";
  const made = (mine.data ?? []).filter((pick) => pick.player_id !== null);
  const totals = signingTotals(made);

  const sign = async (pick: BaseballDraftPick, bonus: number) => {
    setBusy(true);
    try {
      const answer = await BaseballService.SignDraftPick(pick.pick_id, leagueYearId, bonus);
      if (answer.accepted) {
        enqueueSnackbar(`${answer.player_name} signed for ${formatMoney(bonus)}.`, {
          variant: "success",
          autoHideDuration: 4000,
        });
        setOfferFor(null);
      } else if (answer.status === "refused") {
        enqueueSnackbar(`${answer.player_name} turned down the last offer and is going back to school.`, {
          variant: "error",
          autoHideDuration: 6000,
        });
        setOfferFor(null);
      } else {
        enqueueSnackbar(
          `${answer.player_name} turned down ${formatMoney(bonus)}. ${answer.offers_remaining} offer${answer.offers_remaining === 1 ? "" : "s"} left.`,
          { variant: "warning", autoHideDuration: 6000 },
        );
      }
      setChanges((count) => count + 1);
    } catch (cause: unknown) {
      console.error(`Baseball draft: signing pick ${pick.pick_id} for org ${orgId} failed`, cause);
      enqueueSnackbar(gameplanError(cause, "The offer could not be made."), {
        variant: "error",
        autoHideDuration: 6000,
      });
    } finally {
      setBusy(false);
    }
  };

  const pass = async (pick: BaseballDraftPick) => {
    setBusy(true);
    try {
      await BaseballService.PassDraftPick(pick.pick_id, leagueYearId);
      enqueueSnackbar(`You passed on ${pick.player_name}.`, { variant: "info", autoHideDuration: 4000 });
      setPassing(null);
      setChanges((count) => count + 1);
    } catch (cause: unknown) {
      console.error(`Baseball draft: passing on pick ${pick.pick_id} for org ${orgId} failed`, cause);
      enqueueSnackbar(gameplanError(cause, "That could not be done."), {
        variant: "error",
        autoHideDuration: 5000,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <SportPanel title="Signing your class">
        <p className="px-3 pb-2 text-left text-sm">
          {open
            ? "Every pick signs for his slot value, no questions asked. You can offer less: he may say no, and after three refused offers he goes back to school. Anyone unsigned when signing closes also goes back."
            : state?.phase === "COMPLETE"
              ? "Signing is closed."
              : "Signing opens once the picks are over. Your class so far is below."}
        </p>
        <div className="grid grid-cols-2 gap-3 border-t border-(--sport-divider) px-3 py-2 text-left sm:grid-cols-5">
          <SportFact label="Picks made">{totals.picks}</SportFact>
          <SportFact label="Signed">{totals.signed}</SportFact>
          <SportFact label="Still to sign">{totals.pending}</SportFact>
          <SportFact label="Slot value still to sign">
            {formatMoneyCompact(totals.slotOwed)}
          </SportFact>
          <SportFact label="Available for bonuses">
            <span
              className={
                budget !== null && budget < totals.slotOwed ? "text-(--accent-warning)" : ""
              }
              title="A club with no cash cannot pay a signing bonus"
            >
              {budget === null ? "–" : formatMoneyCompact(budget)}
            </span>
          </SportFact>
        </div>
        {budget !== null && totals.pending > 0 && budget < totals.slotOwed && (
          <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-sm text-(--accent-warning)">
            Your club cannot cover every slot value. Sign the picks that
            matter most first.
          </p>
        )}
      </SportPanel>

      <SportPanel title={`Your picks · ${made.length}`}>
        <SportLoad loading={mine.loading && !mine.data} error={mine.error} rows={8}>
          {made.length === 0 ? (
            <SportEmpty>Your club has not made a pick yet.</SportEmpty>
          ) : (
            <div className="overflow-x-auto">
              <table data-keep-table className={`${sportTableClass} min-w-[760px]`}>
                <thead className={sportHeadClass}>
                  <tr>
                    <th scope="col" className={sportCell}>Pick</th>
                    <th scope="col" className={sportCell}>Player</th>
                    <th scope="col" className={sportCell}>Class</th>
                    <th scope="col" className={`${sportCell} text-right`}>Slot value</th>
                    <th scope="col" className={sportCell}>Signing</th>
                  </tr>
                </thead>
                <tbody>
                  {made.map((pick) => {
                    const slot = pick.slot_value ?? 0;
                    const pending = pick.sign_status === "pending";
                    const offering = offerFor === pick.pick_id;
                    const odds =
                      amount === null ? null : signingOdds(amount, slot, pick.ask_bonus, pick.class_year);
                    return (
                      <tr key={pick.pick_id} className={`${sportRowClass} align-top`}>
                        <td className={`${sportCell} tabular-nums text-(--text-muted)`}>
                          {pickPlace(pick)}
                        </td>
                        <td className={sportCell}>
                          <BaseballPlayerLink
                            playerId={pick.player_id as number}
                            name={pick.player_name ?? `Player ${pick.player_id}`}
                          />
                        </td>
                        <td className={`${sportCell} text-(--text-muted)`}>
                          {pick.class_year ? DRAFT_CLASS_LABELS[pick.class_year].long : "–"}
                        </td>
                        <td className={sportNum}>{formatMoney(slot)}</td>
                        <td className={`${sportCell} whitespace-normal`}>
                          {!pending ? (
                            <span className={pick.sign_status === "signed" ? "font-semibold" : "text-(--text-muted)"}>
                              {STATUS[pick.sign_status ?? ""] ?? "–"}
                              {pick.bonus_agreed ? ` · ${formatMoney(pick.bonus_agreed)}` : ""}
                            </span>
                          ) : !open ? (
                            <span className="text-(--text-muted)">Waiting for signing to open</span>
                          ) : passing === pick.pick_id ? (
                            <span className="inline-flex flex-wrap items-center gap-1">
                              <span className="text-sm">He goes back to school. Sure?</span>
                              <SportButton size="xs" variant="danger" disabled={busy} onClick={() => pass(pick)}>
                                Pass on him
                              </SportButton>
                              <SportButton size="xs" variant="secondary" disabled={busy} onClick={() => setPassing(null)}>
                                Cancel
                              </SportButton>
                            </span>
                          ) : offering ? (
                            <div className="flex flex-col gap-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <MoneyInput
                                  value={amount}
                                  onChange={setAmount}
                                  ariaLabel={`Bonus offer for ${pick.player_name}`}
                                  className="w-40"
                                />
                                <SportButton
                                  size="xs"
                                  disabled={busy || amount === null || amount < 0}
                                  onClick={() => amount !== null && sign(pick, amount)}
                                >
                                  Make offer
                                </SportButton>
                                <SportButton
                                  size="xs"
                                  variant="secondary"
                                  disabled={busy}
                                  onClick={() => setOfferFor(null)}
                                >
                                  Cancel
                                </SportButton>
                              </div>
                              <span className="text-xs text-(--text-muted)">
                                {odds === null
                                  ? "Enter a bonus."
                                  : odds >= 1
                                    ? "He signs for this."
                                    : `About a ${Math.round(odds * 100)}% chance he signs. ${pick.offers_remaining ?? 0} offer${pick.offers_remaining === 1 ? "" : "s"} left.`}
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex flex-wrap items-center gap-1">
                              <SportButton
                                size="xs"
                                disabled={busy}
                                aria-label={`Sign ${pick.player_name} for his slot value, ${formatMoney(slot)}`}
                                onClick={() => sign(pick, slot)}
                              >
                                Sign at slot
                              </SportButton>
                              <SportButton
                                size="xs"
                                variant="secondary"
                                disabled={busy}
                                onClick={() => {
                                  setOfferFor(pick.pick_id);
                                  setAmount(Math.round(slot * 0.85));
                                }}
                              >
                                Offer less
                              </SportButton>
                              <SportButton
                                size="xs"
                                variant="danger"
                                disabled={busy}
                                onClick={() => setPassing(pick.pick_id)}
                              >
                                Pass
                              </SportButton>
                              {(pick.offers_made ?? 0) > 0 && (
                                <SportChip tone="attention">
                                  {pick.offers_remaining} offer{pick.offers_remaining === 1 ? "" : "s"} left
                                </SportChip>
                              )}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SportLoad>
        <p className="border-t border-(--sport-divider) px-3 py-2 text-left text-xs text-(--text-muted)">
          A signed pick gets a three-year minor league deal and reports to
          the low minors: high school players a level below college players.
          The bonus is paid at once.
        </p>
      </SportPanel>
    </div>
  );
};

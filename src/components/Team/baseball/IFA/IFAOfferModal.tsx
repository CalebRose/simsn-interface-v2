import { FC, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { Modal } from "../../../../_design/Modal";
import { BaseballService } from "../../../../_services/baseballService";
import {
  IFAPhase,
  IFA_PHASE_LABELS,
  ifaOfferProblems,
  ifaPoolForOffer,
} from "../../../../_utility/baseballIFA";
import { formatMoney } from "../../../../_utility/baseballMoney";
import { displayLevelFromId } from "../../../../_utility/baseballHelpers";
import { IFARules } from "../../../../models/baseball/baseballIFAModels";
import { MoneyInput, stepPresets } from "../../../Common/MoneyInput";
import { SportButton } from "../../../Common/SportKit";
import { SportFact } from "../../../Common/SportTable";
import { gameplanError } from "../../../Gameplan/BaseballGameplan/gameplanControls";
import { IFAStars } from "./ifaDisplay";

/** The player an offer is for, and where the club stands with him. */
export interface IFAOfferTarget {
  playerId: number;
  playerName: string;
  starRating: number;
  slotValue: number;
  /** Null when nobody has opened an auction for him yet. */
  auctionId: number | null;
  phase: IFAPhase | null;
  /** The club's active offer, which a new one replaces. */
  myBonus: number | null;
}

interface IFAOfferModalProps {
  target: IFAOfferTarget;
  orgId: number;
  leagueYearId: number;
  /** The club's pool left after its other commitments. */
  poolRemaining: number;
  rules: IFARules | undefined;
  username: string | undefined;
  onClose: () => void;
  /** Called after an offer is made, changed or withdrawn. */
  onDone: () => void;
}

/**
 * One number to decide: the signing bonus. The contract itself is fixed by
 * the league. Offering on a player nobody has bid on opens his auction.
 */
export const IFAOfferModal: FC<IFAOfferModalProps> = ({
  target,
  orgId,
  leagueYearId,
  poolRemaining,
  rules,
  username,
  onClose,
  onDone,
}) => {
  const [bonus, setBonus] = useState<number | null>(target.myBonus ?? target.slotValue);
  const [working, setWorking] = useState<"offer" | "withdraw" | null>(null);
  useEffect(() => {
    setBonus(target.myBonus ?? target.slotValue);
  }, [target]);

  const isChange = target.myBonus !== null;
  const available = ifaPoolForOffer(poolRemaining, target.myBonus);
  const amount = bonus ?? 0;
  const problems = ifaOfferProblems({
    bonus: amount,
    slotValue: target.slotValue,
    poolRemaining,
    existingBonus: target.myBonus,
    phase: target.phase,
  });
  const unchanged = isChange && amount === target.myBonus;
  const canWithdraw = isChange && target.phase === "open" && target.auctionId !== null;

  const submit = async () => {
    if (problems.length > 0 || unchanged) return;
    setWorking("offer");
    try {
      if (target.auctionId === null) {
        await BaseballService.StartIFAAuction({
          player_id: target.playerId,
          league_year_id: leagueYearId,
          org_id: orgId,
          bonus: amount,
          executed_by: username,
        });
      } else {
        await BaseballService.SubmitIFAOffer(target.auctionId, {
          org_id: orgId,
          bonus: amount,
          league_year_id: leagueYearId,
          executed_by: username,
        });
      }
      enqueueSnackbar(
        `${isChange ? "Offer changed" : "Offer made"}: ${target.playerName}, ${formatMoney(amount)}.`,
        { variant: "success", autoHideDuration: 4000 },
      );
      onDone();
      onClose();
    } catch (cause: unknown) {
      console.error(
        `Baseball IFA: offer on player ${target.playerId} by org ${orgId} failed`,
        cause,
      );
      enqueueSnackbar(gameplanError(cause, "The offer did not go through."), {
        variant: "error",
        autoHideDuration: 6000,
      });
    } finally {
      setWorking(null);
    }
  };

  const withdraw = async () => {
    if (target.auctionId === null) return;
    setWorking("withdraw");
    try {
      await BaseballService.WithdrawIFAOffer(target.auctionId, orgId);
      enqueueSnackbar(`Offer for ${target.playerName} withdrawn.`, {
        variant: "success",
        autoHideDuration: 4000,
      });
      onDone();
      onClose();
    } catch (cause: unknown) {
      console.error(
        `Baseball IFA: withdrawing the offer on auction ${target.auctionId} failed`,
        cause,
      );
      enqueueSnackbar(gameplanError(cause, "The offer could not be withdrawn."), {
        variant: "error",
        autoHideDuration: 6000,
      });
    } finally {
      setWorking(null);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${isChange ? "Change your offer" : "Offer"}: ${target.playerName}`}
      maxWidth="sm:max-w-xl"
      mobileSheet
      closeOnOutsideClick={false}
      footer={
        <div className="text-left text-sm">
          <div>
            Pool left after this offer:{" "}
            <strong className={available - amount < 0 ? "text-(--accent-error)" : ""}>
              {formatMoney(available - amount)}
            </strong>
          </div>
          {problems.map((problem) => (
            <div key={problem} role="alert" className="mt-1 text-xs text-(--accent-error)">
              {problem}
            </div>
          ))}
        </div>
      }
      actions={
        <div className="flex flex-wrap justify-end gap-2">
          {canWithdraw && (
            <SportButton
              size="sm"
              variant="danger"
              disabled={working !== null}
              onClick={withdraw}
            >
              {working === "withdraw" ? "Withdrawing…" : "Withdraw offer"}
            </SportButton>
          )}
          <SportButton size="sm" variant="secondary" onClick={onClose}>
            Cancel
          </SportButton>
          <SportButton
            size="sm"
            variant="success"
            disabled={problems.length > 0 || unchanged || working !== null}
            onClick={submit}
          >
            {working === "offer" ? "Sending…" : isChange ? "Change offer" : "Make offer"}
          </SportButton>
        </div>
      }
    >
      <div className="flex flex-col gap-4 text-left text-(--text-primary)">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SportFact label="Rating">
            <IFAStars stars={target.starRating} />
          </SportFact>
          <SportFact label="Slot value">{formatMoney(target.slotValue)}</SportFact>
          <SportFact label="Your pool">{formatMoney(available)}</SportFact>
          <SportFact label="Auction">
            {target.phase ? IFA_PHASE_LABELS[target.phase] : "Not opened"}
          </SportFact>
        </div>

        <MoneyInput
          id="ifa-offer-bonus"
          label="Signing bonus"
          value={bonus}
          onChange={setBonus}
          invalid={problems.length > 0}
          presets={[
            { label: "Slot value", apply: () => target.slotValue },
            ...stepPresets(50_000, 250_000),
            { label: "Whole pool", apply: () => Math.max(0, available) },
          ]}
        />

        <ul className="list-disc pl-5 text-xs text-(--text-muted)">
          {isChange && (
            <li>
              Your offer stands at {formatMoney(target.myBonus ?? 0)}.{" "}
              {target.phase === "open"
                ? "While the auction is open you can raise it, lower it or withdraw it."
                : "It can only be raised now."}
            </li>
          )}
          {target.auctionId === null && (
            <li>
              Nobody has offered on him yet. Your offer opens his auction to
              every club.
            </li>
          )}
          <li>
            Rival clubs see that you are bidding, never how much. The bonus is
            held from your pool until the auction ends, and paid from your
            cash if he signs.
          </li>
          {rules && (
            <li>
              The contract is fixed: {rules.contract_years} years at{" "}
              {formatMoney(rules.salary_per_year)} a year. He joins your
              minor leagues (
              {displayLevelFromId(rules.target_level) || `level ${rules.target_level}`}
              ) and you place him from there.
            </li>
          )}
        </ul>
      </div>
    </Modal>
  );
};

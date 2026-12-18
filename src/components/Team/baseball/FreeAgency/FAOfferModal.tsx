import { FC, useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "../../../../_design/Modal";
import { Text } from "../../../../_design/Typography";
import { Border } from "../../../../_design/Borders";
import { Button, ButtonGroup } from "../../../../_design/Buttons";
import { BaseballService } from "../../../../_services/baseballService";
import { CurrencyInput } from "./CurrencyInput";
import { stepPresets } from "../../../Common/MoneyInput";
import {
  MAX_CONTRACT_YEARS,
  OfferLedger,
  targetNoteFor,
  SalaryRows,
  YearsPicker,
  BonusHint,
  BonusShare,
  floorError,
  offerValue,
  salaryToAsk,
  valueRules,
} from "../ContractTerms";
import { useSnackbar } from "notistack";
import {
  FAPlayerDemand,
  FAPlayerOffer,
  AuctionPhase,
  AUCTION_PHASE_LABELS,
  OFFER_STATUS_INFO,
} from "../../../../models/baseball/baseballFreeAgencyModels";
import { formatMoney } from "../../../../_utility/baseballMoney";
import {
  ageWeighting,
  offerHold,
} from "../../../../_utility/baseballFreeAgency";

const MLB_LEVEL = 9;

/** Prefix of the below-the-ask errors; the footer ledger shows the shortfall, so they aren't listed twice. */
const ASK_ERROR = "Below his ask";

const PRO_LEVEL_OPTIONS = [
  { value: 4, label: "Unassigned" },
  { value: 5, label: "A" },
  { value: 6, label: "High-A" },
  { value: 7, label: "AA" },
  { value: 8, label: "AAA" },
  { value: 9, label: "MLB" },
];

/** Money compared to the cent, so a restored 41M/3 offer equals the API's 13,666,666.67. */
const cents = (n: number) => Math.round(n * 100);

/** What each stage allows, shown above the form. */
const STAGE_RULES: Partial<Record<AuctionPhase, string>> = {
  open: "Open: any club can offer, and you can change or withdraw yours. Once a club has bid, new clubs have until the next advance to join.",
  listening:
    "Listening: only clubs already bidding can act. You can raise your offer's value per year but not lower or withdraw it. At the next advance only the top three offers stay in.",
  finalize:
    "Final three: this is the last chance to raise. He signs with the best remaining offer at the next advance.",
};

const errorMessage = (cause: unknown, fallback: string): string =>
  cause instanceof Error && cause.message ? cause.message : fallback;

interface FAOfferModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerName: string;
  age?: number;
  auctionId: number;
  phase: AuctionPhase;
  demand: FAPlayerDemand | null;
  existingOffer: FAPlayerOffer | null;
  orgId: number;
  leagueYearId: number;
  gameWeekId: number;
  /** The round (offseason) or game week (in season) the auctions count in. */
  currentWeek: number;
  /**
   * What this offer may commit: the club's free cash, plus what its current
   * offer on this auction already holds. Null while it is loading.
   */
  availableBudget: number | null;
  /** True when an active offer holds its first-season salary as well as its bonus. */
  holdsFirstSalary?: boolean;
  onSuccess: () => void;
}

export const FAOfferModal: FC<FAOfferModalProps> = ({
  isOpen,
  onClose,
  playerName,
  age,
  auctionId,
  phase,
  demand,
  existingOffer,
  orgId,
  leagueYearId,
  gameWeekId,
  currentWeek,
  availableBudget,
  holdsFirstSalary = true,
  onSuccess,
}) => {
  const { enqueueSnackbar } = useSnackbar();
  const demandMinAav = demand ? parseFloat(demand.min_aav) || 0 : 0;
  const demandMinYears = Math.min(
    Math.max(demand?.min_years ?? 1, 1),
    MAX_CONTRACT_YEARS,
  );
  const demandMaxYears = Math.min(
    Math.max(demand?.max_years ?? MAX_CONTRACT_YEARS, demandMinYears),
    MAX_CONTRACT_YEARS,
  );
  const demandMinTotal = demand?.min_total_value ?? 0;
  const premium = demand?.bonus_value_premium ?? 0;
  const vetMin = demand?.veteran_min_salary ?? null;

  // A withdrawn, outbid, lost or failed offer is history, not something to update.
  const offerStatus = existingOffer?.status ?? "active";
  const hasActiveOffer = existingOffer != null && offerStatus === "active";
  const isUpdate = hasActiveOffer;
  // After the Open stage an offer's value per year can't drop; moving salary
  // into bonus is fine as long as the value holds.
  const canLowerValue = phase === "open";

  const [years, setYears] = useState(demandMinYears);
  const [salaries, setSalaries] = useState<number[]>(
    Array(MAX_CONTRACT_YEARS).fill(Math.max(demandMinAav, vetMin ?? 0)),
  );
  const [bonus, setBonus] = useState(0);
  const [levelId, setLevelId] = useState(9);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  // Reset on open. New offers start at his ask; an active offer is restored
  // as it was made: its own salaries and level when the API sent them, an
  // even spread of the same total otherwise.
  useEffect(() => {
    if (!isOpen) return;
    setConfirmWithdraw(false);
    if (hasActiveOffer && existingOffer) {
      const y = Math.min(Math.max(existingOffer.years, 1), MAX_CONTRACT_YEARS);
      const perYear = Math.max(
        Math.round((existingOffer.total_value - existingOffer.bonus) / y),
        0,
      );
      const sent = existingOffer.salaries;
      const lastSent = sent?.length ? sent[sent.length - 1] : perYear;
      setYears(y);
      setBonus(existingOffer.bonus);
      setSalaries(
        Array.from({ length: MAX_CONTRACT_YEARS }, (_, index) =>
          sent?.length ? (sent[index] ?? lastSent) : perYear,
        ),
      );
      setLevelId(existingOffer.level_id ?? MLB_LEVEL);
    } else {
      setYears(demandMinYears);
      setSalaries(Array(MAX_CONTRACT_YEARS).fill(Math.max(demandMinAav, vetMin ?? 0)));
      setBonus(0);
      setLevelId(9);
    }
  }, [isOpen, hasActiveOffer, existingOffer, demandMinYears, demandMinAav, vetMin]);

  // Cash is what the club pays; value is what the player weighs (bonus counts
  // extra). The veteran floor only binds MLB-level deals.
  const rules = valueRules(premium, vetMin, levelId === MLB_LEVEL);
  const value = offerValue(salaries, years, bonus, rules);
  const valuePerYear = years > 0 ? value / years : 0;
  // What an active offer reserves against the club's cash.
  const heldAmount = offerHold(bonus, salaries[0] ?? 0, holdsFirstSalary);
  // The current offer as he values it; older payloads lack offer_value.
  const existingValuePerYear =
    existingOffer && existingOffer.years > 0
      ? (existingOffer.offer_value ?? existingOffer.total_value + existingOffer.bonus * premium) /
        existingOffer.years
      : 0;

  // Why this club can't offer at all right now, if it can't.
  const blockedReason = useMemo(() => {
    if (phase === "completed" || phase === "expired" || phase === "withdrawn") {
      return "This auction is closed.";
    }
    if (phase !== "open" && !hasActiveOffer) {
      if (offerStatus === "outbid") return OFFER_STATUS_INFO.outbid.meaning;
      return `New clubs could only join during the Open stage. This auction is at ${AUCTION_PHASE_LABELS[phase]}.`;
    }
    return null;
  }, [phase, hasActiveOffer, offerStatus]);

  const errors = useMemo(() => {
    const errs: string[] = [];
    if (blockedReason) return [blockedReason];
    if (years < demandMinYears || years > demandMaxYears) {
      errs.push(
        demandMinYears === demandMaxYears
          ? `Length must be ${demandMinYears} years`
          : `Length must be ${demandMinYears}–${demandMaxYears} years`,
      );
    }
    for (let i = 0; i < years; i++) {
      if (salaries[i] < 0) errs.push(`Year ${i + 1} salary cannot be negative`);
    }
    const floor = floorError(salaries, years, rules);
    if (floor) errs.push(floor);
    if (bonus < 0) errs.push("Bonus cannot be negative");
    if (demandMinAav > 0 && cents(valuePerYear) < cents(demandMinAav)) {
      errs.push(
        `${ASK_ERROR}: value per year ${formatMoney(Math.round(valuePerYear))} vs ${formatMoney(demandMinAav)}`,
      );
    }
    if (demandMinTotal > 0 && cents(value) < cents(demandMinTotal)) {
      errs.push(
        `${ASK_ERROR}: value ${formatMoney(Math.round(value))} vs his minimum total of ${formatMoney(demandMinTotal)}`,
      );
    }
    // Cash limits bonuses, not offers: a deal with no bonus needs none.
    if (bonus > 0 && availableBudget != null && heldAmount > availableBudget) {
      errs.push(
        `An offer with a bonus holds ${formatMoney(heldAmount)} but you can commit only ${formatMoney(Math.max(availableBudget, 0))}. Without a bonus it needs no cash.`,
      );
    }
    if (isUpdate && existingOffer && !canLowerValue && cents(valuePerYear) < cents(existingValuePerYear)) {
      errs.push(
        `Value per year can't go below your current offer's ${formatMoney(Math.round(existingValuePerYear))}`,
      );
    }
    return errs;
  }, [
    blockedReason,
    years,
    demandMinYears,
    demandMaxYears,
    salaries,
    rules,
    bonus,
    demandMinAav,
    demandMinTotal,
    value,
    valuePerYear,
    availableBudget,
    heldAmount,
    isUpdate,
    existingOffer,
    existingValuePerYear,
    canLowerValue,
  ]);

  /** His ask in value over the current length: the larger of value per year x years and his minimum total. */
  const askTotal = Math.max(demandMinAav * years, demandMinTotal);

  /** Spread what the bonus doesn't cover evenly (never below the floor), so the value meets his ask. */
  const handleFillToAsk = () => {
    setSalaries(Array(MAX_CONTRACT_YEARS).fill(salaryToAsk(askTotal, years, bonus, rules)));
  };

  const handleConfirm = useCallback(async () => {
    if (errors.length > 0) return;
    setIsSubmitting(true);
    try {
      const res = await BaseballService.SubmitFAOffer(auctionId, {
        org_id: orgId,
        years,
        salaries: salaries.slice(0, years),
        bonus,
        level_id: levelId,
        league_year_id: leagueYearId,
        game_week_id: gameWeekId,
        current_week: currentWeek,
        executed_by: "user",
      });
      enqueueSnackbar(
        `${isUpdate ? "Updated" : "Submitted"} offer for ${playerName}: ${res.years} yr, ${formatMoney(Math.round(res.aav))} a year in cash`,
        { variant: "success", autoHideDuration: 4000 },
      );
      onSuccess();
      onClose();
    } catch (cause) {
      // The server's message names the rule (and, for money, the cash and
      // reserved amounts), so show it as is.
      console.error(`Free agency: offer on auction ${auctionId} failed`, cause);
      enqueueSnackbar(errorMessage(cause, "The offer could not be submitted."), {
        variant: "error",
        autoHideDuration: 8000,
      });
    }
    setIsSubmitting(false);
  }, [errors, auctionId, orgId, years, salaries, bonus, levelId, leagueYearId, gameWeekId, currentWeek, isUpdate, playerName, onSuccess, onClose, enqueueSnackbar]);

  const handleWithdraw = useCallback(async () => {
    if (!confirmWithdraw) {
      setConfirmWithdraw(true);
      return;
    }
    setIsSubmitting(true);
    try {
      await BaseballService.WithdrawFAOffer(auctionId, orgId);
      enqueueSnackbar(
        `Withdrew your offer for ${playerName}. You can offer again while the auction is Open.`,
        { variant: "info", autoHideDuration: 5000 },
      );
      onSuccess();
      onClose();
    } catch (cause) {
      console.error(`Free agency: withdraw on auction ${auctionId} failed`, cause);
      enqueueSnackbar(errorMessage(cause, "The offer could not be withdrawn."), {
        variant: "error",
        autoHideDuration: 8000,
      });
      setConfirmWithdraw(false);
    }
    setIsSubmitting(false);
  }, [confirmWithdraw, auctionId, orgId, playerName, onSuccess, onClose, enqueueSnackbar]);

  if (!isOpen) return null;

  const modalTitle = blockedReason
    ? playerName
    : !isUpdate
    ? `Make Offer: ${playerName}`
    : canLowerValue
      ? `Update Offer: ${playerName}`
      : `Increase Offer: ${playerName}`;
  const submitLabel = !isUpdate ? "Submit Offer" : canLowerValue ? "Update Offer" : "Increase Offer";
  const canWithdraw = hasActiveOffer && phase === "open";
  const weighting = age != null ? ageWeighting(age) : null;
  const pastStatus =
    existingOffer && !hasActiveOffer ? OFFER_STATUS_INFO[offerStatus] : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      maxWidth="sm:max-w-2xl min-[1025px]:max-w-[60vw]"
      mobileSheet
      closeOnOutsideClick={false}
      footer={
        blockedReason ? undefined : (
          <>
            <OfferLedger
              years={years}
              salaries={salaries}
              bonus={bonus}
              rules={rules}
              target={askTotal}
              targetNote={targetNoteFor(years, demandMinAav, demandMinTotal)}
            />
            {errors.filter((err) => !err.startsWith(ASK_ERROR)).map((err) => (
              <Text key={err} variant="xs" classes="mt-1 text-start text-red-500">
                {err}
              </Text>
            ))}
          </>
        )
      }
      actions={
        <ButtonGroup>
          <Button size="sm" variant="danger" onClick={onClose}>
            <Text variant="small">Cancel</Text>
          </Button>
          {canWithdraw && (
            <Button
              size="sm"
              variant="warning"
              onClick={handleWithdraw}
              disabled={isSubmitting}
            >
              <Text variant="small">
                {confirmWithdraw ? "Confirm withdraw" : "Withdraw offer"}
              </Text>
            </Button>
          )}
          {!blockedReason && (
            <Button
              size="sm"
              variant={errors.length === 0 ? "success" : "warning"}
              onClick={handleConfirm}
              disabled={errors.length > 0 || isSubmitting}
            >
              <Text variant="small">{isSubmitting ? "Processing..." : submitLabel}</Text>
            </Button>
          )}
        </ButtonGroup>
      }
    >
      {/* Player Demands */}
      {demand && (
        <Border direction="col" classes="p-3 mb-4 text-start">
          <Text variant="h6" classes="mb-2">His Ask</Text>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <Text variant="small">Value per year: <strong>{formatMoney(demandMinAav)}</strong></Text>
            {demandMinTotal > 0 && (
              <Text variant="small">Minimum total: <strong>{formatMoney(demandMinTotal)}</strong></Text>
            )}
            {vetMin != null && (
              <Text variant="small">MLB salary floor: <strong>{formatMoney(vetMin)}</strong> a season</Text>
            )}
            <Text variant="small">
              Length: <strong>{demandMinYears === demandMaxYears ? demandMinYears : `${demandMinYears}–${demandMaxYears}`} yr</strong>
            </Text>
            {demand.war > 0 && <Text variant="small">WAR: <strong>{demand.war}</strong></Text>}
            {age != null && <Text variant="small">Age: <strong>{age}</strong></Text>}
          </div>
          {weighting && (
            <Text variant="xs" classes="mt-2 text-gray-400">
              How he chooses: at {age}, he weighs value per year {weighting.perYear}% and
              total value {weighting.total}%. {weighting.hint}
            </Text>
          )}
        </Border>
      )}

      {/* Why this club can't offer, or what happened to its last offer */}
      {blockedReason && (
        <Border direction="col" classes="p-3 mb-4 text-start">
          <Text variant="small" classes="font-semibold">{blockedReason}</Text>
        </Border>
      )}
      {!blockedReason && STAGE_RULES[phase] && (
        <p className="mb-3 rounded-lg bg-(--sport-surface-2) px-3 py-2 text-left text-xs text-(--text-primary)">
          {STAGE_RULES[phase]}
        </p>
      )}
      {!blockedReason && pastStatus && (
        <Text variant="xs" classes="mb-3 text-gray-400">
          Last offer: {pastStatus.label}. {pastStatus.meaning}
        </Text>
      )}

      {/* Existing offer info */}
      {isUpdate && existingOffer && (
        <Border direction="col" classes="p-3 mb-4 text-start">
          <Text variant="h6" classes="mb-2">Your Current Offer</Text>
          <div className="flex flex-wrap gap-x-6 gap-y-1">
            <Text variant="small">Years: <strong>{existingOffer.years}</strong></Text>
            <Text variant="small">Cash: <strong>{formatMoney(existingOffer.total_value)}</strong></Text>
            <Text variant="small">Value per year: <strong>{formatMoney(Math.round(existingValuePerYear))}</strong></Text>
          </div>
          {!canLowerValue && (
            <Text variant="xs" classes="text-yellow-400 mt-1">
              After the Open stage the value per year can't go down. You can still move salary into
              bonus, since bonus dollars count extra.
            </Text>
          )}
        </Border>
      )}

      {!blockedReason && (
        <>
          {/* Length */}
          <div className="mb-4 text-start">
            <Text variant="small" classes="mb-1 font-semibold">Years</Text>
            <YearsPicker
              value={years}
              onChange={setYears}
              min={demandMinYears}
              max={demandMaxYears}
            />
          </div>

          {/* Per-year salaries */}
          <div className="mb-4 text-start">
            <SalaryRows
              years={years}
              salaries={salaries}
              onChange={setSalaries}
              idPrefix="fa-offer"
              minSalary={rules.minSalary}
              onFillToAsk={demandMinAav > 0 || demandMinTotal > 0 ? handleFillToAsk : undefined}
            />
          </div>

          {/* Bonus + Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 text-start">
            <div>
              <CurrencyInput
                id="fa-offer-bonus"
                label="Signing bonus"
                value={bonus}
                onChange={setBonus}
                presets={stepPresets(-1_000_000, -100_000, 100_000, 1_000_000)}
              />
              <BonusShare
                askTotal={askTotal}
                years={years}
                bonus={bonus}
                salaries={salaries}
                rules={rules}
                onPick={(b, perYear) => {
                  setBonus(b);
                  setSalaries(Array(MAX_CONTRACT_YEARS).fill(perYear));
                }}
              />
              <BonusHint rules={valueRules(premium, vetMin)} />
            </div>
            <div>
              <label className="block mb-1 text-xs font-medium text-gray-500 dark:text-gray-400" htmlFor="fa-offer-level">
                Assign to level
              </label>
              <select
                id="fa-offer-level"
                className="w-full min-h-10 text-base sm:text-sm border rounded-sm px-2 py-1.5 dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                value={levelId}
                onChange={(e) => setLevelId(Number(e.target.value))}
              >
                {PRO_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Money held */}
          <Border direction="col" classes="p-3 text-start">
            <Text variant="small" classes="font-semibold mb-1">
              This offer holds {formatMoney(heldAmount)}
              {availableBudget != null && (
                <span className="font-normal text-(--text-muted)">
                  {" "}
                  of the {formatMoney(Math.max(availableBudget, 0))} you can commit
                </span>
              )}
            </Text>
            <Text variant="xs" classes="text-(--text-muted)">
              {holdsFirstSalary
                ? "An active offer holds its signing bonus plus the first season's salary until the auction ends."
                : "An active offer holds its signing bonus until the auction ends."}{" "}
              The bonus ({formatMoney(bonus)}) is paid at signing. An offer
              with no bonus can be made whatever your cash.
            </Text>
          </Border>
        </>
      )}
    </Modal>
  );
};

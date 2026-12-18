import { FC, useEffect, useMemo, useState } from "react";
import { enqueueSnackbar } from "notistack";
import { SelectOption } from "../../../../_hooks/useSelectStyles";
import {
  BaseballTradeRoster,
  useBaseballTradeRoster,
} from "../../../../_hooks/useBaseballTrades";
import { BaseballService } from "../../../../_services/baseballService";
import { displayLevelFromId } from "../../../../_utility/baseballHelpers";
import { formatMoney, signedMoney } from "../../../../_utility/baseballMoney";
import {
  LevelAfter,
  TradeDraft,
  TradePiece,
  payrollChange,
  rosterAfterTrade,
  tradeCashProblem,
  tradeDraftProblems,
  tradeRequest,
} from "../../../../_utility/baseballTrades";
import {
  BaseballOrganization,
  Player,
} from "../../../../models/baseball/baseballModels";
import { MoneyInput } from "../../../Common/MoneyInput";
import {
  SportButton,
  SportChip,
  SportPanel,
  SportSegmented,
  SportSelect,
} from "../../../Common/SportKit";
import { SportEmpty, SportFact } from "../../../Common/SportTable";
import { gameplanError } from "../../../Gameplan/BaseballGameplan/gameplanControls";
import { useBaseballScoutingChange } from "../BaseballPlayerCard";
import { TradeSide, tradeSalary } from "./TradeSide";

const MESSAGE_MAX = 500;

/** A trade to start the builder from: a counter to one the club received. */
export interface TradeSeed {
  partnerOrgId: number;
  sending: number[];
  receiving: number[];
  retainedPercent: Record<number, number>;
  cashToMe: number;
  /** The proposal this one answers; it is turned down when this is sent. */
  counterOf: number | null;
}

type CashWay = "none" | "pay" | "get";

const pieces = (
  ids: number[],
  roster: Map<number, Player>,
  retainedPercent: Record<number, number>,
): TradePiece[] =>
  ids.flatMap((id) => {
    const player = roster.get(id);
    return player
      ? [
          {
            salary: tradeSalary(player),
            retained: (retainedPercent[id] ?? 0) / 100,
            level: player.current_level,
          },
        ]
      : [];
  });

const RosterEffect: FC<{ club: string; levels: LevelAfter[] }> = ({ club, levels }) => (
  <div className="min-w-0 text-left">
    <div className="text-xs uppercase text-(--text-muted)">{club} rosters after</div>
    {levels.length === 0 ? (
      <div className="text-sm text-(--text-muted)">No change</div>
    ) : (
      <ul className="text-sm">
        {levels.map((level) => (
          <li key={level.levelId} className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold">{displayLevelFromId(level.levelId)}</span>
            <span className="tabular-nums">
              {level.before} → {level.after}
              {level.max !== null ? ` of ${level.max}` : ""}
            </span>
            {level.over && <SportChip tone="attention">Over the limit</SportChip>}
            {level.under && <SportChip tone="attention">Under the minimum</SportChip>}
          </li>
        ))}
      </ul>
    )}
  </div>
);

interface TradeBuilderProps {
  myOrg: BaseballOrganization;
  /** Every club a trade can be made with. */
  partners: BaseballOrganization[];
  leagueYearId: number;
  mine: BaseballTradeRoster;
  /** Set to start from a counter-offer; a new object starts over. */
  seed: TradeSeed | null;
  onSent: () => void;
}

/**
 * Put a trade together: pick a club, choose players from each side, settle
 * retained salary and cash, and see what it does to both payrolls and
 * rosters before sending it.
 */
export const TradeBuilder: FC<TradeBuilderProps> = ({
  myOrg,
  partners,
  leagueYearId,
  mine,
  seed,
  onSent,
}) => {
  const [partnerId, setPartnerId] = useState<number | null>(seed?.partnerOrgId ?? null);
  const [sending, setSending] = useState<number[]>(seed?.sending ?? []);
  const [receiving, setReceiving] = useState<number[]>(seed?.receiving ?? []);
  const [retainedPercent, setRetainedPercent] = useState<Record<number, number>>(
    seed?.retainedPercent ?? {},
  );
  const [cashWay, setCashWay] = useState<CashWay>(
    seed && seed.cashToMe !== 0 ? (seed.cashToMe > 0 ? "get" : "pay") : "none",
  );
  const [cashAmount, setCashAmount] = useState<number | null>(
    seed && seed.cashToMe !== 0 ? Math.abs(seed.cashToMe) : null,
  );
  const [message, setMessage] = useState("");
  const [counterOf, setCounterOf] = useState<number | null>(seed?.counterOf ?? null);
  const [sendingNow, setSendingNow] = useState(false);

  // A counter-offer picked on the proposals list replaces what is here.
  useEffect(() => {
    if (!seed) return;
    setPartnerId(seed.partnerOrgId);
    setSending(seed.sending);
    setReceiving(seed.receiving);
    setRetainedPercent(seed.retainedPercent);
    setCashWay(seed.cashToMe === 0 ? "none" : seed.cashToMe > 0 ? "get" : "pay");
    setCashAmount(seed.cashToMe === 0 ? null : Math.abs(seed.cashToMe));
    setCounterOf(seed.counterOf);
    setMessage("");
  }, [seed]);

  const theirs = useBaseballTradeRoster(partnerId, myOrg.id);
  // Scouting one of their players changes what this club may see of him.
  useBaseballScoutingChange(theirs.reload);

  // Cash on hand for both clubs: part of what decides whether one may pay cash.
  const [cashOnHand, setCashOnHand] = useState<Record<number, number>>({});
  useEffect(() => {
    if (!leagueYearId) return;
    let current = true;
    [myOrg.id, partnerId].forEach((clubId) => {
      if (clubId === null) return;
      BaseballService.GetSigningBudget(clubId, leagueYearId)
        .then((budget) => {
          if (current) {
            setCashOnHand((known) => ({ ...known, [clubId]: budget.available_budget }));
          }
        })
        .catch((cause: unknown) => {
          console.error(`Baseball trades: cash on hand for org ${clubId} failed`, cause);
        });
    });
    return () => {
      current = false;
    };
  }, [myOrg.id, partnerId, leagueYearId]);
  const partner = partners.find((club) => club.id === partnerId) ?? null;
  const partnerOptions = useMemo<SelectOption[]>(
    () =>
      [...partners]
        .sort((a, b) => a.org_abbrev.localeCompare(b.org_abbrev))
        .map((club) => ({ value: String(club.id), label: club.org_abbrev })),
    [partners],
  );
  const pickPartner = (id: number | null) => {
    if (id === partnerId) return;
    setPartnerId(id);
    // Their players belong to the club that was picked before.
    setRetainedPercent((current) => {
      const kept = { ...current };
      receiving.forEach((playerId) => delete kept[playerId]);
      return kept;
    });
    setReceiving([]);
    setCounterOf(null);
  };

  const myRoster = useMemo(
    () => new Map(mine.players.map((player) => [player.id, player])),
    [mine.players],
  );
  const theirRoster = useMemo(
    () => new Map(theirs.players.map((player) => [player.id, player])),
    [theirs.players],
  );
  const out = pieces(sending, myRoster, retainedPercent);
  const back = pieces(receiving, theirRoster, retainedPercent);
  const cashToMe = cashWay === "none" ? 0 : (cashAmount ?? 0) * (cashWay === "get" ? 1 : -1);

  const draft: TradeDraft | null =
    partnerId === null
      ? null
      : {
          myOrgId: myOrg.id,
          partnerOrgId: partnerId,
          leagueYearId,
          sending,
          receiving,
          retainedPercent,
          cashToMe,
          message,
        };
  // What the trade does to each payroll decides how much cash can change hands.
  const myPayroll = payrollChange(out, back);
  const theirPayroll = payrollChange(back, out);
  const payerId = cashToMe < 0 ? myOrg.id : partnerId;
  const cashProblem =
    cashToMe === 0 || payerId === null
      ? null
      : tradeCashProblem(
          Math.abs(cashToMe),
          cashToMe < 0 ? -myPayroll : -theirPayroll,
          cashOnHand[payerId] ?? null,
          cashToMe < 0 ? "You" : (partner?.org_abbrev ?? "That club"),
        );
  const problems = draft ? tradeDraftProblems(draft, cashProblem) : [];

  const clear = () => {
    setSending([]);
    setReceiving([]);
    setRetainedPercent({});
    setCashWay("none");
    setCashAmount(null);
    setMessage("");
    setCounterOf(null);
  };

  const send = async () => {
    if (!draft || problems.length > 0) return;
    setSendingNow(true);
    try {
      await BaseballService.ProposeTrade(tradeRequest(draft));
      if (counterOf !== null) {
        try {
          await BaseballService.RejectProposal(counterOf, {
            note: "Answered with a counter-offer",
          });
        } catch (cause: unknown) {
          console.error(`Baseball trades: turning down proposal ${counterOf} failed`, cause);
          enqueueSnackbar(
            "Your counter-offer was sent, but the proposal it answers is still open. Turn it down from your proposals.",
            { variant: "warning", autoHideDuration: 9000 },
          );
        }
      }
      enqueueSnackbar(`Trade proposed to ${partner?.org_abbrev ?? "the club"}.`, {
        variant: "success",
      });
      clear();
      onSent();
    } catch (cause: unknown) {
      console.error(
        `Baseball trades: proposal from org ${myOrg.id} to org ${draft.partnerOrgId} failed`,
        cause,
      );
      enqueueSnackbar(gameplanError(cause, "The proposal could not be sent."), {
        variant: "error",
        autoHideDuration: 7000,
      });
    } finally {
      setSendingNow(false);
    }
  };

  const toggle =
    (list: number[], set: (next: number[]) => void) =>
    (playerId: number, add: boolean) => {
      set(add ? [...list, playerId] : list.filter((id) => id !== playerId));
      if (!add) {
        setRetainedPercent((current) => {
          const kept = { ...current };
          delete kept[playerId];
          return kept;
        });
      }
    };
  const changeSending = toggle(sending, setSending);
  const changeReceiving = toggle(receiving, setReceiving);
  const retain = (playerId: number, percent: number) =>
    setRetainedPercent((current) => ({ ...current, [playerId]: percent }));

  const hasPlayers = sending.length + receiving.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <SportPanel title={counterOf !== null ? "Counter-offer" : "New trade"}>
        <div className="flex flex-wrap items-end gap-3 px-3 pb-3 text-left">
          <label className="flex w-full flex-col gap-1 text-sm font-semibold sm:w-64">
            Trade with
            <SportSelect
              aria-label="Trade with"
              options={partnerOptions}
              value={partnerOptions.find((option) => option.value === String(partnerId)) ?? null}
              onChange={(option) => {
                const value = (option as SelectOption | null)?.value;
                pickPartner(value ? Number(value) : null);
              }}
              isSearchable
              placeholder="Pick a club"
            />
          </label>
          <p className="min-w-0 flex-1 text-xs text-(--text-muted)">
            A trade is players, with cash and retained salary if you agree
            them. Draft picks and international bonus pool money cannot be
            traded. The other club answers first; an agreed trade then needs
            the commissioner&apos;s approval before anyone moves.
          </p>
        </div>
      </SportPanel>

      {partner === null ? (
        <SportPanel>
          <SportEmpty>Pick a club to see its players.</SportEmpty>
        </SportPanel>
      ) : (
        <>
          <div className="grid gap-2 xl:grid-cols-2">
            <TradeSide
              title="You send"
              clubAbbrev={myOrg.org_abbrev}
              retainLabel="You keep paying"
              players={mine.players}
              loading={mine.loading}
              error={mine.error}
              chosenIds={sending}
              retainedPercent={retainedPercent}
              onAdd={(id) => changeSending(id, true)}
              onRemove={(id) => changeSending(id, false)}
              onRetain={retain}
            />
            <TradeSide
              title="You get"
              clubAbbrev={partner.org_abbrev}
              retainLabel={`${partner.org_abbrev} keeps paying`}
              players={theirs.players}
              loading={theirs.loading}
              error={theirs.error}
              chosenIds={receiving}
              retainedPercent={retainedPercent}
              onAdd={(id) => changeReceiving(id, true)}
              onRemove={(id) => changeReceiving(id, false)}
              onRetain={retain}
            />
          </div>

          <SportPanel title="The trade">
            <div className="grid gap-3 px-3 pb-3 text-left sm:grid-cols-2 lg:grid-cols-4">
              <SportFact label="Your payroll, per season">
                <span
                  title="Salaries you take on, less salaries you shed, with retained shares counted"
                  className={myPayroll > 0 ? "text-(--accent-error)" : myPayroll < 0 ? "text-(--accent-success)" : ""}
                >
                  {hasPlayers ? signedMoney(Math.round(myPayroll)) : "–"}
                </span>
              </SportFact>
              <SportFact label={`${partner.org_abbrev} payroll, per season`}>
                {hasPlayers ? signedMoney(Math.round(theirPayroll)) : "–"}
              </SportFact>
              <RosterEffect
                club="Your"
                levels={rosterAfterTrade(mine.levels, out, back)}
              />
              <RosterEffect
                club={partner.org_abbrev}
                levels={rosterAfterTrade(theirs.levels, back, out)}
              />
            </div>

            <div className="grid gap-3 border-t border-(--sport-divider) px-3 py-3 text-left md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold">Cash</span>
                <SportSegmented<CashWay>
                  label="Cash in the trade"
                  options={[
                    ["none", "None"],
                    ["pay", "You pay"],
                    ["get", "You receive"],
                  ]}
                  value={cashWay}
                  onChange={setCashWay}
                  classes="self-start"
                />
                {cashWay !== "none" && (
                  <MoneyInput
                    ariaLabel={cashWay === "pay" ? "Cash you pay" : "Cash you receive"}
                    className="w-full sm:w-56"
                    value={cashAmount}
                    onChange={setCashAmount}
                    invalid={cashProblem !== null}
                  />
                )}
                <span className="text-xs text-(--text-muted)">
                  A club can pay cash up to the salary the trade takes off
                  its books this season, or more if it has the cash on hand.
                  {payerId !== null && cashOnHand[payerId] !== undefined && cashWay !== "none"
                    ? ` ${cashWay === "pay" ? "You have" : `${partner.org_abbrev} has`} ${formatMoney(Math.round(cashOnHand[payerId]))}.`
                    : ""}
                </span>
              </div>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Message to {partner.org_abbrev}
                <textarea
                  rows={3}
                  maxLength={MESSAGE_MAX}
                  className="rounded-lg border-0 bg-(--sport-surface-2) px-2 py-1.5 text-sm font-normal text-(--text-primary)"
                  placeholder="Optional"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
                <span className="text-xs font-normal text-(--text-muted)">
                  {message.length} of {MESSAGE_MAX}
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-(--sport-divider) px-3 py-2">
              <span role="status" className="text-sm text-(--text-muted)">
                {problems[0] ??
                  `You send ${sending.length}, you get ${receiving.length}${
                    cashToMe !== 0
                      ? `, and you ${cashToMe > 0 ? "receive" : "pay"} ${formatMoney(Math.abs(cashToMe))}`
                      : ""
                  }.`}
              </span>
              <span className="ml-auto inline-flex gap-1.5">
                <SportButton
                  size="sm"
                  variant="secondary"
                  disabled={sendingNow || (!hasPlayers && cashWay === "none" && message === "")}
                  onClick={clear}
                >
                  Clear
                </SportButton>
                <SportButton
                  size="sm"
                  variant="success"
                  disabled={problems.length > 0 || sendingNow}
                  onClick={send}
                >
                  {sendingNow
                    ? "Sending…"
                    : counterOf !== null
                      ? "Send counter-offer"
                      : "Propose trade"}
                </SportButton>
              </span>
            </div>
          </SportPanel>
        </>
      )}
    </div>
  );
};
